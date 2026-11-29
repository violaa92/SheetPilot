const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');

const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Note = require('../models/Note');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const MANAGER_ROLES = ['owner', 'manager'];

// File sirf apni organization ki mil sakti hai
async function loadFile(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  const file = await File.findOne({ _id: id, orgId: req.user.orgId });
  if (!file) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  return file;
}

/* ---------- Sheet viewer ---------- */

const sheetQuery = z.object({
  name: z.string().max(100).optional(),
  row: z.coerce.number().int().min(1).max(1000000).default(1),
  rows: z.coerce.number().int().min(1).max(100).default(40),
  col: z.coerce.number().int().min(1).max(16384).default(1),
  cols: z.coerce.number().int().min(1).max(40).default(14),
});

// GET /files/:id/sheet?name=&row=&rows=&col=&cols=
router.get('/:id/sheet', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;

    const parsed = sheetQuery.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid sheet request' });
    const q = parsed.data;

    const version = file.currentVersionId
      ? await FileVersion.findOne({ _id: file.currentVersionId, orgId: req.user.orgId })
      : null;
    if (!version) return res.status(404).json({ error: 'File not found' });

    let r;
    try {
      r = await fetch(`${process.env.ANALYZER_URL}/cells`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: version.storagePath.replace(/\\/g, '/'),
          sheet: q.name || null,
          row: q.row,
          rows: q.rows,
          col: q.col,
          cols: q.cols,
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch (err) {
      return res.status(502).json({ error: 'Analyzer is not reachable' });
    }

    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = typeof data?.detail === 'string' ? data.detail : 'Could not read this sheet';
      return res.status(r.status === 404 || r.status === 422 ? 422 : 502).json({ error: msg });
    }
    res.json({ ...data, versionNo: version.versionNo });
  } catch (err) {
    next(err);
  }
});

/* ---------- Review notes ---------- */

const noteSchema = z.object({
  sheetName: z.string().trim().max(100).optional().default(''),
  cell: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{1,3}[0-9]{1,7})?$/, 'Cell must look like B7')
    .optional()
    .default(''),
  text: z.string().trim().min(1, 'Write something first').max(2000),
  kind: z.enum(['note', 'issue', 'question']).optional().default('note'),
});

const patchSchema = z
  .object({
    resolved: z.boolean().optional(),
    text: z.string().trim().min(1).max(2000).optional(),
  })
  .refine((d) => d.resolved !== undefined || d.text !== undefined, { message: 'Nothing to update' });

function populateNote(query) {
  return query.populate('authorId', 'name').populate('resolvedBy', 'name');
}

// GET /files/:id/notes
router.get('/:id/notes', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    const notes = await populateNote(
      Note.find({ fileId: file._id, orgId: req.user.orgId }).sort({ createdAt: -1 }).limit(500)
    );
    res.json({ notes });
  } catch (err) {
    next(err);
  }
});

// POST /files/:id/notes
router.post('/:id/notes', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    const parsed = noteSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const note = await Note.create({
      ...parsed.data,
      orgId: req.user.orgId, // body se nahi, login user se
      fileId: file._id,
      authorId: req.user._id,
    });
    res.status(201).json({ note: await populateNote(Note.findById(note._id)) });
  } catch (err) {
    next(err);
  }
});

// Note usi file aur usi organization ka hona chahiye
async function loadNote(req, res) {
  const file = await loadFile(req, res);
  if (!file) return null;
  const { noteId } = req.params;
  if (!mongoose.isValidObjectId(noteId)) {
    res.status(404).json({ error: 'Note not found' });
    return null;
  }
  const note = await Note.findOne({ _id: noteId, fileId: file._id, orgId: req.user.orgId });
  if (!note) {
    res.status(404).json({ error: 'Note not found' });
    return null;
  }
  return note;
}

// PATCH /files/:id/notes/:noteId: resolve/reopen (har user), text badalna (sirf likhne wala)
router.patch('/:id/notes/:noteId', async (req, res, next) => {
  try {
    const note = await loadNote(req, res);
    if (!note) return;
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const d = parsed.data;

    if (d.text !== undefined) {
      if (note.authorId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'Only the author can edit this note' });
      }
      note.text = d.text;
    }
    if (d.resolved !== undefined) {
      note.resolved = d.resolved;
      note.resolvedBy = d.resolved ? req.user._id : undefined;
      note.resolvedAt = d.resolved ? new Date() : undefined;
    }
    await note.save();
    res.json({ note: await populateNote(Note.findById(note._id)) });
  } catch (err) {
    next(err);
  }
});

// DELETE /files/:id/notes/:noteId: likhne wala ya owner/manager
router.delete('/:id/notes/:noteId', async (req, res, next) => {
  try {
    const note = await loadNote(req, res);
    if (!note) return;
    const isAuthor = note.authorId.toString() === req.user._id.toString();
    if (!isAuthor && !MANAGER_ROLES.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await Note.deleteOne({ _id: note._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { z } = require('zod');

const repo = require('../data/repo');
const { requireAuth } = require('../middleware/auth');
const { callAnalyzer } = require('../services/analyzer');

const router = express.Router();
router.use(requireAuth);

const MANAGER_ROLES = ['owner', 'manager'];

// File sirf apni organization ki mil sakti hai
async function loadFile(req, res) {
  const file = await repo.getFile(req.params.id, req.user.orgId);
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

    const version = file.currentVersionId ? await repo.getVersion(file.currentVersionId, req.user.orgId, true) : null;
    if (!version) return res.status(404).json({ error: 'File not found' });

    let r;
    try {
      const query = { row: q.row, rows: q.rows, col: q.col, cols: q.cols };
      if (q.name) query.sheet = q.name;
      r = await callAnalyzer('/cells-bytes', version.storagePath, { query, timeoutMs: 90000 });
    } catch (err) {
      return res.status(502).json({ error: 'Could not reach the analyzer or read the file' });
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

// GET /files/:id/notes
router.get('/:id/notes', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    res.json({ notes: await repo.listNotes(file._id, req.user.orgId) });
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

    const note = await repo.createNote({
      ...parsed.data,
      orgId: req.user.orgId, // body se nahi, login user se
      fileId: file._id,
      authorId: req.user._id,
    });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

// Note usi file aur usi organization ka hona chahiye
async function loadNote(req, res) {
  const file = await loadFile(req, res);
  if (!file) return null;
  const note = await repo.getNoteRaw(req.params.noteId, file._id, req.user.orgId);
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

    if (d.text !== undefined && note.author_id !== req.user._id) {
      return res.status(403).json({ error: 'Only the author can edit this note' });
    }
    const updated = await repo.updateNote(note.id, req.user.orgId, {
      text: d.text,
      resolved: d.resolved,
      resolvedBy: req.user._id,
    });
    res.json({ note: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /files/:id/notes/:noteId: likhne wala ya owner/manager
router.delete('/:id/notes/:noteId', async (req, res, next) => {
  try {
    const note = await loadNote(req, res);
    if (!note) return;
    const isAuthor = note.author_id === req.user._id;
    if (!isAuthor && !MANAGER_ROLES.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await repo.deleteNote(note.id, req.user.orgId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

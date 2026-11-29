const express = require('express');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { z } = require('zod');

const FileDoc = require('../models/File');
const FileVersion = require('../models/FileVersion');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { handleUpload, validateWorkbook } = require('../middleware/upload');
const storage = require('../services/storage');
const { computeNextDue } = require('../utils/dates');
const { analyzeInBackground } = require('../services/analysis');

const router = express.Router();
router.use(requireAuth); // is file ke saare routes ke liye login zaroori

const FREQ = ['daily', 'weekly', 'monthly', 'custom', 'none'];
const STATUSES = ['ok', 'due_soon', 'overdue', 'stale'];

const recipientSchema = z.object({
  name: z.string().trim().max(100).optional().default(''),
  email: z.string().trim().email(),
});

// Multipart form mein recipients JSON string ban kar aate hain
const recipientsField = z.preprocess((v) => {
  if (v === undefined || v === '') return [];
  if (typeof v === 'string') {
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  }
  return v;
}, z.array(recipientSchema).max(50));

const optionalDays = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.coerce.number().int().min(1).max(3650).optional()
);

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional().default(''),
  category: z.string().trim().max(100).optional().default(''),
  ownerId: z.string().optional(),
  frequency: z.enum(FREQ).optional().default('none'),
  customDays: optionalDays,
  recipients: recipientsField,
  note: z.string().trim().max(500).optional().default(''),
});

const versionSchema = z.object({
  note: z.string().trim().max(500).optional().default(''),
});

const patchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  category: z.string().trim().max(100).optional(),
  ownerId: z.string().optional(),
  frequency: z.enum(FREQ).optional(),
  customDays: z.number().int().min(1).max(3650).nullable().optional(),
  recipients: z.array(recipientSchema).max(50).optional(),
});

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Owner isi organization ka hona chahiye
async function resolveOwner(req, ownerId) {
  if (!ownerId) return req.user._id;
  if (!mongoose.isValidObjectId(ownerId)) return null;
  const u = await User.findOne({ _id: ownerId, orgId: req.user.orgId, active: true });
  return u ? u._id : null;
}

// File sirf apni organization ki mil sakti hai
async function loadFile(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  const file = await FileDoc.findOne({ _id: id, orgId: req.user.orgId });
  if (!file) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  return file;
}

// POST /files: nayi file + version 1 (sirf owner/manager)
router.post('/', requireRole('owner', 'manager'), handleUpload, async (req, res, next) => {
  let fileId;
  const orgId = req.user.orgId;
  try {
    const problem = validateWorkbook(req.file);
    if (problem) return res.status(400).json({ error: problem });

    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    if (data.frequency === 'custom' && !data.customDays) {
      return res.status(400).json({ error: 'Custom frequency needs number of days' });
    }
    const ownerId = await resolveOwner(req, data.ownerId);
    if (!ownerId) return res.status(400).json({ error: 'Owner not found in your organization' });

    fileId = new mongoose.Types.ObjectId();
    const now = new Date();
    const storagePath = await storage.save(req.file.buffer, orgId, fileId, 1, req.file.originalname);

    const version = new FileVersion({
      fileId,
      orgId,
      versionNo: 1,
      storagePath,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      hash: crypto.createHash('sha256').update(req.file.buffer).digest('hex'),
      uploadedBy: req.user._id,
      note: data.note,
    });

    const file = await FileDoc.create({
      _id: fileId,
      orgId,
      name: data.name,
      description: data.description,
      category: data.category,
      ownerId,
      frequency: data.frequency,
      customDays: data.customDays,
      recipients: data.recipients,
      lastUpdatedAt: now,
      nextDueAt: computeNextDue(data.frequency, data.customDays, now),
      currentVersionId: version._id,
    });
    await version.save();

    analyzeInBackground(version);
    res.status(201).json({ file, version });
  } catch (err) {
    // Adhura kaam wapas
    if (fileId) {
      await storage.removeFileDir(orgId, fileId).catch(() => {});
      await FileDoc.deleteOne({ _id: fileId }).catch(() => {});
      await FileVersion.deleteMany({ fileId }).catch(() => {});
    }
    next(err);
  }
});

// GET /files?search=&status=&owner=
router.get('/', async (req, res, next) => {
  try {
    const filter = { orgId: req.user.orgId };
    const { search, status, owner } = req.query;
    if (typeof status === 'string' && STATUSES.includes(status)) filter.status = status;
    if (typeof owner === 'string' && mongoose.isValidObjectId(owner)) filter.ownerId = owner;
    if (typeof search === 'string' && search.trim()) {
      filter.name = { $regex: escapeRegex(search.trim().slice(0, 100)), $options: 'i' };
    }
    const files = await FileDoc.find(filter)
      .sort({ updatedAt: -1 })
      .limit(200)
      .populate('ownerId', 'name email')
      .populate('currentVersionId', 'summary analysisStatus versionNo');
    res.json({ files });
  } catch (err) {
    next(err);
  }
});

// GET /files/:id
router.get('/:id', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    await file.populate([
      { path: 'ownerId', select: 'name email' },
      { path: 'currentVersionId' },
    ]);
    res.json({ file });
  } catch (err) {
    next(err);
  }
});

// GET /files/:id/versions
router.get('/:id/versions', async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    const versions = await FileVersion.find({ fileId: file._id, orgId: req.user.orgId })
      .sort({ versionNo: -1 })
      .populate('uploadedBy', 'name');
    res.json({ versions });
  } catch (err) {
    next(err);
  }
});

// POST /files/:id/versions: nayi version (har logged-in user, apni org ki file par)
router.post('/:id/versions', handleUpload, async (req, res, next) => {
  const orgId = req.user.orgId;
  let savedPath;
  try {
    const file = await loadFile(req, res);
    if (!file) return;

    const problem = validateWorkbook(req.file);
    if (problem) return res.status(400).json({ error: problem });

    const parsed = versionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const last = await FileVersion.findOne({ fileId: file._id }).sort({ versionNo: -1 });
    const versionNo = last ? last.versionNo + 1 : 1;

    savedPath = await storage.save(req.file.buffer, orgId, file._id, versionNo, req.file.originalname);
    const version = await FileVersion.create({
      fileId: file._id,
      orgId,
      versionNo,
      storagePath: savedPath,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      hash: crypto.createHash('sha256').update(req.file.buffer).digest('hex'),
      uploadedBy: req.user._id,
      note: parsed.data.note,
    });

    const now = new Date();
    file.currentVersionId = version._id;
    file.lastUpdatedAt = now;
    file.nextDueAt = computeNextDue(file.frequency, file.customDays, now);
    file.status = 'ok';
    await file.save();

    res.status(201).json({ file, version });
  } catch (err) {
    if (savedPath) await storage.removeVersion(savedPath).catch(() => {});
    next(err);
  }
});

// PATCH /files/:id (sirf owner/manager)
router.patch('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const d = parsed.data;

    if (d.ownerId !== undefined) {
      const ownerId = await resolveOwner(req, d.ownerId);
      if (!ownerId) return res.status(400).json({ error: 'Owner not found in your organization' });
      file.ownerId = ownerId;
    }
    for (const key of ['name', 'description', 'category', 'frequency', 'recipients']) {
      if (d[key] !== undefined) file[key] = d[key];
    }
    if (d.customDays !== undefined) file.customDays = d.customDays ?? undefined;

    if (file.frequency === 'custom' && !file.customDays) {
      return res.status(400).json({ error: 'Custom frequency needs number of days' });
    }
    if (d.frequency !== undefined || d.customDays !== undefined) {
      file.nextDueAt = computeNextDue(file.frequency, file.customDays, file.lastUpdatedAt || new Date());
    }

    await file.save();
    res.json({ file });
  } catch (err) {
    next(err);
  }
});

// DELETE /files/:id (sirf owner/manager)
router.delete('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    await FileVersion.deleteMany({ fileId: file._id, orgId: req.user.orgId });
    await FileDoc.deleteOne({ _id: file._id, orgId: req.user.orgId });
    await storage.removeFileDir(req.user.orgId, file._id).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
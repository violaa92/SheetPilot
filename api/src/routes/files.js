const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');

const repo = require('../data/repo');
const { requireAuth, requireRole } = require('../middleware/auth');
const { handleUpload, validateXlsx } = require('../middleware/upload');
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

const iso = (d) => (d ? new Date(d).toISOString() : null);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const publicVersion = (v) => {
  const { storagePath, ...rest } = v; // andar ka rasta kabhi bahar nahi jata
  return rest;
};

// Owner isi organization ka hona chahiye
async function resolveOwner(req, ownerId) {
  if (!ownerId) return req.user._id;
  const u = await repo.findUserInOrg(ownerId, req.user.orgId);
  return u && u.active ? u._id : null;
}

// File sirf apni organization ki mil sakti hai
async function loadFile(req, res) {
  const file = await repo.getFile(req.params.id, req.user.orgId);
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
    const problem = validateXlsx(req.file);
    if (problem) return res.status(400).json({ error: problem });

    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const data = parsed.data;

    if (data.frequency === 'custom' && !data.customDays) {
      return res.status(400).json({ error: 'Custom frequency needs number of days' });
    }
    const ownerId = await resolveOwner(req, data.ownerId);
    if (!ownerId) return res.status(400).json({ error: 'Owner not found in your organization' });

    fileId = repo.uid();
    const versionId = repo.uid();
    const now = new Date();
    const storagePath = await storage.save(req.file.buffer, orgId, fileId, 1);

    const file = await repo.createFile({
      id: fileId,
      orgId,
      name: data.name,
      description: data.description,
      category: data.category,
      ownerId,
      frequency: data.frequency,
      customDays: data.customDays,
      recipients: data.recipients,
      lastUpdatedAt: now.toISOString(),
      nextDueAt: iso(computeNextDue(data.frequency, data.customDays, now)),
      currentVersionId: versionId,
    });
    const version = await repo.createVersion({
      id: versionId,
      fileId,
      orgId,
      versionNo: 1,
      storagePath,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      hash: sha256(req.file.buffer),
      uploadedBy: req.user._id,
      note: data.note,
    });

    await analyzeInBackground(version);
    const fresh = await repo.getVersion(versionId, orgId);
    res.status(201).json({ file, version: fresh });
  } catch (err) {
    // Adhura kaam wapas
    if (fileId) {
      await storage.removeFileDir(orgId, fileId).catch(() => {});
      await repo.deleteFileCascade(fileId, orgId).catch(() => {});
    }
    next(err);
  }
});

// GET /files?search=&status=&owner=
router.get('/', async (req, res, next) => {
  try {
    const { search, status, owner } = req.query;
    const files = await repo.listFiles(req.user.orgId, {
      search: typeof search === 'string' && search.trim() ? search.trim().slice(0, 100) : undefined,
      status: typeof status === 'string' && STATUSES.includes(status) ? status : undefined,
      owner: typeof owner === 'string' && owner ? owner : undefined,
    });
    res.json({ files });
  } catch (err) {
    next(err);
  }
});

// GET /files/:id
router.get('/:id', async (req, res, next) => {
  try {
    const file = await repo.getFileView(req.params.id, req.user.orgId);
    if (!file) return res.status(404).json({ error: 'File not found' });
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
    res.json({ versions: await repo.listVersions(file._id, req.user.orgId) });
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

    const problem = validateXlsx(req.file);
    if (problem) return res.status(400).json({ error: problem });

    const parsed = versionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const versionNo = (await repo.lastVersionNo(file._id)) + 1;
    savedPath = await storage.save(req.file.buffer, orgId, file._id, versionNo);
    const version = await repo.createVersion({
      fileId: file._id,
      orgId,
      versionNo,
      storagePath: savedPath,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      hash: sha256(req.file.buffer),
      uploadedBy: req.user._id,
      note: parsed.data.note,
    });

    const now = new Date();
    const updated = await repo.updateFile(file._id, orgId, {
      currentVersionId: version._id,
      lastUpdatedAt: now.toISOString(),
      nextDueAt: iso(computeNextDue(file.frequency, file.customDays, now)),
      status: 'ok',
    });

    await analyzeInBackground(version);
    const fresh = await repo.getVersion(version._id, orgId);
    res.status(201).json({ file: updated, version: fresh });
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

    const patch = {};
    if (d.ownerId !== undefined) {
      const ownerId = await resolveOwner(req, d.ownerId);
      if (!ownerId) return res.status(400).json({ error: 'Owner not found in your organization' });
      patch.ownerId = ownerId;
    }
    for (const key of ['name', 'description', 'category', 'frequency', 'recipients']) {
      if (d[key] !== undefined) patch[key] = d[key];
    }
    if (d.customDays !== undefined) patch.customDays = d.customDays;

    const frequency = patch.frequency ?? file.frequency;
    const customDays = patch.customDays !== undefined ? patch.customDays : file.customDays;
    if (frequency === 'custom' && !customDays) {
      return res.status(400).json({ error: 'Custom frequency needs number of days' });
    }
    if (d.frequency !== undefined || d.customDays !== undefined) {
      patch.nextDueAt = iso(computeNextDue(frequency, customDays, file.lastUpdatedAt || new Date()));
    }

    res.json({ file: await repo.updateFile(file._id, req.user.orgId, patch) });
  } catch (err) {
    next(err);
  }
});

// DELETE /files/:id (sirf owner/manager)
router.delete('/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const file = await loadFile(req, res);
    if (!file) return;
    await repo.deleteFileCascade(file._id, req.user.orgId);
    await storage.removeFileDir(req.user.orgId, file._id).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

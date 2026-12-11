const express = require('express');
const mongoose = require('mongoose');

const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Sheet = require('../models/Sheet');
const Formula = require('../models/Formula');
const { requireAuth, requireRole } = require('../middleware/auth');
const { runAnalysis } = require('../services/analysis');

const router = express.Router();
router.use(requireAuth);

// Apni organization ki file ka current version
async function loadCurrent(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  const file = await File.findOne({ _id: id, orgId: req.user.orgId });
  const version =
    file && file.currentVersionId
      ? await FileVersion.findOne({ _id: file.currentVersionId, orgId: req.user.orgId })
      : null;
  if (!file || !version) {
    res.status(404).json({ error: 'File not found' });
    return null;
  }
  return { file, version };
}

// GET /files/:id/analysis: sheets, formulas, functions (current version)
router.get('/:id/analysis', async (req, res, next) => {
  try {
    const cur = await loadCurrent(req, res);
    if (!cur) return;
    const { version } = cur;
    const scope = { versionId: version._id, orgId: req.user.orgId };

    const [sheets, formulas, fnAgg] = await Promise.all([
      Sheet.find(scope).sort({ index: 1 }),
      Formula.find(scope).sort({ _id: 1 }),
      Formula.aggregate([
        { $match: scope },
        { $unwind: '$functionsUsed' },
        { $group: { _id: '$functionsUsed', count: { $sum: '$cellCount' } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      version,
      sheets,
      formulas,
      functionCounts: fnAgg.map((f) => ({ name: f._id, count: f.count })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /files/:id/analyze: dobara analysis (sirf owner/manager). Mukammal hone ke baad jawab deta hai.
router.post('/:id/analyze', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const cur = await loadCurrent(req, res);
    if (!cur) return;
    cur.version.analysisStatus = 'pending';
    cur.version.analysisError = '';
    await cur.version.save();
    await runAnalysis(cur.version).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

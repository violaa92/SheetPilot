const express = require('express');

const repo = require('../data/repo');
const { requireAuth, requireRole } = require('../middleware/auth');
const { runAnalysis } = require('../services/analysis');

const router = express.Router();
router.use(requireAuth);

// Apni organization ki file ka current version
async function loadCurrent(req, res) {
  const file = await repo.getFile(req.params.id, req.user.orgId);
  const version = file && file.currentVersionId ? await repo.getVersion(file.currentVersionId, req.user.orgId) : null;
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
    const [sheets, formulas] = await Promise.all([
      repo.getSheets(cur.version._id, req.user.orgId),
      repo.getFormulas(cur.version._id, req.user.orgId),
    ]);
    res.json({ version: cur.version, sheets, formulas, functionCounts: repo.countFunctions(formulas) });
  } catch (err) {
    next(err);
  }
});

// POST /files/:id/analyze: dobara analysis (sirf owner/manager). Mukammal hone ke baad jawab deta hai.
router.post('/:id/analyze', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const cur = await loadCurrent(req, res);
    if (!cur) return;
    await repo.setAnalysisPending(cur.version._id);
    const withPath = await repo.getVersion(cur.version._id, req.user.orgId, true);
    await runAnalysis(withPath).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

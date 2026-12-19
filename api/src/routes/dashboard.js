const express = require('express');

const repo = require('../data/repo');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const DAY = 24 * 60 * 60 * 1000;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

// GET /dashboard/badges: sidebar aur bell ke chhote numbers (halka query)
router.get('/badges', async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const [attention, openNotes] = await Promise.all([repo.attentionCount(orgId), repo.countOpenNotes(orgId)]);
    res.json({ attention, openNotes });
  } catch (err) {
    next(err);
  }
});

// GET /dashboard: sirf apni organization ke numbers
router.get('/', async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const rows = await repo.dashboardFiles(orgId);

    const monthAgo = new Date(Date.now() - 30 * DAY).toISOString();
    const statusCounts = { ok: 0, due_soon: 0, overdue: 0, stale: 0 };
    const totals = {
      totalFiles: rows.length,
      filesThisMonth: 0,
      filesWithFormulas: 0,
      totalFormulas: 0,
      totalSheets: 0,
      externalLinks: 0,
      analyzing: 0,
      failed: 0,
      openNotes: 0,
    };
    const formulasByFile = [];
    const alerts = [];
    const versionIds = [];

    for (const f of rows) {
      statusCounts[f.status] = (statusCounts[f.status] || 0) + 1;
      if (f.created_at >= monthAgo) totals.filesThisMonth++;
      const base = { fileId: f.id, at: f.next_due_at || f.updated_at };
      if (f.status === 'overdue') alerts.push({ level: 'red', text: `${f.name} is overdue`, ...base });
      if (f.status === 'due_soon') alerts.push({ level: 'orange', text: `${f.name} is due soon`, ...base });
      if (f.status === 'stale') alerts.push({ level: 'blue', text: `${f.name} depends on a file that changed`, fileId: f.id, at: f.updated_at });

      if (!f.v_id) continue;
      versionIds.push(f.v_id);
      if (f.v_status === 'pending') totals.analyzing++;
      if (f.v_status === 'failed') {
        totals.failed++;
        alerts.push({ level: 'red', text: `Could not analyze ${f.name}`, fileId: f.id, at: f.updated_at });
      }
      if (f.v_status !== 'done') continue;

      totals.totalSheets += Number(f.v_sheets);
      totals.totalFormulas += Number(f.v_formulas);
      totals.externalLinks += Number(f.v_external);
      if (Number(f.v_formulas) > 0) {
        totals.filesWithFormulas++;
        formulasByFile.push({ label: f.name, value: Number(f.v_formulas) });
      }
    }
    formulasByFile.sort((a, b) => b.value - a.value);
    totals.openNotes = await repo.countOpenNotes(orgId);

    const fnRows = await repo.functionRows(orgId, versionIds);
    const topFunctions = repo
      .countFunctions(fnRows)
      .slice(0, 30)
      .map((x) => ({ label: x.name, value: x.count }));

    // Pichle 90 din ki uploads (har din kitni versions upload hui)
    const since = new Date(Date.now() - 89 * DAY);
    since.setHours(0, 0, 0, 0);
    const perDay = new Map();
    for (const at of await repo.uploadTimes(orgId, since.toISOString())) {
      const k = dayKey(at);
      perDay.set(k, (perDay.get(k) || 0) + 1);
    }
    const uploadSeries = [];
    for (let i = 89; i >= 0; i--) {
      const k = dayKey(Date.now() - i * DAY);
      uploadSeries.push({ date: k, count: perDay.get(k) || 0 });
    }

    // Recent activity: uploads, formula scans aur notes ko milakar
    const [lastVersions, lastNotes] = await Promise.all([repo.recentVersionActivity(orgId, 8), repo.recentNoteActivity(orgId, 8)]);
    const activity = [];
    for (const v of lastVersions) {
      activity.push({
        type: 'upload',
        text: Number(v.version_no) === 1 ? `${v.file_name} was uploaded` : `${v.file_name} updated to version ${v.version_no}`,
        by: v.uploader,
        at: v.uploaded_at,
        fileId: v.file_id,
      });
      if (v.analysis_status === 'done') {
        activity.push({ type: 'scan', text: `Formula scan completed for ${v.file_name}`, at: v.updated_at, fileId: v.file_id });
      }
    }
    for (const n of lastNotes) {
      const where = n.cell ? ` on ${n.sheet_name ? n.sheet_name + '!' : ''}${n.cell}` : '';
      const kind = n.kind === 'issue' ? 'an issue' : n.kind === 'question' ? 'a question' : 'a note';
      activity.push({ type: 'note', text: `${n.author || 'Someone'} added ${kind} to ${n.file_name}${where}`, at: n.created_at, fileId: n.file_id });
    }
    activity.sort((a, b) => new Date(b.at) - new Date(a.at));

    const recentFiles = rows.slice(0, 6).map((f) => ({
      _id: f.id,
      name: f.name,
      status: f.status,
      owner: f.owner_name || '',
      updatedAt: f.last_updated_at || f.updated_at,
      analysisStatus: f.v_status || 'pending',
      formulaCount: Number(f.v_formulas || 0),
      sheetCount: Number(f.v_sheets || 0),
    }));

    alerts.sort((a, b) => new Date(b.at) - new Date(a.at));

    res.json({
      totals,
      statusCounts,
      topFunctions,
      formulasByFile: formulasByFile.slice(0, 30),
      uploadSeries,
      recentFiles,
      activity: activity.slice(0, 12),
      alerts: alerts.slice(0, 12),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

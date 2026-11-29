const express = require('express');

const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Formula = require('../models/Formula');
const Note = require('../models/Note');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const DAY = 24 * 60 * 60 * 1000;

function dayKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}

// GET /dashboard/badges: sidebar aur bell ke chhote numbers (halka query)
router.get('/badges', async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const [attention, openNotes] = await Promise.all([
      File.countDocuments({ orgId, status: { $in: ['overdue', 'due_soon', 'stale'] } }),
      Note.countDocuments({ orgId, resolved: false }),
    ]);
    res.json({ attention, openNotes });
  } catch (err) {
    next(err);
  }
});

// GET /dashboard: sirf apni organization ke numbers
router.get('/', async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const files = await File.find({ orgId })
      .select('name status currentVersionId createdAt updatedAt lastUpdatedAt nextDueAt ownerId')
      .populate('ownerId', 'name')
      .sort({ updatedAt: -1 });

    const versionIds = files.map((f) => f.currentVersionId).filter(Boolean);
    const versions = await FileVersion.find({ _id: { $in: versionIds }, orgId }).select(
      'summary analysisStatus versionNo'
    );
    const byId = new Map(versions.map((v) => [v._id.toString(), v]));

    const monthAgo = new Date(Date.now() - 30 * DAY);
    const statusCounts = { ok: 0, due_soon: 0, overdue: 0, stale: 0 };
    const totals = {
      totalFiles: files.length,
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

    for (const f of files) {
      statusCounts[f.status] = (statusCounts[f.status] || 0) + 1;
      if (f.createdAt >= monthAgo) totals.filesThisMonth++;
      if (f.status === 'overdue') alerts.push({ level: 'red', text: `${f.name} is overdue`, at: f.nextDueAt || f.updatedAt, fileId: f._id });
      if (f.status === 'due_soon') alerts.push({ level: 'orange', text: `${f.name} is due soon`, at: f.nextDueAt || f.updatedAt, fileId: f._id });
      if (f.status === 'stale') alerts.push({ level: 'blue', text: `${f.name} depends on a file that changed`, at: f.updatedAt, fileId: f._id });

      const v = f.currentVersionId && byId.get(f.currentVersionId.toString());
      if (!v) continue;
      if (v.analysisStatus === 'pending') totals.analyzing++;
      if (v.analysisStatus === 'failed') {
        totals.failed++;
        alerts.push({ level: 'red', text: `Could not analyze ${f.name}`, at: f.updatedAt, fileId: f._id });
      }
      if (v.analysisStatus !== 'done') continue;

      totals.totalSheets += v.summary.sheetCount;
      totals.totalFormulas += v.summary.formulaCount;
      totals.externalLinks += v.summary.externalLinkCount;
      if (v.summary.formulaCount > 0) {
        totals.filesWithFormulas++;
        formulasByFile.push({ label: f.name, value: v.summary.formulaCount });
      }
    }
    formulasByFile.sort((a, b) => b.value - a.value);

    totals.openNotes = await Note.countDocuments({ orgId, resolved: false });

    const fnAgg = versionIds.length
      ? await Formula.aggregate([
          { $match: { versionId: { $in: versionIds }, orgId } },
          { $unwind: '$functionsUsed' },
          { $group: { _id: '$functionsUsed', count: { $sum: '$cellCount' } } },
          { $sort: { count: -1 } },
          { $limit: 30 },
        ])
      : [];

    // Pichle 90 din ki uploads (har din kitni versions upload hui)
    const since = new Date(Date.now() - 89 * DAY);
    since.setHours(0, 0, 0, 0);
    const recentVersions = await FileVersion.find({ orgId, uploadedAt: { $gte: since } })
      .select('uploadedAt')
      .limit(5000);
    const perDay = new Map();
    for (const v of recentVersions) {
      const k = dayKey(v.uploadedAt);
      perDay.set(k, (perDay.get(k) || 0) + 1);
    }
    const uploadSeries = [];
    for (let i = 89; i >= 0; i--) {
      const k = dayKey(Date.now() - i * DAY);
      uploadSeries.push({ date: k, count: perDay.get(k) || 0 });
    }

    // Recent activity: uploads, formula scans aur notes ko milakar
    const [lastVersions, lastNotes] = await Promise.all([
      FileVersion.find({ orgId })
        .sort({ uploadedAt: -1 })
        .limit(8)
        .populate('fileId', 'name')
        .populate('uploadedBy', 'name'),
      Note.find({ orgId }).sort({ createdAt: -1 }).limit(8).populate('fileId', 'name').populate('authorId', 'name'),
    ]);
    const activity = [];
    for (const v of lastVersions) {
      const name = v.fileId?.name || 'a file';
      activity.push({
        type: 'upload',
        text: v.versionNo === 1 ? `${name} was uploaded` : `${name} updated to version ${v.versionNo}`,
        by: v.uploadedBy?.name,
        at: v.uploadedAt,
        fileId: v.fileId?._id,
      });
      if (v.analysisStatus === 'done') {
        activity.push({ type: 'scan', text: `Formula scan completed for ${name}`, at: v.updatedAt, fileId: v.fileId?._id });
      }
    }
    for (const n of lastNotes) {
      const where = n.cell ? ` on ${n.sheetName ? n.sheetName + '!' : ''}${n.cell}` : '';
      activity.push({
        type: 'note',
        text: `${n.authorId?.name || 'Someone'} added ${n.kind === 'issue' ? 'an issue' : n.kind === 'question' ? 'a question' : 'a note'} to ${n.fileId?.name || 'a file'}${where}`,
        at: n.createdAt,
        fileId: n.fileId?._id,
      });
    }
    activity.sort((a, b) => new Date(b.at) - new Date(a.at));

    const recentFiles = files.slice(0, 6).map((f) => {
      const v = f.currentVersionId && byId.get(f.currentVersionId.toString());
      return {
        _id: f._id,
        name: f.name,
        status: f.status,
        owner: f.ownerId?.name || '',
        updatedAt: f.lastUpdatedAt || f.updatedAt,
        analysisStatus: v?.analysisStatus || 'pending',
        formulaCount: v?.summary?.formulaCount || 0,
        sheetCount: v?.summary?.sheetCount || 0,
      };
    });

    alerts.sort((a, b) => new Date(b.at) - new Date(a.at));

    res.json({
      totals,
      statusCounts,
      topFunctions: fnAgg.map((x) => ({ label: x._id, value: x.count })),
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

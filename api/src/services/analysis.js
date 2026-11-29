const Sheet = require('../models/Sheet');
const Formula = require('../models/Formula');
const FileVersion = require('../models/FileVersion');

const TIMEOUT_MS = 60 * 1000;

// Analyzer ko file ka rasta bhejta hai aur nateeja database mein save karta hai.
// Ye kabhi crash nahi karta: koi bhi masla ho to status "failed" ban jata hai.
async function runAnalysis(version) {
  try {
    const res = await fetch(`${process.env.ANALYZER_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: version.storagePath.replace(/\\/g, '/') }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : `Analyzer returned ${res.status}`;
      throw new Error(detail);
    }

    const base = { versionId: version._id, fileId: version.fileId, orgId: version.orgId };

    // Dobara analysis ho to purana nateeja hata do
    await Sheet.deleteMany({ versionId: version._id });
    await Formula.deleteMany({ versionId: version._id });
    if (data.sheets.length) await Sheet.insertMany(data.sheets.map((s) => ({ ...base, ...s })));
    if (data.formulas.length) await Formula.insertMany(data.formulas.map((f) => ({ ...base, ...f })));

    await FileVersion.updateOne(
      { _id: version._id },
      {
        analysisStatus: 'done',
        analysisError: '',
        analysisWarnings: data.warnings || [],
        summary: {
          sheetCount: data.summary.sheetCount,
          tableCount: 0,
          formulaCount: data.summary.formulaCount,
          formulaGroupCount: data.summary.formulaGroupCount,
          externalLinkCount: data.summary.externalLinkCount,
        },
      }
    );
  } catch (err) {
    let message = err.message || 'Analysis failed';
    if (err.name === 'TimeoutError') message = 'Analysis timed out';
    else if (message === 'fetch failed') message = 'Analyzer is not reachable';
    console.error('Analysis failed:', message);
    await FileVersion.updateOne(
      { _id: version._id },
      { analysisStatus: 'failed', analysisError: message.slice(0, 300) }
    ).catch(() => {});
  }
}

// Upload ka jawab rokay baghair peeche chalata hai
function analyzeInBackground(version) {
  runAnalysis(version).catch(() => {});
}

module.exports = { runAnalysis, analyzeInBackground };
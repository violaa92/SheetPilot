const repo = require('../data/repo');
const { callAnalyzer } = require('./analyzer');

// Free hosting par analyzer so jata hai aur jagne mein waqt lagta hai, isliye lamba timeout
const TIMEOUT_MS = 150 * 1000;

// Analyzer ko file bhejta hai aur nateeja database mein save karta hai.
// Ye kabhi crash nahi karta: koi bhi masla ho to status "failed" ban jata hai.
async function runAnalysis(version) {
  try {
    const res = await callAnalyzer('/analyze-bytes', version.storagePath, { timeoutMs: TIMEOUT_MS });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : `Analyzer returned ${res.status}`;
      throw new Error(detail);
    }
    await repo.replaceAnalysis(version, data.sheets, data.formulas);
    await repo.setAnalysisDone(version._id, data.summary, data.warnings || []);
  } catch (err) {
    let message = err.message || 'Analysis failed';
    if (err.name === 'TimeoutError') message = 'Analysis timed out';
    else if (message === 'fetch failed') message = 'Analyzer is not reachable';
    console.error('Analysis failed:', message);
    await repo.setAnalysisFailed(version._id, message.slice(0, 300)).catch(() => {});
  }
}

// Vercel (serverless) par response ke baad kaam rok diya jata hai, isliye wahan intezar karte hain.
// Apne computer par wapas foran lautta hai aur analysis peeche chalti rahti hai.
function analyzeInBackground(version) {
  const work = runAnalysis(version).catch(() => {});
  return process.env.VERCEL ? work : Promise.resolve();
}

module.exports = { runAnalysis, analyzeInBackground };

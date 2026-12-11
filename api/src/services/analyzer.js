const storage = require('./storage');

// Analyzer ko file ke bytes bhejta hai (analyzer ab alag server par ho sakta hai, shared disk nahi chahiye).
// ANALYZER_TOKEN set ho to wo header mein jata hai, taake sirf hamari API analyzer ko bula sake.
async function callAnalyzer(endpoint, storagePath, { query = {}, timeoutMs = 60000 } = {}) {
  const bytes = await storage.read(storagePath);
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  const headers = { 'Content-Type': 'application/octet-stream' };
  if (process.env.ANALYZER_TOKEN) headers['X-Analyzer-Token'] = process.env.ANALYZER_TOKEN;
  return fetch(`${process.env.ANALYZER_URL}${endpoint}${qs ? '?' + qs : ''}`, {
    method: 'POST',
    headers,
    body: bytes,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

module.exports = { callAnalyzer };

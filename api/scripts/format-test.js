const fs = require('fs');

const BASE = 'http://127.0.0.1:4000';
const PASSWORD = 'Password123';

async function call(p, { method = 'GET', json, form, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + p, { method, headers, body: form || (json ? JSON.stringify(json) : undefined) });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = undefined; }
  const sc = res.headers.getSetCookie()[0];
  return { status: res.status, json: data, cookie: sc ? sc.split(';')[0] : undefined };
}

async function upload(cookie, filePath, name) {
  const form = new FormData();
  form.append('name', name);
  form.append('file', new Blob([fs.readFileSync(filePath)]), filePath.split('\\').pop());
  return call('/files', { method: 'POST', cookie, form });
}

async function waitAnalysis(cookie, id) {
  let result;
  for (let i = 0; i < 30; i++) {
    result = await call(`/files/${id}/analysis`, { cookie });
    if (result.json?.version?.analysisStatus !== 'pending') return result;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return result;
}

async function main() {
  const ts = Date.now();
  const reg = await call('/auth/register', { method: 'POST', json: { orgName: 'Format Test', name: 'Owner', email: `fmt-${ts}@test.com`, password: PASSWORD } });
  if (reg.status !== 201) throw new Error('Registration failed');

  const samples = [
    ['C:\\Users\\acer\\Documents\\My Tableau Repository\\Datasources\\2026.1\\en_GB-EU\\Sample - Superstore.xls', 'Legacy XLS'],
    ['C:\\Users\\acer\\Downloads\\Excel-VBA-Macros-main (1)\\Excel-VBA-Macros-main\\Advanced_Search&Filter\\2.Advanced_Search&Filter_Demo.xlsm', 'Macro XLSM'],
  ];

  for (const [filePath, name] of samples) {
    if (!fs.existsSync(filePath)) throw new Error(`Missing sample: ${filePath}`);
    const up = await upload(reg.cookie, filePath, name);
    if (up.status !== 201) throw new Error(`${name} upload failed: ${up.status} ${JSON.stringify(up.json)}`);
    const id = up.json.file._id;
    const result = await waitAnalysis(reg.cookie, id);
    const status = result.json?.version?.analysisStatus;
    if (status !== 'done') throw new Error(`${name} analysis failed: ${JSON.stringify(result.json?.version)}`);
    const sheetCount = result.json.version.summary.sheetCount;
    const grid = await call(`/files/${id}/sheet?row=1&rows=5&col=1&cols=5`, { cookie: reg.cookie });
    if (grid.status !== 200) throw new Error(`${name} sheet view failed: ${grid.status}`);
    console.log(`PASS ${name}: ${sheetCount} sheet(s), grid returned ${grid.json.cells.length} rows`);
    await call(`/files/${id}`, { method: 'DELETE', cookie: reg.cookie });
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });

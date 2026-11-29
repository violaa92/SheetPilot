const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:4000';
const PASSWORD = 'Password123';
const SAMPLE = path.join(__dirname, '..', 'uploads', 'test', 'sample.csv');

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

async function main() {
  fs.writeFileSync(SAMPLE, 'Item,Qty,Total\nA,2,=B2*2\nB,3,=B3*2\n');
  const ts = Date.now();
  const reg = await call('/auth/register', { method: 'POST', json: { orgName: 'CSV Test', name: 'Owner', email: `csv-${ts}@test.com`, password: PASSWORD } });
  if (reg.status !== 201) throw new Error(`register failed: ${reg.status}`);
  const form = new FormData();
  form.append('name', 'CSV Sample');
  form.append('file', new Blob([fs.readFileSync(SAMPLE)]), 'sample.csv');
  const up = await call('/files', { method: 'POST', cookie: reg.cookie, form });
  if (up.status !== 201) throw new Error(`upload failed: ${up.status} ${JSON.stringify(up.json)}`);
  const id = up.json.file._id;

  let result;
  for (let i = 0; i < 20; i++) {
    result = await call(`/files/${id}/analysis`, { cookie: reg.cookie });
    if (result.json?.version?.analysisStatus !== 'pending') break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (result.json?.version?.analysisStatus !== 'done') throw new Error(`analysis failed: ${JSON.stringify(result.json?.version)}`);
  if (result.json.version?.summary?.sheetCount !== 1 || result.json.sheets?.length !== 1) throw new Error('sheet result missing');
  const sheet = await call(`/files/${id}/sheet?row=1&rows=5&col=1&cols=3`, { cookie: reg.cookie });
  if (sheet.status !== 200) throw new Error(`sheet failed: ${sheet.status} ${JSON.stringify(sheet.json)}`);
  if (sheet.json.cells?.[1]?.[2]?.f !== '=B2*2') throw new Error('CSV formula was not returned');

  console.log(`PASS CSV upload, analysis, formula scan, and grid (${result.json.version.summary.formulaCount} formulas)`);
  await call(`/files/${id}`, { method: 'DELETE', cookie: reg.cookie });
  fs.rmSync(SAMPLE, { force: true });
}

main().catch((err) => { console.error(err.message); process.exit(1); });

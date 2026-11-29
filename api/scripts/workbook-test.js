// Workbook test: sheet viewer, notes, assistant aur org isolation.
// Zaroori: API aur analyzer chal rahe hon, aur api/uploads/test/sample.xlsx maujood ho.
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:4000';
const PASSWORD = 'Password123';
const SAMPLE = path.join(__dirname, '..', 'uploads', 'test', 'sample.xlsx');
let passed = 0;
let failed = 0;

function check(name, cond) {
  if (cond) {
    passed++;
    console.log('PASS  ' + name);
  } else {
    failed++;
    console.log('FAIL  ' + name);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(p, { method = 'GET', json, form, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + p, { method, headers, body: form || (json ? JSON.stringify(json) : undefined) });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = undefined;
  }
  const sc = res.headers.getSetCookie()[0];
  return { status: res.status, json: data, cookie: sc ? sc.split(';')[0] : undefined };
}

async function main() {
  if (!fs.existsSync(SAMPLE)) {
    console.log('sample.xlsx nahi mili: ' + SAMPLE);
    process.exit(1);
  }
  const ts = Date.now();
  const regA = await call('/auth/register', { method: 'POST', json: { orgName: 'Org A', name: 'Owner A', email: `wb-a-${ts}@test.com`, password: PASSWORD } });
  const regB = await call('/auth/register', { method: 'POST', json: { orgName: 'Org B', name: 'Owner B', email: `wb-b-${ts}@test.com`, password: PASSWORD } });
  if (regA.status !== 201 || regB.status !== 201) {
    console.log('Register fail hua');
    process.exit(1);
  }
  const A = regA.cookie;
  const B = regB.cookie;

  const form = new FormData();
  form.append('name', 'Sample');
  form.append('file', new Blob([fs.readFileSync(SAMPLE)]), 'sample.xlsx');
  const up = await call('/files', { method: 'POST', cookie: A, form });
  check('upload sample.xlsx (201)', up.status === 201);
  const id = up.json?.file?._id;

  for (let i = 0; i < 30; i++) {
    const a = await call(`/files/${id}/analysis`, { cookie: A });
    if (a.json?.version?.analysisStatus !== 'pending') break;
    await sleep(1000);
  }

  // Sheet viewer
  const sh = await call(`/files/${id}/sheet?name=Sales&row=1&rows=10&col=1&cols=8`, { cookie: A });
  check('sheet viewer returns cells (200)', sh.status === 200 && Array.isArray(sh.json?.cells));
  check('sheet list includes Sales and Prices', sh.json?.sheets?.includes('Sales') && sh.json?.sheets?.includes('Prices'));
  const d2 = sh.json?.cells?.[1]?.[3];
  check('D2 is a formula with cached value 50', d2?.f === '=B2*C2' && d2?.v === 50);
  check('A1 is the header text "Item"', sh.json?.cells?.[0]?.[0]?.v === 'Item');
  const badSheet = await call(`/files/${id}/sheet?name=Nope`, { cookie: A });
  check('unknown sheet gives 422', badSheet.status === 422);
  const bSheet = await call(`/files/${id}/sheet`, { cookie: B });
  check('B cannot view A sheet (404)', bSheet.status === 404);

  // Notes
  const n1 = await call(`/files/${id}/notes`, { method: 'POST', cookie: A, json: { sheetName: 'Sales', cell: 'd2', text: 'Check this total', kind: 'issue' } });
  check('A adds an issue note on D2 (201)', n1.status === 201 && n1.json?.note?.cell === 'D2' && n1.json?.note?.kind === 'issue');
  const noteId = n1.json?.note?._id;
  const badCell = await call(`/files/${id}/notes`, { method: 'POST', cookie: A, json: { cell: 'banana', text: 'x' } });
  check('bad cell address rejected (400)', badCell.status === 400);
  const empty = await call(`/files/${id}/notes`, { method: 'POST', cookie: A, json: { text: '   ' } });
  check('empty note rejected (400)', empty.status === 400);
  const list = await call(`/files/${id}/notes`, { cookie: A });
  check('notes list has 1 note', list.json?.notes?.length === 1);
  const bList = await call(`/files/${id}/notes`, { cookie: B });
  check('B cannot read A notes (404)', bList.status === 404);
  const bPost = await call(`/files/${id}/notes`, { method: 'POST', cookie: B, json: { text: 'hack' } });
  check('B cannot add notes to A file (404)', bPost.status === 404);
  const bPatch = await call(`/files/${id}/notes/${noteId}`, { method: 'PATCH', cookie: B, json: { resolved: true } });
  check('B cannot resolve A note (404)', bPatch.status === 404);
  const res1 = await call(`/files/${id}/notes/${noteId}`, { method: 'PATCH', cookie: A, json: { resolved: true } });
  check('A resolves the note', res1.status === 200 && res1.json?.note?.resolved === true);

  // Dashboard
  const dash = await call('/dashboard', { cookie: A });
  check('dashboard has 90-day series', dash.json?.uploadSeries?.length === 90);
  check('dashboard lists the recent file', dash.json?.recentFiles?.length === 1 && dash.json.recentFiles[0].formulaCount === 16);
  check('dashboard activity is not empty', (dash.json?.activity || []).length > 0);
  check('openNotes is 0 after resolving', dash.json?.totals?.openNotes === 0);
  const dashB = await call('/dashboard', { cookie: B });
  check('B dashboard is empty', dashB.json?.totals?.totalFiles === 0 && dashB.json?.recentFiles?.length === 0);

  // Assistant
  const ask = async (question) => (await call(`/files/${id}/ask`, { method: 'POST', cookie: A, json: { question } })).json?.answer || '';
  check('assistant: formula count', (await ask('How many formulas are in this file?')).includes('16 formulas'));
  check('assistant: functions list', (await ask('Which functions are used?')).includes('VLOOKUP'));
  check('assistant: explains D7', (await ask('What does D7 do?')).includes('SUM adds up numbers'));
  check('assistant: sheets', (await ask('List the sheets')).includes('Prices'));
  check('assistant: no external links', (await ask('Does it depend on other workbooks?')).includes('does not read'));
  const bAsk = await call(`/files/${id}/ask`, { method: 'POST', cookie: B, json: { question: 'hi' } });
  check('B cannot ask about A file (404)', bAsk.status === 404);

  await call(`/files/${id}`, { method: 'DELETE', cookie: A });
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test crashed:', err.message);
  if (err.cause) console.error('Cause:', err.cause);
  process.exit(1);
});

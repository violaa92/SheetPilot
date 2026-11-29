// Analysis test: upload ke baad analyzer khud chale, nateeja mile, org isolation rahe.
// Zaroori: API chal rahi ho, analyzer chal raha ho, aur api/uploads/test/sample.xlsx rakhi ho.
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
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: form || (json ? JSON.stringify(json) : undefined),
  });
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
    console.log('sample.xlsx nahi mili. Isay yahan rakhein: ' + SAMPLE);
    process.exit(1);
  }
  const ts = Date.now();
  const regA = await call('/auth/register', {
    method: 'POST',
    json: { orgName: 'Org A', name: 'Owner A', email: `an-a-${ts}@test.com`, password: PASSWORD },
  });
  const regB = await call('/auth/register', {
    method: 'POST',
    json: { orgName: 'Org B', name: 'Owner B', email: `an-b-${ts}@test.com`, password: PASSWORD },
  });
  if (regA.status !== 201 || regB.status !== 201) {
    console.log('Register fail hua:', regA.status, regB.status);
    process.exit(1);
  }
  const A = regA.cookie;
  const B = regB.cookie;

  // Upload
  const form = new FormData();
  form.append('name', 'Sample');
  form.append('file', new Blob([fs.readFileSync(SAMPLE)]), 'sample.xlsx');
  const up = await call('/files', { method: 'POST', cookie: A, form });
  check('upload sample.xlsx (201)', up.status === 201);
  const fileId = up.json?.file?._id;
  check('right after upload analysis is pending or done', ['pending', 'done'].includes(up.json?.version?.analysisStatus));

  // Analysis ka intezar (max 30 sec)
  let a;
  for (let i = 0; i < 30; i++) {
    a = await call(`/files/${fileId}/analysis`, { cookie: A });
    if (a.json?.version?.analysisStatus !== 'pending') break;
    await sleep(1000);
  }
  const status = a.json?.version?.analysisStatus;
  check('analysis finished with status done', status === 'done');
  if (status !== 'done') console.log('      error:', a.json?.version?.analysisError);

  const s = a.json?.version?.summary || {};
  check('at least 1 sheet found', (a.json?.sheets || []).length >= 1);
  console.log(
    `INFO  sheets=${s.sheetCount} formulas=${s.formulaCount} groups=${s.formulaGroupCount} external=${s.externalLinkCount}`
  );
  console.log('INFO  functions:', JSON.stringify(a.json?.functionCounts));
  if (s.formulaCount === 16 && s.formulaGroupCount === 4) {
    check('sample gives 16 formulas in 4 groups', true);
  } else {
    console.log('INFO  (aap ki sample.xlsx alag hai to ye numbers alag aana theek hai)');
  }

  // Org isolation
  const bRead = await call(`/files/${fileId}/analysis`, { cookie: B });
  check('B cannot read A analysis (404)', bRead.status === 404);
  const bRerun = await call(`/files/${fileId}/analyze`, { method: 'POST', cookie: B });
  check('B cannot re-run A analysis (404)', bRerun.status === 404);
  const anon = await call(`/files/${fileId}/analysis`);
  check('no login: 401', anon.status === 401);

  // Dashboard
  const dashA = await call('/dashboard', { cookie: A });
  const dashB = await call('/dashboard', { cookie: B });
  check('dashboard A counts 1 file', dashA.json?.totals?.totalFiles === 1);
  check('dashboard B counts 0 files', dashB.json?.totals?.totalFiles === 0);
  if (s.formulaCount > 0) {
    check('dashboard A shows files with formulas', dashA.json?.totals?.filesWithFormulas === 1);
    check('dashboard A shows function bars', (dashA.json?.topFunctions || []).length > 0);
  }

  // Safai
  await call(`/files/${fileId}`, { method: 'DELETE', cookie: A });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test crashed:', err.message);
  if (err.cause) console.error('Cause:', err.cause);
  process.exit(1);
});
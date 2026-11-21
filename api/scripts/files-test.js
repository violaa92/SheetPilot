// Files test: upload, validation, versions, aur org isolation.
// Chalane se pehle API chal rahi ho.
const BASE = 'http://127.0.0.1:4000';
const PASSWORD = 'Password123';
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

async function call(path, { method = 'GET', json, form, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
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

// Asli xlsx ki tarah zip ke pehle 4 bytes (PK 03 04)
const XLSX_BYTES = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('dummy-content')]);

function makeForm(fields, filename, bytes) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  f.append('file', new Blob([bytes]), filename);
  return f;
}

async function main() {
  const ts = Date.now();
  const regA = await call('/auth/register', {
    method: 'POST',
    json: { orgName: 'Org A', name: 'Owner A', email: `fa-${ts}@test.com`, password: PASSWORD },
  });
  const regB = await call('/auth/register', {
    method: 'POST',
    json: { orgName: 'Org B', name: 'Owner B', email: `fb-${ts}@test.com`, password: PASSWORD },
  });
  check('register org A and org B', regA.status === 201 && regB.status === 201);
  if (regA.status !== 201 || regB.status !== 201) process.exit(1);
  const A = regA.cookie;
  const B = regB.cookie;

  // Valid upload
  const up = await call('/files', {
    method: 'POST',
    cookie: A,
    form: makeForm({ name: 'Prices', frequency: 'weekly' }, 'prices.xlsx', XLSX_BYTES),
  });
  check('A uploads valid xlsx (201, version 1)', up.status === 201 && up.json.version.versionNo === 1);
  const fileId = up.json?.file?._id;
  check(
    'hash is 64 chars and storagePath is not leaked',
    up.json?.version?.hash?.length === 64 && up.json.version.storagePath === undefined
  );

  // Galat files rok di jayein
  const exe = await call('/files', {
    method: 'POST',
    cookie: A,
    form: makeForm({ name: 'Evil' }, 'evil.exe', XLSX_BYTES),
  });
  check('.exe name rejected (400)', exe.status === 400);

  const fake = await call('/files', {
    method: 'POST',
    cookie: A,
    form: makeForm({ name: 'Fake' }, 'fake.xlsx', Buffer.from('this is plain text, not a zip')),
  });
  check('text file with .xlsx name rejected (400)', fake.status === 400);

  const noName = await call('/files', {
    method: 'POST',
    cookie: A,
    form: makeForm({}, 'noname.xlsx', XLSX_BYTES),
  });
  check('missing name rejected (400)', noName.status === 400);

  // Org isolation: list
  const listA = await call('/files', { cookie: A });
  const listB = await call('/files', { cookie: B });
  check('A sees 1 file, B sees 0', listA.json.files.length === 1 && listB.json.files.length === 0);

  // Version 2
  const v2 = await call(`/files/${fileId}/versions`, {
    method: 'POST',
    cookie: A,
    form: makeForm({ note: 'second' }, 'prices-v2.xlsx', Buffer.concat([XLSX_BYTES, Buffer.from('v2')])),
  });
  check('A uploads version 2 (201, versionNo 2)', v2.status === 201 && v2.json.version.versionNo === 2);

  const versions = await call(`/files/${fileId}/versions`, { cookie: A });
  check(
    'versions list has 2, newest first',
    versions.json.versions.length === 2 && versions.json.versions[0].versionNo === 2
  );

  // Dusri org ki access
  const bGet = await call(`/files/${fileId}`, { cookie: B });
  check('B cannot read A file (404)', bGet.status === 404);
  const bVer = await call(`/files/${fileId}/versions`, {
    method: 'POST',
    cookie: B,
    form: makeForm({}, 'x.xlsx', XLSX_BYTES),
  });
  check('B cannot upload version to A file (404)', bVer.status === 404);
  const bDel = await call(`/files/${fileId}`, { method: 'DELETE', cookie: B });
  check('B cannot delete A file (404)', bDel.status === 404);

  // Login ke baghair
  const anon = await call('/files');
  check('no login: 401', anon.status === 401);

  // Delete
  const del = await call(`/files/${fileId}`, { method: 'DELETE', cookie: A });
  const after = await call(`/files/${fileId}`, { cookie: A });
  check('A deletes file (200) and it is gone (404)', del.status === 200 && after.status === 404);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test crashed:', err.message);
  if (err.cause) console.error('Cause:', err.cause);
  process.exit(1);
});
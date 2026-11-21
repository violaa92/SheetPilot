// Org isolation test: org A ka user org B ka data nahi dekh sakta.
// Chalane se pehle API chal rahi ho (npm run dev).
const BASE = 'http://127.0.0.1:4000';
const PASSWORD = 'Password123';
let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    passed++;
    console.log('PASS  ' + name);
  } else {
    failed++;
    console.log('FAIL  ' + name);
  }
}

async function call(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (err) {
    json = undefined;
  }
  const setCookie = res.headers.getSetCookie()[0];
  return { status: res.status, json, cookie: setCookie ? setCookie.split(';')[0] : undefined };
}

async function main() {
  const ts = Date.now();

  // 1. Do alag organizations register karo
  const regA = await call('/auth/register', {
    method: 'POST',
    body: { orgName: 'Org A', name: 'Owner A', email: `owner-a-${ts}@test.com`, password: PASSWORD },
  });
  const regB = await call('/auth/register', {
    method: 'POST',
    body: { orgName: 'Org B', name: 'Owner B', email: `owner-b-${ts}@test.com`, password: PASSWORD },
  });
  check('register org A and org B (201)', regA.status === 201 && regB.status === 201);
  if (regA.status !== 201 || regB.status !== 201) {
    console.log('Register fail hua, aage nahi barh sakte:', regA.status, regB.status);
    process.exit(1);
  }
  const cookieA = regA.cookie;
  const cookieB = regB.cookie;
  const idA = regA.json.user._id;

  // 2. Har owner ko sirf apni org ke users dikhein
  const listA = await call('/users', { cookie: cookieA });
  const listB = await call('/users', { cookie: cookieB });
  check('A sees only 1 user (itself)', listA.status === 200 && listA.json.users.length === 1 && listA.json.users[0]._id === idA);
  check('B sees only 1 user, not A', listB.status === 200 && listB.json.users.length === 1 && listB.json.users[0]._id !== idA);

  // 3. Owner A naya staff user banata hai
  const staffEmail = `staff-${ts}@test.com`;
  const created = await call('/users', {
    method: 'POST',
    cookie: cookieA,
    body: { name: 'Staff One', email: staffEmail, password: PASSWORD, role: 'staff' },
  });
  check('A creates a staff user (201)', created.status === 201 && created.json.user.role === 'staff');
  const staffId = created.json.user._id;

  const listA2 = await call('/users', { cookie: cookieA });
  const listB2 = await call('/users', { cookie: cookieB });
  check('A now sees 2 users', listA2.json.users.length === 2);
  check('B still sees 1 user (A staff is hidden)', listB2.json.users.length === 1 && !listB2.json.users.some((u) => u._id === staffId));

  // 4. B, A ke user ko badalne ki koshish kare: 404 aana chahiye
  const cross = await call(`/users/${staffId}`, { method: 'PATCH', cookie: cookieB, body: { role: 'manager' } });
  check('B cannot modify A staff user (404)', cross.status === 404);

  // 5. A apne user ko badal sakta hai
  const own = await call(`/users/${staffId}`, { method: 'PATCH', cookie: cookieA, body: { role: 'manager' } });
  check('A can promote own staff to manager (200)', own.status === 200 && own.json.user.role === 'manager');
  await call(`/users/${staffId}`, { method: 'PATCH', cookie: cookieA, body: { role: 'staff' } });

  // 6. Owner khud ko nahi badal sakta
  const self = await call(`/users/${idA}`, { method: 'PATCH', cookie: cookieA, body: { role: 'staff' } });
  check('owner cannot change own role (400)', self.status === 400);

  // 7. Staff user ke paas users dekhne/banane ka haq nahi
  const staffLogin = await call('/auth/login', { method: 'POST', body: { email: staffEmail, password: PASSWORD } });
  const staffList = await call('/users', { cookie: staffLogin.cookie });
  const staffCreate = await call('/users', {
    method: 'POST',
    cookie: staffLogin.cookie,
    body: { name: 'Hack', email: `hack-${ts}@test.com`, password: PASSWORD },
  });
  check('staff cannot list users (403)', staffList.status === 403);
  check('staff cannot create users (403)', staffCreate.status === 403);

  // 8. Login ke baghair kuch nahi
  const anon = await call('/users');
  check('no login: 401', anon.status === 401);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test crashed:', err.message);
  if (err.cause) console.error('Cause:', err.cause);
  process.exit(1);
});
// Saari database ki SQL yahan hai. Routes sirf in functions ko bulate hain.
// Jawab ki shakal purani (Mongo wali) jaisi rakhi gayi hai: _id, populated owner, wagera,
// taake frontend mein kuch badalna na pade.
const crypto = require('crypto');
const { query } = require('./client');

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const toJson = (v) => JSON.stringify(v ?? []);
const bool = (v) => v === true || v === 1 || v === '1' || v === 't' || v === 'true';

function fromJson(v, fallback = []) {
  if (v === null || v === undefined) return fallback;
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}

const escapeLike = (s) => String(s).replace(/[!%_]/g, (c) => '!' + c);
const placeholders = (n, start = 1) => Array.from({ length: n }, (_, i) => `$${start + i}`).join(',');
const isUniqueViolation = (err) => err && (err.code === '23505' || /UNIQUE constraint/i.test(err.message || ''));

async function one(sql, params) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function insertMany(table, cols, rows, chunk = 100) {
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const params = [];
    const groups = part.map((row) => {
      const base = params.length;
      params.push(...row);
      return '(' + row.map((_, j) => `$${base + j + 1}`).join(',') + ')';
    });
    await query(`INSERT INTO ${table} (${cols.join(',')}) VALUES ${groups.join(',')}`, params);
  }
}

/* ---------- Row -> object ---------- */
function userObj(r, withHash = false) {
  if (!r) return null;
  const u = {
    _id: r.id,
    orgId: r.org_id,
    name: r.name,
    email: r.email,
    role: r.role,
    active: bool(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (withHash) u.passwordHash = r.password_hash;
  return u;
}

function versionObj(r, withPath = false) {
  if (!r) return null;
  const v = {
    _id: r.id,
    fileId: r.file_id,
    orgId: r.org_id,
    versionNo: Number(r.version_no),
    originalName: r.original_name,
    sizeBytes: Number(r.size_bytes),
    hash: r.hash,
    uploadedBy: r.uploaded_by,
    uploadedAt: r.uploaded_at,
    note: r.note,
    analysisStatus: r.analysis_status,
    analysisError: r.analysis_error,
    analysisWarnings: fromJson(r.analysis_warnings),
    summary: {
      sheetCount: Number(r.sheet_count),
      tableCount: Number(r.table_count),
      formulaCount: Number(r.formula_count),
      formulaGroupCount: Number(r.formula_group_count),
      externalLinkCount: Number(r.external_link_count),
    },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (withPath) v.storagePath = r.storage_path;
  return v;
}

function fileObj(r) {
  if (!r) return null;
  return {
    _id: r.id,
    orgId: r.org_id,
    name: r.name,
    description: r.description,
    category: r.category,
    ownerId: r.owner_id,
    frequency: r.frequency,
    customDays: r.custom_days === null || r.custom_days === undefined ? undefined : Number(r.custom_days),
    nextDueAt: r.next_due_at || undefined,
    lastUpdatedAt: r.last_updated_at || undefined,
    status: r.status,
    recipients: fromJson(r.recipients),
    currentVersionId: r.current_version_id || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function noteObj(r) {
  return {
    _id: r.id,
    orgId: r.org_id,
    fileId: r.file_id,
    sheetName: r.sheet_name,
    cell: r.cell,
    kind: r.kind,
    text: r.text,
    authorId: { _id: r.author_id, name: r.author_name || 'Unknown' },
    resolved: bool(r.resolved),
    resolvedBy: r.resolved_by ? { _id: r.resolved_by, name: r.resolver_name || 'Unknown' } : undefined,
    resolvedAt: r.resolved_at || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/* ---------- Organizations ---------- */
async function createOrg(name) {
  const id = uid();
  const t = now();
  await query('INSERT INTO organizations (id, name, plan, created_at, updated_at) VALUES ($1,$2,$3,$4,$5)', [id, name, 'free', t, t]);
  return { _id: id, name, plan: 'free' };
}
const deleteOrg = (id) => query('DELETE FROM organizations WHERE id = $1', [id]);

/* ---------- Users ---------- */
async function createUser({ orgId, name, email, passwordHash, role }) {
  const id = uid();
  const t = now();
  const mail = email.trim().toLowerCase();
  await query(
    'INSERT INTO users (id, org_id, name, email, password_hash, role, active, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8)',
    [id, orgId, name, mail, passwordHash, role, t, t]
  );
  return userObj({ id, org_id: orgId, name, email: mail, role, active: 1, created_at: t, updated_at: t });
}
const findUserByEmail = async (email) => userObj(await one('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()]), true);
const findUserById = async (id) => userObj(await one('SELECT * FROM users WHERE id = $1', [id]));
const findUserInOrg = async (id, orgId) => userObj(await one('SELECT * FROM users WHERE id = $1 AND org_id = $2', [id, orgId]));
async function listUsers(orgId) {
  const rows = await query('SELECT * FROM users WHERE org_id = $1 ORDER BY created_at ASC', [orgId]);
  return rows.map((r) => userObj(r));
}
async function updateUser(id, orgId, { role, active }) {
  const sets = [];
  const params = [];
  if (role !== undefined) {
    params.push(role);
    sets.push(`role = $${params.length}`);
  }
  if (active !== undefined) {
    params.push(active ? 1 : 0);
    sets.push(`active = $${params.length}`);
  }
  params.push(now());
  sets.push(`updated_at = $${params.length}`);
  params.push(id, orgId);
  await query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND org_id = $${params.length}`, params);
  return findUserInOrg(id, orgId);
}

/* ---------- Files ---------- */
const FILE_COLS = {
  name: 'name',
  description: 'description',
  category: 'category',
  ownerId: 'owner_id',
  frequency: 'frequency',
  customDays: 'custom_days',
  nextDueAt: 'next_due_at',
  lastUpdatedAt: 'last_updated_at',
  status: 'status',
  recipients: 'recipients',
  currentVersionId: 'current_version_id',
};

async function createFile(f) {
  const id = f.id || uid();
  const t = now();
  await query(
    `INSERT INTO files (id, org_id, name, description, category, owner_id, frequency, custom_days, next_due_at, last_updated_at, status, recipients, current_version_id, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      id, f.orgId, f.name, f.description || '', f.category || '', f.ownerId, f.frequency || 'none',
      f.customDays ?? null, f.nextDueAt || null, f.lastUpdatedAt || null, 'ok', toJson(f.recipients), f.currentVersionId || null, t, t,
    ]
  );
  return getFile(id, f.orgId);
}

const getFile = async (id, orgId) => fileObj(await one('SELECT * FROM files WHERE id = $1 AND org_id = $2', [String(id), orgId]));

// GET /files/:id ke liye: owner aur current version ke saath
async function getFileView(id, orgId) {
  const file = await getFile(id, orgId);
  if (!file) return null;
  const owner = await findUserInOrg(file.ownerId, orgId);
  file.ownerId = owner ? { _id: owner._id, name: owner.name, email: owner.email } : file.ownerId;
  if (file.currentVersionId) {
    const v = await getVersion(file.currentVersionId, orgId);
    if (v) file.currentVersionId = v;
  }
  return file;
}

async function listFiles(orgId, { search, status, owner } = {}) {
  const params = [orgId];
  let where = 'f.org_id = $1';
  if (status) {
    params.push(status);
    where += ` AND f.status = $${params.length}`;
  }
  if (owner) {
    params.push(owner);
    where += ` AND f.owner_id = $${params.length}`;
  }
  if (search) {
    params.push(`%${escapeLike(search.toLowerCase())}%`);
    where += ` AND LOWER(f.name) LIKE $${params.length} ESCAPE '!'`;
  }
  const rows = await query(
    `SELECT f.*, u.name AS owner_name, u.email AS owner_email,
            v.id AS v_id, v.analysis_status AS v_status, v.version_no AS v_no,
            v.sheet_count AS v_sheets, v.table_count AS v_tables, v.formula_count AS v_formulas,
            v.formula_group_count AS v_groups, v.external_link_count AS v_external
     FROM files f
     LEFT JOIN users u ON u.id = f.owner_id
     LEFT JOIN file_versions v ON v.id = f.current_version_id
     WHERE ${where}
     ORDER BY f.updated_at DESC
     LIMIT 200`,
    params
  );
  return rows.map((r) => {
    const f = fileObj(r);
    f.ownerId = { _id: r.owner_id, name: r.owner_name, email: r.owner_email };
    if (r.v_id) {
      f.currentVersionId = {
        _id: r.v_id,
        analysisStatus: r.v_status,
        versionNo: Number(r.v_no),
        summary: {
          sheetCount: Number(r.v_sheets),
          tableCount: Number(r.v_tables),
          formulaCount: Number(r.v_formulas),
          formulaGroupCount: Number(r.v_groups),
          externalLinkCount: Number(r.v_external),
        },
      };
    }
    return f;
  });
}

async function updateFile(id, orgId, patch) {
  const sets = [];
  const params = [];
  for (const [key, col] of Object.entries(FILE_COLS)) {
    if (patch[key] === undefined) continue;
    let value = patch[key];
    if (key === 'recipients') value = toJson(value);
    params.push(value === undefined ? null : value);
    sets.push(`${col} = $${params.length}`);
  }
  params.push(now());
  sets.push(`updated_at = $${params.length}`);
  params.push(id, orgId);
  await query(`UPDATE files SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND org_id = $${params.length}`, params);
  return getFile(id, orgId);
}

async function deleteFileCascade(id, orgId) {
  for (const t of ['notes', 'formulas', 'sheets']) {
    await query(`DELETE FROM ${t} WHERE file_id = $1 AND org_id = $2`, [id, orgId]);
  }
  await query('DELETE FROM file_versions WHERE file_id = $1 AND org_id = $2', [id, orgId]);
  await query('DELETE FROM files WHERE id = $1 AND org_id = $2', [id, orgId]);
}

/* ---------- Versions ---------- */
async function createVersion(v) {
  const id = v.id || uid();
  const t = now();
  await query(
    `INSERT INTO file_versions (id, file_id, org_id, version_no, storage_path, original_name, size_bytes, hash, uploaded_by, uploaded_at, note, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, v.fileId, v.orgId, v.versionNo, v.storagePath, v.originalName, v.sizeBytes, v.hash, v.uploadedBy, t, v.note || '', t, t]
  );
  return getVersion(id, v.orgId, true);
}

const getVersion = async (id, orgId, withPath = false) =>
  versionObj(await one('SELECT * FROM file_versions WHERE id = $1 AND org_id = $2', [String(id), orgId]), withPath);

async function lastVersionNo(fileId) {
  const r = await one('SELECT MAX(version_no) AS m FROM file_versions WHERE file_id = $1', [fileId]);
  return r && r.m !== null && r.m !== undefined ? Number(r.m) : 0;
}

async function listVersions(fileId, orgId) {
  const rows = await query(
    `SELECT v.*, u.name AS uploader_name FROM file_versions v LEFT JOIN users u ON u.id = v.uploaded_by
     WHERE v.file_id = $1 AND v.org_id = $2 ORDER BY v.version_no DESC`,
    [fileId, orgId]
  );
  return rows.map((r) => {
    const v = versionObj(r);
    v.uploadedBy = { _id: r.uploaded_by, name: r.uploader_name };
    return v;
  });
}

const setAnalysisPending = (id) =>
  query("UPDATE file_versions SET analysis_status = 'pending', analysis_error = '', updated_at = $1 WHERE id = $2", [now(), id]);

const setAnalysisFailed = (id, message) =>
  query("UPDATE file_versions SET analysis_status = 'failed', analysis_error = $1, updated_at = $2 WHERE id = $3", [message, now(), id]);

const setAnalysisDone = (id, summary, warnings) =>
  query(
    `UPDATE file_versions SET analysis_status = 'done', analysis_error = '', analysis_warnings = $1,
       sheet_count = $2, table_count = 0, formula_count = $3, formula_group_count = $4, external_link_count = $5, updated_at = $6
     WHERE id = $7`,
    [toJson(warnings), summary.sheetCount, summary.formulaCount, summary.formulaGroupCount, summary.externalLinkCount, now(), id]
  );

/* ---------- Sheets & formulas ---------- */
async function replaceAnalysis(version, sheets, formulas) {
  await query('DELETE FROM sheets WHERE version_id = $1', [version._id]);
  await query('DELETE FROM formulas WHERE version_id = $1', [version._id]);
  const t = now();
  await insertMany(
    'sheets',
    ['id', 'version_id', 'file_id', 'org_id', 'name', 'sheet_index', 'hidden', 'used_range', 'formula_count', 'created_at'],
    sheets.map((s) => [uid(), version._id, version.fileId, version.orgId, s.name, s.index, s.hidden ? 1 : 0, s.usedRange || null, s.formulaCount || 0, t])
  );
  await insertMany(
    'formulas',
    ['id', 'version_id', 'file_id', 'org_id', 'seq', 'sheet_name', 'column_letter', 'cells_covered', 'cell_count', 'formula_example', 'functions_used', 'refs', 'explanation', 'created_at'],
    formulas.map((f, i) => [
      uid(), version._id, version.fileId, version.orgId, i, f.sheetName, f.columnLetter, f.cellsCovered, f.cellCount,
      f.formulaExample, toJson(f.functionsUsed), toJson(f.references), f.explanation || '', t,
    ])
  );
}

async function getSheets(versionId, orgId) {
  const rows = await query('SELECT * FROM sheets WHERE version_id = $1 AND org_id = $2 ORDER BY sheet_index ASC', [versionId, orgId]);
  return rows.map((r) => ({
    _id: r.id, versionId: r.version_id, fileId: r.file_id, orgId: r.org_id, name: r.name,
    index: Number(r.sheet_index), hidden: bool(r.hidden), usedRange: r.used_range || null, formulaCount: Number(r.formula_count),
  }));
}

async function getFormulas(versionId, orgId) {
  const rows = await query('SELECT * FROM formulas WHERE version_id = $1 AND org_id = $2 ORDER BY seq ASC', [versionId, orgId]);
  return rows.map((r) => ({
    _id: r.id, versionId: r.version_id, fileId: r.file_id, orgId: r.org_id, sheetName: r.sheet_name,
    columnLetter: r.column_letter, cellsCovered: r.cells_covered, cellCount: Number(r.cell_count),
    formulaExample: r.formula_example, functionsUsed: fromJson(r.functions_used), references: fromJson(r.refs), explanation: r.explanation,
  }));
}

// functionsUsed ko cellCount ke hisab se ginta hai
function countFunctions(formulas) {
  const counts = new Map();
  for (const f of formulas) {
    for (const name of f.functionsUsed) counts.set(name, (counts.get(name) || 0) + f.cellCount);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/* ---------- Notes ---------- */
const NOTE_SELECT = `SELECT n.*, a.name AS author_name, r.name AS resolver_name FROM notes n
  LEFT JOIN users a ON a.id = n.author_id LEFT JOIN users r ON r.id = n.resolved_by`;

async function createNote({ orgId, fileId, sheetName, cell, kind, text, authorId }) {
  const id = uid();
  const t = now();
  await query(
    'INSERT INTO notes (id, org_id, file_id, sheet_name, cell, kind, text, author_id, resolved, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10)',
    [id, orgId, fileId, sheetName || '', cell || '', kind, text, authorId, t, t]
  );
  return getNoteView(id, orgId);
}
const getNoteView = async (id, orgId) => {
  const r = await one(`${NOTE_SELECT} WHERE n.id = $1 AND n.org_id = $2`, [id, orgId]);
  return r ? noteObj(r) : null;
};
const listNotes = async (fileId, orgId) =>
  (await query(`${NOTE_SELECT} WHERE n.file_id = $1 AND n.org_id = $2 ORDER BY n.created_at DESC LIMIT 500`, [fileId, orgId])).map(noteObj);
const getNoteRaw = (id, fileId, orgId) => one('SELECT * FROM notes WHERE id = $1 AND file_id = $2 AND org_id = $3', [String(id), fileId, orgId]);

async function updateNote(id, orgId, { text, resolved, resolvedBy }) {
  const sets = [];
  const params = [];
  if (text !== undefined) {
    params.push(text);
    sets.push(`text = $${params.length}`);
  }
  if (resolved !== undefined) {
    params.push(resolved ? 1 : 0);
    sets.push(`resolved = $${params.length}`);
    params.push(resolved ? resolvedBy : null);
    sets.push(`resolved_by = $${params.length}`);
    params.push(resolved ? now() : null);
    sets.push(`resolved_at = $${params.length}`);
  }
  params.push(now());
  sets.push(`updated_at = $${params.length}`);
  params.push(id, orgId);
  await query(`UPDATE notes SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND org_id = $${params.length}`, params);
  return getNoteView(id, orgId);
}
const deleteNote = (id, orgId) => query('DELETE FROM notes WHERE id = $1 AND org_id = $2', [id, orgId]);

async function countOpenNotes(orgId, fileId) {
  const r = fileId
    ? await one('SELECT CAST(COUNT(*) AS INTEGER) AS c FROM notes WHERE org_id = $1 AND file_id = $2 AND resolved = 0', [orgId, fileId])
    : await one('SELECT CAST(COUNT(*) AS INTEGER) AS c FROM notes WHERE org_id = $1 AND resolved = 0', [orgId]);
  return Number(r.c);
}

/* ---------- File blobs (Excel files database mein) ---------- */
const putBlob = (key, buffer) =>
  query(
    'INSERT INTO file_blobs (blob_key, data, created_at) VALUES ($1,$2,$3) ON CONFLICT (blob_key) DO UPDATE SET data = EXCLUDED.data, created_at = EXCLUDED.created_at',
    [key, buffer, now()]
  );
async function getBlob(key) {
  const r = await one('SELECT data FROM file_blobs WHERE blob_key = $1', [key]);
  return r ? Buffer.from(r.data) : null;
}
const deleteBlob = (key) => query('DELETE FROM file_blobs WHERE blob_key = $1', [key]);
const deleteBlobsByPrefix = (prefix) => query("DELETE FROM file_blobs WHERE blob_key LIKE $1 ESCAPE '!'", [`${escapeLike(prefix)}%`]);

/* ---------- Dashboard ---------- */
async function dashboardFiles(orgId) {
  return query(
    `SELECT f.id, f.name, f.status, f.created_at, f.updated_at, f.last_updated_at, f.next_due_at, f.current_version_id, u.name AS owner_name,
            v.id AS v_id, v.analysis_status AS v_status, v.version_no AS v_no,
            v.sheet_count AS v_sheets, v.formula_count AS v_formulas, v.external_link_count AS v_external
     FROM files f
     LEFT JOIN users u ON u.id = f.owner_id
     LEFT JOIN file_versions v ON v.id = f.current_version_id
     WHERE f.org_id = $1 ORDER BY f.updated_at DESC`,
    [orgId]
  );
}
async function functionRows(orgId, versionIds) {
  if (!versionIds.length) return [];
  const rows = await query(
    `SELECT functions_used, cell_count FROM formulas WHERE org_id = $1 AND version_id IN (${placeholders(versionIds.length, 2)})`,
    [orgId, ...versionIds]
  );
  return rows.map((r) => ({ functionsUsed: fromJson(r.functions_used), cellCount: Number(r.cell_count) }));
}
const uploadTimes = async (orgId, sinceIso) =>
  (await query('SELECT uploaded_at FROM file_versions WHERE org_id = $1 AND uploaded_at >= $2 LIMIT 5000', [orgId, sinceIso])).map((r) => r.uploaded_at);
const recentVersionActivity = (orgId, limit) =>
  query(
    `SELECT v.version_no, v.uploaded_at, v.updated_at, v.analysis_status, f.id AS file_id, f.name AS file_name, u.name AS uploader
     FROM file_versions v JOIN files f ON f.id = v.file_id LEFT JOIN users u ON u.id = v.uploaded_by
     WHERE v.org_id = $1 ORDER BY v.uploaded_at DESC LIMIT ${Number(limit)}`,
    [orgId]
  );
const recentNoteActivity = (orgId, limit) =>
  query(
    `SELECT n.kind, n.sheet_name, n.cell, n.created_at, f.id AS file_id, f.name AS file_name, a.name AS author
     FROM notes n JOIN files f ON f.id = n.file_id LEFT JOIN users a ON a.id = n.author_id
     WHERE n.org_id = $1 ORDER BY n.created_at DESC LIMIT ${Number(limit)}`,
    [orgId]
  );
async function attentionCount(orgId) {
  const r = await one("SELECT CAST(COUNT(*) AS INTEGER) AS c FROM files WHERE org_id = $1 AND status IN ('overdue','due_soon','stale')", [orgId]);
  return Number(r.c);
}

module.exports = {
  uid, now, isUniqueViolation, countFunctions,
  createOrg, deleteOrg,
  createUser, findUserByEmail, findUserById, findUserInOrg, listUsers, updateUser,
  createFile, getFile, getFileView, listFiles, updateFile, deleteFileCascade,
  createVersion, getVersion, lastVersionNo, listVersions, setAnalysisPending, setAnalysisFailed, setAnalysisDone,
  replaceAnalysis, getSheets, getFormulas,
  createNote, getNoteView, listNotes, getNoteRaw, updateNote, deleteNote, countOpenNotes,
  putBlob, getBlob, deleteBlob, deleteBlobsByPrefix,
  dashboardFiles, functionRows, uploadTimes, recentVersionActivity, recentNoteActivity, attentionCount,
};

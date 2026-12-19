// Tables (Postgres aur SQLite dono mein chalne wali saadi SQL).
// IDs text (UUID), waqt ISO text, true/false 0/1, list/object JSON text.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'staff',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_org ON users(org_id)`,
  `CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    owner_id TEXT NOT NULL REFERENCES users(id),
    frequency TEXT NOT NULL DEFAULT 'none',
    custom_days INTEGER,
    next_due_at TEXT,
    last_updated_at TEXT,
    status TEXT NOT NULL DEFAULT 'ok',
    recipients TEXT NOT NULL DEFAULT '[]',
    current_version_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_files_org ON files(org_id)`,
  `CREATE INDEX IF NOT EXISTS idx_files_due ON files(next_due_at)`,
  `CREATE TABLE IF NOT EXISTS file_versions (
    id TEXT PRIMARY KEY,
    file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    org_id TEXT NOT NULL,
    version_no INTEGER NOT NULL,
    storage_path TEXT NOT NULL,
    original_name TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    hash TEXT NOT NULL,
    uploaded_by TEXT NOT NULL,
    uploaded_at TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    analysis_status TEXT NOT NULL DEFAULT 'pending',
    analysis_error TEXT NOT NULL DEFAULT '',
    analysis_warnings TEXT NOT NULL DEFAULT '[]',
    sheet_count INTEGER NOT NULL DEFAULT 0,
    table_count INTEGER NOT NULL DEFAULT 0,
    formula_count INTEGER NOT NULL DEFAULT 0,
    formula_group_count INTEGER NOT NULL DEFAULT 0,
    external_link_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (file_id, version_no)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_versions_org ON file_versions(org_id)`,
  `CREATE TABLE IF NOT EXISTS sheets (
    id TEXT PRIMARY KEY,
    version_id TEXT NOT NULL REFERENCES file_versions(id) ON DELETE CASCADE,
    file_id TEXT NOT NULL,
    org_id TEXT NOT NULL,
    name TEXT NOT NULL,
    sheet_index INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    used_range TEXT,
    formula_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sheets_version ON sheets(version_id)`,
  `CREATE TABLE IF NOT EXISTS formulas (
    id TEXT PRIMARY KEY,
    version_id TEXT NOT NULL REFERENCES file_versions(id) ON DELETE CASCADE,
    file_id TEXT NOT NULL,
    org_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    sheet_name TEXT NOT NULL,
    column_letter TEXT NOT NULL,
    cells_covered TEXT NOT NULL,
    cell_count INTEGER NOT NULL,
    formula_example TEXT NOT NULL,
    functions_used TEXT NOT NULL DEFAULT '[]',
    refs TEXT NOT NULL DEFAULT '[]',
    explanation TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_formulas_version ON formulas(version_id)`,
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    sheet_name TEXT NOT NULL DEFAULT '',
    cell TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'note',
    text TEXT NOT NULL,
    author_id TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    resolved_by TEXT,
    resolved_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notes_file ON notes(file_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notes_org ON notes(org_id)`,
  `CREATE TABLE IF NOT EXISTS file_blobs (
    blob_key TEXT PRIMARY KEY,
    data BYTEA NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

async function ensureSchema(query) {
  for (const sql of STATEMENTS) {
    await query(sql, []);
  }
}

module.exports = { STATEMENTS, ensureSchema };

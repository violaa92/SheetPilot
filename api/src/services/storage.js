const fs = require('fs/promises');
const path = require('path');

// Public folder se bahar: api/uploads
const ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'));

// Rasta ROOT ke andar hi rahe (path traversal se bachao)
function safeAbs(rel) {
  const abs = path.resolve(ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error('Invalid storage path');
  return abs;
}

async function save(buffer, orgId, fileId, versionNo) {
  const rel = path.join(String(orgId), String(fileId), `v${versionNo}.xlsx`);
  const abs = safeAbs(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buffer);
  return rel;
}

async function removeFileDir(orgId, fileId) {
  await fs.rm(safeAbs(path.join(String(orgId), String(fileId))), { recursive: true, force: true });
}

async function removeVersion(rel) {
  await fs.rm(safeAbs(rel), { force: true });
}

module.exports = { save, removeFileDir, removeVersion };
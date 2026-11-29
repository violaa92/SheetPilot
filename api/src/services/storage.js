const fs = require('fs/promises');
const pathModule = require('path');

// Public folder se bahar: api/uploads
const ROOT = pathModule.resolve(process.env.UPLOAD_DIR || pathModule.join(__dirname, '../../uploads'));

// Rasta ROOT ke andar hi rahe (path traversal se bachao)
function safeAbs(rel) {
  const abs = pathModule.resolve(ROOT, rel);
  if (!abs.startsWith(ROOT + pathModule.sep)) throw new Error('Invalid storage path');
  return abs;
}

async function save(buffer, orgId, fileId, versionNo, originalName = '') {
  const ext = pathModule.extname(originalName).toLowerCase();
  const safeExt = ['.xlsx', '.xlsm', '.xls', '.csv'].includes(ext) ? ext : '.xlsx';
  const rel = pathModule.join(String(orgId), String(fileId), `v${versionNo}${safeExt}`);
  const abs = safeAbs(rel);
  await fs.mkdir(pathModule.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buffer);
  return rel;
}

async function removeFileDir(orgId, fileId) {
  await fs.rm(safeAbs(pathModule.join(String(orgId), String(fileId))), { recursive: true, force: true });
}

async function removeVersion(rel) {
  await fs.rm(safeAbs(rel), { force: true });
}

module.exports = { save, removeFileDir, removeVersion };
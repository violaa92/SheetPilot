const repo = require('../data/repo');

// Excel files database (Neon) mein rakhi jati hain, taake Vercel jaisi jagah (jahan disk nahi hota) par bhi bachi rahen.
const normalize = (key) => String(key).replace(/\\/g, '/');

// Key: orgId/fileId/v<no>.xlsx
async function save(buffer, orgId, fileId, versionNo) {
  const key = `${orgId}/${fileId}/v${versionNo}.xlsx`;
  await repo.putBlob(key, buffer);
  return key;
}

async function read(key) {
  const buf = await repo.getBlob(normalize(key));
  if (!buf) throw new Error('File data not found');
  return buf;
}

const removeFileDir = (orgId, fileId) => repo.deleteBlobsByPrefix(`${orgId}/${fileId}/`);
const removeVersion = (key) => repo.deleteBlob(normalize(key));

module.exports = { save, read, removeFileDir, removeVersion };

const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');

// Files MongoDB (GridFS) mein rakhi jati hain, taake free hosting (jahan disk mita di jati hai) par bhi bachi rahen.
// Purani local files (api/uploads) ko bhi parh sakta hai, taake development data na toote.
const DISK_ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'));
const BUCKET = 'xlsx_files';

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET });
}

const normalize = (key) => String(key).replace(/\\/g, '/');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function diskPath(key) {
  const abs = path.resolve(DISK_ROOT, normalize(key));
  if (!abs.startsWith(DISK_ROOT + path.sep)) throw new Error('Invalid storage path');
  return abs;
}

// Key: orgId/fileId/v<no>.xlsx
async function save(buffer, orgId, fileId, versionNo) {
  const key = `${orgId}/${fileId}/v${versionNo}.xlsx`;
  await new Promise((resolve, reject) => {
    const up = bucket().openUploadStream(key);
    up.on('error', reject);
    up.on('finish', resolve);
    up.end(buffer);
  });
  return key;
}

async function read(key) {
  const name = normalize(key);
  const found = await bucket().find({ filename: name }).sort({ uploadDate: -1 }).limit(1).toArray();
  if (found.length) {
    const chunks = [];
    for await (const chunk of bucket().openDownloadStream(found[0]._id)) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
  return fs.readFile(diskPath(name)); // purani local file
}

async function removeByFilter(filter) {
  const b = bucket();
  const docs = await b.find(filter).toArray();
  for (const d of docs) await b.delete(d._id);
}

async function removeFileDir(orgId, fileId) {
  const prefix = `${orgId}/${fileId}/`;
  await removeByFilter({ filename: { $regex: '^' + escapeRegex(prefix) } });
  await fs.rm(diskPath(prefix), { recursive: true, force: true }).catch(() => {});
}

async function removeVersion(key) {
  const name = normalize(key);
  await removeByFilter({ filename: name });
  await fs.rm(diskPath(name), { force: true }).catch(() => {});
}

module.exports = { save, read, removeFileDir, removeVersion };

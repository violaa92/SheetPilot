const multer = require('multer');

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
}).single('file');

// Multer ke errors ko saaf JSON jawab mein badalta hai
function handleUpload(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File is too large (max 25 MB)' });
    }
    return res.status(400).json({ error: 'Upload failed: ' + err.message });
  });
}

const SUPPORTED_EXTENSIONS = ['.xlsx', '.xlsm', '.xls', '.csv'];

function validateWorkbook(file) {
  if (!file) return 'No file uploaded';
  const name = file.originalname.toLowerCase();
  const ext = SUPPORTED_EXTENSIONS.find((supported) => name.endsWith(supported));
  if (!ext) return 'Only .xlsx, .xlsm, .xls, and .csv files are allowed';

  const b = file.buffer;
  if (ext === '.csv') {
    if (!b.length) return 'File is empty';
    return null;
  }
  if (ext === '.xls') {
    if (b.length < 8 || b.toString('binary', 0, 8) !== '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') {
      return 'File is not a valid .xls workbook';
    }
    return null;
  }
  const isZip = b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
  if (!isZip) return `File is not a valid ${ext} workbook`;
  return null;
}

module.exports = { handleUpload, validateWorkbook };
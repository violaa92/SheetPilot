const multer = require('multer');

// Apne computer par 25 MB. Vercel par body ki hadd chhoti hai, isliye wahan MAX_UPLOAD_MB=4 rakhein.
const MAX_MB = Number(process.env.MAX_UPLOAD_MB) || 25;
const MAX_BYTES = MAX_MB * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
}).single('file');

// Multer ke errors ko saaf JSON jawab mein badalta hai
function handleUpload(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `File is too large (max ${MAX_MB} MB)` });
    }
    return res.status(400).json({ error: 'Upload failed: ' + err.message });
  });
}

// .xlsx check: extension AUR zip ke pehle 4 bytes (PK 03 04)
function validateXlsx(file) {
  if (!file) return 'No file uploaded';
  if (!file.originalname.toLowerCase().endsWith('.xlsx')) return 'Only .xlsx files are allowed';
  const b = file.buffer;
  const isZip = b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
  if (!isZip) return 'File is not a valid .xlsx file';
  return null;
}

module.exports = { handleUpload, validateXlsx };

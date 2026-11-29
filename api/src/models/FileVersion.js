// const mongoose = require('mongoose');

// const fileVersionSchema = new mongoose.Schema(
//   {
//     fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true, index: true },
//     orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
//     versionNo: { type: Number, required: true },
//     storagePath: { type: String, required: true },
//     originalName: { type: String, required: true },
//     sizeBytes: { type: Number, required: true },
//     hash: { type: String, required: true }, // SHA-256
//     uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
//     uploadedAt: { type: Date, default: Date.now },
//     note: { type: String, default: '' },
//     analysisStatus: { type: String, enum: ['pending', 'done', 'failed'], default: 'pending' },
//     summary: {
//       sheetCount: { type: Number, default: 0 },
//       tableCount: { type: Number, default: 0 },
//       formulaCount: { type: Number, default: 0 },
//       externalLinkCount: { type: Number, default: 0 },
//     },
//   },
//   { timestamps: true }
// );

// // Ek file ke andar versionNo dobara nahi aa sakta
// fileVersionSchema.index({ fileId: 1, versionNo: 1 }, { unique: true });

// // Server ka andar ka rasta (storagePath) kabhi bahar nahi jayega
// fileVersionSchema.set('toJSON', {
//   transform: (doc, ret) => {
//     delete ret.storagePath;
//     delete ret.__v;
//     return ret;
//   },
// });

// module.exports = mongoose.model('FileVersion', fileVersionSchema);









const mongoose = require('mongoose');

const fileVersionSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true, index: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    versionNo: { type: Number, required: true },
    storagePath: { type: String, required: true },
    originalName: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    hash: { type: String, required: true }, // SHA-256
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, default: Date.now },
    note: { type: String, default: '' },
    analysisStatus: { type: String, enum: ['pending', 'done', 'failed'], default: 'pending' },
    analysisError: { type: String, default: '' },
    analysisWarnings: { type: [String], default: [] },
    summary: {
      sheetCount: { type: Number, default: 0 },
      tableCount: { type: Number, default: 0 },
      formulaCount: { type: Number, default: 0 },
      formulaGroupCount: { type: Number, default: 0 },
      externalLinkCount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// Ek file ke andar versionNo dobara nahi aa sakta
fileVersionSchema.index({ fileId: 1, versionNo: 1 }, { unique: true });

// Server ka andar ka rasta (storagePath) kabhi bahar nahi jayega
fileVersionSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.storagePath;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('FileVersion', fileVersionSchema);
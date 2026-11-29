const mongoose = require('mongoose');

const sheetSchema = new mongoose.Schema(
  {
    versionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FileVersion', required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    index: { type: Number, required: true },
    hidden: { type: Boolean, default: false },
    usedRange: { type: String, default: null },
    formulaCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sheet', sheetSchema);
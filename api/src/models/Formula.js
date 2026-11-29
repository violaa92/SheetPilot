const mongoose = require('mongoose');

const referenceSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['internal', 'external'], required: true },
    file: { type: String, default: null },
    sheet: { type: String, default: null },
    range: { type: String, default: null },
  },
  { _id: false }
);

// Ek "formula group": ek column ki wo cells jin mein formula ek jaisa hai
const formulaSchema = new mongoose.Schema(
  {
    versionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FileVersion', required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    sheetName: { type: String, required: true },
    columnLetter: { type: String, required: true },
    cellsCovered: { type: String, required: true },
    cellCount: { type: Number, required: true },
    formulaExample: { type: String, required: true },
    functionsUsed: { type: [String], default: [] },
    references: { type: [referenceSchema], default: [] },
    explanation: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Formula', formulaSchema);
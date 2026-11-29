const mongoose = require('mongoose');

// File (ya us ke kisi cell) par review note: note, issue ya sawal.
// Notes file ke saath rehte hain, naye version aane par bhi bache rehte hain.
const noteSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true, index: true },
    sheetName: { type: String, default: '' },
    cell: { type: String, default: '' }, // jaise "D2". Khali = poori file/sheet par note
    kind: { type: String, enum: ['note', 'issue', 'question'], default: 'note' },
    text: { type: String, required: true, maxlength: 2000 },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resolved: { type: Boolean, default: false },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

noteSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Note', noteSchema);

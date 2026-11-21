const mongoose = require('mongoose');

const recipientSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
  },
  { _id: false }
);

// Ek tracked Excel file (metadata). Asli .xlsx FileVersion mein hoti hai.
const fileSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, default: '' },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'custom', 'none'],
      default: 'none',
    },
    customDays: { type: Number },
    nextDueAt: { type: Date, index: true },
    lastUpdatedAt: { type: Date },
    status: { type: String, enum: ['ok', 'due_soon', 'overdue', 'stale'], default: 'ok' },
    recipients: { type: [recipientSchema], default: [] },
    currentVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FileVersion' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('File', fileSchema);
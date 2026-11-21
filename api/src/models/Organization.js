const mongoose = require('mongoose');

// Har company/team ek organization hai. Saara data isi ke andar alag rehta hai.
const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    plan: { type: String, default: 'free' },
    smtpSettings: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);
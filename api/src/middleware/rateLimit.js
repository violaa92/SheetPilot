const rateLimit = require('express-rate-limit');

// Login/register par 15 minute mein sirf 20 koshishein (password guess rokne ke liye)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' },
});

module.exports = { authLimiter };
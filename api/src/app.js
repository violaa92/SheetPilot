const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN, credentials: true }));
app.use(morgan('dev'));
app.use(express.json());

// Health check: API, database aur analyzer chal rahe hain ya nahi
app.get('/health', async (req, res) => {
  const mongo = mongoose.connection.readyState === 1 ? 'up' : 'down';

  let analyzer = 'down';
  try {
    const r = await fetch(`${process.env.ANALYZER_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (r.ok) analyzer = 'up';
  } catch (err) {
    // analyzer band hai, "down" hi rahega
  }

  const ok = mongo === 'up' && analyzer === 'up';
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    mongo,
    analyzer,
  });
});

module.exports = app;
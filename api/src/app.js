const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./db');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const fileRoutes = require('./routes/files');
const analysisRoutes = require('./routes/analysis');
const workbookRoutes = require('./routes/workbook');
const assistantRoutes = require('./routes/assistant');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

// Vercel (serverless) par har request par naya process ho sakta hai, isliye database ka connection
// pehli request par banta hai aur dobara istemal hota hai. Apne computer par server.js ye karta hai.
let dbReady = null;
if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      dbReady = dbReady || connectDB();
      await dbReady;
      next();
    } catch (err) {
      dbReady = null;
      console.error('MongoDB connection failed:', err.message);
      res.status(503).json({ error: 'Database is not reachable' });
    }
  });
}

// Render jaise hosting ke peeche chalne ke liye (rate limit sahi IP dekhe)
app.set('trust proxy', 1);

app.use(helmet());

// WEB_ORIGIN: ek ya kai website addresses (comma se alag). WEB_ORIGIN_REGEX: preview sites ke liye (optional)
const allowedOrigins = (process.env.WEB_ORIGIN || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);
const originRegex = process.env.WEB_ORIGIN_REGEX ? new RegExp(process.env.WEB_ORIGIN_REGEX) : null;
app.use(
  cors({
    credentials: true,
    origin: (origin, cb) => {
      const ok = !origin || allowedOrigins.includes(origin) || (originRegex && originRegex.test(origin));
      cb(null, Boolean(ok));
    },
  })
);
app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());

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
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', mongo, analyzer });
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/files', fileRoutes);
app.use('/files', analysisRoutes);
app.use('/files', workbookRoutes);
app.use('/files', assistantRoutes);
app.use('/dashboard', dashboardRoutes);

// 404 aur central error handler
app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

module.exports = app;

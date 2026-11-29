const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const fileRoutes = require('./routes/files');
const analysisRoutes = require('./routes/analysis');
const workbookRoutes = require('./routes/workbook');
const assistantRoutes = require('./routes/assistant');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN, credentials: true }));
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

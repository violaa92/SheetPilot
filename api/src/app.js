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

// Health check: API aur database chal rahe hain ya nahi
app.get('/health', (req, res) => {
  const mongo = mongoose.connection.readyState === 1 ? 'up' : 'down';
  res.json({ status: mongo === 'up' ? 'ok' : 'degraded', mongo });
});

module.exports = app;
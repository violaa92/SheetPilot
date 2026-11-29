const app = require('./app');
const mongoose = require('mongoose');

const port = Number(process.env.PORT || 4000);
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/sheetpilot';

async function start() {
  await mongoose.connect(mongoUri);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SheetPilot API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start API:', err.message);
  process.exit(1);
});

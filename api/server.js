require('dotenv').config();
const app = require('./src/app');
const { query } = require('./src/data/client');

if (process.env.VERCEL) {
  // Vercel (serverless): sirf app export hoti hai
  module.exports = app;
} else {
  // Apne computer par: pehle database check, phir server
  const port = process.env.PORT || 4000;
  query('SELECT 1')
    .then(() => {
      app.listen(port, () => console.log(`API running on http://localhost:${port}`));
    })
    .catch((err) => {
      console.error('Database connection failed:', err.message);
      process.exit(1);
    });
}

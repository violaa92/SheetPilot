require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/db');

if (process.env.VERCEL) {
  // Vercel (serverless): sirf app export hoti hai. Database pehli request par judta hai (src/app.js mein).
  module.exports = app;
} else {
  // Apne computer par: pehle database, phir server
  const port = process.env.PORT || 4000;
  connectDB()
    .then(() => {
      app.listen(port, () => console.log(`API running on http://localhost:${port}`));
    })
    .catch((err) => {
      console.error('MongoDB connection failed:', err.message);
      process.exit(1);
    });
}

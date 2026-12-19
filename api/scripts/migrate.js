// Neon mein tables banata hai (dobara chalane se kuch nahi bigarta).
require('dotenv').config();
const { query } = require('../src/data/client');
const { ensureSchema, STATEMENTS } = require('../src/data/schema');

(async () => {
  await ensureSchema(query);
  const tables = STATEMENTS.filter((s) => s.startsWith('CREATE TABLE')).length;
  console.log(`Database ready: ${tables} tables checked.`);
  process.exit(0);
})().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});

// Neon (Postgres) se baat karne ka ek hi darwaza: query(sql, params) -> rows
// SQL mein $1, $2 ... istemal hota hai.
let driver = null; // sirf test ke liye badla ja sakta hai
let pool = null;

function getPool() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: url,
    // Serverless (Vercel) par har function se sirf 1 connection kholte hain
    max: Number(process.env.DB_POOL_MAX) || 1,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  });
  pool.on('error', (err) => console.error('Database pool error:', err.message));
  return pool;
}

async function query(text, params = []) {
  if (driver) return driver(text, params);
  const result = await getPool().query(text, params);
  return result.rows;
}

function useDriver(fn) {
  driver = fn;
}

module.exports = { query, useDriver };

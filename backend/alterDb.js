require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    console.log('Adding pack_size column to inv_product...');
    await pool.query(`
      ALTER TABLE inv_product 
      ADD COLUMN IF NOT EXISTS pack_size NUMERIC(20,6) NOT NULL DEFAULT 1;
    `);
    console.log('Successfully added pack_size column.');
  } catch (err) {
    console.error('Error altering table:', err);
  } finally {
    pool.end();
  }
}

run();

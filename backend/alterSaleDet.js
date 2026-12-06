require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    console.log('Adding discount column to inv_sale_det...');
    await pool.query(`
      ALTER TABLE inv_sale_det 
      ADD COLUMN IF NOT EXISTS discount NUMERIC(20,6) NOT NULL DEFAULT 0;
    `);
    console.log('Successfully added discount column.');
  } catch (err) {
    console.error('Error altering table:', err);
  } finally {
    pool.end();
  }
}

run();

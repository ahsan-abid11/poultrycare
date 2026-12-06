require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    console.log('Adding delivery fields to inv_sale_mst...');
    await pool.query(`
      ALTER TABLE inv_sale_mst 
      ADD COLUMN IF NOT EXISTS delivery_charges NUMERIC(20,6) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS delivery_type VARCHAR(50);
    `);
    console.log('Successfully added delivery columns.');
  } catch (err) {
    console.error('Error altering table:', err);
  } finally {
    pool.end();
  }
}

run();

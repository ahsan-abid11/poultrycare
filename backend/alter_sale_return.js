require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    await pool.query('BEGIN');

    await pool.query(`
      ALTER TABLE inv_sale_return_mst 
      ADD COLUMN IF NOT EXISTS sale_id BIGINT REFERENCES inv_sale_mst(sale_id);
    `);

    await pool.query('COMMIT');
    console.log('Added sale_id to inv_sale_return_mst');
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Error:', err);
  } finally {
    pool.end();
  }
}

run();

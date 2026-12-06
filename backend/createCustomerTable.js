require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    console.log('Creating inv_customer table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inv_customer (
        customer_id SERIAL PRIMARY KEY,
        customer_code VARCHAR(50),
        customer_name VARCHAR(150) NOT NULL,
        phone VARCHAR(50),
        address VARCHAR(250),
        active VARCHAR(1) DEFAULT 'Y'
      );
    `);
    console.log('Successfully created inv_customer table.');
  } catch (err) {
    console.error('Error creating table:', err);
  } finally {
    pool.end();
  }
}

run();

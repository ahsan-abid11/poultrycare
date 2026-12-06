require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    const { rows } = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `);
    console.log(rows.map(r => r.table_name).join('\n'));
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

run();

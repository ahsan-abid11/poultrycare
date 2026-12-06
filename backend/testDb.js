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
      ORDER BY table_name;
    `);
    console.log(rows.map(r => r.table_name));
    
    // Also check inv_stock schema if it exists
    const stockExists = rows.some(r => r.table_name === 'inv_stock');
    if (stockExists) {
      const cols = await pool.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'inv_stock';
      `);
      console.log('inv_stock columns:', cols.rows);
    } else {
      console.log('inv_stock table DOES NOT exist.');
    }
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

run();

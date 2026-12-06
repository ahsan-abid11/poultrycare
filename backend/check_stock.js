require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    const { rows } = await pool.query(`
      SELECT p.product_name, p.pack_size, s.stock_qty
      FROM inv_stock s
      JOIN inv_product p ON s.product_id = p.product_id
    `);
    console.table(rows);
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}

run();

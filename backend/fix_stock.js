require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    await pool.query('BEGIN');
    
    // Fix pack size
    await pool.query("UPDATE inv_product SET pack_size = 1000 WHERE product_name = 'SYMANS ELECTROLYTEES'");
    
    // Fix stock
    await pool.query(`
      UPDATE inv_stock 
      SET stock_qty = stock_qty * 1000 
      WHERE product_id IN (SELECT product_id FROM inv_product WHERE product_name = 'SYMANS ELECTROLYTEES')
    `);

    // Fix ledger
    await pool.query(`
      UPDATE inv_stock_ledger 
      SET qty_in = qty_in * 1000, balance_qty = balance_qty * 1000 
      WHERE product_id IN (SELECT product_id FROM inv_product WHERE product_name = 'SYMANS ELECTROLYTEES')
    `);

    await pool.query('COMMIT');
    console.log('Fixed stock and pack sizes!');
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error(err);
  } finally {
    pool.end();
  }
}

run();

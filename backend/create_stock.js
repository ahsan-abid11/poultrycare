require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function createTable() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inv_stock (
          product_id BIGINT NOT NULL,
          stock_qty NUMERIC(20,6) NOT NULL DEFAULT 0,
          CONSTRAINT pk_inv_stock PRIMARY KEY (product_id),
          CONSTRAINT fk_inv_stock_product FOREIGN KEY (product_id) REFERENCES inv_product(product_id),
          CONSTRAINT ck_inv_stock_qty CHECK (stock_qty >= 0)
      );
    `);
    console.log("Table inv_stock created successfully.");
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

createTable();

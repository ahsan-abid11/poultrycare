require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    await pool.query('BEGIN');

    console.log('Creating inv_sale_return_mst...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inv_sale_return_mst (
          return_id        BIGINT GENERATED ALWAYS AS IDENTITY,
          return_no        VARCHAR(30) NOT NULL,
          return_date      DATE NOT NULL DEFAULT CURRENT_DATE,
          customer_name  VARCHAR(150),
          remarks        VARCHAR(250),
          posted         CHAR(1) NOT NULL DEFAULT 'N',
          posted_date    TIMESTAMP,
          CONSTRAINT pk_inv_sale_return_mst PRIMARY KEY (return_id),
          CONSTRAINT uk_inv_sale_return_no UNIQUE (return_no),
          CONSTRAINT ck_inv_sale_return_posted CHECK (posted IN ('Y', 'N'))
      );
    `);

    console.log('Creating inv_sale_return_det...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inv_sale_return_det (
          return_det_id   BIGINT GENERATED ALWAYS AS IDENTITY,
          return_id       BIGINT NOT NULL,
          product_id    BIGINT NOT NULL,
          qty           NUMERIC(20,6) NOT NULL,
          unit_price    NUMERIC(18,2) NOT NULL,
          amount        NUMERIC(20,2) GENERATED ALWAYS AS (qty * unit_price) STORED,
          CONSTRAINT pk_inv_sale_return_det PRIMARY KEY (return_det_id),
          CONSTRAINT fk_inv_sale_return_det_mst FOREIGN KEY (return_id) REFERENCES inv_sale_return_mst(return_id),
          CONSTRAINT fk_inv_sale_return_det_product FOREIGN KEY (product_id) REFERENCES inv_product(product_id),
          CONSTRAINT ck_inv_sale_return_det_qty CHECK (qty > 0),
          CONSTRAINT ck_inv_sale_return_det_price CHECK (unit_price >= 0)
      );
    `);

    console.log('Updating inv_stock_ledger constraints...');
    await pool.query(`
      ALTER TABLE inv_stock_ledger DROP CONSTRAINT IF EXISTS ck_inv_ledger_type;
    `);
    
    await pool.query(`
      ALTER TABLE inv_stock_ledger ADD CONSTRAINT ck_inv_ledger_type
      CHECK (
          trans_type IN (
              'GRN',
              'SALE',
              'SALE_RETURN',
              'REPACK_IN',
              'REPACK_OUT',
              'ADJUSTMENT'
          )
      );
    `);

    await pool.query('COMMIT');
    console.log('Database updated successfully for Sale Return!');
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Error:', err);
  } finally {
    pool.end();
  }
}

run();

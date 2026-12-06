require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log('1. Adding received_amount column to inv_sale_mst...');
    await client.query(`
      ALTER TABLE inv_sale_mst 
      ADD COLUMN IF NOT EXISTS received_amount NUMERIC(20,6) NOT NULL DEFAULT 0;
    `);

    console.log('2. Creating inv_customer_ledger table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS inv_customer_ledger (
        ledger_id BIGSERIAL PRIMARY KEY,
        trans_date TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        customer_name VARCHAR(255) NOT NULL,
        trans_type VARCHAR(50) NOT NULL,
        ref_no VARCHAR(100),
        ref_id BIGINT,
        debit NUMERIC(20,6) NOT NULL DEFAULT 0,
        credit NUMERIC(20,6) NOT NULL DEFAULT 0,
        balance NUMERIC(20,6) NOT NULL DEFAULT 0,
        remarks TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_cust_ledger_name ON inv_customer_ledger(customer_name);
      CREATE INDEX IF NOT EXISTS idx_cust_ledger_date ON inv_customer_ledger(trans_date);
    `);

    console.log('3. Syncing existing posted sales into inv_customer_ledger if empty...');
    const countRes = await client.query('SELECT COUNT(*) FROM inv_customer_ledger');
    if (parseInt(countRes.rows[0].count) === 0) {
      // Find all posted sales
      const salesRes = await client.query(`
        SELECT m.sale_id, m.sale_no, m.sale_date, m.customer_name, m.delivery_charges, m.received_amount,
          COALESCE(SUM(d.amount), 0) + COALESCE(m.delivery_charges, 0) as total_amount
        FROM inv_sale_mst m
        LEFT JOIN inv_sale_det d ON m.sale_id = d.sale_id
        WHERE m.posted = 'Y' AND m.customer_name IS NOT NULL AND TRIM(m.customer_name) != ''
        GROUP BY m.sale_id, m.sale_no, m.sale_date, m.customer_name, m.delivery_charges, m.received_amount
        ORDER BY m.sale_date ASC, m.sale_id ASC
      `);

      for (const s of salesRes.rows) {
        const debit = parseFloat(s.total_amount) || 0;
        const credit = parseFloat(s.received_amount) || 0;
        // Insert sale debit
        await client.query(`
          INSERT INTO inv_customer_ledger (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
          VALUES ($1, $2, 'SALE', $3, $4, $5, 0, $6)
        `, [s.sale_date || new Date(), s.customer_name, s.sale_no, s.sale_id, debit, `Sale Invoice: ${s.sale_no}`]);

        // If received amount > 0, insert payment credit
        if (credit > 0) {
          await client.query(`
            INSERT INTO inv_customer_ledger (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
            VALUES ($1, $2, 'PAYMENT', $3, $4, 0, $5, $6)
          `, [s.sale_date || new Date(), s.customer_name, s.sale_no, s.sale_id, credit, `Payment received against ${s.sale_no}`]);
        }
      }

      // Also sync posted returns
      const returnsRes = await client.query(`
        SELECT m.return_id, m.return_no, m.return_date, m.customer_name,
          COALESCE(SUM(d.amount), 0) as total_amount
        FROM inv_sale_return_mst m
        LEFT JOIN inv_sale_return_det d ON m.return_id = d.return_id
        WHERE m.posted = 'Y' AND m.customer_name IS NOT NULL AND TRIM(m.customer_name) != ''
        GROUP BY m.return_id, m.return_no, m.return_date, m.customer_name
        ORDER BY m.return_date ASC, m.return_id ASC
      `);

      for (const r of returnsRes.rows) {
        const retAmount = parseFloat(r.total_amount) || 0;
        await client.query(`
          INSERT INTO inv_customer_ledger (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
          VALUES ($1, $2, 'RETURN', $3, $4, 0, $5, $6)
        `, [r.return_date || new Date(), r.customer_name, r.return_no, r.return_id, retAmount, `Sale Return: ${r.return_no}`]);
      }
      console.log('Successfully synced past sales and returns to customer ledger.');
    } else {
      console.log('inv_customer_ledger already contains entries, skipping initial backfill.');
    }

    await client.query('COMMIT');
    console.log('Customer ledger setup completed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error during setup:', err);
  } finally {
    client.release();
    pool.end();
  }
}

run();

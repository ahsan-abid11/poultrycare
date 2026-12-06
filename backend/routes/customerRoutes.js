const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT 
        c.*,
        COALESCE(SUM(l.debit - l.credit), 0)::numeric(20,2) AS outstanding_balance
      FROM inv_customer c
      LEFT JOIN inv_customer_ledger l ON LOWER(TRIM(l.customer_name)) = LOWER(TRIM(c.customer_name))
      GROUP BY c.customer_id, c.customer_code, c.customer_name, c.phone, c.address, c.active
      ORDER BY c.customer_name
    `);
    const formatted = rows.map(r => ({
      ...r,
      outstanding_balance: parseFloat(r.outstanding_balance) || 0
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { customer_name, phone, address, active } = req.body;
  try {
    const codeResult = await db.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(customer_code, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_code FROM inv_customer");
    const customer_code = codeResult.rows[0].next_code.toString();

    const { rows } = await db.query(
      'INSERT INTO inv_customer (customer_code, customer_name, phone, address, active) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [customer_code, customer_name, phone, address, active || 'Y']
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { customer_code, customer_name, phone, address, active } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE inv_customer SET customer_code = $1, customer_name = $2, phone = $3, address = $4, active = $5 WHERE customer_id = $6 RETURNING *',
      [customer_code, customer_name, phone, address, active, id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // Check if customer is used in sales
    const checkSales = await db.query('SELECT COUNT(*) FROM inv_sale WHERE customer_name = (SELECT customer_name FROM inv_customer WHERE customer_id = $1)', [id]);
    if (parseInt(checkSales.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete customer because it is used in sales' });
    }

    await db.query('DELETE FROM inv_customer WHERE customer_id = $1', [id]);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

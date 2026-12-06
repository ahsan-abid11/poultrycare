const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all Sale Returns (Master)
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT r.*, s.sale_no 
      FROM inv_sale_return_mst r
      LEFT JOIN inv_sale_mst s ON r.sale_id = s.sale_id
      ORDER BY r.return_id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single Sale Return with details
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const mstResult = await db.query(`
      SELECT r.*, s.sale_no 
      FROM inv_sale_return_mst r
      LEFT JOIN inv_sale_mst s ON r.sale_id = s.sale_id
      WHERE r.return_id = $1
    `, [id]);
    
    if (mstResult.rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const detResult = await db.query(`
      SELECT d.*, p.product_name 
      FROM inv_sale_return_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.return_id = $1
      ORDER BY d.return_det_id ASC
    `, [id]);

    const saleReturn = mstResult.rows[0];
    saleReturn.details = detResult.rows;

    res.json(saleReturn);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE a Sale Return
router.post('/', async (req, res) => {
  const { customer_name, remarks, details, sale_id } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(return_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_sale_return_mst");
    const return_no = 'RET-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    const mstRes = await client.query(
      'INSERT INTO inv_sale_return_mst (return_no, customer_name, remarks, sale_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [return_no, customer_name || null, remarks || null, sale_id || null]
    );
    const return_id = mstRes.rows[0].return_id;

    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_sale_return_det (return_id, product_id, qty, unit_price) VALUES ($1, $2, $3, $4)',
          [return_id, d.product_id, d.qty, d.unit_price]
        );
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ ...mstRes.rows[0], details });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// UPDATE a Sale Return
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { customer_name, remarks, details, sale_id } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const checkRes = await client.query('SELECT posted FROM inv_sale_return_mst WHERE return_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot edit a posted return');

    await client.query(
      'UPDATE inv_sale_return_mst SET customer_name = $1, remarks = $2, sale_id = $3 WHERE return_id = $4 RETURNING *',
      [customer_name || null, remarks || null, sale_id || null, id]
    );

    await client.query('DELETE FROM inv_sale_return_det WHERE return_id = $1', [id]);

    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_sale_return_det (return_id, product_id, qty, unit_price) VALUES ($1, $2, $3, $4)',
          [id, d.product_id, d.qty, d.unit_price]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ message: 'Updated successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// DELETE a Sale Return
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const checkRes = await client.query('SELECT posted FROM inv_sale_return_mst WHERE return_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot delete a posted return');

    await client.query('DELETE FROM inv_sale_return_det WHERE return_id = $1', [id]);
    await client.query('DELETE FROM inv_sale_return_mst WHERE return_id = $1', [id]);

    await client.query('COMMIT');
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// POST a Sale Return
router.post('/:id/post', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const mstRes = await client.query('SELECT * FROM inv_sale_return_mst WHERE return_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Not found');
    const mst = mstRes.rows[0];

    if (mst.posted === 'Y') throw new Error('Already posted');

    const detRes = await client.query(`
      SELECT d.*, p.product_name, p.pack_size 
      FROM inv_sale_return_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.return_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot post Sale Return without products');

    // PROCESS STOCK ADDITION
    for (const d of details) {
      const baseQty = parseFloat(d.qty) * parseFloat(d.pack_size);
      
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      let newBalance = 0;
      
      if (stockRes.rows.length > 0) {
        newBalance = parseFloat(stockRes.rows[0].stock_qty) + baseQty;
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, d.product_id]);
      } else {
        newBalance = baseQty;
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [d.product_id, newBalance]);
      }

      // Insert into inv_stock_ledger
      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.product_id, 
        'SALE_RETURN', 
        id, 
        baseQty, 
        0, 
        newBalance, 
        'Return No: ' + mst.return_no
      ]);
    }

    // Insert into inv_customer_ledger
    if (mst.customer_name && mst.customer_name.trim()) {
      let totalReturnAmount = 0;
      for (const d of details) {
        totalReturnAmount += (parseFloat(d.qty) * parseFloat(d.unit_price)) - (parseFloat(d.discount) || 0);
      }
      await client.query(`
        INSERT INTO inv_customer_ledger 
        (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
        VALUES ($1, $2, 'RETURN', $3, $4, 0, $5, $6)
      `, [mst.return_date || new Date(), mst.customer_name, mst.return_no, id, totalReturnAmount, 'Sale Return: ' + mst.return_no]);
    }

    // Mark as posted
    await client.query("UPDATE inv_sale_return_mst SET posted = 'Y', posted_date = CURRENT_TIMESTAMP WHERE return_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Posted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

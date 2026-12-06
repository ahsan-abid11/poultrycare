const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all GRNs (Master)
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT g.*, c.company_name 
      FROM inv_grn_mst g
      JOIN inv_company c ON g.company_id = c.company_id
      ORDER BY g.grn_id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single GRN with details
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const mstResult = await db.query(`
      SELECT g.*, c.company_name 
      FROM inv_grn_mst g
      JOIN inv_company c ON g.company_id = c.company_id
      WHERE g.grn_id = $1
    `, [id]);
    
    if (mstResult.rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const detResult = await db.query(`
      SELECT d.*, p.product_name, p.product_code 
      FROM inv_grn_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.grn_id = $1
      ORDER BY d.grn_det_id ASC
    `, [id]);

    const grn = mstResult.rows[0];
    grn.details = detResult.rows;

    res.json(grn);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE a GRN (Master + Details)
router.post('/', async (req, res) => {
  const { company_id, remarks, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    // Auto-generate grn_no
    const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(grn_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_grn_mst");
    const grn_no = 'GRN-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    // Insert master
    const mstRes = await client.query(
      'INSERT INTO inv_grn_mst (grn_no, company_id, remarks) VALUES ($1, $2, $3) RETURNING *',
      [grn_no, company_id, remarks || null]
    );
    const grn_id = mstRes.rows[0].grn_id;

    // Insert details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_grn_det (grn_id, product_id, qty, unit_price) VALUES ($1, $2, $3, $4)',
          [grn_id, d.product_id, d.qty, d.unit_price]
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

// UPDATE a GRN
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { company_id, remarks, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Check if posted
    const checkRes = await client.query('SELECT posted FROM inv_grn_mst WHERE grn_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot edit a posted GRN');

    // Update master
    const mstRes = await client.query(
      'UPDATE inv_grn_mst SET company_id = $1, remarks = $2 WHERE grn_id = $3 RETURNING *',
      [company_id, remarks || null, id]
    );

    // Delete old details
    await client.query('DELETE FROM inv_grn_det WHERE grn_id = $1', [id]);

    // Insert new details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_grn_det (grn_id, product_id, qty, unit_price) VALUES ($1, $2, $3, $4)',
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

// DELETE a GRN
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const checkRes = await client.query('SELECT posted FROM inv_grn_mst WHERE grn_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot delete a posted GRN');

    await client.query('DELETE FROM inv_grn_det WHERE grn_id = $1', [id]);
    await client.query('DELETE FROM inv_grn_mst WHERE grn_id = $1', [id]);

    await client.query('COMMIT');
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// POST a GRN
router.post('/:id/post', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const mstRes = await client.query('SELECT * FROM inv_grn_mst WHERE grn_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Not found');
    const mst = mstRes.rows[0];

    if (mst.posted === 'Y') throw new Error('Already posted');

    const detRes = await client.query(`
      SELECT d.*, p.pack_size 
      FROM inv_grn_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.grn_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot post GRN without products');

    for (const d of details) {
      const baseQty = parseFloat(d.qty) * parseFloat(d.pack_size);

      // 1. Update or Insert into inv_stock
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      let newBalance = 0;
      
      if (stockRes.rows.length > 0) {
        newBalance = parseFloat(stockRes.rows[0].stock_qty) + baseQty;
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, d.product_id]);
      } else {
        newBalance = baseQty;
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [d.product_id, newBalance]);
      }

      // 2. Insert into inv_stock_ledger
      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.product_id, 
        'GRN', 
        id, 
        baseQty, 
        0, 
        newBalance, 
        'GRN No: ' + mst.grn_no
      ]);
    }

    // 3. Mark as posted
    await client.query("UPDATE inv_grn_mst SET posted = 'Y', posted_date = CURRENT_TIMESTAMP WHERE grn_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Posted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// REVERSE a posted GRN
router.post('/:id/reverse', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const mstRes = await client.query('SELECT * FROM inv_grn_mst WHERE grn_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('GRN not found');
    const mst = mstRes.rows[0];

    if (mst.posted !== 'Y') throw new Error('Only posted GRNs can be reversed');

    const detRes = await client.query(`
      SELECT d.*, p.pack_size 
      FROM inv_grn_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.grn_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot reverse GRN without products');

    const isOpeningGrn = (mst.remarks || '').toLowerCase().includes('opening stock');

    for (const d of details) {
      const baseQty = parseFloat(d.qty) * (parseFloat(d.pack_size) || 1);

      // 1. Deduct stock from inv_stock
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      let currentStock = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].stock_qty) : 0;
      let newBalance = currentStock - baseQty;

      if (newBalance < -0.000001) {
        throw new Error(
          `Cannot reverse: not enough stock for this product (have ${currentStock}, need ${baseQty} in storage units). ` +
            'Sell/usage already reduced stock — reverse those first or use stock adjustment.'
        );
      }

      if (stockRes.rows.length > 0) {
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, d.product_id]);
      } else {
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [d.product_id, newBalance]);
      }

      // 2. Insert into inv_stock_ledger (ADJUSTMENT entry with qty_out)
      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.product_id,
        'ADJUSTMENT',
        id,
        0,
        baseQty,
        newBalance,
        'Reversal of GRN No: ' + mst.grn_no
      ]);

      if (isOpeningGrn) {
        await client.query(
          `UPDATE inv_product SET opening_qty = GREATEST(0, COALESCE(opening_qty, 0) - $1) WHERE product_id = $2`,
          [parseFloat(d.qty) || 0, d.product_id]
        );
      }
    }

    // 3. Mark as unposted (DRAFT)
    await client.query("UPDATE inv_grn_mst SET posted = 'N', posted_date = NULL WHERE grn_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'GRN reversed successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

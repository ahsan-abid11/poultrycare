const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all Sales (Master)
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT * FROM inv_sale_mst
      ORDER BY sale_id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET last price for customer and product
router.get('/last-price', async (req, res) => {
  const { customer_name, product_id } = req.query;
  try {
    if (!customer_name || !product_id) return res.json({ last_price: null });
    
    const { rows } = await db.query(`
      SELECT (d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) as unit_price 
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      WHERE m.customer_name = $1 
        AND d.product_id = $2
        AND m.posted = 'Y'
      ORDER BY m.sale_date DESC, m.sale_id DESC
      LIMIT 1
    `, [customer_name, product_id]);

    if (rows.length > 0) {
      res.json({ last_price: rows[0].unit_price });
    } else {
      res.json({ last_price: null });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single Sale with details
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const mstResult = await db.query(`
      SELECT * FROM inv_sale_mst
      WHERE sale_id = $1
    `, [id]);
    
    if (mstResult.rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const detResult = await db.query(`
      SELECT d.*, p.product_name, p.product_code,
        (SELECT (d2.unit_price - (COALESCE(d2.discount, 0) / NULLIF(d2.qty, 0))) 
         FROM inv_sale_det d2 
         JOIN inv_sale_mst m2 ON d2.sale_id = m2.sale_id
         WHERE m2.customer_name = (SELECT customer_name FROM inv_sale_mst WHERE sale_id = $1)
           AND d2.product_id = d.product_id
           AND m2.posted = 'Y'
           AND m2.sale_id < $1
         ORDER BY m2.sale_date DESC, m2.sale_id DESC
         LIMIT 1) as last_price
      FROM inv_sale_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.sale_id = $1
      ORDER BY d.sale_det_id ASC
    `, [id]);

    const sale = mstResult.rows[0];
    sale.details = detResult.rows;

    res.json(sale);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE a Sale (Master + Details)
router.post('/', async (req, res) => {
  const { customer_name, remarks, delivery_charges, delivery_type, received_amount, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    // Auto-generate sale_no
    const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(sale_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_sale_mst");
    const sale_no = 'SAL-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    // Insert master
    const mstRes = await client.query(
      'INSERT INTO inv_sale_mst (sale_no, customer_name, remarks, delivery_charges, delivery_type, received_amount) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [sale_no, customer_name || null, remarks || null, delivery_charges || 0, delivery_type || null, received_amount || 0]
    );
    const sale_id = mstRes.rows[0].sale_id;

    // Insert details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_sale_det (sale_id, product_id, qty, unit_price, discount) VALUES ($1, $2, $3, $4, $5)',
          [sale_id, d.product_id, d.qty, d.unit_price, d.discount || 0]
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

// UPDATE a Sale
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { customer_name, remarks, delivery_charges, delivery_type, received_amount, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Check if posted
    const checkRes = await client.query('SELECT posted FROM inv_sale_mst WHERE sale_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot edit a posted Sale');

    // Update master
    const mstRes = await client.query(
      'UPDATE inv_sale_mst SET customer_name = $1, remarks = $2, delivery_charges = $4, delivery_type = $5, received_amount = $6 WHERE sale_id = $3 RETURNING *',
      [customer_name || null, remarks || null, id, delivery_charges || 0, delivery_type || null, received_amount || 0]
    );

    // Delete old details
    await client.query('DELETE FROM inv_sale_det WHERE sale_id = $1', [id]);

    // Insert new details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.product_id || !d.qty || !d.unit_price) continue;
        await client.query(
          'INSERT INTO inv_sale_det (sale_id, product_id, qty, unit_price, discount) VALUES ($1, $2, $3, $4, $5)',
          [id, d.product_id, d.qty, d.unit_price, d.discount || 0]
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

// DELETE a Sale
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const checkRes = await client.query('SELECT posted FROM inv_sale_mst WHERE sale_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot delete a posted Sale');

    await client.query('DELETE FROM inv_sale_det WHERE sale_id = $1', [id]);
    await client.query('DELETE FROM inv_sale_mst WHERE sale_id = $1', [id]);

    await client.query('COMMIT');
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// POST a Sale
router.post('/:id/post', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const mstRes = await client.query('SELECT * FROM inv_sale_mst WHERE sale_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Not found');
    const mst = mstRes.rows[0];

    if (mst.posted === 'Y') throw new Error('Already posted');

    const detRes = await client.query(`
      SELECT d.*, p.product_name, p.pack_size 
      FROM inv_sale_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.sale_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot post Sale without products');

    // PRE-CHECK STOCK for all items
    for (const d of details) {
      const baseQty = parseFloat(d.qty) * parseFloat(d.pack_size);
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      const currentStock = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].stock_qty) : 0;
      
      if (currentStock < baseQty) {
        throw new Error(`Insufficient stock for ${d.product_name}. Available: ${currentStock}, Required: ${baseQty}`);
      }
    }

    // PROCESS STOCK REDUCTION
    for (const d of details) {
      const baseQty = parseFloat(d.qty) * parseFloat(d.pack_size);
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      const currentStock = parseFloat(stockRes.rows[0].stock_qty);
      const newBalance = currentStock - baseQty;
      
      await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, d.product_id]);

      // 2. Insert into inv_stock_ledger
      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.product_id, 
        'SALE', 
        id, 
        0, 
        baseQty, 
        newBalance, 
        'Sale No: ' + mst.sale_no
      ]);
    }

    // 3. Insert into inv_customer_ledger
    if (mst.customer_name && mst.customer_name.trim()) {
      let totalProductsAmount = 0;
      for (const d of details) {
        totalProductsAmount += (parseFloat(d.qty) * parseFloat(d.unit_price)) - (parseFloat(d.discount) || 0);
      }
      const grandTotal = totalProductsAmount + (parseFloat(mst.delivery_charges) || 0);
      const recAmount = parseFloat(mst.received_amount) || 0;

      // Sale Debit Entry
      await client.query(`
        INSERT INTO inv_customer_ledger 
        (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
        VALUES ($1, $2, 'SALE', $3, $4, $5, 0, $6)
      `, [mst.sale_date || new Date(), mst.customer_name, mst.sale_no, id, grandTotal, 'Sale Invoice: ' + mst.sale_no]);

      // Payment Credit Entry if received_amount > 0
      if (recAmount > 0) {
        await client.query(`
          INSERT INTO inv_customer_ledger 
          (trans_date, customer_name, trans_type, ref_no, ref_id, debit, credit, remarks)
          VALUES ($1, $2, 'PAYMENT', $3, $4, 0, $5, $6)
        `, [mst.sale_date || new Date(), mst.customer_name, mst.sale_no, id, recAmount, 'Payment received against ' + mst.sale_no]);
      }
    }

    // 4. Mark as posted
    await client.query("UPDATE inv_sale_mst SET posted = 'Y', posted_date = CURRENT_TIMESTAMP WHERE sale_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Posted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// REVERSE a posted Sale
router.post('/:id/reverse', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const mstRes = await client.query('SELECT * FROM inv_sale_mst WHERE sale_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Sale not found');
    const mst = mstRes.rows[0];

    if (mst.posted !== 'Y') throw new Error('Only posted Sales can be reversed');

    const detRes = await client.query(`
      SELECT d.*, p.product_name, p.pack_size 
      FROM inv_sale_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.sale_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot reverse Sale without products');

    // Add back stock to inv_stock & insert into inv_stock_ledger
    for (const d of details) {
      const baseQty = parseFloat(d.qty) * (parseFloat(d.pack_size) || 1);
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.product_id]);
      const currentStock = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].stock_qty) : 0;
      const newBalance = currentStock + baseQty;

      if (stockRes.rows.length > 0) {
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, d.product_id]);
      } else {
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [newBalance, d.product_id]);
      }

      // Insert adjustment record into inv_stock_ledger (qty_in = baseQty)
      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.product_id,
        'ADJUSTMENT',
        id,
        baseQty,
        0,
        newBalance,
        'Reversal of Sale No: ' + mst.sale_no
      ]);
    }

    // Remove customer ledger entries associated with this sale
    await client.query("DELETE FROM inv_customer_ledger WHERE ref_id = $1 AND ref_no = $2 AND trans_type IN ('SALE', 'PAYMENT')", [id, mst.sale_no]);

    // Mark as unposted (DRAFT)
    await client.query("UPDATE inv_sale_mst SET posted = 'N', posted_date = NULL WHERE sale_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Sale reversed successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

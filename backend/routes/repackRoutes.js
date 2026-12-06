const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all Repacks (Master)
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT * FROM inv_repack_mst
      ORDER BY repack_id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single Repack with details
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const mstResult = await db.query(`
      SELECT * FROM inv_repack_mst
      WHERE repack_id = $1
    `, [id]);
    
    if (mstResult.rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const detResult = await db.query(`
      SELECT d.*, 
             pf.product_name as from_product_name, pf.pack_size as from_pack_size,
             pt.product_name as to_product_name, pt.pack_size as to_pack_size
      FROM inv_repack_det d
      JOIN inv_product pf ON d.from_product_id = pf.product_id
      JOIN inv_product pt ON d.to_product_id = pt.product_id
      WHERE d.repack_id = $1
      ORDER BY d.repack_det_id ASC
    `, [id]);

    const repack = mstResult.rows[0];
    repack.details = detResult.rows;

    res.json(repack);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE a Repack
router.post('/', async (req, res) => {
  const { remarks, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    // Auto-generate repack_no
    const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(repack_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_repack_mst");
    const repack_no = 'REP-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    // Insert master
    const mstRes = await client.query(
      'INSERT INTO inv_repack_mst (repack_no, remarks) VALUES ($1, $2) RETURNING *',
      [repack_no, remarks || null]
    );
    const repack_id = mstRes.rows[0].repack_id;

    // Insert details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.from_product_id || !d.to_product_id || !d.from_qty || !d.to_qty) continue;
        
        // Validate base quantity equality
        if (Math.abs(d.from_base_qty - d.to_base_qty) > 0.001) {
             throw new Error(`Base quantity mismatch for row: ${d.from_base_qty} vs ${d.to_base_qty}`);
        }

        await client.query(
          'INSERT INTO inv_repack_det (repack_id, from_product_id, from_qty, from_base_qty, to_product_id, to_qty, to_base_qty) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [repack_id, d.from_product_id, d.from_qty, d.from_base_qty, d.to_product_id, d.to_qty, d.to_base_qty]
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

// UPDATE a Repack
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { remarks, details } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Check if posted
    const checkRes = await client.query('SELECT posted FROM inv_repack_mst WHERE repack_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot edit a posted Repack');

    // Update master
    await client.query(
      'UPDATE inv_repack_mst SET remarks = $1 WHERE repack_id = $2 RETURNING *',
      [remarks || null, id]
    );

    // Delete old details
    await client.query('DELETE FROM inv_repack_det WHERE repack_id = $1', [id]);

    // Insert new details
    if (details && details.length > 0) {
      for (const d of details) {
        if (!d.from_product_id || !d.to_product_id || !d.from_qty || !d.to_qty) continue;
        
        if (Math.abs(d.from_base_qty - d.to_base_qty) > 0.001) {
            throw new Error(`Base quantity mismatch for row: ${d.from_base_qty} vs ${d.to_base_qty}`);
        }

        await client.query(
          'INSERT INTO inv_repack_det (repack_id, from_product_id, from_qty, from_base_qty, to_product_id, to_qty, to_base_qty) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [id, d.from_product_id, d.from_qty, d.from_base_qty, d.to_product_id, d.to_qty, d.to_base_qty]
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

// DELETE a Repack
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const checkRes = await client.query('SELECT posted FROM inv_repack_mst WHERE repack_id = $1', [id]);
    if (checkRes.rows.length === 0) throw new Error('Not found');
    if (checkRes.rows[0].posted === 'Y') throw new Error('Cannot delete a posted Repack');

    await client.query('DELETE FROM inv_repack_det WHERE repack_id = $1', [id]);
    await client.query('DELETE FROM inv_repack_mst WHERE repack_id = $1', [id]);

    await client.query('COMMIT');
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// POST a Repack
router.post('/:id/post', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    const mstRes = await client.query('SELECT * FROM inv_repack_mst WHERE repack_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Not found');
    const mst = mstRes.rows[0];

    if (mst.posted === 'Y') throw new Error('Already posted');

    const detRes = await client.query(`
      SELECT d.*, 
             pf.product_name as from_product_name,
             pt.product_name as to_product_name
      FROM inv_repack_det d
      JOIN inv_product pf ON d.from_product_id = pf.product_id
      JOIN inv_product pt ON d.to_product_id = pt.product_id
      WHERE d.repack_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot post Repack without products');

    // PRE-CHECK STOCK for FROM items (inv_stock is in base units)
    for (const d of details) {
      const stockRes = await client.query(
        'SELECT s.stock_qty, p.pack_size FROM inv_stock s JOIN inv_product p ON p.product_id = s.product_id WHERE s.product_id = $1',
        [d.from_product_id]
      );
      const currentStock = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].stock_qty) : 0;
      const packSize = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].pack_size) || 1 : 1;
      const requiredBase = parseFloat(d.from_base_qty);

      if (currentStock + 0.0001 < requiredBase) {
        const availPack = packSize ? currentStock / packSize : currentStock;
        const reqPack = packSize ? requiredBase / packSize : requiredBase;
        throw new Error(
          `Insufficient stock for ${d.from_product_name}. Available: ${availPack.toFixed(3)} pack (${currentStock} base), Required: ${reqPack.toFixed(3)} pack (${requiredBase} base)`
        );
      }
    }

    // PROCESS STOCK
    for (const d of details) {
      // 1. DEDUCT FROM_PRODUCT
      const stockFromRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.from_product_id]);
      const currentFromStock = parseFloat(stockFromRes.rows[0].stock_qty);
      const newFromBalance = currentFromStock - parseFloat(d.from_base_qty);
      
      await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newFromBalance, d.from_product_id]);

      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.from_product_id, 
        'REPACK_OUT', 
        id, 
        0, 
        d.from_base_qty, 
        newFromBalance, 
        'Repack No: ' + mst.repack_no
      ]);

      // 2. ADD TO_PRODUCT
      const stockToRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.to_product_id]);
      let newToBalance = 0;
      if (stockToRes.rows.length > 0) {
        newToBalance = parseFloat(stockToRes.rows[0].stock_qty) + parseFloat(d.to_base_qty);
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newToBalance, d.to_product_id]);
      } else {
        newToBalance = parseFloat(d.to_base_qty);
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [d.to_product_id, newToBalance]);
      }

      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.to_product_id, 
        'REPACK_IN', 
        id, 
        d.to_base_qty, 
        0, 
        newToBalance, 
        'Repack No: ' + mst.repack_no
      ]);
    }

    // Mark as posted
    await client.query("UPDATE inv_repack_mst SET posted = 'Y', posted_date = CURRENT_TIMESTAMP WHERE repack_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Posted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// REVERSE / UNPOST a Repack
router.post('/:id/unpost', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const mstRes = await client.query('SELECT * FROM inv_repack_mst WHERE repack_id = $1', [id]);
    if (mstRes.rows.length === 0) throw new Error('Not found');
    const mst = mstRes.rows[0];

    if (mst.posted !== 'Y') throw new Error('Cannot reverse: Repack is not posted');

    const detRes = await client.query(`
      SELECT d.*, 
             pf.product_name as from_product_name,
             pt.product_name as to_product_name,
             pt.pack_size as to_pack_size
      FROM inv_repack_det d
      JOIN inv_product pf ON d.from_product_id = pf.product_id
      JOIN inv_product pt ON d.to_product_id = pt.product_id
      WHERE d.repack_id = $1
    `, [id]);
    const details = detRes.rows;

    if (details.length === 0) throw new Error('Cannot reverse Repack without products');

    // 1. PRE-CHECK STOCK for TO items (hum nay jo items tayar kiye thay, unka stock hona zaroori hai taake wapis le sakein)
    for (const d of details) {
      const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.to_product_id]);
      const currentStock = stockRes.rows.length > 0 ? parseFloat(stockRes.rows[0].stock_qty) : 0;
      const requiredBase = parseFloat(d.to_base_qty);

      if (currentStock + 0.0001 < requiredBase) {
        const packSize = parseFloat(d.to_pack_size) || 1;
        const availPack = currentStock / packSize;
        const reqPack = requiredBase / packSize;
        throw new Error(
          `Cannot reverse: not enough stock for converted item '${d.to_product_name}'. Available: ${availPack.toFixed(3)} pack, Required: ${reqPack.toFixed(3)} pack. (Item might have already been sold/used).`
        );
      }
    }

    // 2. REVERSE STOCK
    for (const d of details) {
      // A. DEDUCT from TO_PRODUCT (wapis le rahay hain)
      const stockToRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.to_product_id]);
      const currentToStock = parseFloat(stockToRes.rows[0].stock_qty);
      const newToBalance = currentToStock - parseFloat(d.to_base_qty);

      await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newToBalance, d.to_product_id]);

      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.to_product_id, 
        'REPACK_OUT', 
        id, 
        0, 
        d.to_base_qty, 
        newToBalance, 
        'Reversal of Repack No: ' + mst.repack_no
      ]);

      // B. ADD back to FROM_PRODUCT (asal product wapis restore kar rahay hain)
      const stockFromRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [d.from_product_id]);
      let newFromBalance = 0;
      if (stockFromRes.rows.length > 0) {
        newFromBalance = parseFloat(stockFromRes.rows[0].stock_qty) + parseFloat(d.from_base_qty);
        await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newFromBalance, d.from_product_id]);
      } else {
        newFromBalance = parseFloat(d.from_base_qty);
        await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [d.from_product_id, newFromBalance]);
      }

      await client.query(`
        INSERT INTO inv_stock_ledger 
        (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        d.from_product_id, 
        'REPACK_IN', 
        id, 
        d.from_base_qty, 
        0, 
        newFromBalance, 
        'Reversal of Repack No: ' + mst.repack_no
      ]);
    }

    // Mark as unposted (DRAFT)
    await client.query("UPDATE inv_repack_mst SET posted = 'N', posted_date = NULL WHERE repack_id = $1", [id]);

    await client.query('COMMIT');
    res.json({ message: 'Repack reversed successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

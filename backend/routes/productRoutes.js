const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT p.*, c.company_name, u.unit_name as base_unit_name,
        COALESCE(s.stock_qty, 0) as base_stock_qty,
        ROUND(COALESCE(s.stock_qty, 0) / NULLIF(p.pack_size, 0), 6) as stock_qty
      FROM inv_product p
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      LEFT JOIN inv_unit u ON p.base_unit_id = u.unit_id
      LEFT JOIN inv_stock s ON p.product_id = s.product_id
      ORDER BY p.product_name
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function createAndPostOpeningGrn(client, product, qty) {
  const parsedQty = parseFloat(qty);
  if (isNaN(parsedQty) || parsedQty <= 0) return null;

  const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(grn_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_grn_mst");
  const grn_no = 'GRN-' + String(codeRes.rows[0].next_no).padStart(4, '0');

  const unitPrice = parseFloat(product.purchase_price) || 0;
  const amount = parsedQty * unitPrice;

  const mstRes = await client.query(
    "INSERT INTO inv_grn_mst (grn_no, company_id, remarks, posted, posted_date) VALUES ($1, $2, $3, 'Y', CURRENT_TIMESTAMP) RETURNING grn_id",
    [grn_no, product.company_id || null, `Opening Stock - ${product.product_name}`]
  );
  const grn_id = mstRes.rows[0].grn_id;

  await client.query(
    "INSERT INTO inv_grn_det (grn_id, product_id, qty, unit_price) VALUES ($1, $2, $3, $4)",
    [grn_id, product.product_id, parsedQty, unitPrice]
  );

  const packSize = parseFloat(product.pack_size) || 1;
  const baseQty = parsedQty * packSize;

  const stockRes = await client.query('SELECT stock_qty FROM inv_stock WHERE product_id = $1', [product.product_id]);
  let newBalance = 0;
  if (stockRes.rows.length > 0) {
    newBalance = parseFloat(stockRes.rows[0].stock_qty) + baseQty;
    await client.query('UPDATE inv_stock SET stock_qty = $1 WHERE product_id = $2', [newBalance, product.product_id]);
  } else {
    newBalance = baseQty;
    await client.query('INSERT INTO inv_stock (product_id, stock_qty) VALUES ($1, $2)', [product.product_id, newBalance]);
  }

  await client.query(`
    INSERT INTO inv_stock_ledger 
    (product_id, trans_type, ref_id, qty_in, qty_out, balance_qty, remarks)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
  `, [
    product.product_id,
    'GRN',
    grn_id,
    baseQty,
    0,
    newBalance,
    `Opening Stock - GRN No: ${grn_no}`
  ]);

  return { grn_id, grn_no, qty: parsedQty };
}

router.post('/', async (req, res) => {
  const { product_name, company_id, base_unit_id, purchase_price, retail_price, active, pack_size, opening_qty } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const codeResult = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(product_code, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_code FROM inv_product");
    const product_code = codeResult.rows[0].next_code.toString();

    const { rows } = await client.query(
      'INSERT INTO inv_product (product_code, product_name, company_id, base_unit_id, purchase_price, retail_price, active, pack_size, opening_qty) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [product_code, product_name, company_id, base_unit_id, purchase_price || null, retail_price || null, active || 'Y', pack_size || 1, opening_qty || 0]
    );
    const product = rows[0];

    let grnResult = null;
    const parsedOpening = parseFloat(opening_qty);
    if (!isNaN(parsedOpening) && parsedOpening > 0) {
      grnResult = await createAndPostOpeningGrn(client, product, parsedOpening);
    }

    await client.query('COMMIT');
    res.json({ ...product, grn: grnResult });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { product_code, product_name, company_id, base_unit_id, purchase_price, retail_price, active, pack_size, opening_qty } = req.body;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT * FROM inv_product WHERE product_id = $1', [id]);
    if (existing.rows.length === 0) throw new Error('Product not found');
    const prev = existing.rows[0];

    const { rows } = await client.query(
      'UPDATE inv_product SET product_code = $1, product_name = $2, company_id = $3, base_unit_id = $4, purchase_price = $5, retail_price = $6, active = $7, pack_size = $8, opening_qty = $9 WHERE product_id = $10 RETURNING *',
      [product_code, product_name, company_id, base_unit_id, purchase_price || null, retail_price || null, active, pack_size || 1, opening_qty || 0, id]
    );
    const updated = rows[0];

    let grnResult = null;
    const newOpening = parseFloat(opening_qty) || 0;
    const oldOpening = parseFloat(prev.opening_qty) || 0;
    const openingDelta = newOpening - oldOpening;
    if (openingDelta > 0) {
      grnResult = await createAndPostOpeningGrn(client, updated, openingDelta);
    } else if (openingDelta < 0) {
      throw new Error(
        'Opening qty cannot be reduced here (stock already posted). Use GRN adjustment or stock correction instead.'
      );
    }

    await client.query('COMMIT');
    res.json({ ...updated, grn: grnResult });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.post('/:id/opening-grn', async (req, res) => {
  const { id } = req.params;
  const { opening_qty } = req.body;
  const qty = parseFloat(opening_qty);
  if (isNaN(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Valid opening quantity greater than 0 is required' });
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM inv_product WHERE product_id = $1', [id]);
    if (rows.length === 0) throw new Error('Product not found');
    const product = rows[0];

    const grnResult = await createAndPostOpeningGrn(client, product, qty);
    await client.query('UPDATE inv_product SET opening_qty = COALESCE(opening_qty, 0) + $1 WHERE product_id = $2', [qty, id]);

    await client.query('COMMIT');
    res.json({ message: 'Opening GRN created and posted successfully', ...grnResult });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM inv_product WHERE product_id = $1', [id]);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

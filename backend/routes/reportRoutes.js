const express = require('express');
const router = express.Router();
const db = require('../db');

function appendDateFilter(field, query, params) {
  const { fromDate, toDate } = query;
  if (fromDate && toDate) {
    params.push(fromDate, toDate);
    return ` AND ${field} BETWEEN $${params.length - 1} AND $${params.length}`;
  }
  if (fromDate) {
    params.push(fromDate);
    return ` AND ${field} >= $${params.length}`;
  }
  if (toDate) {
    params.push(toDate);
    return ` AND ${field} <= $${params.length}`;
  }
  return '';
}

// GET Customer-Wise Sale & Profit (Exact Excel layout: COMPANY, DESCRIPTION, SALE DATE, PURCH. PRICE, SALE. PRICE, PROFIT, CUSTOMER NAME, QTY, TOTAL PROFIT)
router.get('/sales-profit-by-customer', async (req, res) => {
  try {
    const params = [];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    let customerFilter = '';
    if (req.query.customer_name) {
      params.push(req.query.customer_name);
      customerFilter = ` AND COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') = $${params.length}`;
    }

    const { rows } = await db.query(
      `
      SELECT 
        m.sale_id,
        COALESCE(c.company_name, '—') AS company,
        p.product_name AS description,
        m.sale_date,
        m.sale_no,
        COALESCE(p.purchase_price, 0) AS purchase_price,
        (d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) AS sale_price,
        ((d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) - COALESCE(p.purchase_price, 0)) AS profit,
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        d.qty,
        (d.qty * ((d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) - COALESCE(p.purchase_price, 0))) AS total_profit,
        d.amount AS sale_amount
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      WHERE m.posted = 'Y'${dateFilter}${customerFilter}
      ORDER BY customer_name ASC, m.sale_date DESC, m.sale_id DESC, d.sale_det_id ASC
    `,
      params
    );

    const items = rows.map((r) => ({
      sale_id: r.sale_id,
      company: r.company,
      description: r.description,
      sale_date: r.sale_date,
      sale_no: r.sale_no,
      purchase_price: parseFloat(r.purchase_price),
      sale_price: parseFloat(r.sale_price),
      profit: parseFloat(r.profit),
      customer_name: r.customer_name,
      qty: parseFloat(r.qty),
      total_profit: parseFloat(r.total_profit),
      sale_amount: parseFloat(r.sale_amount),
    }));

    const summary = {
      total_records: items.length,
      total_qty: items.reduce((a, b) => a + b.qty, 0),
      total_sale: items.reduce((a, b) => a + b.sale_amount, 0),
      total_profit: items.reduce((a, b) => a + b.total_profit, 0),
    };

    res.json({ summary, rows: items });
  } catch (err) {
    res.status(500).json({ error: err.message || err.code || 'Failed to load customer-wise sale report' });
  }
});

// GET Customer-wise sale summary (posted sales)
router.get('/sales-by-customer', async (req, res) => {
  try {
    const params = [];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const { rows } = await db.query(
      `
      SELECT 
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        c.customer_code,
        c.phone,
        COUNT(DISTINCT m.sale_id) AS total_invoices,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS total_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) AS total_profit,
        COALESCE(SUM(d.qty * ((d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) - COALESCE(p.purchase_price, 0))), 0) AS total_profit
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_customer c
        ON LOWER(TRIM(c.customer_name)) = LOWER(TRIM(COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer')))
      WHERE m.posted = 'Y'${dateFilter}
      GROUP BY
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer'),
        c.customer_code,
        c.phone
      ORDER BY total_amount DESC, customer_name ASC
    `,
      params
    );

    const customers = rows.map((r) => ({
      customer_name: r.customer_name,
      customer_code: r.customer_code,
      phone: r.phone,
      total_invoices: parseInt(r.total_invoices, 10),
      total_qty: parseFloat(r.total_qty),
      total_amount: parseFloat(r.total_amount),
      total_profit: parseFloat(r.total_profit),
      total_profit: parseFloat(r.total_profit),
    }));

    res.json({
      summary: {
        total_customers: customers.length,
        total_invoices: customers.reduce((a, c) => a + c.total_invoices, 0),
        total_qty: customers.reduce((a, c) => a + c.total_qty, 0),
        total_amount: customers.reduce((a, c) => a + c.total_amount, 0),
        total_profit: customers.reduce((a, c) => a + c.total_profit, 0),
      },
      customers,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Customer-wise sale detail (invoices for one customer)
router.get('/sales-by-customer/detail', async (req, res) => {
  const { customer_name } = req.query;
  if (!customer_name) {
    return res.status(400).json({ error: 'customer_name is required' });
  }

  try {
    const params = [customer_name];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const { rows } = await db.query(
      `
      SELECT
        m.sale_id,
        m.sale_no,
        m.sale_date,
        COUNT(d.sale_det_id) AS line_count,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS line_amount,
        COALESCE(m.delivery_charges, 0) AS delivery_charges,
        COALESCE(SUM(d.amount), 0) + COALESCE(m.delivery_charges, 0) AS invoice_amount
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      WHERE m.posted = 'Y'
        AND COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') = $1${dateFilter}
      GROUP BY m.sale_id, m.sale_no, m.sale_date, m.delivery_charges
      ORDER BY m.sale_date DESC, m.sale_id DESC
    `,
      params
    );

    res.json({
      customer_name,
      invoices: rows.map((r) => ({
        sale_id: r.sale_id,
        sale_no: r.sale_no,
        sale_date: r.sale_date,
        line_count: parseInt(r.line_count, 10),
        total_qty: parseFloat(r.total_qty),
        line_amount: parseFloat(r.line_amount),
        delivery_charges: parseFloat(r.delivery_charges),
        invoice_amount: parseFloat(r.invoice_amount),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Product-wise sale summary (posted sales)
router.get('/sales-by-product', async (req, res) => {
  try {
    const params = [];
    let companyFilter = '';
    if (req.query.company_id) {
      params.push(req.query.company_id);
      companyFilter = ` AND p.company_id = $${params.length}`;
    }
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const { rows } = await db.query(
      `
      SELECT
        p.product_id,
        p.product_code,
        p.product_name,
        p.pack_size,
        u.unit_name AS base_unit,
        c.company_id,
        c.company_name,
        COUNT(DISTINCT m.sale_id) AS total_invoices,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS total_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) AS total_profit
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      LEFT JOIN inv_unit u ON p.base_unit_id = u.unit_id
      WHERE m.posted = 'Y'${dateFilter}${companyFilter}
      GROUP BY
        p.product_id, p.product_code, p.product_name, p.pack_size,
        u.unit_name, c.company_id, c.company_name
      ORDER BY total_amount DESC, p.product_name ASC
    `,
      params
    );

    const products = rows.map((r) => ({
      product_id: r.product_id,
      product_code: r.product_code,
      product_name: r.product_name,
      pack_size: parseFloat(r.pack_size) || 1,
      base_unit: r.base_unit,
      company_id: r.company_id,
      company_name: r.company_name,
      total_invoices: parseInt(r.total_invoices, 10),
      total_qty: parseFloat(r.total_qty),
      total_amount: parseFloat(r.total_amount),
      total_profit: parseFloat(r.total_profit),
      pack_qty: parseFloat(r.pack_size)
        ? parseFloat(r.total_qty) / parseFloat(r.pack_size)
        : parseFloat(r.total_qty),
    }));

    res.json({
      summary: {
        total_products: products.length,
        total_invoices: products.reduce((a, p) => a + p.total_invoices, 0),
        total_qty: products.reduce((a, p) => a + p.total_qty, 0),
        total_amount: products.reduce((a, p) => a + p.total_amount, 0),
        total_profit: products.reduce((a, p) => a + p.total_profit, 0),
      },
      products,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Customer-wise sale export (summary + invoice detail)
router.get('/sales-by-customer/export', async (req, res) => {
  try {
    const params = [];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const summaryRes = await db.query(
      `
      SELECT 
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        c.customer_code,
        c.phone,
        COUNT(DISTINCT m.sale_id) AS total_invoices,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS total_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) AS total_profit
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      LEFT JOIN inv_customer c
        ON LOWER(TRIM(c.customer_name)) = LOWER(TRIM(COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer')))
      WHERE m.posted = 'Y'${dateFilter}
      GROUP BY
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer'),
        c.customer_code,
        c.phone
      ORDER BY total_amount DESC, customer_name ASC
    `,
      params
    );

    const detailRes = await db.query(
      `
      SELECT
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        c.customer_code,
        m.sale_no,
        m.sale_date,
        COUNT(d.sale_det_id) AS line_count,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS line_amount,
        COALESCE(m.delivery_charges, 0) AS delivery_charges,
        COALESCE(SUM(d.amount), 0) + COALESCE(m.delivery_charges, 0) AS invoice_amount
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      LEFT JOIN inv_customer c
        ON LOWER(TRIM(c.customer_name)) = LOWER(TRIM(COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer')))
      WHERE m.posted = 'Y'${dateFilter}
      GROUP BY
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer'),
        c.customer_code,
        m.sale_id, m.sale_no, m.sale_date, m.delivery_charges
      ORDER BY customer_name ASC, m.sale_date DESC, m.sale_id DESC
    `,
      params
    );

    res.json({
      summary: summaryRes.rows.map((r) => ({
        Customer: r.customer_name,
        Code: r.customer_code || '',
        Phone: r.phone || '',
        Invoices: parseInt(r.total_invoices, 10),
        Qty: parseFloat(r.total_qty),
        Amount: parseFloat(r.total_amount),
      })),
      detail: detailRes.rows.map((r) => ({
        Customer: r.customer_name,
        Code: r.customer_code || '',
        Invoice: r.sale_no,
        Date: r.sale_date,
        Lines: parseInt(r.line_count, 10),
        Qty: parseFloat(r.total_qty),
        ItemsAmount: parseFloat(r.line_amount),
        Delivery: parseFloat(r.delivery_charges),
        InvoiceTotal: parseFloat(r.invoice_amount),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Product-wise sale export (summary + line detail)
router.get('/sales-by-product/export', async (req, res) => {
  try {
    const params = [];
    let companyFilter = '';
    if (req.query.company_id) {
      params.push(req.query.company_id);
      companyFilter = ` AND p.company_id = $${params.length}`;
    }
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const summaryRes = await db.query(
      `
      SELECT
        p.product_code,
        p.product_name,
        c.company_name,
        COUNT(DISTINCT m.sale_id) AS total_invoices,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS total_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) AS total_profit,
        p.pack_size
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      WHERE m.posted = 'Y'${dateFilter}${companyFilter}
      GROUP BY p.product_id, p.product_code, p.product_name, c.company_name, p.pack_size
      ORDER BY total_amount DESC, p.product_name ASC
    `,
      params
    );

    const detailRes = await db.query(
      `
      SELECT
        p.product_code,
        p.product_name,
        c.company_name,
        m.sale_no,
        m.sale_date,
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        COALESCE(SUM(d.qty), 0) AS qty,
        COALESCE(SUM(d.amount), 0) AS amount
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      WHERE m.posted = 'Y'${dateFilter}${companyFilter}
      GROUP BY
        p.product_id, p.product_code, p.product_name, c.company_name,
        m.sale_id, m.sale_no, m.sale_date, m.customer_name
      ORDER BY p.product_name ASC, m.sale_date DESC, m.sale_id DESC
    `,
      params
    );

    res.json({
      summary: summaryRes.rows.map((r) => {
        const packSize = parseFloat(r.pack_size) || 1;
        const totalQty = parseFloat(r.total_qty);
        return {
          Code: r.product_code,
          Product: r.product_name,
          Company: r.company_name || '',
          Invoices: parseInt(r.total_invoices, 10),
          BaseQty: totalQty,
          PackQty: packSize ? totalQty / packSize : totalQty,
          Amount: parseFloat(r.total_amount),
        };
      }),
      detail: detailRes.rows.map((r) => ({
        Code: r.product_code,
        Product: r.product_name,
        Company: r.company_name || '',
        Invoice: r.sale_no,
        Date: r.sale_date,
        Customer: r.customer_name,
        Qty: parseFloat(r.qty),
        Amount: parseFloat(r.amount),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Product-wise sale detail (customers / invoices for one product)
router.get('/sales-by-product/detail', async (req, res) => {
  const { product_id } = req.query;
  if (!product_id) {
    return res.status(400).json({ error: 'product_id is required' });
  }

  try {
    const params = [product_id];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    const { rows } = await db.query(
      `
      SELECT
        m.sale_id,
        m.sale_no,
        m.sale_date,
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        COALESCE(SUM(d.qty), 0) AS qty,
        COALESCE(SUM(d.amount), 0) AS amount
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      WHERE m.posted = 'Y'
        AND d.product_id = $1${dateFilter}
      GROUP BY m.sale_id, m.sale_no, m.sale_date, m.customer_name
      ORDER BY m.sale_date DESC, m.sale_id DESC
    `,
      params
    );

    res.json({
      product_id: parseInt(product_id, 10),
      lines: rows.map((r) => ({
        sale_id: r.sale_id,
        sale_no: r.sale_no,
        sale_date: r.sale_date,
        customer_name: r.customer_name,
        qty: parseFloat(r.qty),
        amount: parseFloat(r.amount),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Current Stock Report
router.get('/stock', async (req, res) => {
  try {
    const { company_id } = req.query;
    const params = [];
    let companyFilter = '';

    if (company_id) {
      params.push(company_id);
      companyFilter = ` AND p.company_id = $${params.length}`;
    }

    const { rows } = await db.query(`
      SELECT 
        p.product_id, p.product_code, p.product_name,
        p.company_id, c.company_name,
        p.pack_size, u.unit_name as base_unit,
        p.purchase_price, p.retail_price as sale_price,
        COALESCE(s.stock_qty, 0) as base_stock_qty,
        ROUND(COALESCE(s.stock_qty, 0) / NULLIF(p.pack_size, 0), 6) as pack_stock_qty
      FROM inv_product p
      LEFT JOIN inv_stock s ON p.product_id = s.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      LEFT JOIN inv_unit u ON p.base_unit_id = u.unit_id
      WHERE (p.active = 'Y' OR s.stock_qty > 0)${companyFilter}
      ORDER BY c.company_name, p.product_name
    `, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Ledger Report for a specific product (pack / actual qty, not base unit qty)
router.get('/ledger/:product_id', async (req, res) => {
  const { product_id } = req.params;
  try {
    const { rows } = await db.query(`
      SELECT 
        l.ledger_id,
        l.trans_date,
        l.trans_type,
        l.ref_id,
        ROUND(l.qty_in / NULLIF(p.pack_size, 0), 6) AS qty_in,
        ROUND(l.qty_out / NULLIF(p.pack_size, 0), 6) AS qty_out,
        ROUND(l.balance_qty / NULLIF(p.pack_size, 0), 6) AS balance_qty,
        l.remarks,
        p.pack_size
      FROM inv_stock_ledger l
      JOIN inv_product p ON p.product_id = l.product_id
      WHERE l.product_id = $1
      ORDER BY l.trans_date ASC, l.ledger_id ASC
    `, [product_id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Sales by Delivery Type Report
router.get('/sales-by-delivery', async (req, res) => {
  try {
    const params = [];
    const dateFilter = appendDateFilter('m.sale_date', req.query, params);

    let deliveryFilter = '';
    if (req.query.delivery_type && req.query.delivery_type !== 'ALL') {
      params.push(req.query.delivery_type);
      deliveryFilter = ` AND COALESCE(NULLIF(TRIM(m.delivery_type), ''), 'DIRECT / OWN') = $${params.length}`;
    }

    // Summary grouped by delivery_type
    const summaryRes = await db.query(
      `
      WITH inv_summary AS (
        SELECT 
          m.sale_id,
          COALESCE(NULLIF(TRIM(m.delivery_type), ''), 'DIRECT / OWN') AS delivery_type,
          COALESCE(m.delivery_charges, 0) AS delivery_charges,
          COALESCE(SUM(d.qty), 0) AS inv_qty,
          COALESCE(SUM(d.amount), 0) AS inv_amount
        FROM inv_sale_mst m
        LEFT JOIN inv_sale_det d ON m.sale_id = d.sale_id
        WHERE m.posted = 'Y'${dateFilter}${deliveryFilter}
        GROUP BY m.sale_id, m.delivery_type, m.delivery_charges
      )
      SELECT 
        delivery_type,
        COUNT(sale_id) AS total_invoices,
        COALESCE(SUM(inv_qty), 0) AS total_qty,
        COALESCE(SUM(inv_amount), 0) AS items_amount,
        COALESCE(SUM(delivery_charges), 0) AS delivery_charges,
        (COALESCE(SUM(inv_amount), 0) + COALESCE(SUM(delivery_charges), 0)) AS total_amount
      FROM inv_summary
      GROUP BY delivery_type
      ORDER BY total_amount DESC
    `,
      params
    );

    // Invoices list
    const invoicesRes = await db.query(
      `
      SELECT 
        m.sale_id,
        m.sale_no,
        m.sale_date,
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') AS customer_name,
        COALESCE(NULLIF(TRIM(m.delivery_type), ''), 'DIRECT / OWN') AS delivery_type,
        COUNT(d.sale_det_id) AS total_items,
        COALESCE(SUM(d.qty), 0) AS total_qty,
        COALESCE(SUM(d.amount), 0) AS items_amount,
        COALESCE(m.delivery_charges, 0) AS delivery_charges,
        (COALESCE(SUM(d.amount), 0) + COALESCE(m.delivery_charges, 0)) AS invoice_total,
        m.remarks
      FROM inv_sale_mst m
      LEFT JOIN inv_sale_det d ON m.sale_id = d.sale_id
      WHERE m.posted = 'Y'${dateFilter}${deliveryFilter}
      GROUP BY m.sale_id, m.sale_no, m.sale_date, m.customer_name, m.delivery_type, m.delivery_charges, m.remarks
      ORDER BY m.sale_date DESC, m.sale_id DESC
    `,
      params
    );

    const summaries = summaryRes.rows.map((r) => ({
      delivery_type: r.delivery_type,
      total_invoices: parseInt(r.total_invoices, 10),
      total_qty: parseFloat(r.total_qty),
      items_amount: parseFloat(r.items_amount),
      delivery_charges: parseFloat(r.delivery_charges),
      total_amount: parseFloat(r.total_amount),
    }));

    const invoices = invoicesRes.rows.map((r) => ({
      sale_id: r.sale_id,
      sale_no: r.sale_no,
      sale_date: r.sale_date,
      customer_name: r.customer_name,
      delivery_type: r.delivery_type,
      total_items: parseInt(r.total_items, 10),
      total_qty: parseFloat(r.total_qty),
      items_amount: parseFloat(r.items_amount),
      delivery_charges: parseFloat(r.delivery_charges),
      invoice_total: parseFloat(r.invoice_total),
      remarks: r.remarks,
    }));

    const grandTotals = {
      total_invoices: invoices.length,
      total_qty: invoices.reduce((a, b) => a + b.total_qty, 0),
      items_amount: invoices.reduce((a, b) => a + b.items_amount, 0),
      delivery_charges: invoices.reduce((a, b) => a + b.delivery_charges, 0),
      total_amount: invoices.reduce((a, b) => a + b.invoice_total, 0),
    };

    res.json({
      summaries,
      invoices,
      grandTotals,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

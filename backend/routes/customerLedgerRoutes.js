const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/customer-ledger/balance
// Quick balance lookup for a customer (e.g. used in Sale Master)
router.get('/balance', async (req, res) => {
  const { customer_name, exclude_sale_id } = req.query;
  if (!customer_name) {
    return res.status(400).json({ error: 'Customer name is required' });
  }

  try {
    let query = `
      SELECT 
        COALESCE(SUM(debit), 0) AS total_debit,
        COALESCE(SUM(credit), 0) AS total_credit,
        COALESCE(SUM(debit - credit), 0) AS outstanding_balance
      FROM inv_customer_ledger
      WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM($1))
    `;
    const params = [customer_name];

    if (exclude_sale_id) {
      params.push(exclude_sale_id);
      query += ` AND NOT (ref_id = $${params.length} AND trans_type IN ('SALE', 'PAYMENT'))`;
    }

    const { rows } = await db.query(query, params);
    const balance = rows[0] || { total_debit: 0, total_credit: 0, outstanding_balance: 0 };
    
    res.json({
      customer_name,
      total_debit: parseFloat(balance.total_debit) || 0,
      total_credit: parseFloat(balance.total_credit) || 0,
      outstanding_balance: parseFloat(balance.outstanding_balance) || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customer-ledger/summary
// Summary of all customers with total billed, total paid, and current outstanding balance
router.get('/summary', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT 
        l.customer_name,
        c.customer_code,
        c.phone,
        c.address,
        COALESCE(SUM(l.debit), 0) AS total_debit,
        COALESCE(SUM(l.credit), 0) AS total_credit,
        COALESCE(SUM(l.debit - l.credit), 0) AS outstanding_balance,
        MAX(l.trans_date) AS last_trans_date,
        COUNT(l.ledger_id) AS total_transactions
      FROM inv_customer_ledger l
      LEFT JOIN inv_customer c ON LOWER(TRIM(c.customer_name)) = LOWER(TRIM(l.customer_name))
      GROUP BY l.customer_name, c.customer_code, c.phone, c.address
      ORDER BY outstanding_balance DESC, l.customer_name ASC
    `);

    const summary = {
      totalReceivable: rows.reduce((acc, r) => acc + (parseFloat(r.outstanding_balance) > 0 ? parseFloat(r.outstanding_balance) : 0), 0),
      totalCustomersWithBalance: rows.filter(r => parseFloat(r.outstanding_balance) > 0).length,
      customers: rows.map(r => ({
        customer_name: r.customer_name,
        customer_code: r.customer_code,
        phone: r.phone,
        address: r.address,
        total_debit: parseFloat(r.total_debit),
        total_credit: parseFloat(r.total_credit),
        outstanding_balance: parseFloat(r.outstanding_balance),
        last_trans_date: r.last_trans_date,
        total_transactions: parseInt(r.total_transactions)
      }))
    };

    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customer-ledger/detail
// Detailed statement for a specific customer with running balance
router.get('/detail', async (req, res) => {
  const { customer_name, fromDate, toDate } = req.query;
  if (!customer_name) {
    return res.status(400).json({ error: 'Customer name is required' });
  }

  try {
    // 1. Fetch customer master details
    const custRes = await db.query(
      'SELECT * FROM inv_customer WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM($1)) LIMIT 1',
      [customer_name]
    );
    const customer = custRes.rows[0] || { customer_name };

    // 2. Calculate Opening Balance before fromDate if fromDate is provided
    let openingBalance = 0;
    if (fromDate) {
      const obRes = await db.query(`
        SELECT COALESCE(SUM(debit - credit), 0) AS opening_balance
        FROM inv_customer_ledger
        WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM($1))
          AND trans_date < $2
      `, [customer_name, fromDate]);
      openingBalance = parseFloat(obRes.rows[0].opening_balance) || 0;
    }

    // 3. Fetch Transactions within date range
    let query = `
      SELECT 
        ledger_id,
        trans_date,
        trans_type,
        ref_no,
        ref_id,
        debit,
        credit,
        remarks
      FROM inv_customer_ledger
      WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM($1))
    `;
    const params = [customer_name];

    if (fromDate) {
      params.push(fromDate);
      query += ` AND trans_date >= $${params.length}`;
    }
    if (toDate) {
      // Include whole day
      params.push(toDate + ' 23:59:59');
      query += ` AND trans_date <= $${params.length}`;
    }

    query += ' ORDER BY trans_date ASC, ledger_id ASC';

    const txRes = await db.query(query, params);

    // 4. Calculate progressive running balance
    let currentBalance = openingBalance;
    const transactions = txRes.rows.map(row => {
      const debit = parseFloat(row.debit) || 0;
      const credit = parseFloat(row.credit) || 0;
      currentBalance = currentBalance + debit - credit;
      return {
        ledger_id: row.ledger_id,
        trans_date: row.trans_date,
        trans_type: row.trans_type,
        ref_no: row.ref_no,
        ref_id: row.ref_id,
        debit,
        credit,
        balance: currentBalance,
        remarks: row.remarks
      };
    });

    // 5. Total metrics
    const totalDebitPeriod = transactions.reduce((acc, t) => acc + t.debit, 0);
    const totalCreditPeriod = transactions.reduce((acc, t) => acc + t.credit, 0);

    // Lifetime balance
    const lifetimeRes = await db.query(`
      SELECT 
        COALESCE(SUM(debit), 0) AS total_lifetime_debit,
        COALESCE(SUM(credit), 0) AS total_lifetime_credit,
        COALESCE(SUM(debit - credit), 0) AS total_outstanding
      FROM inv_customer_ledger
      WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM($1))
    `, [customer_name]);

    res.json({
      customer,
      openingBalance,
      transactions,
      periodSummary: {
        totalDebit: totalDebitPeriod,
        totalCredit: totalCreditPeriod,
        closingBalance: currentBalance
      },
      lifetimeSummary: {
        totalDebit: parseFloat(lifetimeRes.rows[0].total_lifetime_debit),
        totalCredit: parseFloat(lifetimeRes.rows[0].total_lifetime_credit),
        outstandingBalance: parseFloat(lifetimeRes.rows[0].total_outstanding)
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/customer-ledger/payments
// Fetch list of all payment receipts with search & filtering
router.get('/payments', async (req, res) => {
  const { search, fromDate, toDate, customer_name, limit } = req.query;
  try {
    let query = `
      SELECT 
        ledger_id,
        trans_date,
        customer_name,
        ref_no,
        ref_id,
        credit AS amount,
        remarks
      FROM inv_customer_ledger
      WHERE trans_type = 'PAYMENT'
    `;
    const params = [];

    if (customer_name) {
      params.push(customer_name);
      query += ` AND LOWER(TRIM(customer_name)) = LOWER(TRIM($${params.length}))`;
    }
    if (fromDate) {
      params.push(fromDate);
      query += ` AND trans_date >= $${params.length}`;
    }
    if (toDate) {
      params.push(toDate + ' 23:59:59');
      query += ` AND trans_date <= $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      query += ` AND (customer_name ILIKE $${params.length} OR ref_no ILIKE $${params.length} OR remarks ILIKE $${params.length})`;
    }

    query += ` ORDER BY trans_date DESC, ledger_id DESC LIMIT ${parseInt(limit) || 200}`;

    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/customer-ledger/payment
// Record a direct payment/receipt from customer
router.post('/payment', async (req, res) => {
  const { customer_name, amount, payment_date, remarks, payment_mode } = req.body;
  
  if (!customer_name || !customer_name.trim()) {
    return res.status(400).json({ error: 'Customer name is required' });
  }
  const paymentAmount = parseFloat(amount);
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    return res.status(400).json({ error: 'Valid payment amount greater than 0 is required' });
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Generate receipt number
    const codeRes = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(ref_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_customer_ledger WHERE trans_type = 'PAYMENT'");
    const ref_no = 'REC-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    const paymentDate = payment_date ? new Date(payment_date) : new Date();
    const modeText = payment_mode ? ` [${payment_mode}]` : '';
    const note = remarks ? `${remarks}${modeText}` : `Payment Received${modeText}`;

    const insertRes = await client.query(`
      INSERT INTO inv_customer_ledger 
      (trans_date, customer_name, trans_type, ref_no, debit, credit, remarks)
      VALUES ($1, $2, 'PAYMENT', $3, 0, $4, $5)
      RETURNING *
    `, [paymentDate, customer_name.trim(), ref_no, paymentAmount, note]);

    await client.query('COMMIT');
    res.status(201).json({ message: 'Payment recorded successfully', receipt: insertRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// PUT /api/customer-ledger/payment/:id
// Edit a payment receipt (amount, date, remarks, payment_mode)
router.put('/payment/:id', async (req, res) => {
  const { id } = req.params;
  const { customer_name, amount, payment_date, remarks, payment_mode } = req.body;

  const newAmount = parseFloat(amount);
  if (isNaN(newAmount) || newAmount <= 0) {
    return res.status(400).json({ error: 'Valid payment amount greater than 0 is required' });
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Check if payment exists
    const checkRes = await client.query(
      "SELECT * FROM inv_customer_ledger WHERE ledger_id = $1 AND trans_type = 'PAYMENT'",
      [id]
    );
    if (checkRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment transaction not found' });
    }
    const currentRecord = checkRes.rows[0];

    // Format remarks
    const modeText = payment_mode ? ` [${payment_mode}]` : '';
    let finalRemarks = remarks !== undefined ? (remarks || '').trim() : (currentRecord.remarks || '').trim();
    if (payment_mode) {
      finalRemarks = finalRemarks.replace(/\s*\[.*?\]$/, '') + modeText;
    }

    const paymentDate = payment_date ? new Date(payment_date) : currentRecord.trans_date;
    const custName = (customer_name && customer_name.trim()) || currentRecord.customer_name;

    // If this payment was tied to a sale (ref_id is set), sync received_amount in inv_sale_mst
    if (currentRecord.ref_id) {
      await client.query(
        'UPDATE inv_sale_mst SET received_amount = $1 WHERE sale_id = $2',
        [newAmount, currentRecord.ref_id]
      );
    }

    const updateRes = await client.query(`
      UPDATE inv_customer_ledger
      SET customer_name = $1,
          trans_date = $2,
          credit = $3,
          remarks = $4
      WHERE ledger_id = $5
      RETURNING *
    `, [custName, paymentDate, newAmount, finalRemarks, id]);

    await client.query('COMMIT');
    res.json({ message: 'Payment updated successfully', receipt: updateRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// DELETE /api/customer-ledger/payment/:id
// Delete a payment receipt (manual or sale-linked)
router.delete('/payment/:id', async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const checkRes = await client.query(
      "SELECT * FROM inv_customer_ledger WHERE ledger_id = $1 AND trans_type = 'PAYMENT'",
      [id]
    );
    if (checkRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment transaction not found' });
    }
    const record = checkRes.rows[0];

    // If linked to a sale invoice, reset received_amount in inv_sale_mst to 0
    if (record.ref_id) {
      await client.query(
        'UPDATE inv_sale_mst SET received_amount = 0 WHERE sale_id = $1',
        [record.ref_id]
      );
    }

    await client.query('DELETE FROM inv_customer_ledger WHERE ledger_id = $1', [id]);

    await client.query('COMMIT');
    res.json({ message: 'Payment receipt deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

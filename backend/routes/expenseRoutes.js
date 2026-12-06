const express = require('express');
const router = express.Router();
const db = require('../db');

// GET all expenses
router.get('/', async (req, res) => {
  try {
    const { fromDate, toDate, category } = req.query;
    const params = [];
    let filter = '';

    if (fromDate && toDate) {
      params.push(fromDate, toDate);
      filter += ` WHERE expense_date BETWEEN $${params.length - 1} AND $${params.length}`;
    } else if (fromDate) {
      params.push(fromDate);
      filter += ` WHERE expense_date >= $${params.length}`;
    } else if (toDate) {
      params.push(toDate);
      filter += ` WHERE expense_date <= $${params.length}`;
    }

    if (category && category !== 'ALL') {
      params.push(category);
      filter += filter ? ` AND category = $${params.length}` : ` WHERE category = $${params.length}`;
    }

    const { rows } = await db.query(
      `SELECT * FROM inv_expense ${filter} ORDER BY expense_date DESC, expense_id DESC`,
      params
    );

    const totalAmount = rows.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);

    res.json({
      summary: {
        total_count: rows.length,
        total_amount: totalAmount,
      },
      expenses: rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single expense
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await db.query('SELECT * FROM inv_expense WHERE expense_id = $1', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE an expense
router.post('/', async (req, res) => {
  const { expense_date, category, description, amount, payment_mode, paid_to, remarks } = req.body;
  try {
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Valid expense amount is required' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ error: 'Expense category is required' });
    }

    // Auto-generate expense_no: EXP-0001
    const codeRes = await db.query(
      "SELECT COALESCE(MAX(NULLIF(regexp_replace(expense_no, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_no FROM inv_expense"
    );
    const expense_no = 'EXP-' + String(codeRes.rows[0].next_no).padStart(4, '0');

    const { rows } = await db.query(
      `INSERT INTO inv_expense 
       (expense_no, expense_date, category, description, amount, payment_mode, paid_to, remarks) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        expense_no,
        expense_date || new Date().toISOString().split('T')[0],
        category.trim(),
        description || null,
        parsedAmount,
        payment_mode || 'CASH',
        paid_to || null,
        remarks || null,
      ]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE an expense
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { expense_date, category, description, amount, payment_mode, paid_to, remarks } = req.body;
  try {
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Valid expense amount is required' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ error: 'Expense category is required' });
    }

    const { rows } = await db.query(
      `UPDATE inv_expense 
       SET expense_date = $1, category = $2, description = $3, amount = $4, payment_mode = $5, paid_to = $6, remarks = $7 
       WHERE expense_id = $8 RETURNING *`,
      [
        expense_date,
        category.trim(),
        description || null,
        parsedAmount,
        payment_mode || 'CASH',
        paid_to || null,
        remarks || null,
        id,
      ]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE an expense
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await db.query('DELETE FROM inv_expense WHERE expense_id = $1 RETURNING *', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    res.json({ message: 'Expense deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

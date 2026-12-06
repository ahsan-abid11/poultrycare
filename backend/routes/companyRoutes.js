const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM inv_company ORDER BY company_name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { company_name, active } = req.body;
  try {
    const codeResult = await db.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(company_code, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_code FROM inv_company");
    const company_code = codeResult.rows[0].next_code.toString();

    const { rows } = await db.query(
      'INSERT INTO inv_company (company_code, company_name, active) VALUES ($1, $2, $3) RETURNING *',
      [company_code, company_name, active || 'Y']
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { company_code, company_name, active } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE inv_company SET company_code = $1, company_name = $2, active = $3 WHERE company_id = $4 RETURNING *',
      [company_code, company_name, active, id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM inv_company WHERE company_id = $1', [id]);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM inv_unit ORDER BY unit_name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { unit_name, base_unit_id, conversion_factor, active } = req.body;
  try {
    const codeResult = await db.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(unit_code, '\\D', '', 'g'), '')::integer), 0) + 1 AS next_code FROM inv_unit");
    const unit_code = codeResult.rows[0].next_code.toString();

    const { rows } = await db.query(
      'INSERT INTO inv_unit (unit_code, unit_name, base_unit_id, conversion_factor, active) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [unit_code, unit_name, base_unit_id || null, conversion_factor || 1, active || 'Y']
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { unit_code, unit_name, base_unit_id, conversion_factor, active } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE inv_unit SET unit_code = $1, unit_name = $2, base_unit_id = $3, conversion_factor = $4, active = $5 WHERE unit_id = $6 RETURNING *',
      [unit_code, unit_name, base_unit_id || null, conversion_factor || 1, active, id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM inv_unit WHERE unit_id = $1', [id]);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

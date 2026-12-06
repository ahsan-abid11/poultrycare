const express = require('express');
const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const validUser = process.env.ADMIN_USER || 'admin';
  const validPass = process.env.ADMIN_PASSWORD || 'admin';

  if (username !== validUser || password !== validPass) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  res.json({
    token: 'session-' + Date.now(),
    user: { username: validUser, name: 'Admin' },
  });
});

module.exports = router;

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./db');

const companyRoutes = require('./routes/companyRoutes');
const unitRoutes = require('./routes/unitRoutes');
const productRoutes = require('./routes/productRoutes');
const grnRoutes = require('./routes/grnRoutes');
const saleRoutes = require('./routes/saleRoutes');
const saleReturnRoutes = require('./routes/saleReturnRoutes');
const repackRoutes = require('./routes/repackRoutes');
const reportRoutes = require('./routes/reportRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      db: 'disconnected',
      error: err.message || err.code || 'Database unavailable',
    });
  }
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/companies', companyRoutes);
app.use('/api/units', unitRoutes);
app.use('/api/products', productRoutes);
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/grn', grnRoutes);
app.use('/api/sale', saleRoutes);
app.use('/api/sale-return', saleReturnRoutes);
app.use('/api/repack', repackRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/customer-ledger', require('./routes/customerLedgerRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));

const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDist, 'index.html'));
});

const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Local:   http://localhost:${PORT}`);
    console.log(`Network: http://0.0.0.0:${PORT}`);
    if (!process.env.DATABASE_URL) {
      console.warn(
        '[db] DATABASE_URL is not set. Add backend/.env — pages will not load data until PostgreSQL is configured.'
      );
    }
  });
}

module.exports = app;

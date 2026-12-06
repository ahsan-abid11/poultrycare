const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/sales', async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;
    
    // Base WHERE clause
    let dateFilter = "";
    let queryParams = [];
    
    if (fromDate && toDate) {
      dateFilter = " AND m.sale_date BETWEEN $1 AND $2";
      queryParams = [fromDate, toDate];
    } else if (fromDate) {
      dateFilter = " AND m.sale_date >= $1";
      queryParams = [fromDate];
    } else if (toDate) {
      dateFilter = " AND m.sale_date <= $1";
      queryParams = [toDate];
    }

    // Total Sales Amount & Profit
    const salesRes = await db.query(`
      SELECT
        COALESCE(SUM(d.amount), 0) as total_sales_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) as total_sales_profit,
        COUNT(DISTINCT m.sale_id) as total_invoices
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE m.posted = 'Y' ${dateFilter}
    `, queryParams);

    // Total Returns Amount & Profit
    let returnDateFilter = dateFilter.replace(/m\.sale_date/g, 'm.return_date');
    const returnsRes = await db.query(`
      SELECT
        COALESCE(SUM(d.amount), 0) as total_returns_amount,
        COALESCE(SUM(d.amount - (d.qty * COALESCE(p.purchase_price, 0))), 0) as total_returns_profit,
        COUNT(DISTINCT m.return_id) as total_returns
      FROM inv_sale_return_mst m
      JOIN inv_sale_return_det d ON m.return_id = d.return_id
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE m.posted = 'Y' ${returnDateFilter}
    `, queryParams);

    // Total Daily Expenses
    let expenseDateFilter = dateFilter.replace(/m\.sale_date/g, 'expense_date');
    const expensesRes = await db.query(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses
      FROM inv_expense
      WHERE 1=1 ${expenseDateFilter}
    `, queryParams);

    // Product-wise Sales
    const productSalesRes = await db.query(`
      SELECT 
        p.product_id,
        p.product_code,
        p.product_name,
        c.company_name,
        COUNT(DISTINCT m.sale_id) as total_invoices,
        COALESCE(SUM(d.qty), 0) as total_qty,
        COALESCE(SUM(d.amount), 0) as total_amount
      FROM inv_sale_det d
      JOIN inv_sale_mst m ON d.sale_id = m.sale_id
      JOIN inv_product p ON d.product_id = p.product_id
      LEFT JOIN inv_company c ON p.company_id = c.company_id
      WHERE m.posted = 'Y' ${dateFilter}
      GROUP BY p.product_id, p.product_code, p.product_name, c.company_name
      ORDER BY total_amount DESC
    `, queryParams);

    // Customer-wise Sales
    const customerSalesRes = await db.query(`
      SELECT 
        COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer') as customer_name,
        COUNT(DISTINCT m.sale_id) as total_invoices,
        COALESCE(SUM(d.qty), 0) as total_qty,
        COALESCE(SUM(d.amount), 0) as total_amount
      FROM inv_sale_mst m
      JOIN inv_sale_det d ON m.sale_id = d.sale_id
      WHERE m.posted = 'Y' ${dateFilter}
      GROUP BY COALESCE(NULLIF(TRIM(m.customer_name), ''), 'Walk-in Customer')
      ORDER BY total_amount DESC
    `, queryParams);

    // Recent Sales
    const recentSalesRes = await db.query(`
      SELECT m.sale_no, m.sale_date, m.customer_name, COALESCE(SUM(d.amount), 0) as total_amount
      FROM inv_sale_mst m
      LEFT JOIN inv_sale_det d ON m.sale_id = d.sale_id
      WHERE m.posted = 'Y' ${dateFilter}
      GROUP BY m.sale_id, m.sale_no, m.sale_date, m.customer_name
      ORDER BY m.sale_id DESC
      LIMIT 10
    `, queryParams);

    const formattedProductSales = productSalesRes.rows.map(p => ({
      product_id: p.product_id,
      product_code: p.product_code,
      product_name: p.product_name,
      company_name: p.company_name,
      total_invoices: parseInt(p.total_invoices),
      total_qty: parseFloat(p.total_qty),
      total_amount: parseFloat(p.total_amount)
    }));

    const totalSalesProfit = parseFloat(salesRes.rows[0].total_sales_profit);
    const totalReturnsProfit = parseFloat(returnsRes.rows[0].total_returns_profit);
    const grossProfit = totalSalesProfit - totalReturnsProfit;
    const totalExpenses = parseFloat(expensesRes.rows[0].total_expenses);
    const actualProfit = grossProfit - totalExpenses;

    res.json({
      summary: {
        totalSalesAmount: parseFloat(salesRes.rows[0].total_sales_amount),
        totalInvoices: parseInt(salesRes.rows[0].total_invoices),
        totalReturnsAmount: parseFloat(returnsRes.rows[0].total_returns_amount),
        totalReturns: parseInt(returnsRes.rows[0].total_returns),
        totalCustomers: customerSalesRes.rows.length,
        totalProducts: productSalesRes.rows.length,
        grossProfit,
        totalExpenses,
        actualProfit
      },
      topProducts: formattedProductSales,
      productSales: formattedProductSales,
      customerSales: customerSalesRes.rows.map(c => ({
        customer_name: c.customer_name,
        total_invoices: parseInt(c.total_invoices),
        total_qty: parseFloat(c.total_qty),
        total_amount: parseFloat(c.total_amount)
      })),
      recentSales: recentSalesRes.rows
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'backend/routes/saleRoutes.js');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update /last-price route
content = content.replace(
  /SELECT d\.unit_price \s*FROM inv_sale_det d/,
  `SELECT (d.unit_price - (COALESCE(d.discount, 0) / NULLIF(d.qty, 0))) as unit_price 
      FROM inv_sale_det d`
);

// 2. Update /:id route subquery
content = content.replace(
  /\(SELECT d2\.unit_price \s*FROM inv_sale_det d2/,
  `(SELECT (d2.unit_price - (COALESCE(d2.discount, 0) / NULLIF(d2.qty, 0))) 
         FROM inv_sale_det d2`
);

fs.writeFileSync(filePath, content);
console.log('saleRoutes SQL updated for discounted last price');

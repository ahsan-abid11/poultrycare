const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'backend/routes/saleRoutes.js');
let content = fs.readFileSync(filePath, 'utf8');

const oldQuery = `SELECT d.*, p.product_name, p.product_code 
      FROM inv_sale_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.sale_id = $1
      ORDER BY d.sale_det_id ASC`;

const newQuery = `SELECT d.*, p.product_name, p.product_code,
        (SELECT d2.unit_price 
         FROM inv_sale_det d2 
         JOIN inv_sale_mst m2 ON d2.sale_id = m2.sale_id
         WHERE m2.customer_name = (SELECT customer_name FROM inv_sale_mst WHERE sale_id = $1)
           AND d2.product_id = d.product_id
           AND m2.posted = 'Y'
           AND m2.sale_id < $1
         ORDER BY m2.sale_date DESC, m2.sale_id DESC
         LIMIT 1) as last_price
      FROM inv_sale_det d
      JOIN inv_product p ON d.product_id = p.product_id
      WHERE d.sale_id = $1
      ORDER BY d.sale_det_id ASC`;

content = content.replace(oldQuery, newQuery);

fs.writeFileSync(filePath, content);
console.log('saleRoutes GET updated');

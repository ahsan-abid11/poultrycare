const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'backend/routes/saleRoutes.js');
let content = fs.readFileSync(filePath, 'utf8');

// Update POST route
content = content.replace(
  /'INSERT INTO inv_sale_det \(sale_id, product_id, qty, unit_price\) VALUES \(\$1, \$2, \$3, \$4\)',\s*\[sale_id, d.product_id, d.qty, d.unit_price\]/g,
  `'INSERT INTO inv_sale_det (sale_id, product_id, qty, unit_price, discount) VALUES ($1, $2, $3, $4, $5)',
          [sale_id, d.product_id, d.qty, d.unit_price, d.discount || 0]`
);

// Update PUT route
content = content.replace(
  /'INSERT INTO inv_sale_det \(sale_id, product_id, qty, unit_price\) VALUES \(\$1, \$2, \$3, \$4\)',\s*\[id, d.product_id, d.qty, d.unit_price\]/g,
  `'INSERT INTO inv_sale_det (sale_id, product_id, qty, unit_price, discount) VALUES ($1, $2, $3, $4, $5)',
          [id, d.product_id, d.qty, d.unit_price, d.discount || 0]`
);

fs.writeFileSync(filePath, content);
console.log('saleRoutes updated');

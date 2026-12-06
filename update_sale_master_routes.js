const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'backend/routes/saleRoutes.js');
let content = fs.readFileSync(filePath, 'utf8');

// Update POST route
content = content.replace(
  /const { customer_name, remarks, details } = req\.body;/,
  'const { customer_name, remarks, delivery_charges, delivery_type, details } = req.body;'
);
content = content.replace(
  /'INSERT INTO inv_sale_mst \(sale_no, customer_name, remarks\) VALUES \(\$1, \$2, \$3\) RETURNING \*',/,
  `'INSERT INTO inv_sale_mst (sale_no, customer_name, remarks, delivery_charges, delivery_type) VALUES ($1, $2, $3, $4, $5) RETURNING *',`
);
content = content.replace(
  /\[sale_no, customer_name \|\| null, remarks \|\| null\]/,
  `[sale_no, customer_name || null, remarks || null, delivery_charges || 0, delivery_type || null]`
);

// Update PUT route
content = content.replace(
  /const { customer_name, remarks, details } = req\.body;/g,
  'const { customer_name, remarks, delivery_charges, delivery_type, details } = req.body;'
);
content = content.replace(
  /'UPDATE inv_sale_mst SET customer_name = \$1, remarks = \$2 WHERE sale_id = \$3 RETURNING \*',/,
  `'UPDATE inv_sale_mst SET customer_name = $1, remarks = $2, delivery_charges = $4, delivery_type = $5 WHERE sale_id = $3 RETURNING *',`
);
content = content.replace(
  /\[customer_name \|\| null, remarks \|\| null, id\]/,
  `[customer_name || null, remarks || null, id, delivery_charges || 0, delivery_type || null]`
);

fs.writeFileSync(filePath, content);
console.log('saleRoutes updated for delivery fields');

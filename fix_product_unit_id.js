const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/ProductMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// Revert payload mapping hack
content = content.replace(
  /const payload = \{ \.\.\.current, base_unit_id: current\.unit_id \};\s*const res = await fetch\(url, \{\s*method,\s*headers: \{ 'Content-Type': 'application\/json' \},\s*body: JSON\.stringify\(payload\)\s*\}\);/,
  `const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current)
      });`
);

// Replace unit_id with base_unit_id in state initialization
content = content.replace(
  /product_code: '', product_name: '', company_id: '', unit_id: '', pack_size: 1,/g,
  `product_code: '', product_name: '', company_id: '', base_unit_id: '', pack_size: 1,`
);

// Replace current.unit_id with current.base_unit_id
content = content.replace(/current\.unit_id/g, 'current.base_unit_id');

fs.writeFileSync(filePath, content);
console.log('Fixed unit_id issue in ProductMaster');

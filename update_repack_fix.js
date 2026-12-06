const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/RepackMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Fix fetchSingleRepack to map details
content = content.replace(
  /if\(data\.repack_date\) data\.repack_date = new Date\(data\.repack_date\)\.toISOString\(\)\.split\('T'\)\[0\];\s*setCurrent\(data\);/,
  `if(data.repack_date) data.repack_date = new Date(data.repack_date).toISOString().split('T')[0];
      
      if(data.details && data.details.length > 0) {
         const d = data.details[0];
         data.source_product_id = d.from_product_id;
         data.source_qty = d.from_qty;
         data.target_product_id = d.to_product_id;
         data.target_qty = d.to_qty;
      }
      
      setCurrent(data);`
);

// 2. Fix handleSave payload
content = content.replace(
  /const payload = \{\s*source_product_id: current\.source_product_id, source_qty: current\.source_qty,\s*target_product_id: current\.target_product_id, target_qty: current\.target_qty,\s*remarks: current\.remarks\s*\};/,
  `const sourceP = products.find(p => p.product_id === current.source_product_id) || {};
      const targetP = products.find(p => p.product_id === current.target_product_id) || {};
      
      const payload = {
        remarks: current.remarks,
        details: [{
          from_product_id: current.source_product_id,
          from_qty: current.source_qty,
          from_base_qty: parseFloat(current.source_qty) * parseFloat(sourceP.pack_size || 1),
          to_product_id: current.target_product_id,
          to_qty: current.target_qty,
          to_base_qty: parseFloat(current.target_qty) * parseFloat(targetP.pack_size || 1)
        }]
      };`
);

fs.writeFileSync(filePath, content);
console.log('Fixed RepackMaster state mapping and payload');

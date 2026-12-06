const fs = require('fs');
let c = fs.readFileSync('frontend/src/pages/SalesDashboard.jsx', 'utf8');
c = c.replace(/>\$/g, '>PKR ');
c = c.replace(/\$\{formatCurrency/g, 'PKR ${formatCurrency');
fs.writeFileSync('frontend/src/pages/SalesDashboard.jsx', c);

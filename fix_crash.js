const fs = require('fs');
const path = require('path');

const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];
const dir = path.join(__dirname, 'frontend/src/pages');

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // Fix totalAmount reduce
  content = content.replace(
    /const totalAmount = current\.details\.reduce\(/g,
    'const totalAmount = (current.details || []).reduce('
  );

  // Fix details map
  content = content.replace(
    /\{current\.details\.map\(/g,
    '{(current.details || []).map('
  );

  // Fix details filter in handleSave
  content = content.replace(
    /const validDetails = current\.details\.filter\(/g,
    'const validDetails = (current.details || []).filter('
  );

  fs.writeFileSync(filePath, content);
  console.log(`Fixed crash in ${file}`);
});

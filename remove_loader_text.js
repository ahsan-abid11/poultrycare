const fs = require('fs');
const path = require('path');

const filesToRefactor = [
  'frontend/src/pages/CompanyMaster.jsx',
  'frontend/src/pages/CustomerMaster.jsx',
  'frontend/src/pages/ProductMaster.jsx',
  'frontend/src/pages/UnitMaster.jsx',
  'frontend/src/pages/GrnMaster.jsx',
  'frontend/src/pages/SaleMaster.jsx',
  'frontend/src/pages/SaleReturnMaster.jsx',
  'frontend/src/pages/RepackMaster.jsx'
];

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace the processing text line with empty string
  content = content.replace(/<div className="text-slate-600 font-bold text-\[11px\] tracking-wider uppercase">Processing<\/div>\s*/g, '');
  
  // optionally remove the mb-2 from the spinner since there is no text below it anymore
  content = content.replace(/border-t-transparent rounded-full animate-spin mb-2/g, 'border-t-transparent rounded-full animate-spin');
  
  // also let's change width from 150px to something smaller like 80px so it doesn't look weirdly wide without text.
  content = content.replace(/w-\[150px\] py-4/g, 'w-16 h-16');

  fs.writeFileSync(filePath, content);
  console.log("Updated loader text in " + file);
}

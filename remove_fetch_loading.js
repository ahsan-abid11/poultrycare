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

  // We can just find blocks starting with `const fetch` and replace setLoading in them.
  // A simpler way using regex to match the fetch function blocks:
  content = content.replace(/(const fetch[A-Za-z]+\s*=\s*async\s*\([^)]*\)\s*=>\s*{[\s\S]*?)(};)/g, (match) => {
    return match
      .replace(/\s*setLoading\(true\);/g, '')
      .replace(/\s*setLoading\(false\);/g, '');
  });

  fs.writeFileSync(filePath, content);
  console.log("Removed setLoading from fetch functions in " + file);
}

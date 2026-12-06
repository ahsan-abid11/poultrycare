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

const loaderContent = `      {loading && (
        <div className="fixed inset-0 bg-slate-900/40 z-[100] flex flex-col items-center justify-center backdrop-blur-sm">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <div className="text-white font-bold text-lg tracking-wide">Processing...</div>
        </div>
      )}`;

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  // Skip if already added
  if (content.includes('backdrop-blur-sm')) continue;

  // Find the return statement and insert the loader
  content = content.replace(
    /return\s*\(\s*<div className="flex flex-col h-full bg-transparent">/,
    `return (\n    <div className="flex flex-col h-full bg-transparent">\n${loaderContent}`
  );

  fs.writeFileSync(filePath, content);
  console.log("Added loader to " + file);
}

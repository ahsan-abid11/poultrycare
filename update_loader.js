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

const oldLoaderContentRegex = /\{\s*loading\s*&&\s*\(\s*<div className="fixed inset-0 bg-slate-900\/40 z-\[100\] flex flex-col items-center justify-center backdrop-blur-sm">[\s\S]*?<\/div>\s*\)\}/g;

const newLoaderContent = `{loading && (
        <div className="fixed inset-0 bg-slate-900/10 z-[100] flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-xl w-[150px] py-4 flex flex-col items-center justify-center border border-slate-100">
            <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2"></div>
            <div className="text-slate-600 font-bold text-[11px] tracking-wider uppercase">Processing</div>
          </div>
        </div>
      )}`;

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  content = content.replace(oldLoaderContentRegex, newLoaderContent);

  fs.writeFileSync(filePath, content);
  console.log("Updated loader in " + file);
}

const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');

  // Fix LOV input padding and border-radius inside the grid
  content = content.replace(/className="w-full px-4 py-2\.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500 truncate"/g, 
    'className="w-full h-full px-2 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 text-slate-800 text-sm focus:outline-none truncate disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none"');

  // Fix the container flex for the LOV input
  content = content.replace(/<div className="flex w-full h-full bg-white focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">/g, 
    '<div className="flex w-full h-full bg-transparent focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">');

  // Remove the zero state check for empty table since we always have 20 rows
  content = content.replace(/\{current\.details\.length === 0 && \([\s\S]*?\}\)/g, '');

  // Add Row button might still be there, let's keep it but just style it.

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file} second pass`);
});

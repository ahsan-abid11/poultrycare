const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Pad details on fetch
  content = content.replace(/if\(!data\.details\) data\.details = \[\];/g, 
    `if(!data.details) data.details = [];\n      while(data.details.length < 20) data.details.push({ product_id: '', qty: '', unit_price: '', amount: 0 });`);

  // 2. Pad details on clear
  content = content.replace(/details: \[\]/g, 
    `details: Array.from({length: 20}, () => ({ product_id: '', qty: '', unit_price: '', amount: 0 }))`);

  // 3. Make table excel-like
  content = content.replace(/<table className="w-full text-sm text-left">/g, 
    `<table className="w-full text-sm text-left border-collapse border border-slate-300">`);

  // 4. Update thead and th
  content = content.replace(/<thead className="text-xs font-bold text-slate-500 bg-white border-b border-slate-200">/g, 
    `<thead className="text-xs font-bold text-slate-700 bg-slate-100">`);
  
  content = content.replace(/<th className="px-4 py-3/g, `<th className="border border-slate-300 px-2 py-1`);

  // 5. Update tbody and td
  content = content.replace(/<tbody className="divide-y divide-slate-100 bg-white">/g, 
    `<tbody className="bg-white">`);
  
  content = content.replace(/<tr key=\{idx\} className="hover:bg-slate-50 transition-colors">/g, 
    `<tr key={idx} className="hover:bg-slate-50">`);

  content = content.replace(/<td className="px-4 py-2">/g, `<td className="border border-slate-300 p-0">`);
  content = content.replace(/<td className="px-4 py-2 text-center">/g, `<td className="border border-slate-300 p-0 text-center">`);
  content = content.replace(/<td className="px-4 py-2 text-right/g, `<td className="border border-slate-300 px-2 py-1 text-right`);

  // 6. Update inputs inside table
  // Product LOV input
  content = content.replace(/<div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500\/20 focus-within:border-indigo-500">/g, 
    `<div className="flex w-full h-full bg-white focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">`);
  
  content = content.replace(/<input type="text" className="w-full px-4 py-2\.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 text-sm focus:outline-none rounded-l-lg truncate" value=\{rowProd\.product_name \|\| ''\} readOnly \/>/g, 
    `<input type="text" className="w-full px-2 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 text-slate-800 text-sm focus:outline-none truncate" value={rowProd.product_name || ''} readOnly />`);

  // General inputs inside table
  content = content.replace(/className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-sm text-right focus:outline-none focus:ring-2 focus:ring-indigo-500\/20 focus:border-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"/g, 
    `className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none"`);

  // 7. Update Add Row button visibility
  content = content.replace(/<button onClick=\{handleAddRow\}/g, 
    `<button onClick={handleAddRow}`);

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file}`);
});

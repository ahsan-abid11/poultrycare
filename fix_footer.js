const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // Add sticky bottom to tfoot
  content = content.replace(/<tfoot className="bg-slate-50 border-t border-slate-200">/g, 
    '<tfoot className="bg-slate-50 border-t border-slate-200 sticky bottom-0 z-20 shadow-[0_-2px_4px_rgba(0,0,0,0.05)]">');

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file} footer`);
});

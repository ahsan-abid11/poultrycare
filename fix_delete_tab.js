const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const targetFiles = ['GrnMaster.jsx', 'SaleMaster.jsx', 'SaleReturnMaster.jsx'];

targetFiles.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // Add tabIndex="-1" to delete buttons
  content = content.replace(/<button onClick=\{\(\) => handleRemoveRow\(idx\)\} className="/g, 
    '<button tabIndex="-1" onClick={() => handleRemoveRow(idx)} className="');

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file} delete buttons`);
});

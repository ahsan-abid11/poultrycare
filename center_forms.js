const fs = require('fs');
const path = require('path');

const filesToRefactor = [
  'frontend/src/pages/GrnMaster.jsx',
  'frontend/src/pages/SaleMaster.jsx',
  'frontend/src/pages/SaleReturnMaster.jsx',
  'frontend/src/pages/RepackMaster.jsx'
];

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace max-w-6xl mb-8 with max-w-4xl mx-auto mb-8
  content = content.replace(/className="grid grid-cols-3 gap-6 max-w-6xl mb-8"/g, 'className="grid grid-cols-3 gap-4 max-w-4xl mx-auto mb-6"');
  
  // For RepackMaster
  content = content.replace(/className="grid grid-cols-2 gap-6 max-w-4xl mb-4"/g, 'className="grid grid-cols-2 gap-4 max-w-2xl mx-auto mb-6"');

  // Let's also reduce the padding of the inputs to make them less bulky
  // py-2.5 -> py-2
  content = content.replace(/py-2\.5/g, 'py-1.5');
  content = content.replace(/px-4/g, 'px-3');

  fs.writeFileSync(filePath, content);
  console.log("Updated " + file);
}

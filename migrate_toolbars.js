const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend', 'src', 'pages');
const files = [
  'UnitMaster.jsx',
  'ProductMaster.jsx',
  'GrnMaster.jsx',
  'SaleMaster.jsx',
  'SaleReturnMaster.jsx',
  'RepackMaster.jsx'
];

files.forEach(file => {
  const filePath = path.join(dir, file);
  if (!fs.existsSync(filePath)) return;

  let content = fs.readFileSync(filePath, 'utf-8');

  // Add import if not present
  if (!content.includes('createPortal')) {
    content = content.replace(/import {([^}]+)} from 'react';/, "import { $1 } from 'react';\nimport { createPortal } from 'react-dom';");
  }

  // Find the return statement and add headerActions
  if (!content.includes('const headerActions = document.getElementById')) {
    content = content.replace(/  return \(/, "  const headerActions = document.getElementById('header-actions');\n\n  return (");
  }

  // Replace the toolbar div
  const toolbarRegex = /<div className="bg-gray-50\/80 border-b border-gray-100 p-4 flex space-x-3 items-center backdrop-blur-sm">([\s\S]*?)<\/div>/;
  const match = content.match(toolbarRegex);
  
  if (match) {
    const buttons = match[1];
    const portalCode = `{headerActions && createPortal(\n  <>\n${buttons}  </>,\n  headerActions\n)}`;
    content = content.replace(toolbarRegex, portalCode);
  }

  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file}`);
});

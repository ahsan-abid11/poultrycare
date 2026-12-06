const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jsx'));

files.forEach(file => {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Add createPortal import
  if (!content.includes("import { createPortal }")) {
    content = content.replace(/(import .*?;)/, "$1\nimport { createPortal } from 'react-dom';");
  }

  // 2. Extract Title and Buttons, then replace the whole Breadcrumbs+Header block
  const breadcrumbRegex = /{\/\* Breadcrumbs \*\/}[\s\S]*?{\/\* Page Header \*\/}[\s\S]*?<h1[^>]*>(.*?)<\/h1>[\s\S]*?<div className="flex items-center space-x-\d[^>]*>([\s\S]*?)<\/div>\s*<\/div>/;

  const match = content.match(breadcrumbRegex);
  if (match) {
    const title = match[1];
    let buttons = match[2];
    
    // Make buttons smaller (text-sm -> text-xs, px-4 py-2 -> px-3 py-1.5)
    buttons = buttons.replace(/px-4 py-2/g, 'px-3 py-1.5');
    buttons = buttons.replace(/px-6 py-2\.5/g, 'px-3 py-1.5'); // for Ledger run button
    buttons = buttons.replace(/text-sm/g, 'text-xs');
    buttons = buttons.replace(/mr-2/g, 'mr-1');
    buttons = buttons.replace(/w-4 h-4/g, 'w-3.5 h-3.5'); // make icons slightly smaller

    const portalCode = `
      {document.getElementById('navbar-portal-target') && createPortal(
        <>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-bold text-slate-800">${title}</span>
          </div>
          <div className="flex items-center space-x-2">
            ${buttons.trim()}
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}`;

    content = content.replace(breadcrumbRegex, portalCode.trim());
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${file}`);
  } else {
    console.log(`Could not match header in ${file}`);
  }
});

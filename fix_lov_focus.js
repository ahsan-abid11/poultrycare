const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jsx'));

files.forEach(file => {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  // 1. Add focus-within styles to the container div
  const divRegex = /className="flex shadow-sm rounded-lg border border-slate-300 bg-white"/g;
  if (divRegex.test(content)) {
    content = content.replace(divRegex, 'className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500"');
    changed = true;
  }

  // 2. Add focus background to the readOnly input
  // The input has class starting with w-full px-... bg-transparent
  const inputRegex = /className="w-full px-[^"]+bg-transparent([^"]*?)"/g;
  if (inputRegex.test(content)) {
    content = content.replace(inputRegex, (match, p1) => {
      if (!p1.includes('focus:bg-indigo-50')) {
        return `className="w-full px-4 py-2.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors${p1}"`;
      }
      return match;
    });
    // For smaller padding ones (like in tables)
    content = content.replace(/className="w-full px-3 py-2 bg-transparent([^"]*?)"/g, (match, p1) => {
      if (!p1.includes('focus:bg-indigo-50')) {
        return `className="w-full px-3 py-2 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors${p1}"`;
      }
      return match;
    });
    changed = true;
  }

  // 3. Add tabIndex="-1" to the LOV button
  const btnRegex = /<button[^>]*onClick={\(\) => setLovConfig\([^)]*\)}[^>]*>/g;
  if (btnRegex.test(content)) {
    content = content.replace(btnRegex, (match) => {
      if (!match.includes('tabIndex')) {
        return match.replace('<button ', '<button tabIndex="-1" ');
      }
      return match;
    });
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${file}`);
  }
});

const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jsx'));

files.forEach(file => {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  // Single line `if(data.length > 0 && !current...`
  const regex1 = /if\s*\(\s*data\.length\s*>\s*0\s*&&\s*!current\.[^\)]+\)\s*.*?;/g;
  
  // Multi line `if(data.length > 0 && !current... { setCurrent(...) }`
  const regex2 = /if\s*\(\s*data\.length\s*>\s*0\s*&&\s*!current\.[^\)]+\)\s*\{\s*setCurrent\([^)]+\);\s*\}/g;

  let newContent = content.replace(regex1, '');
  newContent = newContent.replace(regex2, '');

  if (content !== newContent) {
    fs.writeFileSync(filePath, newContent);
    console.log(`Updated ${file}`);
  }
});

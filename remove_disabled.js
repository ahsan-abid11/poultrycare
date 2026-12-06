const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend/src/pages');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.jsx'));

files.forEach(file => {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace 'readOnly disabled' with 'readOnly'
  if (content.includes('readOnly disabled')) {
    content = content.replace(/readOnly disabled/g, 'readOnly');
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${file}`);
  }
});

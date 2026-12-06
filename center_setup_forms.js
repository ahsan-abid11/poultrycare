const fs = require('fs');
const path = require('path');

const filesToRefactor = [
  'frontend/src/pages/CompanyMaster.jsx',
  'frontend/src/pages/CustomerMaster.jsx',
  'frontend/src/pages/ProductMaster.jsx',
  'frontend/src/pages/UnitMaster.jsx'
];

for (const file of filesToRefactor) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  let content = fs.readFileSync(filePath, 'utf8');

  // Center and shrink max-w classes
  content = content.replace(/max-w-xl(?!\smx-auto)/g, 'max-w-sm mx-auto');
  content = content.replace(/max-w-2xl(?!\smx-auto)/g, 'max-w-md mx-auto');
  content = content.replace(/max-w-3xl(?!\smx-auto)/g, 'max-w-lg mx-auto');
  content = content.replace(/max-w-4xl(?!\smx-auto)/g, 'max-w-xl mx-auto');
  content = content.replace(/max-w-5xl(?!\smx-auto)/g, 'max-w-2xl mx-auto');
  content = content.replace(/max-w-6xl(?!\smx-auto)/g, 'max-w-3xl mx-auto');

  // In case they already had mx-auto, let's shrink them too:
  content = content.replace(/max-w-xl mx-auto/g, 'max-w-sm mx-auto');
  content = content.replace(/max-w-2xl mx-auto/g, 'max-w-md mx-auto');
  content = content.replace(/max-w-3xl mx-auto/g, 'max-w-lg mx-auto');
  content = content.replace(/max-w-4xl mx-auto/g, 'max-w-xl mx-auto');
  content = content.replace(/max-w-5xl mx-auto/g, 'max-w-2xl mx-auto');
  content = content.replace(/max-w-6xl mx-auto/g, 'max-w-3xl mx-auto');

  // Shrink input padding to make them look compact
  content = content.replace(/py-2\.5/g, 'py-1.5');
  content = content.replace(/px-4/g, 'px-3');

  fs.writeFileSync(filePath, content);
  console.log("Updated setup forms " + file);
}

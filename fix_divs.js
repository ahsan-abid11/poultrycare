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
  if (!fs.existsSync(filePath)) {
    continue;
  }
  let content = fs.readFileSync(filePath, 'utf8');

  // Fix double gap-6 div
  content = content.replace(
    /<div className="flex flex-1 gap-6 overflow-hidden">\s*\{\/\* Drawer Overlay \*\/\}/g,
    "{/* Drawer Overlay */}"
  );

  content = content.replace(
    /<\/div>\s*<div className="flex flex-1 gap-6 overflow-hidden">\s*<div className="flex-1 bg-white/g,
    "</div>\n      <div className=\"flex-1 bg-white"
  );
  
  // also need to remove one trailing </div> since we removed one opening div?
  // the first one removed: <div className="flex flex-1 gap-6 overflow-hidden">
  // wait, the original file had:
  // <div className="flex flex-1 gap-6 overflow-hidden">
  //   <div w-[30%]>...</div>
  //   <div flex-1 bg-white>...</div>
  // </div>
  // 
  // I replaced `<div w-[30%]>...<div flex-1 bg-white` with `drawerWrapper + <div flex-1 bg-white`
  // So the original `<div className="flex flex-1 gap-6 overflow-hidden">` was left untouched.
  // And my replacement ADDED a `<div className="flex flex-1 gap-6 overflow-hidden">` right after the drawer content!
  //
  // Let's just remove the one I added.
  // In drawerWrapper, I had:
  //       <div className="flex flex-1 gap-6 overflow-hidden">
  //         <div className="flex-1
  //
  // Let's remove this added wrapper.
  
  // Replace:
  //       <div className="flex flex-1 gap-6 overflow-hidden">
  //         <div className="flex-1 bg-white rounded-2xl
  // With:
  //         <div className="flex-1 bg-white rounded-2xl

  // wait, let's just do it cleanly by replacing exactly what I added.
  content = content.replace(
    /<div className="flex flex-1 gap-6 overflow-hidden">\s*<div className="flex-1 bg-white rounded-2xl/g,
    '<div className="flex-1 bg-white rounded-2xl'
  );

  fs.writeFileSync(filePath, content);
}
console.log("Fixed double divs");

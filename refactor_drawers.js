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
    console.log(`File not found: ${file}`);
    continue;
  }
  let content = fs.readFileSync(filePath, 'utf8');

  // Add state for Drawer
  if (!content.includes('const [isDrawerOpen')) {
    content = content.replace(
      /const \[search, setSearch\] = useState\(''\);/,
      "const [search, setSearch] = useState('');\n  const [isDrawerOpen, setIsDrawerOpen] = useState(false);"
    );
  }

  // Add Find button to toolbar
  if (!content.includes('> Find\n')) {
    content = content.replace(
      /<div className="flex items-center space-x-2">/,
      `<div className="flex items-center space-x-2">
            <button onClick={() => setIsDrawerOpen(true)} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg> Find
            </button>
            <div className="w-px h-6 bg-slate-300 mx-1"></div>`
    );
  }

  // Extract the sidebar div (w-[30%])
  // We need to find the start of the sidebar div
  const sidebarRegex = /<div className="w-\[30%\] bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-w-\[280px\]">([\s\S]*?)<div className="flex-1/g;
  
  let match = sidebarRegex.exec(content);
  if (match) {
    const sidebarContent = match[0].replace('<div className="flex-1', '');
    
    // Create drawer overlay and content
    const drawerWrapper = `
      {/* Drawer Overlay */}
      {isDrawerOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-40 transition-opacity" onClick={() => setIsDrawerOpen(false)} />
      )}
      
      {/* Drawer Content */}
      <div className={\`fixed top-0 right-0 h-full w-[400px] bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col \${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}\`}>
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h2 className="font-bold text-slate-800 text-lg">Transactions List</h2>
          <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 p-1 rounded-full transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="flex-1 overflow-hidden flex flex-col">
          ${sidebarContent.replace(/<div className="w-\[30%\] bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-w-\[280px\]">/, '<div className="flex flex-col flex-1 overflow-hidden h-full">')}
        </div>
      </div>

      <div className="flex flex-1 gap-6 overflow-hidden">
        <div className="flex-1`;
    
    content = content.replace(sidebarRegex, drawerWrapper);
    
    // Also change onClick={() => { setCurrent(r); fetchSingleSale(r.sale_id); }}
    // To also close the drawer.
    // e.g. onClick={() => { setCurrent(r); fetchSingleRepack(r.repack_id); setIsDrawerOpen(false); }}
    content = content.replace(/fetchSingle([a-zA-Z]+)\(r\.([a-zA-Z_]+)\);\s*}}/g, "fetchSingle$1(r.$2); setIsDrawerOpen(false); }}");
  }

  // Handle the gap-6 class if it was changed
  // We can just write it back
  fs.writeFileSync(filePath, content);
  console.log(`Updated ${file}`);
}

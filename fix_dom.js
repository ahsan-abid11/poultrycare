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

  // Extract the main components from the broken layout
  // 1. the list header (e.g. "Sales", "GRNs")
  const listHeaderMatch = content.match(/<div className="p-5 border-b border-slate-100 flex items-center justify-between">([\s\S]*?)<\/div>/);
  // 2. the search input div
  const searchInputMatch = content.match(/<div className="p-4 border-b border-slate-100">\s*<div className="relative">([\s\S]*?)<\/div>\s*<\/div>/);
  // 3. the table div (ends right before the Form div)
  const tableMatch = content.match(/<div className="flex-1 overflow-auto p-2">([\s\S]*?)<\/table>\s*<\/div>/);
  
  // 4. the main form div
  const formMatch = content.match(/<div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">([\s\S]*?)(?:<LovModal|<\/div>\s*\);\s*\})/);
  const formContentAlternative = content.match(/<div className="flex-1 bg-white rounded-2xl flex flex-col overflow-hidden">([\s\S]*?)(?:<LovModal|<\/div>\s*\);\s*\})/);
  
  const formClass = content.includes('shadow-sm border border-slate-200') ? 
    '<div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">' : 
    '<div className="flex-1 bg-white rounded-2xl flex flex-col overflow-hidden">';
  const formInner = (formMatch ? formMatch[1] : (formContentAlternative ? formContentAlternative[1] : '')).trim();

  // 5. extract LovModals
  const modalsMatch = content.match(/(<LovModal[\s\S]*?)<\/div>\s*\);\s*\}/);
  const modals = modalsMatch ? modalsMatch[1].trim() : '';

  // Now extract the top part of the file before the "Drawer Overlay"
  // Actually, let's just match up to the end of the Navbar portal, which is just before the main split.
  const portalEndMatch = content.match(/([\s\S]*?document\.getElementById\('navbar-portal-target'\)\s*\)\s*})/);
  
  if (!portalEndMatch || !listHeaderMatch || !searchInputMatch || !tableMatch || !formInner) {
    console.log("Failed to parse " + file);
    continue;
  }

  const newContent = `${portalEndMatch[1]}

      <div className="flex flex-1 gap-6 overflow-hidden">
        {isDrawerOpen && (
          <div className="fixed inset-0 bg-slate-900/50 z-40 transition-opacity" onClick={() => setIsDrawerOpen(false)} />
        )}
        
        <div className={\`fixed top-0 right-0 h-full w-[400px] bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col \${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}\`}>
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h2 className="font-bold text-slate-800 text-lg">Transactions List</h2>
            <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 p-1 rounded-full transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              ${listHeaderMatch[1].trim()}
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                ${searchInputMatch[1].trim()}
              </div>
            </div>
            <div className="flex-1 overflow-auto p-2">
              ${tableMatch[1].trim()}
              </table>
            </div>
          </div>
        </div>

        ${formClass}
          ${formInner}
        </div>
      </div>
      
      ${modals}
    </div>
  );
}
`;

  fs.writeFileSync(filePath, newContent);
  console.log("Fixed " + file);
}

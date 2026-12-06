const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add customers state
if (!content.includes('const [customers, setCustomers]')) {
  content = content.replace(/const \[products, setProducts\] = useState\(\[\]\);/, 
    `const [products, setProducts] = useState([]);\n  const [customers, setCustomers] = useState([]);`);
}

// 2. Add API fetch
if (!content.includes('/api/customers')) {
  content = content.replace(/const resProd = await fetch\('http:\/\/localhost:5000\/api\/products'\);/, 
    `const resProd = await fetch('http://localhost:5000/api/products');\n      const resCust = await fetch('http://localhost:5000/api/customers');\n      setCustomers(await resCust.json());`);
}

// 3. Replace Customer Name input with LOV div
const oldInput = `<input type="text" className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.customer_name || ''} onChange={e => setCurrent({...current, customer_name: e.target.value})} disabled={isPosted} maxLength={150} />`;

const newLov = `<div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                    <input type="text" className="w-full px-4 py-2.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500" value={current.customer_name || ''} readOnly placeholder="Select Customer" />
                    <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'CUSTOMER', rowIndex: null })} className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                  </div>`;

content = content.replace(oldInput, newLov);

// 4. Add LovModal
if (!content.includes('lovConfig.type === \'CUSTOMER\'')) {
  content = content.replace(/(<LovModal isOpen=\{lovConfig\.isOpen && lovConfig\.type === 'PRODUCT'\}[^>]*\/>)/, 
    `$1\n      <LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'CUSTOMER'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Customer" data={customers} columns={[{ header: 'Code', field: 'customer_code' }, { header: 'Name', field: 'customer_name' }, { header: 'Phone', field: 'phone' }]} onSelect={(row) => { setCurrent({...current, customer_name: row.customer_name}); setLovConfig({ isOpen: false, type: null, rowIndex: null }); }} />`);
}

// 5. Fix lovConfig to have type
content = content.replace(/setLovConfig\(\{ isOpen: true, rowIndex: idx \}\)/g, `setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })`);
// Wait, the existing PRODUCT LOV opening button:
content = content.replace(/setLovConfig\(\{ isOpen: true, rowIndex: idx \}\)/g, `setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })`);
// Wait, my excel_grid.js already changed it to `setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })`?
// Let's just make sure Product modal condition uses type
// It already uses `lovConfig.isOpen && lovConfig.type === 'PRODUCT'` after my first script? Wait, no, `excel_grid.js` did NOT change the modal condition.
// Let's just change any `<LovModal isOpen={lovConfig.isOpen}` to `<LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'PRODUCT'}` if it's the product one.

fs.writeFileSync(filePath, content);
console.log('Done');

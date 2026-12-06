const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const oldInput = `<input type="text" className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.customer_name || ''} onChange={e => setCurrent({...current, customer_name: e.target.value})} disabled={isPosted} maxLength={150} />`;
const newLov = `<div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                    <input type="text" className="w-full px-4 py-2.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500" value={current.customer_name || ''} readOnly placeholder="Select Customer" />
                    <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'CUSTOMER', rowIndex: null })} className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                  </div>`;
content = content.replace(oldInput, newLov);

// Add product type to product button
content = content.replace(/setLovConfig\(\{ isOpen: true, rowIndex: idx \}\)/g, `setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })`);

// Replace LovModal
const oldLovModal = `<LovModal isOpen={lovConfig.isOpen} onClose={() => setLovConfig({ isOpen: false, rowIndex: null })} title="Select Product" data={products} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }, { header: 'Company', field: 'company_name' }]} onSelect={(row) => { handleDetailChange(lovConfig.rowIndex, 'product_id', row.product_id); setLovConfig({ isOpen: false, rowIndex: null }); }} />`;
const newLovModal = `<LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'PRODUCT'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Product" data={products} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }, { header: 'Company', field: 'company_name' }]} onSelect={(row) => { handleDetailChange(lovConfig.rowIndex, 'product_id', row.product_id); setLovConfig({ isOpen: false, type: null, rowIndex: null }); }} />
      <LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'CUSTOMER'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Customer" data={customers} columns={[{ header: 'Code', field: 'customer_code' }, { header: 'Name', field: 'customer_name' }, { header: 'Phone', field: 'phone' }]} onSelect={(row) => { setCurrent({...current, customer_name: row.customer_name}); setLovConfig({ isOpen: false, type: null, rowIndex: null }); }} />`;

content = content.replace(oldLovModal, newLovModal);

fs.writeFileSync(filePath, content);
console.log('UI updated');

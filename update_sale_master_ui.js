const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Initial State update
content = content.replace(
  /customer_name: '', remarks: '', posted: 'N',/g,
  `customer_name: '', remarks: '', delivery_charges: '', delivery_type: '', posted: 'N',`
);

// 2. handleSave payload update
content = content.replace(
  /const payload = \{ customer_name: current\.customer_name, remarks: current\.remarks, details: validDetails \};/g,
  `const payload = { customer_name: current.customer_name, remarks: current.remarks, delivery_charges: current.delivery_charges || 0, delivery_type: current.delivery_type, details: validDetails };`
);

// 3. UI update in master block
const oldMasterUI = `                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Remarks</label>
                  <input type="text" className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.remarks || ''} onChange={e => setCurrent({...current, remarks: e.target.value})} disabled={isPosted} maxLength={200} />
                </div>`;
const newMasterUI = `                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Delivery Type</label>
                  <select className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.delivery_type || ''} onChange={e => setCurrent({...current, delivery_type: e.target.value})} disabled={isPosted}>
                    <option value="">Select Delivery</option>
                    <option value="BYKEA">Bykea</option>
                    <option value="LEOPARDS">Leopards</option>
                    <option value="OWN">Own Rider</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Delivery Charges</label>
                  <input type="number" step="any" min="0" className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.delivery_charges || ''} onChange={e => setCurrent({...current, delivery_charges: e.target.value})} disabled={isPosted} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Remarks</label>
                  <input type="text" className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.remarks || ''} onChange={e => setCurrent({...current, remarks: e.target.value})} disabled={isPosted} maxLength={200} />
                </div>`;
content = content.replace(oldMasterUI, newMasterUI);

// 4. Update totalAmount calc to include delivery charges
content = content.replace(
  /const totalAmount = \(current\.details \|\| \[\]\)\.reduce\(\(sum, d\) => sum \+ \(parseFloat\(d\.amount\) \|\| 0\), 0\);/g,
  `const totalAmount = (current.details || []).reduce((sum, d) => sum + (parseFloat(d.amount) || 0), 0) + (parseFloat(current.delivery_charges) || 0);`
);

// 5. Update UI grid layout (from grid-cols-2 to grid-cols-4 or grid-cols-5)
content = content.replace(
  /<div className="grid grid-cols-2 gap-6 p-6">/g,
  `<div className="grid grid-cols-2 lg:grid-cols-5 gap-6 p-6">`
);

fs.writeFileSync(filePath, content);
console.log('SaleMaster UI updated for delivery fields');

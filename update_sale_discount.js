const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Initial State
content = content.replace(
  /details: Array\.from\(\{length: 20\}, \(\) => \(\{ product_id: '', qty: '', unit_price: '', amount: 0 \}\)\)/g,
  `details: Array.from({length: 20}, () => ({ product_id: '', qty: '', unit_price: '', discount: '', amount: 0 }))`
);

// 2. handleDetailChange amount calculation
content = content.replace(
  /if \(field === 'qty' \|\| field === 'unit_price'\) \{\s*const q = parseFloat\(newDetails\[index\].qty\) \|\| 0;\s*const p = parseFloat\(newDetails\[index\].unit_price\) \|\| 0;\s*newDetails\[index\].amount = q \* p;\s*\}/,
  `if (field === 'qty' || field === 'unit_price' || field === 'discount') {
      const q = parseFloat(newDetails[index].qty) || 0;
      const p = parseFloat(newDetails[index].unit_price) || 0;
      const d = parseFloat(newDetails[index].discount) || 0;
      newDetails[index].amount = (q * p) - d;
    }`
);

// Also the product selection branch:
content = content.replace(
  /newDetails\[index\].amount = q \* \(prod\.retail_price \|\| 0\);/g,
  `const d = parseFloat(newDetails[index].discount) || 0;
        newDetails[index].amount = (q * (prod.retail_price || 0)) - d;`
);

// 3. Grid Table Header
content = content.replace(
  /<th className="border border-slate-300 px-2 py-1 w-\[15%\] text-right">Quantity<\/th>\s*<th className="border border-slate-300 px-2 py-1 w-\[15%\] text-right">Unit Price<\/th>/,
  `<th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Quantity</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Discount</th>`
);

// 4. Grid Table Body Columns
const oldCols = `<td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.unit_price || ''} onChange={e => handleDetailChange(idx, 'unit_price', e.target.value)} disabled={isPosted} />
                            </td>`;
const newCols = `<td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.unit_price || ''} onChange={e => handleDetailChange(idx, 'unit_price', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none text-red-600" value={row.discount || ''} onChange={e => handleDetailChange(idx, 'discount', e.target.value)} disabled={isPosted} />
                            </td>`;
content = content.replace(oldCols, newCols);

// 5. Grid Table Footer colspan
content = content.replace(
  /<td colSpan="4" className="border border-slate-300 px-4 py-3 text-right font-bold text-slate-600">TOTAL AMOUNT:<\/td>/g,
  `<td colSpan="5" className="border border-slate-300 px-4 py-3 text-right font-bold text-slate-600">TOTAL AMOUNT:</td>`
);

fs.writeFileSync(filePath, content);
console.log('Grid ui discount updated');

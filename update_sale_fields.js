const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update handleDetailChange to calculate discounted_price
content = content.replace(
  /const d = parseFloat\(newDetails\[index\]\.discount\) \|\| 0;\s*newDetails\[index\]\.amount = \(q \* p\) - d;/,
  `const d = parseFloat(newDetails[index].discount) || 0;
      newDetails[index].amount = (q * p) - d;
      newDetails[index].discounted_price = q > 0 ? (p - (d / q)) : p;`
);

content = content.replace(
  /const d = parseFloat\(newDetails\[index\]\.discount\) \|\| 0;\s*newDetails\[index\]\.amount = \(q \* \(prod\.retail_price \|\| 0\)\) - d;/,
  `const d = parseFloat(newDetails[index].discount) || 0;
        const rp = prod.retail_price || 0;
        newDetails[index].amount = (q * rp) - d;
        newDetails[index].discounted_price = q > 0 ? (rp - (d / q)) : rp;`
);

// 2. Update table headers
const oldThead = `<th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Discount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Amount</th>`;
const newThead = `<th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Actual Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Discount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Net Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Amount</th>`;
content = content.replace(oldThead, newThead);

// 3. Update table body columns
const oldCols = `<td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none text-red-600" value={row.discount || ''} onChange={e => handleDetailChange(idx, 'discount', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-bold text-slate-700 bg-slate-50/50">`;

const newCols = `<td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none text-red-600" value={row.discount || ''} onChange={e => handleDetailChange(idx, 'discount', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-bold text-indigo-600 bg-indigo-50/30">
                              {Number(((parseFloat(row.unit_price)||0) - ((parseFloat(row.discount)||0)/(parseFloat(row.qty)||1))) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-bold text-slate-700 bg-slate-50/50">`;
content = content.replace(oldCols, newCols);

// 4. Update Footer Colspan
content = content.replace(/colSpan="5"/g, 'colSpan="6"');

fs.writeFileSync(filePath, content);
console.log('Grid fields updated');

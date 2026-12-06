const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/pages/SaleMaster.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update handleDetailChange to be async
const oldHandleDetail = `const handleDetailChange = (index, field, value) => {
    if(isPosted) return;
    const newDetails = [...current.details];
    newDetails[index][field] = value;

    if (field === 'qty' || field === 'unit_price') {
      const q = parseFloat(newDetails[index].qty) || 0;
      const p = parseFloat(newDetails[index].unit_price) || 0;
      newDetails[index].amount = q * p;
    }

    if (field === 'product_id') {
      const prod = products.find(p => p.product_id === value);
      if (prod) {
        newDetails[index].unit_price = prod.retail_price || 0;
        const q = parseFloat(newDetails[index].qty) || 0;
        newDetails[index].amount = q * (prod.retail_price || 0);
      }
    }

    setCurrent({...current, details: newDetails});
  };`;

const newHandleDetail = `const handleDetailChange = async (index, field, value) => {
    if(isPosted) return;
    const newDetails = [...current.details];
    newDetails[index][field] = value;

    if (field === 'qty' || field === 'unit_price') {
      const q = parseFloat(newDetails[index].qty) || 0;
      const p = parseFloat(newDetails[index].unit_price) || 0;
      newDetails[index].amount = q * p;
    }

    if (field === 'product_id') {
      const prod = products.find(p => p.product_id === value);
      if (prod) {
        newDetails[index].unit_price = prod.retail_price || 0;
        const q = parseFloat(newDetails[index].qty) || 0;
        newDetails[index].amount = q * (prod.retail_price || 0);
        
        // Fetch last price if customer is selected
        if (current.customer_name) {
          try {
            const res = await fetch(\`http://localhost:5000/api/sale/last-price?customer_name=\${encodeURIComponent(current.customer_name)}&product_id=\${value}\`);
            const data = await res.json();
            newDetails[index].last_price = data.last_price;
          } catch(e) {
            console.error('Failed to fetch last price', e);
          }
        }
      } else {
        newDetails[index].last_price = null;
      }
    }

    setCurrent({...current, details: newDetails});
  };`;

content = content.replace(oldHandleDetail, newHandleDetail);

// 2. Add Last Price column to table
const oldThead = `<thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1 w-[40%]">Product</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Quantity</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Amount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[5%] text-center"></th>
                      </tr>
                    </thead>`;
const newThead = `<thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1 w-[30%]">Product</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Last Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Quantity</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Amount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[5%] text-center"></th>
                      </tr>
                    </thead>`;
content = content.replace(oldThead, newThead);

// 3. Add Last Price column to tbody
// find: `<td className="border border-slate-300 p-0">\n                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.qty || ''} onChange={e => handleDetailChange(idx, 'qty', e.target.value)} disabled={isPosted} />\n                            </td>`
const oldQtyCol = `<td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.qty || ''} onChange={e => handleDetailChange(idx, 'qty', e.target.value)} disabled={isPosted} />
                            </td>`;
const newCols = `<td className="border border-slate-300 px-2 py-1 text-right text-xs font-bold text-emerald-600 bg-emerald-50/30">
                              {row.last_price ? Number(row.last_price).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.qty || ''} onChange={e => handleDetailChange(idx, 'qty', e.target.value)} disabled={isPosted} />
                            </td>`;

content = content.replace(oldQtyCol, newCols);

// Fix colSpan for footer
content = content.replace(/<td colSpan="3" className="border border-slate-300 px-4 py-3 text-right font-bold text-slate-600">TOTAL AMOUNT:<\/td>/g, 
  `<td colSpan="4" className="border border-slate-300 px-4 py-3 text-right font-bold text-slate-600">TOTAL AMOUNT:</td>`);

fs.writeFileSync(filePath, content);
console.log('Done grid update');

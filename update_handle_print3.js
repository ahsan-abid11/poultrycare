const fs = require('fs');

let c = fs.readFileSync('frontend/src/pages/SaleMaster.jsx', 'utf8');

const oldHandlePrintRegex = /const handlePrint = \(\) => \{[\s\S]*?html2pdf\(\)\.set\(opt\)[\s\S]*?\}\);\s*\};/;

const newHandlePrint = `
  const numberToWords = (num) => {
    if (num === 0) return 'Zero Rupees only';
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const n = ('000000000' + num).substr(-9).match(/^(\\d{2})(\\d{2})(\\d{2})(\\d{1})(\\d{2})$/);
    if (!n) return ''; 
    let str = '';
    str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
    str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
    str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
    str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
    str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + 'Rupees only' : 'Rupees only';
    return str;
  };

  const handlePrint = () => {
    if(!current.sale_id) {
      toast.error('Please save or select a sale first.');
      return;
    }
    
    const cust = customers.find(c => c.customer_name === current.customer_name) || {};
    const validDetails = (current.details || []).filter(d => d.product_id && d.qty > 0);
    
    const subTotal = validDetails.reduce((s, d) => s + parseFloat(d.amount || 0), 0);
    const shipping = parseFloat(current.delivery_charges || 0);
    const totalQty = validDetails.reduce((s, d) => s + parseFloat(d.qty || 0), 0);
    const grandTotal = subTotal + shipping;
    const amountInWords = numberToWords(Math.round(grandTotal));
    
    // Theme Colors
    const primary = '#4f46e5'; // indigo-600
    const primaryLight = '#e0e7ff'; // indigo-100
    const textDark = '#1e293b'; // slate-800
    const textMuted = '#64748b'; // slate-500
    
    const element = document.createElement('div');
    element.innerHTML = \`
      <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: \${textDark}; line-height: 1.3; font-size: 11px; padding: 20px; box-sizing: border-box; background: #fff;">
        
        <table style="width: 100%; border: none; margin-bottom: 20px;">
          <tr>
            <td style="text-align: center; border: none;">
              <h1 style="margin: 0 0 5px 0; font-size: 22px; font-weight: 800; color: \${textDark}; text-transform: uppercase;">ANSARI BIRDS & POULTRY CARE</h1>
              <p style="margin: 0 0 2px 0; font-size: 12px; color: \${textMuted};">Sector 11 1/2 IQbal Market Orangi Town Karachi</p>
              <p style="margin: 0; font-size: 12px; font-weight: bold; color: \${primary};">Whatsapp: 0345-3113556</p>
            </td>
          </tr>
        </table>
        
        <div style="border-top: 2px solid \${primary}; border-bottom: 2px solid \${primary}; text-align: center; padding: 6px 0; margin-bottom: 20px; background-color: \${primaryLight};">
          <span style="color: \${primary}; font-size: 14px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px;">Invoice</span>
        </div>
        
        <table style="width: 100%; margin-bottom: 25px; border: none; table-layout: fixed;">
          <tr>
            <td style="width: 33%; vertical-align: top; border: none; padding: 0 10px 0 0;">
              <h3 style="margin: 0 0 5px 0; font-size: 11px; color: \${textMuted}; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px;">Bill To</h3>
              <strong style="font-size: 12px; color: \${textDark}; display: block; margin-bottom: 3px;">\${current.customer_name || 'Walk-in'}</strong>
              <span style="color: \${textMuted};">Contact: \${cust.phone || 'N/A'}</span>
            </td>
            <td style="width: 33%; vertical-align: top; border: none; padding: 0 10px;">
              <h3 style="margin: 0 0 5px 0; font-size: 11px; color: \${textMuted}; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px;">Ship To</h3>
              <strong style="font-size: 12px; color: \${textDark}; display: block; margin-bottom: 3px;">\${current.customer_name || 'Walk-in'}</strong>
              <span style="color: \${textMuted}; display: block; margin-bottom: 2px;">\${cust.phone || ''}</span>
              <span style="color: \${textMuted};">\${cust.address || ''}</span>
            </td>
            <td style="width: 33%; vertical-align: top; text-align: right; border: none; padding: 0 0 0 10px;">
              <h3 style="margin: 0 0 5px 0; font-size: 11px; color: \${textMuted}; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px;">Details</h3>
              <strong style="font-size: 12px; display: block; margin-bottom: 3px;">Invoice No: \${current.sale_no}</strong>
              <strong style="display: block; margin-bottom: 3px;">Date: \${new Date(current.sale_date).toLocaleDateString('en-GB').replace(/\\//g, '-')}</strong>
              <span style="color: \${textMuted};">Delivery: \${current.delivery_type || 'N/A'}</span>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
          <thead>
            <tr style="background-color: \${primary}; color: #fff;">
              <th style="padding: 8px; text-align: center; font-size: 11px; font-weight: 600; width: 5%; border: 1px solid \${primary};">#</th>
              <th style="padding: 8px; text-align: left; font-size: 11px; font-weight: 600; width: 45%; border: 1px solid \${primary};">Item Name</th>
              <th style="padding: 8px; text-align: right; font-size: 11px; font-weight: 600; width: 15%; border: 1px solid \${primary};">Quantity</th>
              <th style="padding: 8px; text-align: right; font-size: 11px; font-weight: 600; width: 15%; border: 1px solid \${primary};">Price / Unit</th>
              <th style="padding: 8px; text-align: right; font-size: 11px; font-weight: 600; width: 20%; border: 1px solid \${primary};">Amount</th>
            </tr>
          </thead>
          <tbody>
            \${validDetails.map((d, i) => {
              const prod = products.find(p => p.product_id === d.product_id) || {};
              const unitPrice = (parseFloat(d.unit_price)||0) - ((parseFloat(d.discount)||0)/(parseFloat(d.qty)||1));
              return \`
                <tr style="background-color: \${i % 2 === 0 ? '#f8fafc' : '#ffffff'};">
                  <td style="padding: 6px 8px; text-align: center; border: 1px solid #e2e8f0; border-left: 1px solid \${primary};">\${i + 1}</td>
                  <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-weight: 500;">\${prod.product_name || 'Unknown'}</td>
                  <td style="padding: 6px 8px; text-align: right; border: 1px solid #e2e8f0;">\${Number(d.qty).toLocaleString()}</td>
                  <td style="padding: 6px 8px; text-align: right; border: 1px solid #e2e8f0;">Rs \${Number(unitPrice).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td style="padding: 6px 8px; text-align: right; border: 1px solid #e2e8f0; border-right: 1px solid \${primary}; font-weight: 600;">Rs \${Number(d.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              \`;
            }).join('')}
            <tr style="background-color: \${primaryLight}; border: 1px solid \${primary};">
              <td colspan="2" style="padding: 8px; text-align: right; font-weight: bold; color: \${primary}; text-transform: uppercase;">Total Items / Qty</td>
              <td style="padding: 8px; text-align: right; font-weight: bold; color: \${textDark}; border-left: 1px solid \${primary};">\${totalQty.toLocaleString()}</td>
              <td style="padding: 8px; text-align: right; font-weight: bold; color: \${primary}; text-transform: uppercase; border-left: 1px solid \${primary};">Subtotal</td>
              <td style="padding: 8px; text-align: right; font-weight: bold; color: \${textDark}; border-left: 1px solid \${primary};">Rs \${subTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            </tr>
          </tbody>
        </table>
        
        <table style="width: 100%; border: none; margin-bottom: 0;">
          <tr>
            <td style="width: 60%; vertical-align: top; padding: 0; padding-right: 30px;">
              
              <div style="margin-bottom: 20px;">
                <div style="background-color: \${primary}; color: #fff; padding: 6px 10px; font-size: 11px; font-weight: 600; border-radius: 4px 4px 0 0;">Invoice Amount In Words</div>
                <div style="border: 1px solid #e2e8f0; border-top: none; padding: 10px; font-size: 11px; border-radius: 0 0 4px 4px; background-color: #f8fafc; font-weight: 500; font-style: italic;">
                  \${amountInWords}
                </div>
              </div>
              
              <div>
                <div style="background-color: \${textMuted}; color: #fff; padding: 6px 10px; font-size: 11px; font-weight: 600; border-radius: 4px 4px 0 0;">Terms & Conditions</div>
                <div style="border: 1px solid #e2e8f0; border-top: none; padding: 10px; font-size: 11px; border-radius: 0 0 4px 4px; min-height: 40px; color: \${textMuted};">
                  Thank you for doing business with us.<br>
                  \${current.remarks ? '<br><strong>Remarks:</strong> ' + current.remarks : ''}
                </div>
              </div>

            </td>
            
            <td style="width: 40%; vertical-align: top; padding: 0;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td colspan="2" style="background-color: \${primary}; color: #fff; padding: 6px 10px; font-size: 11px; font-weight: 600; border-radius: 4px 4px 0 0;">Amounts Summary</td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; border-top: none; font-weight: 500;">Sub Total</td>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; border-top: none; text-align: right;">Rs \${subTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 500;">Shipping Charges</td>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; text-align: right;">Rs \${shipping.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr style="background-color: \${primaryLight};">
                  <td style="padding: 10px; border: 1px solid \${primary}; font-weight: bold; color: \${primary}; font-size: 13px;">Total</td>
                  <td style="padding: 10px; border: 1px solid \${primary}; text-align: right; font-weight: bold; color: \${textDark}; font-size: 13px;">Rs \${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 500;">Received</td>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; text-align: right; color: \${textMuted};">Rs 0.00</td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 500;">Balance</td>
                  <td style="padding: 8px 10px; border: 1px solid #e2e8f0; text-align: right; font-weight: bold;">Rs \${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              </table>
              
              <div style="margin-top: 50px; text-align: center;">
                <div style="border-bottom: 1px solid \${textDark}; width: 180px; margin: 0 auto 8px auto;"></div>
                <p style="margin: 0; font-size: 10px; font-weight: bold; color: \${textDark};">Authorized Signatory</p>
                <p style="margin: 2px 0 0 0; font-size: 9px; color: \${textMuted};">For ANSARI BIRDS & POULTRY CARE</p>
              </div>

            </td>
          </tr>
        </table>
        
      </div>
    \`;
    
    const opt = {
      margin:       [0.3, 0.3, 0.3, 0.3], // top, left, bottom, right
      filename:     \`Invoice_\${current.sale_no}.pdf\`,
      image:        { type: 'jpeg', quality: 1 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' }
    };
    
    html2pdf().set(opt).from(element).outputPdf('bloburl').then((pdfUrl) => {
      window.open(pdfUrl, '_blank');
    });
  };`;

if(oldHandlePrintRegex.test(c)) {
  c = c.replace(oldHandlePrintRegex, newHandlePrint);
  c = c.replace(/\\\$/g, '$');
  c = c.replace(/\\`/g, '`');
  fs.writeFileSync('frontend/src/pages/SaleMaster.jsx', c);
  console.log('Done replacing handlePrint with custom indigo theme');
} else {
  console.log("Regex didn't match.");
}

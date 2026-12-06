const fs = require('fs');

let c = fs.readFileSync('frontend/src/pages/SaleMaster.jsx', 'utf8');

const oldHandlePrintRegex = /const handlePrint = \(\) => \{[\s\S]*?printWindow\.document\.close\(\);\s*\};/;
// If html2pdf was used, it would match until the end of handlePrint. Let's make sure it matches the whole function.
const oldHandlePrintRegex2 = /const handlePrint = \(\) => \{[\s\S]*?html2pdf\(\)\.set\(opt\)[\s\S]*?\}\);\s*\};/;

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
    
    const element = document.createElement('div');
    element.innerHTML = \`
      <div style="font-family: Arial, sans-serif; color: #000; line-height: 1.3; font-size: 10px; width: 750px; margin: 0 auto; background: #fff; padding: 20px;">
        
        <div style="text-align: center; margin-bottom: 5px;">
          <h1 style="margin: 0 0 3px 0; font-size: 18px; font-weight: bold; color: #000;">ANSARI BIRDS & POULTRY CARE</h1>
          <p style="margin: 0; font-size: 10px; color: #333;">Address: Sector 11 1/2 IQbal Market Orangi Town Karachi, Ph. no.: 0345-3113556</p>
        </div>
        
        <div style="border-top: 1px solid #7d72c1; border-bottom: 1px solid #7d72c1; text-align: center; padding: 4px 0; margin-bottom: 15px;">
          <span style="color: #7d72c1; font-size: 12px; font-weight: bold;">Invoice</span>
        </div>
        
        <table style="width: 100%; margin-bottom: 15px; border: none;">
          <tr>
            <td style="width: 33%; vertical-align: top; border: none; padding: 0;">
              <strong style="font-size: 11px;">Bill To:</strong><br>
              <strong>\${current.customer_name || 'Walk-in'}</strong><br>
              Contact No.: \${cust.phone || 'N/A'}<br>
            </td>
            <td style="width: 33%; vertical-align: top; border: none; padding: 0;">
              <strong style="font-size: 11px;">Ship To:</strong><br>
              <strong>\${current.customer_name || 'Walk-in'}</strong><br>
              \${cust.phone || ''}<br>
              \${cust.address || ''}<br>
            </td>
            <td style="width: 33%; vertical-align: top; text-align: right; border: none; padding: 0;">
              <strong>Invoice No.: \${current.sale_no}</strong><br>
              <strong>Date: \${new Date(current.sale_date).toLocaleDateString('en-GB').replace(/\\//g, '-')}</strong><br>
              Delivery: \${current.delivery_type || 'N/A'}<br>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #ddd; margin-bottom: 15px;">
          <thead>
            <tr style="background-color: #928bd8; color: #fff;">
              <th style="padding: 4px; text-align: left; font-size: 10px; font-weight: normal; width: 5%;">#</th>
              <th style="padding: 4px; text-align: left; font-size: 10px; font-weight: normal; width: 45%;">Item name</th>
              <th style="padding: 4px; text-align: right; font-size: 10px; font-weight: normal; width: 15%;">Quantity</th>
              <th style="padding: 4px; text-align: right; font-size: 10px; font-weight: normal; width: 15%;">Price/ unit</th>
              <th style="padding: 4px; text-align: right; font-size: 10px; font-weight: normal; width: 20%;">Amount</th>
            </tr>
          </thead>
          <tbody>
            \${validDetails.map((d, i) => {
              const prod = products.find(p => p.product_id === d.product_id) || {};
              const unitPrice = (parseFloat(d.unit_price)||0) - ((parseFloat(d.discount)||0)/(parseFloat(d.qty)||1));
              return \`
                <tr style="border-bottom: 1px solid #eee;">
                  <td style="padding: 4px;">\${i + 1}</td>
                  <td style="padding: 4px;">\${prod.product_name || 'Unknown'}</td>
                  <td style="padding: 4px; text-align: right;">\${Number(d.qty).toLocaleString()}</td>
                  <td style="padding: 4px; text-align: right;">Rs \${Number(unitPrice).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td style="padding: 4px; text-align: right;">Rs \${Number(d.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              \`;
            }).join('')}
            <tr style="border-top: 1px solid #000; border-bottom: 1px solid #000; font-weight: bold;">
              <td colspan="2" style="padding: 4px; text-align: center;">Total</td>
              <td style="padding: 4px; text-align: right;">\${totalQty.toLocaleString()}</td>
              <td style="padding: 4px;"></td>
              <td style="padding: 4px; text-align: right;">Rs \${subTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            </tr>
          </tbody>
        </table>
        
        <table style="width: 100%; border: none; margin-bottom: 0;">
          <tr>
            <td style="width: 50%; vertical-align: top; padding: 0; padding-right: 20px;">
              
              <div style="margin-bottom: 15px;">
                <div style="background-color: #928bd8; color: #fff; padding: 3px 6px; font-size: 10px;">Invoice Amount In Words:</div>
                <div style="border: 1px solid #eee; padding: 4px 6px; font-size: 10px;">\${amountInWords}</div>
              </div>
              
              <div>
                <div style="background-color: #928bd8; color: #fff; padding: 3px 6px; font-size: 10px;">Terms and conditions:</div>
                <div style="border: 1px solid #eee; padding: 4px 6px; font-size: 10px; min-height: 40px;">
                  Thank you for doing business with us.<br>
                  \${current.remarks ? 'Remarks: ' + current.remarks : ''}
                </div>
              </div>

            </td>
            
            <td style="width: 50%; vertical-align: top; padding: 0;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td colspan="2" style="background-color: #928bd8; color: #fff; padding: 3px 6px; font-size: 10px;">Amounts:</td>
                </tr>
                <tr>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee;">Sub Total</td>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee; text-align: right;">Rs \${subTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #000;">Shipping Charges</td>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #000; text-align: right;">Rs \${shipping.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr style="font-weight: bold;">
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee;">Total</td>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee; text-align: right;">Rs \${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #000;">Received</td>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #000; text-align: right;">Rs 0.00</td>
                </tr>
                <tr>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee;">Balance</td>
                  <td style="padding: 4px 6px; border-bottom: 1px solid #eee; text-align: right;">Rs \${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              </table>
              
              <div style="margin-top: 40px; text-align: right;">
                <p style="margin: 0 0 30px 0; font-size: 10px;">For, ANSARI BIRDS & POULTRY CARE</p>
                <div style="border-bottom: 1px solid #000; width: 150px; display: inline-block; margin-bottom: 5px;"></div>
                <p style="margin: 0; font-size: 10px;">Authorized Signatory</p>
              </div>

            </td>
          </tr>
        </table>
        
      </div>
    \`;
    
    const opt = {
      margin:       0.2,
      filename:     \`Invoice_\${current.sale_no}.pdf\`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    
    html2pdf().set(opt).from(element).outputPdf('bloburl').then((pdfUrl) => {
      window.open(pdfUrl, '_blank');
    });
  };`;

if(oldHandlePrintRegex2.test(c)) {
  c = c.replace(oldHandlePrintRegex2, newHandlePrint);
} else if (oldHandlePrintRegex.test(c)) {
  c = c.replace(oldHandlePrintRegex, newHandlePrint);
} else {
  console.log("Could not find handlePrint function to replace");
}

c = c.replace(/\\\$/g, '$');
c = c.replace(/\\`/g, '`');

fs.writeFileSync('frontend/src/pages/SaleMaster.jsx', c);
console.log('Done replacing handlePrint');

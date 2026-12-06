const fs = require('fs');

let c = fs.readFileSync('frontend/src/pages/SaleMaster.jsx', 'utf8');

const oldHandlePrintRegex = /const handlePrint = \(\) => \{[\s\S]*?html2pdf\(\)\.set\(opt\)[\s\S]*?\}\);\s*\};/;

const newHandlePrint = `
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
    
    // Modern Theme Variables
    const primary = '#4338ca'; // indigo-700
    const primaryLight = '#e0e7ff'; // indigo-100
    const textDark = '#0f172a'; // slate-900
    const textMuted = '#64748b'; // slate-500
    const borderLight = '#e2e8f0'; // slate-200
    
    const element = document.createElement('div');
    element.innerHTML = \`
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: \${textDark}; line-height: 1.5; font-size: 11px; padding: 40px; box-sizing: border-box; background: #fff; max-width: 800px; margin: 0 auto;">
        
        <!-- Header Section -->
        <table style="width: 100%; border: none; margin-bottom: 40px;">
          <tr>
            <td style="width: 50%; vertical-align: top; border: none; padding: 0;">
              <img src="/logo.jpeg" alt="Logo" style="max-width: 140px; height: auto; border-radius: 8px; margin-bottom: 15px;" />
              <h1 style="margin: 0 0 5px 0; font-size: 24px; font-weight: 800; color: \${textDark}; letter-spacing: -0.5px;">INVOICE</h1>
              <span style="color: \${textMuted}; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">No: \${current.sale_no}</span>
            </td>
            <td style="width: 50%; vertical-align: top; text-align: right; border: none; padding: 0;">
              <h2 style="margin: 0 0 6px 0; font-size: 16px; font-weight: 700; color: \${primary};">ANSARI BIRDS & POULTRY CARE</h2>
              <p style="margin: 0 0 3px 0; font-size: 11px; color: \${textMuted};">Sector 11 1/2 IQbal Market</p>
              <p style="margin: 0 0 3px 0; font-size: 11px; color: \${textMuted};">Orangi Town Karachi</p>
              <p style="margin: 0; font-size: 11px; font-weight: 600; color: \${textDark}; mt-2">Whatsapp: 0345-3113556</p>
            </td>
          </tr>
        </table>
        
        <!-- Info Section -->
        <div style="display: flex; justify-content: space-between; margin-bottom: 40px; background-color: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid \${borderLight};">
          <table style="width: 100%; border: none;">
            <tr>
              <td style="width: 33%; vertical-align: top; border: none; padding: 0;">
                <h3 style="margin: 0 0 8px 0; font-size: 10px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">Billed To</h3>
                <strong style="font-size: 13px; color: \${textDark}; display: block; margin-bottom: 4px;">\${current.customer_name || 'Walk-in Customer'}</strong>
                <span style="color: \${textMuted}; display: block; margin-bottom: 2px;">\${cust.phone || ''}</span>
              </td>
              <td style="width: 33%; vertical-align: top; border: none; padding: 0;">
                <h3 style="margin: 0 0 8px 0; font-size: 10px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">Shipped To</h3>
                <strong style="font-size: 13px; color: \${textDark}; display: block; margin-bottom: 4px;">\${current.customer_name || 'Walk-in Customer'}</strong>
                <span style="color: \${textMuted}; display: block; margin-bottom: 2px;">\${cust.address || 'Same as Billing'}</span>
              </td>
              <td style="width: 34%; vertical-align: top; text-align: right; border: none; padding: 0;">
                <h3 style="margin: 0 0 8px 0; font-size: 10px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">Details</h3>
                <div style="margin-bottom: 6px;">
                  <span style="color: \${textMuted}; margin-right: 8px;">Date:</span>
                  <strong style="color: \${textDark};">\${new Date(current.sale_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
                </div>
                <div>
                  <span style="color: \${textMuted}; margin-right: 8px;">Delivery:</span>
                  <strong style="color: \${textDark};">\${current.delivery_type || 'N/A'}</strong>
                </div>
              </td>
            </tr>
          </table>
        </div>
        
        <!-- Table Section -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr>
              <th style="padding: 12px 10px; text-align: left; font-size: 10px; font-weight: 700; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid \${borderLight}; width: 45%;">Item Description</th>
              <th style="padding: 12px 10px; text-align: center; font-size: 10px; font-weight: 700; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid \${borderLight}; width: 15%;">Qty</th>
              <th style="padding: 12px 10px; text-align: right; font-size: 10px; font-weight: 700; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid \${borderLight}; width: 20%;">Price</th>
              <th style="padding: 12px 10px; text-align: right; font-size: 10px; font-weight: 700; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid \${borderLight}; width: 20%;">Total</th>
            </tr>
          </thead>
          <tbody>
            \${validDetails.map((d, i) => {
              const prod = products.find(p => p.product_id === d.product_id) || {};
              const unitPrice = (parseFloat(d.unit_price)||0) - ((parseFloat(d.discount)||0)/(parseFloat(d.qty)||1));
              return \`
                <tr>
                  <td style="padding: 14px 10px; border-bottom: 1px solid \${borderLight}; font-weight: 500; color: \${textDark};">\${prod.product_name || 'Unknown'}</td>
                  <td style="padding: 14px 10px; text-align: center; border-bottom: 1px solid \${borderLight}; color: \${textMuted};">\${Number(d.qty).toLocaleString()}</td>
                  <td style="padding: 14px 10px; text-align: right; border-bottom: 1px solid \${borderLight}; color: \${textMuted};">Rs \${Number(unitPrice).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td style="padding: 14px 10px; text-align: right; border-bottom: 1px solid \${borderLight}; font-weight: 600; color: \${textDark};">Rs \${Number(d.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              \`;
            }).join('')}
          </tbody>
        </table>
        
        <!-- Summary Section -->
        <table style="width: 100%; border: none; margin-bottom: 40px;">
          <tr>
            <td style="width: 55%; vertical-align: top; padding: 0; padding-right: 40px;">
              
              <div style="margin-bottom: 25px;">
                <h4 style="margin: 0 0 8px 0; font-size: 10px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">Amount in Words</h4>
                <p style="margin: 0; font-size: 11px; font-weight: 500; color: \${textDark}; font-style: italic;">\${amountInWords}</p>
              </div>
              
              <div>
                <h4 style="margin: 0 0 8px 0; font-size: 10px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">Terms & Conditions</h4>
                <p style="margin: 0 0 5px 0; font-size: 10px; color: \${textMuted}; line-height: 1.6;">Thank you for your business. Please make payment within the due date.</p>
                \${current.remarks ? \`<p style="margin: 0; font-size: 10px; color: \${textMuted}; line-height: 1.6;"><strong>Note:</strong> \${current.remarks}</p>\` : ''}
              </div>

            </td>
            
            <td style="width: 45%; vertical-align: top; padding: 0;">
              <table style="width: 100%; border-collapse: collapse; background-color: #f8fafc; border-radius: 12px; overflow: hidden;">
                <tr>
                  <td style="padding: 12px 15px; border-bottom: 1px solid \${borderLight}; font-weight: 500; color: \${textMuted};">Subtotal</td>
                  <td style="padding: 12px 15px; border-bottom: 1px solid \${borderLight}; text-align: right; font-weight: 600; color: \${textDark};">Rs \${subTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 15px; border-bottom: 1px solid \${borderLight}; font-weight: 500; color: \${textMuted};">Shipping Charges</td>
                  <td style="padding: 12px 15px; border-bottom: 1px solid \${borderLight}; text-align: right; font-weight: 600; color: \${textDark};">Rs \${shipping.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
                <tr style="background-color: \${primary};">
                  <td style="padding: 15px; font-size: 14px; font-weight: 700; color: #fff;">Total Due</td>
                  <td style="padding: 15px; text-align: right; font-size: 14px; font-weight: 700; color: #fff;">Rs \${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              </table>
              
              <div style="margin-top: 50px; text-align: right; padding-right: 15px;">
                <div style="border-bottom: 1px solid \${textMuted}; width: 160px; margin: 0 0 10px auto;"></div>
                <p style="margin: 0; font-size: 11px; font-weight: 700; color: \${textDark};">Authorized Signatory</p>
                <p style="margin: 3px 0 0 0; font-size: 9px; color: \${textMuted};">ANSARI BIRDS & POULTRY CARE</p>
              </div>

            </td>
          </tr>
        </table>
        
        <!-- Footer -->
        <div style="text-align: center; border-top: 1px solid \${borderLight}; padding-top: 20px; margin-top: 20px;">
          <p style="margin: 0; font-size: 9px; color: \${textMuted}; text-transform: uppercase; letter-spacing: 1px;">This is a computer generated invoice and does not require a physical signature.</p>
        </div>
        
      </div>
    \`;
    
    const opt = {
      margin:       [0, 0, 0, 0], // Zero margin, handle padding in HTML
      filename:     \`Invoice_\${current.sale_no}.pdf\`,
      image:        { type: 'jpeg', quality: 1 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' }
    };
    
    html2pdf().set(opt).from(element).outputPdf('bloburl').then((pdfUrl) => {
      window.open(pdfUrl, '_blank');
    });
  };`;

c = c.replace(oldHandlePrintRegex, newHandlePrint);

c = c.replace(/\\\$/g, '$');
c = c.replace(/\\`/g, '`');

fs.writeFileSync('frontend/src/pages/SaleMaster.jsx', c);
console.log('Done replacing handlePrint with aesthetic theme');

const fs = require('fs');

let c = fs.readFileSync('frontend/src/pages/SaleMaster.jsx', 'utf8');

const importStatement = "import html2pdf from 'html2pdf.js';\n";
if (!c.includes("import html2pdf")) {
  c = c.replace(/import LovModal from '\.\.\/components\/LovModal';/g, "import LovModal from '../components/LovModal';\n" + importStatement);
}

const oldHandlePrintRegex = /const handlePrint = \(\) => \{[\s\S]*?printWindow\.document\.close\(\);\s*\};/;

const newHandlePrint = `const handlePrint = () => {
    if(!current.sale_id) {
      toast.error('Please save or select a sale first.');
      return;
    }
    
    const cust = customers.find(c => c.customer_name === current.customer_name) || {};
    const validDetails = (current.details || []).filter(d => d.product_id && d.qty > 0);
    
    const element = document.createElement('div');
    element.innerHTML = \`
      <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; line-height: 1.5; font-size: 12px; padding: 20px; max-width: 800px; margin: auto;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 15px;">
          <h1 style="margin: 0; font-size: 24px; font-weight: bold; color: #000; text-transform: uppercase; letter-spacing: 1px;">ANSARI BIRDS & POULTRY CARE</h1>
          <p style="margin: 3px 0; font-size: 13px; color: #555;">Sector 11 1/2 IQbal Market Orangi Town Karachi</p>
          <p style="font-weight: bold; margin-top: 5px;">Whatsapp: 0345-3113556</p>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
          <div style="width: 48%;">
            <h3 style="margin: 0 0 8px 0; font-size: 14px; text-transform: uppercase; color: #666; border-bottom: 1px solid #ccc; padding-bottom: 4px;">Customer Details</h3>
            <p style="margin: 4px 0;"><strong>Name:</strong> \${current.customer_name || 'Walk-in'}</p>
            <p style="margin: 4px 0;"><strong>Phone:</strong> \${cust.phone || 'N/A'}</p>
            <p style="margin: 4px 0;"><strong>Address:</strong> \${cust.address || 'N/A'}</p>
          </div>
          <div style="width: 48%;">
            <h3 style="margin: 0 0 8px 0; font-size: 14px; text-transform: uppercase; color: #666; border-bottom: 1px solid #ccc; padding-bottom: 4px;">Invoice Details</h3>
            <p style="margin: 4px 0;"><strong>Invoice No:</strong> \${current.sale_no}</p>
            <p style="margin: 4px 0;"><strong>Date:</strong> \${new Date(current.sale_date).toLocaleDateString()}</p>
            <p style="margin: 4px 0;"><strong>Delivery Type:</strong> \${current.delivery_type || 'N/A'}</p>
            <p style="margin: 4px 0;"><strong>Remarks:</strong> \${current.remarks || 'N/A'}</p>
          </div>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: center; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 5%">#</th>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: left; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 40%">Product Description</th>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: center; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 10%">Qty</th>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: right; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 15%">Unit Price</th>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: right; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 15%">Discount</th>
              <th style="border: 1px solid #ddd; padding: 8px 10px; text-align: right; background-color: #f8f9fa; font-weight: bold; font-size: 11px; text-transform: uppercase; color: #333; width: 15%">Amount</th>
            </tr>
          </thead>
          <tbody>
            \${validDetails.map((d, i) => {
              const prod = products.find(p => p.product_id === d.product_id) || {};
              return \`
                <tr>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: center;">\${i + 1}</td>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: left;">\${prod.product_name || 'Unknown'}</td>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: center;">\${Number(d.qty).toLocaleString()}</td>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: right;">\${Number(d.unit_price).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: right;">\${Number(d.discount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  <td style="border: 1px solid #ddd; padding: 8px 10px; text-align: right;">\${Number(d.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                </tr>
              \`;
            }).join('')}
          </tbody>
        </table>
        
        <div style="display: flex; justify-content: flex-end;">
          <table style="width: 300px; border-collapse: collapse;">
            <tr>
              <th style="border: none; padding: 6px 10px; text-align: right; font-weight: normal; color: #555;">Subtotal:</th>
              <td style="border: none; padding: 6px 10px; text-align: right;">PKR \${validDetails.reduce((s, d) => s + parseFloat(d.amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            </tr>
            <tr>
              <th style="border: none; padding: 6px 10px; text-align: right; font-weight: normal; color: #555;">Delivery Charges:</th>
              <td style="border: none; padding: 6px 10px; text-align: right;">PKR \${Number(current.delivery_charges || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            </tr>
            <tr>
              <th style="border: none; padding: 10px 10px; text-align: right; font-weight: bold; font-size: 16px; color: #000; border-top: 2px solid #333;">Total Amount:</th>
              <td style="border: none; padding: 10px 10px; text-align: right; font-weight: bold; font-size: 16px; color: #000; border-top: 2px solid #333;">PKR \${(validDetails.reduce((s, d) => s + parseFloat(d.amount || 0), 0) + parseFloat(current.delivery_charges || 0)).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
            </tr>
          </table>
        </div>
        
        <div style="margin-top: 40px; text-align: center; font-size: 11px; color: #777; border-top: 1px solid #eee; padding-top: 15px;">
          <p>Thank you for your business!</p>
          <p>This is a computer generated invoice and does not require a signature.</p>
        </div>
      </div>
    \`;
    
    const opt = {
      margin:       0.5,
      filename:     \`Invoice_\${current.sale_no}.pdf\`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    
    // Instead of downloading, output it as bloburl and open in new tab
    html2pdf().set(opt).from(element).outputPdf('bloburl').then((pdfUrl) => {
      window.open(pdfUrl, '_blank');
    });
  };`;

c = c.replace(oldHandlePrintRegex, newHandlePrint);

// Fix template literals because I'm using string templates to construct the code
c = c.replace(/\\\$/g, '$');
c = c.replace(/\\`/g, '`');

fs.writeFileSync('frontend/src/pages/SaleMaster.jsx', c);
console.log('Done replacing handlePrint');

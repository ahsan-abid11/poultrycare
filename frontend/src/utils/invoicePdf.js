import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { LOGO_BASE64 } from '../logoBase64.js';

const COLORS = {
  brandDark: [58, 23, 120],     // #3a1778
  brandMid: [88, 32, 184],      // #5820b8
  brandTint: [244, 240, 255],   // #f4f0ff
  brandBorder: [216, 201, 255], // #d8c9ff
  inkDark: [15, 23, 42],        // #0f172a
  inkBody: [51, 65, 85],        // #334155
  inkMuted: [100, 116, 139],    // #64748b
  inkSubtle: [71, 85, 105],     // #475569
  surfaceAlt: [248, 250, 252],  // #f8fafc
  surfaceMid: [241, 245, 249],  // #f1f5f9
  borderLight: [226, 232, 240], // #e2e8f0
  borderMed: [203, 213, 225],   // #cbd5e1
  red: [185, 28, 28],           // #b91c1c
  green: [4, 120, 87],          // #047857
  greenDark: [6, 95, 70],       // #065f46
  greenBg: [236, 253, 245],     // #ecfdf5
  greenBorder: [167, 243, 208], // #a7f3d0
  whatsapp: [22, 163, 74],      // #16a34a
  amber: [180, 83, 9],          // #b45309
  amberBg: [255, 251, 235],     // #fffbeb
  white: [255, 255, 255],
};

const fmtCurrency = (val) =>
  Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function drawMapPinIcon(doc, cx, cy, color = COLORS.brandMid) {
  doc.setDrawColor(...color);
  doc.setFillColor(...color);
  doc.setLineWidth(0.32);
  doc.circle(cx, cy - 0.38, 0.78, 'S');
  doc.line(cx - 0.68, cy + 0.02, cx, cy + 1.15);
  doc.line(cx + 0.68, cy + 0.02, cx, cy + 1.15);
  doc.circle(cx, cy - 0.38, 0.25, 'F');
}

function drawWhatsAppIcon(doc, cx, cy) {
  doc.setDrawColor(...COLORS.whatsapp);
  doc.setFillColor(...COLORS.whatsapp);
  doc.setLineWidth(0.32);
  doc.circle(cx, cy - 0.08, 1.08, 'S');
  // Small speech-bubble tail at bottom-left
  doc.line(cx - 0.78, cy + 0.65, cx - 1.15, cy + 1.12);
  doc.line(cx - 1.15, cy + 1.12, cx - 0.35, cy + 0.88);
  // Handset curve inside bubble
  doc.setLineWidth(0.34);
  doc.line(cx - 0.42, cy - 0.45, cx - 0.22, cy - 0.05);
  doc.line(cx - 0.22, cy - 0.05, cx + 0.15, cy + 0.28);
  doc.line(cx + 0.15, cy + 0.28, cx + 0.45, cy + 0.38);
}

function drawCalendarIcon(doc, cx, cy, color = COLORS.brandMid) {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.3);
  doc.roundedRect(cx - 1.05, cy - 0.85, 2.1, 1.95, 0.25, 0.25, 'S');
  doc.line(cx - 1.05, cy - 0.22, cx + 1.05, cy - 0.22);
  doc.line(cx - 0.5, cy - 1.15, cx - 0.5, cy - 0.65);
  doc.line(cx + 0.5, cy - 1.15, cx + 0.5, cy - 0.65);
}

function drawTruckIcon(doc, cx, cy, color = COLORS.brandMid) {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.3);
  // Cargo box & cab
  doc.rect(cx - 1.3, cy - 0.8, 1.6, 1.25, 'S');
  doc.line(cx + 0.3, cy - 0.35, cx + 0.85, cy - 0.35);
  doc.line(cx + 0.85, cy - 0.35, cx + 1.2, cy + 0.05);
  doc.line(cx + 1.2, cy + 0.05, cx + 1.2, cy + 0.45);
  doc.line(cx + 1.2, cy + 0.45, cx + 0.3, cy + 0.45);
  // Wheels
  doc.circle(cx - 0.78, cy + 0.78, 0.32, 'S');
  doc.circle(cx + 0.72, cy + 0.78, 0.32, 'S');
}

function drawPhoneIcon(doc, cx, cy, color = COLORS.brandMid) {
  doc.setDrawColor(...color);
  doc.setFillColor(...color);
  doc.setLineWidth(0.3);
  doc.roundedRect(cx - 0.7, cy - 1.1, 1.4, 2.2, 0.28, 0.28, 'S');
  doc.line(cx - 0.22, cy - 0.78, cx + 0.22, cy - 0.78);
  doc.circle(cx, cy + 0.72, 0.16, 'F');
}

function drawInvoiceFooter(doc, margin, pageWidth, pageHeight) {
  const usableWidth = pageWidth - margin * 2;
  const footerTop = pageHeight - 33; // Fixed near bottom of A4 (297 - 33 = 264mm)

  // Top divider
  doc.setDrawColor(...COLORS.borderMed);
  doc.setLineWidth(0.3);
  doc.line(margin, footerTop, pageWidth - margin, footerTop);

  // Signatures & Developer Credit row
  const sigLineY = footerTop + 9.5;
  const sigLabelY = sigLineY + 3.8;

  // Left: Customer Signature
  doc.setDrawColor(...COLORS.inkBody);
  doc.setLineWidth(0.38);
  doc.line(margin, sigLineY, margin + 40, sigLineY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.inkBody);
  doc.text('CUSTOMER SIGNATURE', margin, sigLabelY);

  // Center: Printed timestamp & Developer Credit
  const centerX = pageWidth / 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.inkMuted);
  doc.text(`Printed: ${new Date().toLocaleString('en-GB')}`, centerX, footerTop + 5.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.inkBody);
  doc.text('DEVELOPED BY VALTIX SOLUTIONS', centerX, footerTop + 9.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.inkSubtle);
  doc.text('CONTACT : 03162673796', centerX, footerTop + 13.0, { align: 'center' });

  // Right: Authorized Signatory
  doc.setDrawColor(...COLORS.inkBody);
  doc.setLineWidth(0.38);
  doc.line(pageWidth - margin - 40, sigLineY, pageWidth - margin, sigLineY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.inkBody);
  doc.text('AUTHORIZED SIGNATORY', pageWidth - margin, sigLabelY, { align: 'right' });

  // Appreciation Note box
  const noteY = footerTop + 16.5;
  const noteH = 11.5;
  doc.setFillColor(...COLORS.surfaceAlt);
  doc.setDrawColor(...COLORS.borderMed);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.roundedRect(margin, noteY, usableWidth, noteH, 1.6, 1.6, 'FD');
  doc.setLineDashPattern([], 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.brandDark);
  doc.text('Dear Valued Customer,', centerX, noteY + 4.4, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.inkSubtle);
  doc.text(
    'Thank you for choosing Ansari Birds & Poultry Care. We truly appreciate your trust and support.',
    centerX,
    noteY + 8.6,
    { align: 'center' }
  );
}

export function generateSaleInvoicePdf({
  sale,
  customerPhone,
  customerAddress,
  products,
  prevBalance,
  amountInWords,
}) {
  const validDetails = (sale.details || []).filter((d) => d.product_id && d.qty > 0);
  const subTotal = validDetails.reduce((s, d) => {
    const q = parseFloat(d.qty) || 0;
    const p = parseFloat(d.unit_price) || 0;
    const disc = parseFloat(d.discount) || 0;
    return s + (q * p - disc);
  }, 0);
  const shipping = parseFloat(sale.delivery_charges || 0);
  const totalQty = validDetails.reduce((s, d) => s + parseFloat(d.qty || 0), 0);
  const grandTotal = subTotal + shipping;
  const recAmount = parseFloat(sale.received_amount || 0);
  const totalDiscount = validDetails.reduce((s, d) => s + (parseFloat(d.discount) || 0), 0);
  const prevBal = parseFloat(prevBalance || 0);
  const totalGross = grandTotal + prevBal;
  const netDue = totalGross - recAmount;
  const formattedDate = new Date(sale.sale_date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  const rightX = pageWidth - margin;

  // ---------------- BRAND HEADER ----------------
  const headerTop = 12;
  const logoSize = 16;

  // Logo frame
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.borderLight);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, headerTop, logoSize, logoSize, 1.8, 1.8, 'FD');
  doc.addImage(LOGO_BASE64, 'PNG', margin + 1, headerTop + 1, logoSize - 2, logoSize - 2);

  // Company Title & Info
  const infoX = margin + logoSize + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...COLORS.inkDark);
  doc.text('ANSARI BIRDS & POULTRY CARE', infoX, headerTop + 3.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.brandMid);
  doc.text('Trusted Medicine for Birds & Poultry', infoX, headerTop + 7.4);

  // Company Address with vector MapPin icon
  const compAddrY = headerTop + 11.4;
  drawMapPinIcon(doc, infoX + 1.3, compAddrY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.inkSubtle);
  doc.text('Sector 11 1/2 Iqbal Market, Orangi Town, Karachi, Pakistan', infoX + 3.8, compAddrY, {
    baseline: 'middle',
  });

  // WhatsApp / Phone with vector WhatsApp icon
  const compPhoneY = headerTop + 15.2;
  drawWhatsAppIcon(doc, infoX + 1.3, compPhoneY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.inkDark);
  const waLabel = 'WhatsApp / Phone: ';
  doc.text(waLabel, infoX + 3.8, compPhoneY, { baseline: 'middle' });
  const waLabelW = doc.getTextWidth(waLabel);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.inkSubtle);
  doc.text('0345-3113556 \u2022 0337-3113556', infoX + 3.8 + waLabelW, compPhoneY, {
    baseline: 'middle',
  });

  // Right: Invoice Number, Date & Delivery
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.brandDark);
  doc.text(`INVOICE # ${sale.sale_no}`, rightX, headerTop + 4.2, { align: 'right' });

  const deliveryText = (sale.delivery_type || 'DIRECT / OWN').toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const dateValW = doc.getTextWidth(formattedDate);
  const delValW = doc.getTextWidth(deliveryText);
  const maxValW = Math.max(dateValW, delValW);
  const labelRightX = rightX - maxValW - 2.5;

  // Date row
  const dateY = headerTop + 9.8;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.inkMuted);
  const dateLabel = 'Date:';
  const dateLabelW = doc.getTextWidth(dateLabel);
  doc.text(dateLabel, labelRightX, dateY, { align: 'right', baseline: 'middle' });
  drawCalendarIcon(doc, labelRightX - dateLabelW - 2.4, dateY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.inkDark);
  doc.text(formattedDate, rightX, dateY, { align: 'right', baseline: 'middle' });

  // Delivery row
  const delY = headerTop + 14.2;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.inkMuted);
  const delLabel = 'Delivery:';
  const delLabelW = doc.getTextWidth(delLabel);
  doc.text(delLabel, labelRightX, delY, { align: 'right', baseline: 'middle' });
  drawTruckIcon(doc, labelRightX - delLabelW - 2.6, delY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.inkDark);
  doc.text(deliveryText, rightX, delY, { align: 'right', baseline: 'middle' });

  // Header bottom border
  const headerBottomY = headerTop + logoSize + 4;
  doc.setDrawColor(...COLORS.borderMed);
  doc.setLineWidth(0.35);
  doc.line(margin, headerBottomY, rightX, headerBottomY);

  // ---------------- CUSTOMER INFO CARD ----------------
  let y = headerBottomY + 4;
  const custTextX = margin + 4.5;
  const phoneColW = 58;
  const addrColX = custTextX + phoneColW + 4;
  const addrMaxW = rightX - addrColX - 4 - 3.8; // minus icon space & right pad

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const addrPrefix = 'Address: ';
  const addrLines = doc.splitTextToSize(`${addrPrefix}${customerAddress}`, addrMaxW);
  const addrHeight = Math.max(1, addrLines.length) * 3.8;

  const hasRemarks = Boolean(sale.remarks);
  let remarkLines = [];
  let remarkHeight = 0;
  if (hasRemarks) {
    remarkLines = doc.splitTextToSize(`Remarks / Note: ${sale.remarks}`, usableWidth - 9);
    remarkHeight = 3.5 + remarkLines.length * 3.8;
  }

  const cardH = 13.5 + addrHeight + remarkHeight + 2.5;

  doc.setFillColor(...COLORS.surfaceAlt);
  doc.setDrawColor(...COLORS.borderLight);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, usableWidth, cardH, 1.6, 1.6, 'FD');

  // Left brand accent bar
  doc.setFillColor(...COLORS.brandMid);
  doc.rect(margin, y, 1.2, cardH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLORS.brandMid);
  doc.text('BILLED TO CUSTOMER', custTextX, y + 4.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.inkDark);
  doc.text((sale.customer_name || 'Walk-in Customer').toUpperCase(), custTextX, y + 9.2);

  const metaY = y + 14.2;
  // Customer Phone with vector Phone icon
  drawPhoneIcon(doc, custTextX + 1.2, metaY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.inkBody);
  const phLabel = 'Phone / Mobile: ';
  doc.text(phLabel, custTextX + 3.6, metaY, { baseline: 'middle' });
  const phLabelW = doc.getTextWidth(phLabel);
  doc.setTextColor(...COLORS.inkDark);
  doc.text(String(customerPhone), custTextX + 3.6 + phLabelW, metaY, { baseline: 'middle' });

  // Customer Address with vector MapPin icon
  drawMapPinIcon(doc, addrColX + 1.2, metaY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.inkBody);
  doc.text(addrPrefix, addrColX + 3.6, metaY, { baseline: 'middle' });
  const addrPrefixW = doc.getTextWidth(addrPrefix);

  // Render first line next to label, remaining lines wrapped underneath
  const firstLineRemainder = addrLines[0].startsWith(addrPrefix)
    ? addrLines[0].slice(addrPrefix.length)
    : addrLines[0];
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.inkDark);
  doc.text(firstLineRemainder, addrColX + 3.6 + addrPrefixW, metaY, { baseline: 'middle' });
  for (let i = 1; i < addrLines.length; i++) {
    doc.text(addrLines[i], addrColX + 3.6, metaY + i * 3.8, { baseline: 'middle' });
  }

  if (hasRemarks) {
    const remLineY = y + 13.5 + addrHeight + 1.2;
    doc.setDrawColor(...COLORS.borderMed);
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(custTextX, remLineY, rightX - 4, remLineY);
    doc.setLineDashPattern([], 0);

    const remLabel = 'Remarks / Note: ';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    const remLabelW = doc.getTextWidth(remLabel);
    const wrappedRem = doc.splitTextToSize(`${remLabel}${sale.remarks}`, usableWidth - 9);
    const remFirstRest = wrappedRem[0].startsWith(remLabel)
      ? wrappedRem[0].slice(remLabel.length)
      : wrappedRem[0];

    doc.setTextColor(...COLORS.inkDark);
    doc.text(remLabel, custTextX, remLineY + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.inkBody);
    doc.text(remFirstRest, custTextX + remLabelW, remLineY + 4.2);
    for (let i = 1; i < wrappedRem.length; i++) {
      doc.text(wrappedRem[i], custTextX, remLineY + 4.2 + i * 3.8);
    }
  }

  y += cardH + 4.5;

  // ---------------- ITEM DETAIL TABLE ----------------
  const tableRows = validDetails.map((d, i) => {
    const prod = products.find((p) => p.product_id === d.product_id) || {};
    const q = parseFloat(d.qty) || 0;
    const p = parseFloat(d.unit_price) || 0;
    const disc = parseFloat(d.discount) || 0;
    const lineAmount = q * p - disc;
    return [
      String(i + 1),
      prod.product_name || `Item #${d.product_id}`,
      Number(d.qty).toLocaleString(),
      fmtCurrency(p),
      disc > 0 ? fmtCurrency(disc) : '-',
      fmtCurrency(lineAmount),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 38 },
    tableWidth: usableWidth,
    head: [
      [
        { content: '#', styles: { halign: 'center' } },
        { content: 'PRODUCT DESCRIPTION', styles: { halign: 'left' } },
        { content: 'QTY', styles: { halign: 'center' } },
        { content: 'RATE (PKR)', styles: { halign: 'right' } },
        { content: 'DISC (PKR)', styles: { halign: 'right' } },
        { content: 'AMOUNT (PKR)', styles: { halign: 'right' } },
      ],
    ],
    body: tableRows,
    foot: [
      [
        { content: `TOTAL ITEMS: ${validDetails.length}`, colSpan: 2, styles: { halign: 'left' } },
        { content: totalQty.toLocaleString(), styles: { halign: 'center', textColor: COLORS.inkDark } },
        { content: '-', styles: { halign: 'right', textColor: COLORS.inkMuted } },
        {
          content: totalDiscount > 0 ? `-${fmtCurrency(totalDiscount)}` : '-',
          styles: {
            halign: 'right',
            textColor: totalDiscount > 0 ? COLORS.red : COLORS.inkMuted,
          },
        },
        { content: `Rs. ${fmtCurrency(subTotal)}`, styles: { halign: 'right', textColor: COLORS.brandDark } },
      ],
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: { top: 2.3, right: 2.5, bottom: 2.3, left: 2.5 },
      lineColor: COLORS.borderLight,
      lineWidth: 0.2,
      textColor: COLORS.inkDark,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLORS.brandDark,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      lineColor: COLORS.brandDark,
      cellPadding: { top: 2.6, right: 2.5, bottom: 2.6, left: 2.5 },
    },
    footStyles: {
      fillColor: COLORS.brandTint,
      textColor: COLORS.brandDark,
      fontStyle: 'bold',
      fontSize: 8.2,
      lineColor: COLORS.brandBorder,
      lineWidth: 0.25,
      cellPadding: { top: 2.5, right: 2.5, bottom: 2.5, left: 2.5 },
    },
    alternateRowStyles: {
      fillColor: COLORS.surfaceAlt,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', textColor: COLORS.inkMuted },
      1: { cellWidth: 82, halign: 'left', fontStyle: 'bold', textColor: COLORS.inkDark },
      2: { cellWidth: 18, halign: 'center', fontStyle: 'bold', textColor: COLORS.inkDark },
      3: { cellWidth: 24, halign: 'right', textColor: COLORS.inkBody },
      4: { cellWidth: 23, halign: 'right' },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold', textColor: COLORS.inkDark },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const txt = String(data.cell.raw || '');
        data.cell.styles.textColor = txt !== '-' ? COLORS.red : COLORS.inkMuted;
        if (txt !== '-') data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  y = doc.lastAutoTable.finalY + 5;

  // ---------------- FINANCIAL SUMMARY & WORDS ----------------
  const summaryRows = [
    {
      label: 'Items Subtotal',
      value: `Rs. ${fmtCurrency(subTotal)}`,
      bg: COLORS.white,
      labelColor: COLORS.inkSubtle,
      valColor: COLORS.inkDark,
      bold: false,
      h: 6.2,
    },
  ];
  if (totalDiscount > 0) {
    summaryRows.push({
      label: 'Discount Allowed',
      value: `- Rs. ${fmtCurrency(totalDiscount)}`,
      bg: COLORS.white,
      labelColor: COLORS.red,
      valColor: COLORS.red,
      bold: false,
      h: 6.2,
    });
  }
  if (shipping > 0) {
    summaryRows.push({
      label: 'Delivery / Freight Charges',
      value: `Rs. ${fmtCurrency(shipping)}`,
      bg: COLORS.white,
      labelColor: COLORS.inkSubtle,
      valColor: COLORS.inkDark,
      bold: false,
      h: 6.2,
    });
  }
  summaryRows.push({
    label: 'Current Invoice Bill',
    value: `Rs. ${fmtCurrency(grandTotal)}`,
    bg: COLORS.surfaceMid,
    labelColor: COLORS.inkDark,
    valColor: COLORS.inkDark,
    bold: true,
    h: 6.8,
  });
  if (prevBal !== 0) {
    summaryRows.push({
      label: `Previous Outstanding ${prevBal > 0 ? '(Dr - Due)' : '(Cr - Adv)'}`,
      value: `Rs. ${fmtCurrency(prevBal)}`,
      bg: COLORS.amberBg,
      labelColor: COLORS.inkBody,
      valColor: prevBal > 0 ? COLORS.amber : COLORS.green,
      bold: true,
      h: 6.4,
    });
    summaryRows.push({
      label: 'Total Gross Payable',
      value: `Rs. ${fmtCurrency(totalGross)}`,
      bg: COLORS.surfaceAlt,
      labelColor: COLORS.inkDark,
      valColor: COLORS.inkDark,
      bold: true,
      h: 6.6,
    });
  }
  summaryRows.push({
    label: 'Amount Paid / Received',
    value: `Rs. ${fmtCurrency(recAmount)}`,
    bg: COLORS.greenBg,
    labelColor: COLORS.greenDark,
    valColor: COLORS.green,
    bold: true,
    h: 6.6,
    borderBottomColor: COLORS.greenBorder,
  });
  summaryRows.push({
    label: 'NET OUTSTANDING',
    value: `Rs. ${fmtCurrency(netDue)}`,
    bg: COLORS.brandTint,
    labelColor: COLORS.brandDark,
    valColor: COLORS.brandDark,
    bold: true,
    fontSize: 9,
    h: 7.6,
    borderTopColor: COLORS.brandMid,
    borderTopWidth: 0.45,
  });

  const totalsCardH = summaryRows.reduce((acc, r) => acc + r.h, 0);
  const wordsW = 90;
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(8.2);
  const wordLines = doc.splitTextToSize(amountInWords, wordsW - 9);
  const wordsH = Math.max(14, 8.5 + wordLines.length * 4);
  const summaryBlockH = Math.max(totalsCardH, wordsH);

  // Ensure summary + fixed footer fit above bottom margin
  const footerStartLimit = pageHeight - 38;
  if (y + summaryBlockH > footerStartLimit) {
    doc.addPage();
    y = margin;
  }

  // Left: Amount in Words card
  doc.setFillColor(...COLORS.surfaceAlt);
  doc.setDrawColor(...COLORS.borderLight);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, wordsW, wordsH, 1.5, 1.5, 'FD');
  doc.setFillColor(...COLORS.brandMid);
  doc.rect(margin, y, 1.2, wordsH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLORS.brandMid);
  doc.text('AMOUNT IN WORDS', margin + 4.2, y + 4.2);

  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.inkDark);
  doc.text(wordLines, margin + 4.2, y + 8.8);

  // Right: Totals Card
  const totalsW = 90;
  const totalsX = rightX - totalsW;
  let rowY = y;

  summaryRows.forEach((row, idx) => {
    doc.setFillColor(...row.bg);
    if (idx === summaryRows.length - 1) {
      doc.roundedRect(totalsX, rowY, totalsW, row.h, 1.5, 1.5, 'F');
      doc.rect(totalsX, rowY, totalsW, row.h / 2, 'F');
    } else if (idx === 0) {
      doc.roundedRect(totalsX, rowY, totalsW, row.h, 1.5, 1.5, 'F');
      doc.rect(totalsX, rowY + row.h / 2, totalsW, row.h / 2, 'F');
    } else {
      doc.rect(totalsX, rowY, totalsW, row.h, 'F');
    }

    if (row.borderTopColor) {
      doc.setDrawColor(...row.borderTopColor);
      doc.setLineWidth(row.borderTopWidth || 0.35);
      doc.line(totalsX, rowY, totalsX + totalsW, rowY);
    }

    if (idx < summaryRows.length - 1 && !summaryRows[idx + 1].borderTopColor) {
      doc.setDrawColor(...(row.borderBottomColor || COLORS.borderLight));
      doc.setLineWidth(0.25);
      doc.line(totalsX, rowY + row.h, totalsX + totalsW, rowY + row.h);
    }

    const midY = rowY + row.h / 2;
    const fSize = row.fontSize || 8.3;
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
    doc.setFontSize(fSize);
    doc.setTextColor(...row.labelColor);
    doc.text(row.label, totalsX + 3.5, midY, { baseline: 'middle' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(row.fontSize ? row.fontSize + 0.3 : fSize + 0.2);
    doc.setTextColor(...row.valColor);
    doc.text(row.value, totalsX + totalsW - 3.5, midY, { align: 'right', baseline: 'middle' });

    rowY += row.h;
  });

  // Outer border for Totals Card
  doc.setDrawColor(...COLORS.brandDark);
  doc.setLineWidth(0.4);
  doc.roundedRect(totalsX, y, totalsW, totalsCardH, 1.5, 1.5, 'S');

  // ---------------- FIXED PAGE FOOTER ----------------
  drawInvoiceFooter(doc, margin, pageWidth, pageHeight);

  doc.save(`Invoice_${sale.sale_no || 'Sale'}.pdf`);
}

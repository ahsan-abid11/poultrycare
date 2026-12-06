import XLSX from 'xlsx-js-style';

/** Standard download */
export function downloadExcelWorkbook(sheets, filename) {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows }) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No data' }]);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  });
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

/** Formatted Excel Export matching user sheet layout with cell styles & colored headers */
export function exportCustomerWiseSaleExcel({ fromDate, toDate, groups, overallSummary, filename }) {
  const wb = XLSX.utils.book_new();

  // AoA (Array of Arrays) for row-by-row structure
  const data = [];

  // Row 0: Main Title Banner
  data.push(['COSTOMER WISE SALE & PROFIT']);

  // Row 1: Subtitle / Meta
  data.push([
    `Period: ${fromDate} to ${toDate}`,
    '', '', '', '', '', '', '', '', '',
    `Total Profit: PKR ${Number(overallSummary.total_profit || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
  ]);

  // Row 2: Empty row
  data.push([]);

  // Row 3: Table Column Headers (Excel Yellow Header)
  data.push([
    'SR #',
    'INVOICE NO',
    'COMPANY',
    'DESSCRIPTION',
    'SALE DATE',
    'PURCH. PRICE',
    'SALE. PRICE',
    'PROFIT',
    'COSTOMER NAME',
    'QTY',
    'TOTAL PROFIT'
  ]);

  const customerHeaderRowIndices = [];
  const itemRowIndices = [];
  let sr = 1;

  groups.forEach((g) => {
    // Customer Group Header row
    const custRowIndex = data.length;
    customerHeaderRowIndices.push(custRowIndex);

    data.push([
      `>> ${g.customer_name.toUpperCase()}`,
      '',
      '',
      `(${g.items.length} items sold)`,
      '',
      '',
      '',
      'Customer Total:',
      g.customer_name,
      Number(g.total_qty || 0),
      Number(g.total_profit || 0)
    ]);

    // Items
    g.items.forEach((item) => {
      const itemRowIndex = data.length;
      itemRowIndices.push(itemRowIndex);

      data.push([
        sr++,
        item.sale_no || '',
        item.company || '',
        item.description || '',
        item.sale_date ? new Date(item.sale_date).toLocaleDateString('en-GB') : '',
        Number(item.purchase_price || 0),
        Number(item.sale_price || 0),
        Number(item.profit || 0),
        item.customer_name || '',
        Number(item.qty || 0),
        Number(item.total_profit || 0)
      ]);
    });

    data.push([]); // blank separator between customers
  });

  // Grand Total Row
  const grandTotalRowIndex = data.length;
  data.push([
    'GRAND TOTAL',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    Number(overallSummary.total_qty || 0),
    Number(overallSummary.total_profit || 0)
  ]);

  const ws = XLSX.utils.aoa_to_sheet(data);

  // Set nice column widths
  ws['!cols'] = [
    { wch: 8 },  // SR #
    { wch: 15 }, // INVOICE NO
    { wch: 22 }, // COMPANY
    { wch: 34 }, // DESSCRIPTION
    { wch: 14 }, // SALE DATE
    { wch: 14 }, // PURCH. PRICE
    { wch: 14 }, // SALE. PRICE
    { wch: 13 }, // PROFIT
    { wch: 24 }, // COSTOMER NAME
    { wch: 12 }, // QTY
    { wch: 16 }, // TOTAL PROFIT
  ];

  // Helper function to set style
  const setCellStyle = (r, c, style) => {
    const cellRef = XLSX.utils.encode_cell({ r, c });
    if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };
    ws[cellRef].s = style;
  };

  // 1. Style Row 0: Blue Banner ("COSTOMER WISE SALE & PROFIT")
  for (let c = 0; c <= 10; c++) {
    setCellStyle(0, c, {
      font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1B365D' } }, // Navy Blue
      alignment: { horizontal: 'center', vertical: 'center' },
    });
  }

  // 2. Style Row 1: Subtitle
  for (let c = 0; c <= 10; c++) {
    setCellStyle(1, c, {
      font: { name: 'Calibri', sz: 10, italic: true, bold: true, color: { rgb: '334155' } },
      fill: { fgColor: { rgb: 'F1F5F9' } },
      alignment: { vertical: 'center' },
    });
  }

  // 3. Style Row 3: Main Thead (Golden Yellow Header matching user's photo!)
  const yellowHeaderStyle = {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '000000' } },
    fill: { fgColor: { rgb: 'EAB308' } }, // Golden Yellow
    border: {
      top: { style: 'medium', color: { rgb: 'B45309' } },
      bottom: { style: 'medium', color: { rgb: 'B45309' } },
      left: { style: 'thin', color: { rgb: 'CA8A04' } },
      right: { style: 'thin', color: { rgb: 'CA8A04' } },
    },
    alignment: { vertical: 'center', wrapText: true },
  };

  for (let c = 0; c <= 10; c++) {
    const align = (c === 0 || c === 4) ? 'center' : (c === 5 || c === 6 || c === 7 || c === 9 || c === 10) ? 'right' : 'left';
    setCellStyle(3, c, { ...yellowHeaderStyle, alignment: { ...yellowHeaderStyle.alignment, horizontal: align } });
  }

  // 4. Style Customer Header Rows (Dark Navy / Indigo background with bold text)
  customerHeaderRowIndices.forEach((r) => {
    for (let c = 0; c <= 10; c++) {
      const isNum = (c === 9 || c === 10);
      setCellStyle(r, c, {
        font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E1B4B' } }, // Deep Navy
        border: {
          top: { style: 'thin', color: { rgb: '6366F1' } },
          bottom: { style: 'thin', color: { rgb: '6366F1' } },
        },
        alignment: { horizontal: isNum ? 'right' : 'left', vertical: 'center' },
        ...(isNum ? { numFmt: '#,##0.00' } : {}),
      });
    }
  });

  // 5. Style Item Rows
  itemRowIndices.forEach((r) => {
    for (let c = 0; c <= 10; c++) {
      const isNumberCol = (c === 5 || c === 6 || c === 7 || c === 9 || c === 10);
      const isProfitCol = (c === 7 || c === 10);
      setCellStyle(r, c, {
        font: {
          name: 'Calibri',
          sz: 9.5,
          color: isProfitCol ? { rgb: '047857' } : { rgb: '1E293B' },
          bold: isProfitCol,
        },
        border: {
          bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
          right: { style: 'thin', color: { rgb: 'F1F5F9' } },
        },
        alignment: {
          horizontal: (c === 0 || c === 4) ? 'center' : isNumberCol ? 'right' : 'left',
          vertical: 'center',
        },
        ...(isNumberCol ? { numFmt: '#,##0.00' } : {}),
      });
    }
  });

  // 6. Style Grand Total Row (Emerald Green Footer)
  for (let c = 0; c <= 10; c++) {
    const isNum = (c === 9 || c === 10);
    setCellStyle(grandTotalRowIndex, c, {
      font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '064E3B' } },
      fill: { fgColor: { rgb: 'D1FAE5' } }, // Soft Emerald
      border: {
        top: { style: 'double', color: { rgb: '059669' } },
        bottom: { style: 'double', color: { rgb: '059669' } },
      },
      alignment: { horizontal: isNum ? 'right' : 'left', vertical: 'center' },
      ...(isNum ? { numFmt: '#,##0.00' } : {}),
    });
  }

  XLSX.utils.book_append_sheet(wb, ws, 'Sale & Profit');
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function formatDateForExport(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB');
}

export function mapExportDates(rows, dateKeys) {
  return rows.map((row) => {
    const next = { ...row };
    dateKeys.forEach((key) => {
      if (next[key]) next[key] = formatDateForExport(next[key]);
    });
    return next;
  });
}

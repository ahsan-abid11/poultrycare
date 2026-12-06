import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { API_BASE } from '../api';
import { downloadExcelWorkbook } from '../utils/exportExcel';

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatQty = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });

const DELIVERY_COLORS = {
  BYKEA: {
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cardGradient: 'from-emerald-600 via-emerald-700 to-teal-800',
    dot: 'bg-emerald-500',
  },
  LEOPARDS: {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    cardGradient: 'from-amber-500 via-orange-600 to-amber-700',
    dot: 'bg-amber-500',
  },
  OWN: {
    bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    cardGradient: 'from-indigo-600 via-indigo-700 to-blue-800',
    dot: 'bg-indigo-500',
  },
  'DIRECT / OWN': {
    bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    cardGradient: 'from-indigo-600 via-indigo-700 to-blue-800',
    dot: 'bg-indigo-500',
  },
  DEFAULT: {
    bg: 'bg-slate-50 text-slate-700 border-slate-200',
    cardGradient: 'from-slate-700 via-slate-800 to-slate-900',
    dot: 'bg-slate-400',
  },
};

export default function SaleByDeliveryReport() {
  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];

  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(today);
  const [selectedDelivery, setSelectedDelivery] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [summaries, setSummaries] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [grandTotals, setGrandTotals] = useState({
    total_invoices: 0,
    total_qty: 0,
    items_amount: 0,
    delivery_charges: 0,
    total_amount: 0,
  });

  const fetchReport = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      if (selectedDelivery !== 'ALL') params.set('delivery_type', selectedDelivery);

      const res = await fetch(`${API_BASE}/api/reports/sales-by-delivery?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load delivery report');

      setSummaries(json.summaries || []);
      setInvoices(json.invoices || []);
      setGrandTotals(json.grandTotals || {});
    } catch (err) {
      toast.error(err.message || 'Error loading report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [fromDate, toDate, selectedDelivery]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (inv) =>
        (inv.sale_no || '').toLowerCase().includes(q) ||
        (inv.customer_name || '').toLowerCase().includes(q) ||
        (inv.delivery_type || '').toLowerCase().includes(q) ||
        (inv.remarks || '').toLowerCase().includes(q)
    );
  }, [invoices, search]);

  const filteredTotals = useMemo(() => {
    return {
      total_invoices: filteredInvoices.length,
      total_qty: filteredInvoices.reduce((a, b) => a + (b.total_qty || 0), 0),
      items_amount: filteredInvoices.reduce((a, b) => a + (b.items_amount || 0), 0),
      delivery_charges: filteredInvoices.reduce((a, b) => a + (b.delivery_charges || 0), 0),
      total_amount: filteredInvoices.reduce((a, b) => a + (b.invoice_total || 0), 0),
    };
  }, [filteredInvoices]);

  const handleExportExcel = () => {
    try {
      setExporting(true);

      const summaryRows = summaries.map((s) => ({
        'Delivery Type': s.delivery_type,
        'Invoices': s.total_invoices,
        'Total Qty': s.total_qty,
        'Items Amount (PKR)': s.items_amount,
        'Delivery Charges (PKR)': s.delivery_charges,
        'Total Billed (PKR)': s.total_amount,
      }));

      const invoiceRows = filteredInvoices.map((inv, idx) => ({
        'SR #': idx + 1,
        'INVOICE NO': inv.sale_no,
        'DATE': inv.sale_date ? new Date(inv.sale_date).toLocaleDateString('en-GB') : '',
        'CUSTOMER NAME': inv.customer_name,
        'DELIVERY METHOD': inv.delivery_type,
        'ITEMS COUNT': inv.total_items,
        'TOTAL QTY': inv.total_qty,
        'ITEMS AMOUNT (PKR)': inv.items_amount,
        'DELIVERY CHARGES (PKR)': inv.delivery_charges,
        'TOTAL INVOICE (PKR)': inv.invoice_total,
        'REMARKS': inv.remarks || '',
      }));

      downloadExcelWorkbook(
        [
          {
            name: 'Delivery Summary',
            rows: [
              { Period: `${fromDate} to ${toDate}`, TotalSales: filteredTotals.total_amount },
              {},
              ...summaryRows,
            ],
          },
          {
            name: 'Invoices by Delivery',
            rows: invoiceRows,
          },
        ],
        `Sales_By_Delivery_${fromDate}_${toDate}.xlsx`
      );
      toast.success('Excel exported successfully');
    } catch (err) {
      toast.error(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-6 overflow-hidden">
      {/* Top Navbar Portal Action Buttons */}
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <>
            <span className="text-sm font-bold text-slate-800">Sale by Delivery Type Report</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exporting || loading || filteredInvoices.length === 0}
                className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50 transition-colors"
              >
                {exporting ? 'Exporting…' : 'Export Excel'}
              </button>
              <button
                type="button"
                onClick={fetchReport}
                className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
              >
                Refresh
              </button>
            </div>
          </>,
          document.getElementById('navbar-portal-target')
        )}

      {/* Summary KPI Cards per Delivery Type */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5 shrink-0">
        {summaries.length === 0 ? (
          <div className="col-span-4 bg-white rounded-2xl p-4 text-center text-slate-400 text-xs border border-slate-200">
            No sales data for selected period.
          </div>
        ) : (
          summaries.map((s) => {
            const theme = DELIVERY_COLORS[s.delivery_type] || DELIVERY_COLORS.DEFAULT;
            const isFilterActive = selectedDelivery === s.delivery_type;
            return (
              <div
                key={s.delivery_type}
                onClick={() => setSelectedDelivery(isFilterActive ? 'ALL' : s.delivery_type)}
                className={`rounded-2xl p-4 text-white shadow-sm border transition-all cursor-pointer bg-gradient-to-br ${
                  theme.cardGradient
                } ${isFilterActive ? 'ring-4 ring-indigo-400 scale-[1.02]' : 'hover:-translate-y-0.5'}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                    <p className="text-xs font-black uppercase tracking-wider text-white">
                      {s.delivery_type}
                    </p>
                  </div>
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                    {s.total_invoices} bills
                  </span>
                </div>
                <p className="text-xl font-black text-white">Rs. {formatMoney(s.total_amount)}</p>
                <div className="mt-2 pt-2 border-t border-white/20 flex justify-between text-[11px] text-white/90">
                  <span>Del. Charges:</span>
                  <span className="font-bold">Rs. {formatMoney(s.delivery_charges)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Main Table Card */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-end justify-between gap-3 bg-white">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div className="min-w-[170px]">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Delivery Filter</label>
              <select
                value={selectedDelivery}
                onChange={(e) => setSelectedDelivery(e.target.value)}
                className="block mt-1 w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="ALL">All Delivery Types</option>
                <option value="OWN">OWN (Self Pick / Local)</option>
                <option value="BYKEA">BYKEA</option>
                <option value="LEOPARDS">LEOPARDS</option>
                <option value="DIRECT / OWN">DIRECT / OWN</option>
              </select>
            </div>
            <div className="min-w-[220px]">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Search Invoices</label>
              <input
                type="text"
                placeholder="Search Invoice #, Customer, Remarks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block mt-1 w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-3 py-1.5 rounded-lg border border-slate-200">
              {filteredInvoices.length} Invoices Found
            </span>
          </div>
        </div>

        {/* Table Container */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[11px] border-b border-slate-200">
                <th className="px-3 py-2.5 text-center w-12 border-r border-slate-200">#</th>
                <th className="px-3 py-2.5 text-left border-r border-slate-200">INVOICE NO</th>
                <th className="px-3 py-2.5 text-center border-r border-slate-200">DATE</th>
                <th className="px-3 py-2.5 text-left border-r border-slate-200">CUSTOMER NAME</th>
                <th className="px-3 py-2.5 text-center border-r border-slate-200">DELIVERY TYPE</th>
                <th className="px-3 py-2.5 text-right border-r border-slate-200">ITEMS</th>
                <th className="px-3 py-2.5 text-right border-r border-slate-200">QTY</th>
                <th className="px-3 py-2.5 text-right border-r border-slate-200">BILL ITEMS (PKR)</th>
                <th className="px-3 py-2.5 text-right border-r border-slate-200">DELIVERY CHG</th>
                <th className="px-3 py-2.5 text-right border-r border-slate-200">TOTAL BILL (PKR)</th>
                <th className="px-3 py-2.5 text-left">REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Loading delivery sales data...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No sales found matching delivery criteria.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv, idx) => {
                  const theme = DELIVERY_COLORS[inv.delivery_type] || DELIVERY_COLORS.DEFAULT;
                  return (
                    <tr
                      key={inv.sale_id}
                      className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-3 py-2 text-center text-slate-400 font-mono border-r border-slate-100">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100">
                        <Link
                          to={`/transactions/sale?id=${inv.sale_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open Sale in Sale Master"
                          className="inline-flex items-center gap-1 font-mono font-bold text-indigo-600 hover:text-indigo-800 hover:underline bg-indigo-50/70 hover:bg-indigo-100 px-2 py-0.5 rounded text-[11px]"
                        >
                          {inv.sale_no}
                          <svg className="w-3 h-3 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-center text-slate-600 border-r border-slate-100 whitespace-nowrap">
                        {inv.sale_date ? new Date(inv.sale_date).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-100 uppercase">
                        {inv.customer_name}
                      </td>
                      <td className="px-3 py-2 text-center border-r border-slate-100">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${theme.bg}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`}></span>
                          {inv.delivery_type}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-slate-600 border-r border-slate-100">
                        {inv.total_items}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-medium text-slate-800 border-r border-slate-100">
                        {formatQty(inv.total_qty)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 border-r border-slate-100">
                        {formatMoney(inv.items_amount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-amber-600 border-r border-slate-100">
                        {inv.delivery_charges > 0 ? formatMoney(inv.delivery_charges) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-black text-indigo-700 border-r border-slate-100 text-sm">
                        {formatMoney(inv.invoice_total)}
                      </td>
                      <td className="px-3 py-2 text-slate-500 max-w-[180px] truncate" title={inv.remarks}>
                        {inv.remarks || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {/* Grand Total Footer */}
            {filteredInvoices.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-800">
                  <td colSpan={6} className="px-3 py-2.5 text-right uppercase tracking-wider">
                    Total:
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatQty(filteredTotals.total_qty)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatMoney(filteredTotals.items_amount)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-amber-700">
                    {formatMoney(filteredTotals.delivery_charges)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-indigo-900 text-sm font-black">
                    Rs. {formatMoney(filteredTotals.total_amount)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

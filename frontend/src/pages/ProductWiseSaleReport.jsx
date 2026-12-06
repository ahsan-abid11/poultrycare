import { Fragment, useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { API_BASE } from '../api';
import { downloadExcelWorkbook, mapExportDates } from '../utils/exportExcel';

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatQty = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });

export default function ProductWiseSaleReport() {
  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];

  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(today);
  const [companyId, setCompanyId] = useState('');
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState({ total_products: 0, total_invoices: 0, total_qty: 0, total_amount: 0, total_profit: 0 });
  const [products, setProducts] = useState([]);
  const [expandedProductId, setExpandedProductId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailLines, setDetailLines] = useState([]);
  const [exporting, setExporting] = useState(false);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (fromDate) p.set('fromDate', fromDate);
    if (toDate) p.set('toDate', toDate);
    if (companyId) p.set('company_id', companyId);
    return p.toString();
  }, [fromDate, toDate, companyId]);

  useEffect(() => {
    fetch(`${API_BASE}/api/companies`)
      .then((r) => r.json())
      .then((d) => setCompanies(Array.isArray(d) ? d.filter((c) => c.active !== 'N') : []))
      .catch(() => {});
  }, []);

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError(null);
      setExpandedProductId(null);
      setDetailLines([]);
      const res = await fetch(`${API_BASE}/api/reports/sales-by-product?${queryString}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load report');
      setSummary(json.summary || {});
      setProducts(json.products || []);
    } catch (err) {
      setError(err.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [fromDate, toDate, companyId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        (p.product_name || '').toLowerCase().includes(q) ||
        (p.product_code || '').toLowerCase().includes(q) ||
        (p.company_name || '').toLowerCase().includes(q)
    );
  }, [products, search]);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const res = await fetch(`${API_BASE}/api/reports/sales-by-product/export?${queryString}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Export failed');

      const productKeys = new Set(filtered.map((p) => `${p.product_code}|${p.product_name}`));
      const matchProduct = (r) => productKeys.has(`${r.Code}|${r.Product}`);
      const summaryRows = (json.summary || []).filter(matchProduct);
      const detailRows = mapExportDates((json.detail || []).filter(matchProduct), ['Date']);
      const companyLabel =
        companies.find((c) => String(c.company_id) === String(companyId))?.company_name || 'All companies';

      downloadExcelWorkbook(
        [
          {
            name: 'Summary',
            rows: [
              { Period: `${fromDate} to ${toDate}`, Company: companyLabel },
              {},
              ...summaryRows,
            ],
          },
          { name: 'Sale Detail', rows: detailRows },
        ],
        `product-wise-sales_${fromDate}_${toDate}.xlsx`
      );
      toast.success('Excel file downloaded');
    } catch (err) {
      toast.error(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const toggleDetail = async (product) => {
    if (expandedProductId === product.product_id) {
      setExpandedProductId(null);
      setDetailLines([]);
      return;
    }
    try {
      setDetailLoading(true);
      setExpandedProductId(product.product_id);
      const p = new URLSearchParams(queryString);
      p.set('product_id', product.product_id);
      const res = await fetch(`${API_BASE}/api/reports/sales-by-product/detail?${p}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load detail');
      setDetailLines(json.lines || []);
    } catch (err) {
      setDetailLines([]);
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-6">
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <>
            <span className="text-sm font-bold text-slate-800">Product-wise Sale Report</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exporting || loading || filtered.length === 0}
                className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50"
              >
                {exporting ? 'Exporting…' : 'Export Excel'}
              </button>
              <button
                type="button"
                onClick={fetchReport}
                className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
              >
                Refresh
              </button>
            </div>
          </>,
          document.getElementById('navbar-portal-target')
        )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <StatCard label="Products Sold" value={summary.total_products} />
        <StatCard label="Invoice Lines" value={summary.total_invoices} />
        <StatCard label="Total Qty (base)" value={formatQty(summary.total_qty)} />
        <StatCard label="Sale Amount" value={`Rs. ${formatMoney(summary.total_amount)}`} highlight />
        <StatCard label="Total Profit" value={`Rs. ${formatMoney(summary.total_profit)}`} highlight />
      </div>

      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-end gap-4">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="block mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="block mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase">Company</label>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="block mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[180px]"
            >
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[220px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Search</label>
            <input
              type="text"
              placeholder="Product name, code, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm font-medium">{error}</div>
        )}

        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 sticky top-0 z-10">
              <tr className="text-left text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3 w-10" />
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3 text-right">Invoices</th>
                <th className="px-4 py-3 text-right">Pack Qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Loading...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No sales found for this period.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <Fragment key={p.product_id}>
                    <tr
                      className="border-t border-slate-100 hover:bg-teal-50/40 cursor-pointer"
                      onClick={() => toggleDetail(p)}
                    >
                      <td className="px-4 py-3 text-slate-400">
                        {expandedProductId === p.product_id ? '▼' : '▶'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">{p.product_code}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{p.product_name}</td>
                      <td className="px-4 py-3 text-slate-600">{p.company_name || '—'}</td>
                      <td className="px-4 py-3 text-right font-medium">{p.total_invoices}</td>
                      <td className="px-4 py-3 text-right">{formatQty(p.pack_qty)}</td>
                      <td className="px-4 py-3 text-right font-bold text-teal-700">
                        {formatMoney(p.total_amount)}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${(p.total_profit || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {formatMoney(p.total_profit)}
                      </td>
                    </tr>
                    {expandedProductId === p.product_id && (
                      <tr className="bg-slate-50/80">
                        <td colSpan={8} className="px-6 py-4">
                          {detailLoading ? (
                            <p className="text-sm text-slate-500">Loading sales...</p>
                          ) : detailLines.length === 0 ? (
                            <p className="text-sm text-slate-500">No detail.</p>
                          ) : (
                            <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden bg-white">
                              <thead className="bg-slate-100">
                                <tr>
                                  <th className="px-3 py-2 text-left">Invoice</th>
                                  <th className="px-3 py-2 text-left">Date</th>
                                  <th className="px-3 py-2 text-left">Customer</th>
                                  <th className="px-3 py-2 text-right">Qty</th>
                                  <th className="px-3 py-2 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {detailLines.map((line) => (
                                  <tr key={`${line.sale_id}-${line.customer_name}`} className="border-t border-slate-100">
                                    <td className="px-3 py-2 font-semibold">{line.sale_no}</td>
                                    <td className="px-3 py-2">
                                      {line.sale_date
                                        ? new Date(line.sale_date).toLocaleDateString('en-GB')
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-2">{line.customer_name}</td>
                                    <td className="px-3 py-2 text-right">{formatQty(line.qty)}</td>
                                    <td className="px-3 py-2 text-right font-bold">{formatMoney(line.amount)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, highlight }) {
  return (
    <div
      className={`rounded-xl shadow-sm border p-4 ${
        highlight
          ? 'bg-gradient-to-br from-teal-600 to-emerald-700 border-teal-700 text-white'
          : 'bg-white border-slate-200'
      }`}
    >
      <p
        className={`text-xs font-bold uppercase tracking-wider mb-1 ${
          highlight ? 'text-teal-100' : 'text-slate-500'
        }`}
      >
        {label}
      </p>
      <p className={`text-2xl font-black ${highlight ? '' : 'text-slate-800'}`}>{value}</p>
    </div>
  );
}

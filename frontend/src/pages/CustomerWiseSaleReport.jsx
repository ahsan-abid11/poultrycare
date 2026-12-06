import { Fragment, useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { API_BASE, fetchJson } from '../api';
import { exportCustomerWiseSaleExcel } from '../utils/exportExcel';

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatQty = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });

export default function CustomerWiseSaleReport() {
  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];

  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(today);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Data state
  const [rows, setRows] = useState([]);
  const [expandedCustomers, setExpandedCustomers] = useState({});
  const [exporting, setExporting] = useState(false);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (fromDate) p.set('fromDate', fromDate);
    if (toDate) p.set('toDate', toDate);
    return p.toString();
  }, [fromDate, toDate]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError(null);
      const json = await fetchJson(
        `${API_BASE}/api/reports/sales-profit-by-customer?${queryString}`
      );
      setRows(json.rows || []);
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [fromDate, toDate]);

  // Group items by Customer
  const customerGroups = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const cname = r.customer_name || 'Walk-in Customer';
      if (!map.has(cname)) {
        map.set(cname, {
          customer_name: cname,
          items: [],
          total_qty: 0,
          total_sale: 0,
          total_profit: 0,
        });
      }
      const group = map.get(cname);
      group.items.push(r);
      group.total_qty += Number(r.qty || 0);
      group.total_sale += Number(r.sale_amount || 0);
      group.total_profit += Number(r.total_profit || 0);
    });
    return Array.from(map.values()).sort((a, b) => a.customer_name.localeCompare(b.customer_name));
  }, [rows]);

  // Filter groups based on search term
  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customerGroups;
    return customerGroups
      .map((g) => {
        const matchesCustomer = g.customer_name.toLowerCase().includes(q);
        const matchingItems = g.items.filter(
          (item) =>
            (item.company || '').toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q) ||
            (item.sale_no || '').toLowerCase().includes(q)
        );
        if (matchesCustomer) return g;
        if (matchingItems.length > 0) return { ...g, items: matchingItems };
        return null;
      })
      .filter(Boolean);
  }, [customerGroups, search]);

  // Overall totals across filtered groups
  const overallSummary = useMemo(() => {
    return {
      customersCount: filteredGroups.length,
      total_items: filteredGroups.reduce((acc, g) => acc + g.items.length, 0),
      total_qty: filteredGroups.reduce((acc, g) => acc + g.total_qty, 0),
      total_sale: filteredGroups.reduce((acc, g) => acc + g.total_sale, 0),
      total_profit: filteredGroups.reduce((acc, g) => acc + g.total_profit, 0),
    };
  }, [filteredGroups]);

  const toggleCustomer = (customerName) => {
    setExpandedCustomers((prev) => ({
      ...prev,
      [customerName]: !prev[customerName],
    }));
  };

  const expandAll = () => {
    const all = {};
    filteredGroups.forEach((g) => {
      all[g.customer_name] = true;
    });
    setExpandedCustomers(all);
  };

  const collapseAll = () => {
    setExpandedCustomers({});
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      exportCustomerWiseSaleExcel({
        fromDate,
        toDate,
        groups: filteredGroups,
        overallSummary,
        filename: `Customer_Wise_Sale_Profit_${fromDate}_${toDate}.xlsx`,
      });
      toast.success('Excel exported successfully');
    } catch (err) {
      toast.error(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-6">
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <>
            <span className="text-sm font-bold text-slate-800">Customer Wise Sale & Profit</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exporting || loading || filteredGroups.length === 0}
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

      {/* Summary KPI Cards with Premium Themed Backgrounds */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Customers"
          value={overallSummary.customersCount}
          bgGradient="from-blue-600 via-indigo-600 to-indigo-700"
          border="border-indigo-500/40"
          accent="text-blue-200"
          icon={
            <svg className="w-5 h-5 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        />
        <StatCard
          label="Total Items Sold"
          value={overallSummary.total_items}
          bgGradient="from-violet-600 via-purple-600 to-purple-700"
          border="border-purple-500/40"
          accent="text-purple-200"
          icon={
            <svg className="w-5 h-5 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          }
        />
        <StatCard
          label="Total Sale"
          value={`Rs. ${formatMoney(overallSummary.total_sale)}`}
          bgGradient="from-amber-500 via-amber-600 to-orange-600"
          border="border-amber-400/50"
          accent="text-amber-100"
          icon={
            <svg className="w-5 h-5 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          label="Total Profit"
          value={`Rs. ${formatMoney(overallSummary.total_profit)}`}
          bgGradient="from-emerald-600 via-teal-600 to-teal-700"
          border="border-emerald-400/50"
          accent="text-emerald-100"
          icon={
            <svg className="w-5 h-5 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          }
        />
      </div>

      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-end justify-between gap-4 bg-white">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div className="min-w-[240px]">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Search</label>
              <input
                type="text"
                placeholder="Search Customer, Company, Product..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Expand / Collapse buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              + Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            >
              − Collapse All
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm font-medium">{error}</div>
        )}

        {/* Excel Styled Table */}
        <div className="flex-1 overflow-auto">
          {/* Blue Header Banner */}
          <div className="bg-[#1b365d] text-white px-4 py-2 font-black text-sm uppercase tracking-wider text-center">
            COSTOMER WISE SALE &amp; PROFIT
          </div>
          
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#eab308] text-slate-900 font-extrabold uppercase text-[11px] border-b-2 border-amber-600 shadow-sm">
                <th className="px-3 py-2.5 text-center w-12 border-r border-amber-500/50">#</th>
                <th className="px-3 py-2.5 text-left border-r border-amber-500/50">INVOICE</th>
                <th className="px-3 py-2.5 text-left border-r border-amber-500/50">COMPANY</th>
                <th className="px-3 py-2.5 text-left border-r border-amber-500/50">DESSCRIPTION</th>
                <th className="px-3 py-2.5 text-center border-r border-amber-500/50">SALE DATE</th>
                <th className="px-3 py-2.5 text-right border-r border-amber-500/50">PURCH. PRICE</th>
                <th className="px-3 py-2.5 text-right border-r border-amber-500/50">SALE. PRICE</th>
                <th className="px-3 py-2.5 text-right border-r border-amber-500/50">PROFIT</th>
                <th className="px-3 py-2.5 text-left border-r border-amber-500/50">COSTOMER NAME</th>
                <th className="px-3 py-2.5 text-right border-r border-amber-500/50">QTY</th>
                <th className="px-3 py-2.5 text-right">TOTAL PROFIT</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Loading query data...
                  </td>
                </tr>
              ) : filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No sales found for this period.
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group, gIdx) => {
                  const isExpanded = !!expandedCustomers[group.customer_name];
                  return (
                    <Fragment key={group.customer_name}>
                      {/* Customer Summary Header Row with [+] / [-] */}
                      <tr 
                        onClick={() => toggleCustomer(group.customer_name)}
                        className={`cursor-pointer transition-colors border-b ${
                          isExpanded 
                            ? 'bg-indigo-50/80 hover:bg-indigo-100/70 border-indigo-200' 
                            : 'bg-slate-50 hover:bg-amber-50/60 border-slate-200'
                        }`}
                      >
                        <td className="px-3 py-2 text-center border-r border-slate-200">
                          <button
                            type="button"
                            className={`w-5 h-5 rounded flex items-center justify-center font-bold text-xs transition-colors shadow-xs ${
                              isExpanded 
                                ? 'bg-indigo-600 text-white' 
                                : 'bg-amber-500 hover:bg-amber-600 text-white'
                            }`}
                          >
                            {isExpanded ? '−' : '+'}
                          </button>
                        </td>
                        <td colSpan={3} className="px-3 py-2 font-black text-slate-800 text-xs border-r border-slate-200">
                          <div className="flex items-center gap-2">
                            <span className="uppercase text-indigo-900 font-extrabold tracking-wide">
                              {group.customer_name}
                            </span>
                            <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                              {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-center text-slate-500 font-medium border-r border-slate-200">
                          {isExpanded ? 'Hide Details' : 'Click + to show'}
                        </td>
                        <td colSpan={3} className="px-3 py-2 text-right border-r border-slate-200 font-semibold text-slate-500">
                          Subtotal:
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-200 uppercase">
                          {group.customer_name}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 border-r border-slate-200">
                          {formatQty(group.total_qty)}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono font-black ${
                          group.total_profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}>
                          {formatMoney(group.total_profit)}
                        </td>
                      </tr>

                      {/* Expanded Line Items for this customer */}
                      {isExpanded && (
                        <>
                          {/* Dedicated Sub-Header / thead for this active customer's items */}
                          <tr className="bg-[#1e1b4b] text-white text-[10px] font-black uppercase tracking-wider border-y-2 border-indigo-400">
                            <th className="px-3 py-1.5 text-center w-12 border-r border-indigo-800">Item #</th>
                            <th className="px-3 py-1.5 text-left border-r border-indigo-800 text-indigo-200">INVOICE NO</th>
                            <th className="px-3 py-1.5 text-left border-r border-indigo-800 text-indigo-200">COMPANY</th>
                            <th className="px-3 py-1.5 text-left border-r border-indigo-800 text-amber-300">DESCRIPTION</th>
                            <th className="px-3 py-1.5 text-center border-r border-indigo-800 text-indigo-200">DATE</th>
                            <th className="px-3 py-1.5 text-right border-r border-indigo-800 text-indigo-200">PURCH. PRICE</th>
                            <th className="px-3 py-1.5 text-right border-r border-indigo-800 text-indigo-200">SALE. PRICE</th>
                            <th className="px-3 py-1.5 text-right border-r border-indigo-800 text-emerald-300">PROFIT</th>
                            <th className="px-3 py-1.5 text-left border-r border-indigo-800 text-indigo-200">CUSTOMER</th>
                            <th className="px-3 py-1.5 text-right border-r border-indigo-800 text-amber-300">QTY</th>
                            <th className="px-3 py-1.5 text-right text-emerald-300">TOTAL PROFIT</th>
                          </tr>

                          {group.items.map((r, iIdx) => {
                            const isPositiveProfit = r.profit >= 0;
                            return (
                              <tr
                                key={`${r.sale_no}-${iIdx}`}
                                className="border-b border-indigo-100 bg-indigo-50/20 hover:bg-amber-50/40 transition-colors"
                              >
                                <td className="px-3 py-2 text-center text-slate-400 font-mono border-r border-slate-100 pl-4 font-bold">
                                  {iIdx + 1}
                                </td>
                              <td className="px-3 py-2 border-r border-slate-100">
                                <Link
                                  to={`/transactions/sale?id=${r.sale_id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Open Sale ${r.sale_no}`}
                                  className="inline-flex items-center gap-1 font-mono font-bold text-indigo-600 hover:text-indigo-800 hover:underline bg-indigo-50/70 hover:bg-indigo-100 px-2 py-0.5 rounded text-[11px]"
                                >
                                  {r.sale_no}
                                  <svg className="w-3 h-3 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </Link>
                              </td>
                              <td className="px-3 py-2 font-medium text-slate-600 border-r border-slate-100">
                                {r.company}
                              </td>
                              <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-100">
                                {r.description}
                              </td>
                              <td className="px-3 py-2 text-center text-slate-600 border-r border-slate-100 whitespace-nowrap">
                                {r.sale_date ? new Date(r.sale_date).toLocaleDateString('en-GB') : '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-700 border-r border-slate-100">
                                {formatMoney(r.purchase_price)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 border-r border-slate-100">
                                {formatMoney(r.sale_price)}
                              </td>
                              <td
                                className={`px-3 py-2 text-right font-mono font-bold border-r border-slate-100 ${
                                  isPositiveProfit ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {formatMoney(r.profit)}
                              </td>
                              <td className="px-3 py-2 text-slate-500 border-r border-slate-100 uppercase">
                                {r.customer_name}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-medium text-slate-800 border-r border-slate-100">
                                {formatQty(r.qty)}
                              </td>
                              <td
                                className={`px-3 py-2 text-right font-mono font-extrabold ${
                                  r.total_profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {formatMoney(r.total_profit)}
                              </td>
                            </tr>
                          );
                        })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
            {/* Grand Total Footer */}
            {filteredGroups.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900 text-xs">
                  <td colSpan={9} className="px-3 py-2.5 text-right uppercase tracking-wider">
                    Grand Total
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {formatQty(overallSummary.total_qty)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-700 font-black text-sm">
                    {formatMoney(overallSummary.total_profit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, bgGradient, border, accent, icon }) {
  return (
    <div
      className={`rounded-2xl shadow-sm border p-4 bg-gradient-to-br ${bgGradient || 'from-indigo-600 to-violet-700'} ${border || 'border-indigo-500/40'} text-white relative overflow-hidden transition-all duration-200 hover:shadow-md hover:-translate-y-0.5`}
    >
      <div className="flex items-center justify-between mb-2">
        <p className={`text-[11px] font-black uppercase tracking-wider ${accent || 'text-indigo-100'}`}>
          {label}
        </p>
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
            {icon}
          </div>
        )}
      </div>
      <p className="text-2xl font-black tracking-tight text-white drop-shadow-xs">{value}</p>
    </div>
  );
}


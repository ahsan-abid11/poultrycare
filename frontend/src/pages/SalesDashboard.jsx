import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { API_BASE } from '../api';

const COLORS = ['#6366f1', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#10b981', '#f97316'];

export default function SalesDashboard() {
  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  
  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(today);
  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productSortBy, setProductSortBy] = useState('amount'); // 'amount' | 'qty'
  const [chartView, setChartView] = useState('customers'); // 'customers' | 'products'
  
  const [data, setData] = useState({
    summary: {
      totalSalesAmount: 0,
      totalInvoices: 0,
      totalReturnsAmount: 0,
      totalReturns: 0,
      totalCustomers: 0,
      totalProducts: 0,
      grossProfit: 0,
      totalExpenses: 0,
      actualProfit: 0
    },
    topProducts: [],
    productSales: [],
    customerSales: [],
    recentSales: []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, [fromDate, toDate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/dashboard/sales?fromDate=${fromDate}&toDate=${toDate}`);
      if (!res.ok) throw new Error('Failed to fetch dashboard data');
      const json = await res.json();
      setData({
        summary: json.summary || { totalSalesAmount: 0, totalInvoices: 0, totalReturnsAmount: 0, totalReturns: 0, totalCustomers: 0, totalProducts: 0 },
        topProducts: json.topProducts || [],
        productSales: json.productSales || json.topProducts || [],
        customerSales: json.customerSales || [],
        recentSales: json.recentSales || []
      });
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  
  const grossSales = data.summary.totalSalesAmount || 0;
  const returnsAmount = data.summary.totalReturnsAmount || 0;
  const netSales = grossSales - returnsAmount;
  const grossProfit = data.summary.grossProfit || 0;
  const totalExpenses = data.summary.totalExpenses || 0;
  const actualProfit = data.summary.actualProfit || 0;

  const maxProductAmount = (data.productSales || data.topProducts || []).length > 0 
    ? Math.max(...(data.productSales || data.topProducts || []).map(p => Number(p.total_amount))) 
    : 1;
  const maxProductQty = (data.productSales || data.topProducts || []).length > 0 
    ? Math.max(...(data.productSales || data.topProducts || []).map(p => Number(p.total_qty))) 
    : 1;
  const maxCustomerAmount = data.customerSales.length > 0 ? Math.max(...data.customerSales.map(c => Number(c.total_amount))) : 1;

  // Filtered customers for search
  const filteredCustomers = (data.customerSales || []).filter(c => 
    (c.customer_name || '').toLowerCase().includes(customerSearch.toLowerCase())
  );

  // Filtered & sorted products for search
  const filteredProducts = (data.productSales || data.topProducts || [])
    .filter(p => {
      const q = productSearch.toLowerCase();
      return (
        (p.product_name || '').toLowerCase().includes(q) ||
        (p.product_code || '').toLowerCase().includes(q) ||
        (p.company_name || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (productSortBy === 'qty') return Number(b.total_qty) - Number(a.total_qty);
      return Number(b.total_amount) - Number(a.total_amount);
    });

  // Transform data for chart
  const pieData = chartView === 'customers'
    ? (data.customerSales || []).slice(0, 8).map(c => ({
        name: c.customer_name,
        value: Number(c.total_amount)
      }))
    : (data.topProducts || []).slice(0, 8).map(p => ({
        name: p.product_name,
        value: Number(p.total_amount)
      }));

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const val = payload[0].value;
      const share = grossSales > 0 ? ((val / grossSales) * 100).toFixed(1) : 0;
      return (
        <div className="bg-white/95 backdrop-blur-md p-3 rounded-xl shadow-xl border border-slate-100 z-50">
          <p className="font-bold text-slate-800 text-xs mb-1">{payload[0].name}</p>
          <p className="font-black text-indigo-600 text-sm">PKR {formatCurrency(val)}</p>
          <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{share}% of gross sales</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col min-h-full lg:h-full bg-slate-50/50 p-1 sm:p-2 overflow-y-auto">
      {document.getElementById('navbar-portal-target') && createPortal(
        <>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-bold text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
              Sales Dashboard
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-white/80 backdrop-blur-md p-1 sm:p-1.5 rounded-xl shadow-sm border border-slate-200/60">
            <div className="flex items-center space-x-1.5 px-1.5 sm:px-3">
              <span className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">From</span>
              <input type="date" className="border-none bg-slate-100/50 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all cursor-pointer" value={fromDate} onChange={e => setFromDate(e.target.value)} />
            </div>
            <div className="hidden sm:block w-px h-6 bg-slate-200/60"></div>
            <div className="flex items-center space-x-1.5 px-1.5 sm:px-3">
              <span className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">To</span>
              <input type="date" className="border-none bg-slate-100/50 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all cursor-pointer" value={toDate} onChange={e => setToDate(e.target.value)} />
            </div>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200 mb-6 font-bold shadow-sm flex items-center animate-pulse">
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          Error: {error}
        </div>
      )}

      {/* KPI Row: Financials & Customers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6 mt-2">
        {/* Gross Sales */}
        <div className="relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-500/20 transition-all duration-300 bg-gradient-to-br from-blue-500 to-cyan-500 border border-blue-400/30">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-3xl group-hover:bg-white/30 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-blue-100 uppercase tracking-widest mb-1 opacity-90">Gross Sales</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                <span className="text-sm font-bold opacity-70 mr-1">PKR </span>
                {formatCurrency(grossSales)}
              </p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 rotate-3 group-hover:rotate-6 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
          </div>
        </div>

        {/* Returns */}
        <div className="relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl hover:shadow-rose-500/20 transition-all duration-300 bg-gradient-to-br from-rose-500 to-orange-500 border border-rose-400/30">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-3xl group-hover:bg-white/30 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-rose-100 uppercase tracking-widest mb-1 opacity-90">Returns Amount</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                <span className="text-sm font-bold opacity-70 mr-1">PKR </span>
                {formatCurrency(returnsAmount)}
              </p>
              <p className="text-[10px] text-rose-100/80 font-medium mt-0.5">{data.summary.totalReturns || 0} returned</p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 -rotate-3 group-hover:-rotate-6 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
            </div>
          </div>
        </div>

        {/* Net Sales */}
        <div className="relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300 bg-gradient-to-br from-indigo-600 to-purple-700 border border-indigo-500/30">
          <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-fuchsia-500/30 rounded-full blur-3xl group-hover:bg-fuchsia-500/50 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-indigo-200 uppercase tracking-widest mb-1 opacity-90">Net Sales</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                <span className="text-sm font-bold opacity-70 mr-1">PKR </span>
                {formatCurrency(netSales)}
              </p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 rotate-3 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
            </div>
          </div>
        </div>

        {/* Customers & Invoices */}
        <div className="relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-500/20 transition-all duration-300 bg-gradient-to-br from-emerald-500 to-teal-600 border border-emerald-400/30">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-3xl group-hover:bg-white/30 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-emerald-100 uppercase tracking-widest mb-1 opacity-90">Active Customers</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                {data.summary.totalCustomers || 0}
                <span className="text-xs font-semibold opacity-80 ml-1.5 font-sans">Buyers</span>
              </p>
              <p className="text-[10px] text-emerald-100/90 font-medium mt-0.5">{data.summary.totalInvoices || 0} total invoices</p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 rotate-3 group-hover:rotate-6 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            </div>
          </div>
        </div>

        {/* Gross Profit */}
        <div className="relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl hover:shadow-amber-500/20 transition-all duration-300 bg-gradient-to-br from-amber-500 to-orange-600 border border-amber-400/30">
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-3xl group-hover:bg-white/30 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-amber-100 uppercase tracking-widest mb-1 opacity-90">Gross Profit</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                <span className="text-sm font-bold opacity-70 mr-1">PKR </span>
                {formatCurrency(grossProfit)}
              </p>
              <p className="text-[10px] text-amber-100/90 font-medium mt-0.5">Before daily expenses</p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 rotate-3 group-hover:rotate-6 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>
            </div>
          </div>
        </div>

        {/* Actual Profit */}
        <div className={`relative overflow-hidden rounded-3xl p-5 group hover:-translate-y-1 hover:shadow-xl transition-all duration-300 border ${actualProfit >= 0 ? 'bg-gradient-to-br from-green-600 to-emerald-700 border-green-400/30 hover:shadow-green-500/20' : 'bg-gradient-to-br from-red-600 to-rose-700 border-red-400/30 hover:shadow-red-500/20'}`}>
          <div className="absolute -right-10 -top-10 w-36 h-36 bg-white/20 rounded-full blur-3xl group-hover:bg-white/30 transition-all duration-500"></div>
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-white/90 uppercase tracking-widest mb-1">Actual Profit</p>
              <p className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
                <span className="text-sm font-bold opacity-70 mr-1">PKR </span>
                {formatCurrency(actualProfit)}
              </p>
              <p className="text-[10px] text-white/80 font-medium mt-0.5">Expenses: PKR {formatCurrency(totalExpenses)}</p>
            </div>
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shadow-white/30 -rotate-3 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-5 h-5 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Row 1: Customer-Wise Sales & Revenue Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        
        {/* Customer-Wise Sales Section */}
        <div className="flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden relative h-[450px]">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-violet-500 via-indigo-500 to-fuchsia-500"></div>
          
          <div className="p-4 border-b border-slate-100/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/30">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-violet-50 flex items-center justify-center border border-violet-100">
                <svg className="w-4 h-4 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
              </div>
              <div>
                <h2 className="font-extrabold text-slate-800 text-base tracking-tight">Customer Wise Sales</h2>
                <p className="text-[10px] text-slate-400 font-semibold">{data.customerSales?.length || 0} Total Customers</p>
              </div>
            </div>

            {/* Customer Search Bar */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search customer..."
                value={customerSearch}
                onChange={e => setCustomerSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-slate-100/80 hover:bg-slate-100 focus:bg-white text-xs font-semibold text-slate-700 rounded-xl border border-slate-200/80 focus:border-violet-500 focus:ring-2 focus:ring-violet-200 transition-all outline-none w-44"
              />
              <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              {customerSearch && (
                <button onClick={() => setCustomerSearch('')} className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 text-xs font-bold">×</button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <svg className="w-10 h-10 mb-2 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                <p className="font-bold text-xs">No customer sales found.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCustomers.map((cust, i) => {
                  const percentage = Math.min(100, Math.max(2, (Number(cust.total_amount) / maxCustomerAmount) * 100));
                  const shareOfGross = grossSales > 0 ? ((Number(cust.total_amount) / grossSales) * 100).toFixed(1) : 0;
                  return (
                    <div key={i} className="group bg-white p-3 hover:bg-violet-50/30 transition-all duration-300 shadow-sm rounded-2xl border border-slate-100 hover:border-violet-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <div className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-black text-[10px] ${
                            i === 0 ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300' :
                            i === 1 ? 'bg-slate-200 text-slate-700 ring-1 ring-slate-300' :
                            i === 2 ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-300' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {i + 1}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-xs group-hover:text-violet-700 transition-colors truncate max-w-[200px]" title={cust.customer_name}>
                              {cust.customer_name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                              {cust.total_invoices} {cust.total_invoices === 1 ? 'Invoice' : 'Invoices'} • {Number(cust.total_qty).toLocaleString()} units
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-black text-slate-800 text-xs">
                            PKR {formatCurrency(cust.total_amount)}
                          </div>
                          <span className="inline-block mt-0.5 text-[9px] font-bold text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">
                            {shareOfGross}% share
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Revenue Breakdown (Donut Chart with Toggle) */}
        <div className="flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden relative h-[450px]">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-500"></div>
          
          <div className="p-4 border-b border-slate-100/80 flex items-center justify-between bg-slate-50/30">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-orange-50 flex items-center justify-center border border-orange-100">
                <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" /></svg>
              </div>
              <h2 className="font-extrabold text-slate-800 text-base tracking-tight">Revenue Distribution</h2>
            </div>

            {/* Toggle: Customers vs Products */}
            <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200/70">
              <button
                onClick={() => setChartView('customers')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  chartView === 'customers'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                By Customers
              </button>
              <button
                onClick={() => setChartView('products')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  chartView === 'products'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                By Products
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center p-4">
            {loading ? (
              <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            ) : pieData.length === 0 ? (
              <p className="font-bold text-sm text-slate-400">No data available for chart.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold', color: '#64748b' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Main Grid Row 2: Top Products & Recent Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6">
        
        {/* Product-Wise Sales Section */}
        <div className="flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden relative h-[450px]">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-indigo-500"></div>
          
          <div className="p-4 border-b border-slate-100/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/30">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center border border-blue-100">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
              </div>
              <div>
                <h2 className="font-extrabold text-slate-800 text-base tracking-tight">Product Wise Sales</h2>
                <p className="text-[10px] text-slate-400 font-semibold">{filteredProducts.length} Products Sold</p>
              </div>
            </div>

            {/* Product Controls: Search & Sort Toggle */}
            <div className="flex items-center space-x-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search product..."
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-slate-100/80 hover:bg-slate-100 focus:bg-white text-xs font-semibold text-slate-700 rounded-xl border border-slate-200/80 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all outline-none w-36 sm:w-44"
                />
                <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                {productSearch && (
                  <button onClick={() => setProductSearch('')} className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 text-xs font-bold">×</button>
                )}
              </div>

              {/* Sort Toggle: PKR vs Qty */}
              <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200/70">
                <button
                  onClick={() => setProductSortBy('amount')}
                  className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-all ${
                    productSortBy === 'amount'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Sort by Total PKR"
                >
                  PKR
                </button>
                <button
                  onClick={() => setProductSortBy('qty')}
                  className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-all ${
                    productSortBy === 'qty'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Sort by Total Units Sold"
                >
                  Qty
                </button>
              </div>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-3">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <svg className="w-10 h-10 mb-2 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                <p className="font-bold text-xs">No product sales found.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredProducts.map((p, i) => {
                  const relativeBasis = productSortBy === 'qty' ? maxProductQty : maxProductAmount;
                  const currentVal = productSortBy === 'qty' ? Number(p.total_qty) : Number(p.total_amount);
                  const percentage = Math.min(100, Math.max(2, (currentVal / (relativeBasis || 1)) * 100));
                  const shareOfGross = grossSales > 0 ? ((Number(p.total_amount) / grossSales) * 100).toFixed(1) : 0;
                  
                  return (
                    <div key={i} className="group bg-white p-3 hover:bg-blue-50/30 transition-all duration-300 shadow-sm rounded-2xl border border-slate-100 hover:border-blue-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-3">
                          <div className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-black text-[10px] ${
                            i === 0 ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300' :
                            i === 1 ? 'bg-slate-200 text-slate-700 ring-1 ring-slate-300' :
                            i === 2 ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-300' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {i + 1}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-xs group-hover:text-blue-700 transition-colors truncate max-w-[200px]" title={p.product_name}>
                              {p.product_name}
                            </p>
                            <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-semibold mt-0.5">
                              {p.company_name && <span className="text-slate-500 truncate max-w-[110px]">{p.company_name}</span>}
                              {p.company_name && <span>•</span>}
                              <span>{Number(p.total_qty).toLocaleString()} sold</span>
                              <span>•</span>
                              <span>{p.total_invoices || 1} {p.total_invoices === 1 ? 'ord' : 'ords'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-black text-slate-800 text-xs">
                            PKR {formatCurrency(p.total_amount)}
                          </div>
                          <span className="inline-block mt-0.5 text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                            {shareOfGross}% share
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Recent Sales Section */}
        <div className="flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden relative h-[420px]">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-teal-500"></div>
          <div className="p-4 border-b border-slate-100/80 flex items-center bg-slate-50/30">
            <div className="w-8 h-8 rounded-full bg-teal-50 flex items-center justify-center mr-3 border border-teal-100">
              <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <h2 className="font-extrabold text-slate-800 text-base tracking-tight">Recent Sales Invoices</h2>
              <p className="text-[10px] text-slate-400 font-semibold">{data.recentSales?.length || 0} Recent Transactions</p>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-3">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : data.recentSales.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <p className="font-bold text-xs">No recent sales found.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recentSales.map((sale, i) => (
                  <div key={i} className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md hover:border-teal-100 transition-all">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-500 font-bold text-xs border border-slate-100 flex-shrink-0">
                        {sale.sale_no.slice(-4)}
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-xs font-bold text-slate-800 truncate max-w-[150px]">{sale.customer_name || 'Walk-in Customer'}</p>
                        <p className="text-[10px] font-semibold text-slate-400 truncate">{new Date(sale.sale_date).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black text-teal-600">PKR {formatCurrency(sale.total_amount)}</p>
                      <p className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded uppercase inline-block mt-0.5">Paid</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

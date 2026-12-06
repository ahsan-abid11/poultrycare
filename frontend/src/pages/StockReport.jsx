import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { API_BASE } from '../api';
import { downloadExcelWorkbook } from '../utils/exportExcel';
import { lovStockFields, stockDisplayProduct } from '../utils/stockUnits';

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function StockReport() {
  const [data, setData] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL'); // ALL, IN_STOCK, OUT_OF_STOCK

  useEffect(() => {
    fetch(`${API_BASE}/api/companies`)
      .then((r) => r.json())
      .then((d) => setCompanies(Array.isArray(d) ? d.filter((c) => c.active !== 'N') : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchStock();
  }, [companyId]);

  const fetchStock = async () => {
    try {
      setLoading(true);
      setError(null);
      const qs = companyId ? `?company_id=${companyId}` : '';
      const res = await fetch(`${API_BASE}/api/reports/stock${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch stock');
      setData(Array.isArray(json) ? json : []);
    } catch (err) {
      setError(err.message);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    let res = data;
    if (q) {
      res = res.filter(
        (r) =>
          (r.product_name || '').toLowerCase().includes(q) ||
          (r.product_code || '').toLowerCase().includes(q) ||
          (r.company_name || '').toLowerCase().includes(q)
      );
    }
    if (stockFilter === 'IN_STOCK') {
      res = res.filter((r) => (Number(r.base_stock_qty) || 0) > 0);
    } else if (stockFilter === 'OUT_OF_STOCK') {
      res = res.filter((r) => (Number(r.base_stock_qty) || 0) <= 0);
    }
    return res;
  }, [data, search, stockFilter]);

  const stats = useMemo(() => {
    const totalValue = filteredData.reduce((acc, r) => acc + ((r.pack_stock_qty || 0) * (r.purchase_price || 0)), 0);
    const inStock = filteredData.filter(r => (r.pack_stock_qty || 0) > 0).length;
    const outOfStock = filteredData.length - inStock;
    return { totalValue, inStock, outOfStock, totalItems: filteredData.length };
  }, [filteredData]);

  const handleExportExcel = () => {
    if (filteredData.length === 0) {
      toast.error('No stock data to export');
      return;
    }

    const companyLabel =
      companies.find((c) => String(c.company_id) === String(companyId))?.company_name || 'All Companies';
    const filterLabel =
      stockFilter === 'IN_STOCK' ? 'In Stock only' : stockFilter === 'OUT_OF_STOCK' ? 'Out of Stock only' : 'All';

    const stockRows = filteredData.map((row) => {
      const packQty = Number(row.pack_stock_qty) || 0;
      const purchasePrice = Number(row.purchase_price) || 0;
      const { stock_pack, stock_unit } = lovStockFields(stockDisplayProduct(row));
      return {
        Company: row.company_name || '',
        ProductCode: row.product_code || '',
        ProductName: row.product_name || '',
        BaseUnit: row.base_unit || '',
        Pack: stock_pack,
        UnitQty: stock_unit,
        PurchasePrice: purchasePrice,
        SalePrice: Number(row.sale_price) || 0,
        StockValue: packQty * purchasePrice,
        Status: packQty > 0 ? 'In Stock' : 'Out of Stock',
      };
    });

    const dateStamp = new Date().toISOString().split('T')[0];
    downloadExcelWorkbook(
      [
        {
          name: 'Summary',
          rows: [
            { Report: 'Stock Report', AsOf: dateStamp },
            { Company: companyLabel, StockFilter: filterLabel, Search: search.trim() || '(none)' },
            {},
            { TotalProducts: stats.totalItems, InStock: stats.inStock, OutOfStock: stats.outOfStock },
            { TotalStockValue: stats.totalValue },
          ],
        },
        { name: 'Stock', rows: stockRows },
      ],
      `stock-report_${dateStamp}.xlsx`
    );
    toast.success('Excel file downloaded');
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-3 md:p-4">
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <>
            <div className="flex items-center space-x-3">
              <span className="text-sm font-bold text-slate-800">Advanced Stock Report</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={loading || filteredData.length === 0}
                className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
              >
                Export Excel
              </button>
              <button
                onClick={fetchStock}
                className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
              >
                <svg className="w-3.5 h-3.5 mr-1 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh Data
              </button>
            </div>
          </>,
          document.getElementById('navbar-portal-target')
        )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-2.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total Products</p>
            <p className="text-lg font-black text-slate-800 leading-tight">{stats.totalItems}</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-2.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">In Stock</p>
            <p className="text-lg font-black text-emerald-600 leading-tight">{stats.inStock}</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-2.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Out</p>
            <p className="text-lg font-black text-red-600 leading-tight">{stats.outOfStock}</p>
          </div>
        </div>
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-lg shadow-sm border border-indigo-700 p-2.5 text-white col-span-2 md:col-span-1">
          <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">Stock Value</p>
          <p className="text-lg font-black leading-tight truncate">Rs. {formatMoney(stats.totalValue)}</p>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
        {/* Filters Header */}
        <div className="px-3 py-2 border-b border-slate-100 flex flex-wrap items-center gap-2 bg-white z-10">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <svg className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search product, code, company..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50 focus:bg-white font-medium"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              className="border border-slate-200 rounded-md py-1.5 px-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-bold text-slate-700 bg-slate-50 cursor-pointer max-w-[140px] truncate"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="">All Companies</option>
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button onClick={() => setStockFilter('ALL')} className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${stockFilter === 'ALL' ? 'bg-white shadow-sm text-indigo-700 border border-slate-200/50' : 'text-slate-500 hover:text-slate-700'}`}>All</button>
              <button onClick={() => setStockFilter('IN_STOCK')} className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${stockFilter === 'IN_STOCK' ? 'bg-white shadow-sm text-emerald-600 border border-slate-200/50' : 'text-slate-500 hover:text-slate-700'}`}>In Stock</button>
              <button onClick={() => setStockFilter('OUT_OF_STOCK')} className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${stockFilter === 'OUT_OF_STOCK' ? 'bg-white shadow-sm text-red-600 border border-slate-200/50' : 'text-slate-500 hover:text-slate-700'}`}>Out of Stock</button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto bg-slate-50/30">
          {error && <div className="text-red-500 p-4 font-medium">{error}</div>}
          {loading && (
            <div className="p-8 flex justify-center items-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          )}
          
          <table className="w-full table-fixed text-[11px] text-left border-collapse min-w-[900px]">
            <thead className="text-[10px] font-bold text-slate-500 uppercase tracking-wide bg-white sticky top-0 z-10 shadow-sm border-b border-slate-200">
              <tr>
                <th className="px-2 py-2 w-[14%]">Company</th>
                <th className="px-2 py-2 w-[28%]">Product</th>
                <th className="px-1 py-2 w-[4%] text-center">St</th>
                <th className="px-2 py-2 w-[9%] text-right whitespace-nowrap">Pack</th>
                <th className="px-2 py-2 w-[11%] text-right whitespace-nowrap">Unit</th>
                <th className="px-2 py-2 w-[11%] text-right whitespace-nowrap">Pur.</th>
                <th className="px-2 py-2 w-[11%] text-right whitespace-nowrap">Sale</th>
                <th className="px-2 py-2 w-[12%] text-right text-indigo-600 whitespace-nowrap">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.map((row) => {
                const isOutOfStock = (Number(row.base_stock_qty) || 0) <= 0;
                const { stock_pack, stock_unit } = lovStockFields(stockDisplayProduct(row));
                const rowValue = (row.pack_stock_qty || 0) * (row.purchase_price || 0);
                return (
                  <tr
                    key={row.product_id}
                    className={`hover:bg-indigo-50/50 transition-colors bg-white group h-8 ${isOutOfStock ? 'opacity-80' : ''}`}
                  >
                    <td className="px-2 py-1 text-slate-600 font-semibold whitespace-nowrap overflow-hidden">
                      <span className="block truncate" title={row.company_name || ''}>
                        {row.company_name || '—'}
                      </span>
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap overflow-hidden">
                      <span className="block truncate font-bold text-slate-800" title={row.product_name || ''}>
                        {row.product_name || '—'}
                      </span>
                    </td>
                    <td className="px-1 py-1 text-center">
                      <span
                        className={`inline-block w-2 h-2 rounded-full ${isOutOfStock ? 'bg-red-500' : 'bg-emerald-500'}`}
                        title={isOutOfStock ? 'Out of stock' : 'In stock'}
                      />
                    </td>
                    <td
                      className={`px-2 py-1 text-right font-bold tabular-nums whitespace-nowrap ${isOutOfStock ? 'text-red-400' : 'text-slate-800'}`}
                    >
                      {stock_pack}
                    </td>
                    <td
                      className={`px-2 py-1 text-right font-semibold tabular-nums whitespace-nowrap ${isOutOfStock ? 'text-red-400' : 'text-indigo-700'}`}
                    >
                      {stock_unit}
                    </td>
                    <td className="px-2 py-1 text-right text-slate-600 font-medium tabular-nums whitespace-nowrap">
                      {formatMoney(row.purchase_price)}
                    </td>
                    <td className="px-2 py-1 text-right text-slate-600 font-medium tabular-nums whitespace-nowrap">
                      {formatMoney(row.sale_price)}
                    </td>
                    <td className="px-2 py-1 text-right font-bold text-indigo-600 tabular-nums whitespace-nowrap">
                      {formatMoney(rowValue)}
                    </td>
                  </tr>
                );
              })}
              {filteredData.length === 0 && !loading && (
                <tr>
                  <td colSpan="8" className="text-center py-20 bg-white">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                      </div>
                      <h3 className="text-lg font-bold text-slate-700 mb-1">No products found</h3>
                      <p className="text-slate-500 text-sm">Try adjusting your filters or search query.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

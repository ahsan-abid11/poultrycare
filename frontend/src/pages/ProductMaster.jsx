import { useState, useEffect, useRef, useMemo } from 'react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import LovModal from '../components/LovModal';
import { API_BASE } from '../api';
import {
  formatStockShort,
  getStockBreakdown,
  primaryStockDisplay,
  packContainsFromStorage,
  packSizeStorageFromContains,
  toStorageQty,
  fromStorageQty,
} from '../utils/stockUnits';

const API_URL = `${API_BASE}/api/products`;
const COMPANY_API = `${API_BASE}/api/companies`;
const UNIT_API = `${API_BASE}/api/units`;

function enrichProductRow(p) {
  if (!p) return p;
  return {
    ...p,
    pack_contains: packContainsFromStorage(p.pack_size, p.base_unit_name),
  };
}

export default function ProductMaster() {
  const [products, setProducts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [units, setUnits] = useState([]);
  
  const [current, setCurrent] = useState({ 
    product_code: '', product_name: '', company_id: '', base_unit_id: '', pack_size: 1, pack_contains: 1,
    purchase_price: 0, retail_price: 0, active: 'Y', opening_qty: '' 
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [expandedCompanies, setExpandedCompanies] = useState({});
  
  const [lovConfig, setLovConfig] = useState({ isOpen: false, type: null });

  const nameInputRef = useRef(null);

  useEffect(() => {
    fetchLookups();
    fetchProducts();
  }, []);

  const fetchLookups = async () => {
    try {
      const [cRes, uRes] = await Promise.all([ fetch(COMPANY_API), fetch(UNIT_API) ]);
      setCompanies(await cRes.json());
      setUnits(await uRes.json());
    } catch(err) {
      console.error(err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(API_URL);
      if(!res.ok) throw new Error('Failed to fetch products');
      const data = await res.json();
      const enriched = data.map(enrichProductRow);
      setProducts(enriched);
      return enriched;
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
      return [];
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({ product_code: '', product_name: '', company_id: '', base_unit_id: '', pack_size: 1, pack_contains: 1, purchase_price: 0, retail_price: 0, active: 'Y', opening_qty: '' });
    setError(null);
    if(nameInputRef.current) nameInputRef.current.focus();
  };

  const handleSave = async () => {
    if(!current.product_name || !current.company_id || !current.base_unit_id) {
      setError("Product Name, Company, and Unit are required.");
      return;
    }
    try {
      setLoading(true);
      const isNew = !current.product_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.product_id}`;
      const unitName = units.find((u) => String(u.unit_id) === String(current.base_unit_id))?.unit_name || '';
      const packContains = parseFloat(current.pack_contains ?? current.pack_size);
      const { pack_contains: _pc, ...rest } = current;
      const payload = {
        ...rest,
        pack_size: packSizeStorageFromContains(packContains, unitName),
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      const list = await fetchProducts();
      setError(null);
      if (data.grn) {
        toast.success(`Saved! Auto GRN (${data.grn.grn_no}) posted for ${data.grn.qty} pack(s).`);
      } else if (!isNew && parseFloat(current.opening_qty) > parseFloat(data.opening_qty || 0)) {
        toast.success('Saved (opening unchanged — increase opening to add more stock).');
      } else {
        toast.success('Saved successfully!');
      }
      if (isNew) {
        handleClear();
      } else if (current.product_id) {
        const refreshed = list.find((p) => String(p.product_id) === String(current.product_id));
        if (refreshed) {
          setCurrent(enrichProductRow({
            ...current,
            ...data,
            stock_qty: refreshed.stock_qty,
            base_stock_qty: refreshed.base_stock_qty,
            opening_qty: data.opening_qty ?? current.opening_qty,
          }));
        }
      }
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F10') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [current, products, lovConfig]);

  const handleDelete = async () => {
    if(!current.product_id) return;
    if(!confirm("Are you sure you want to delete this product?")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.product_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      await fetchProducts();
      handleClear();
      toast.success('Deleted successfully!');
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const companyObj = companies.find(c => c.company_id === current.company_id) || {};
  const unitObj = units.find(u => u.unit_id === current.base_unit_id) || {};

  // Group products by company
  const groupedCompanies = useMemo(() => {
    const searchLower = search.trim().toLowerCase();
    const map = new Map();

    products.forEach(p => {
      const compId = p.company_id || 'unassigned';
      const compName = p.company_name || 'Other / Unassigned';
      if (!map.has(compId)) {
        map.set(compId, {
          company_id: compId,
          company_name: compName,
          products: []
        });
      }
      map.get(compId).products.push(p);
    });

    const list = [];
    map.forEach(group => {
      const companyMatches = group.company_name.toLowerCase().includes(searchLower);
      const matchingProducts = group.products.filter(p =>
        (p.product_name && p.product_name.toLowerCase().includes(searchLower)) ||
        (p.product_code && p.product_code.toLowerCase().includes(searchLower))
      );

      if (searchLower) {
        if (companyMatches) {
          list.push({ ...group });
        } else if (matchingProducts.length > 0) {
          list.push({ ...group, products: matchingProducts });
        }
      } else {
        list.push(group);
      }
    });

    list.sort((a, b) => a.company_name.localeCompare(b.company_name));
    return list;
  }, [products, search]);

  const totalFilteredProducts = useMemo(() => {
    return groupedCompanies.reduce((acc, g) => acc + g.products.length, 0);
  }, [groupedCompanies]);

  // Auto-expand companies if search is performed
  useEffect(() => {
    if (search.trim()) {
      const all = {};
      groupedCompanies.forEach(g => { all[g.company_id] = true; });
      setExpandedCompanies(all);
    }
  }, [search, groupedCompanies]);

  // Auto-expand the company of the currently selected product
  useEffect(() => {
    if (current.company_id) {
      setExpandedCompanies(prev => ({ ...prev, [current.company_id]: true }));
    }
  }, [current.company_id]);

  const toggleCompany = (companyId) => {
    setExpandedCompanies(prev => ({
      ...prev,
      [companyId]: !prev[companyId]
    }));
  };

  const expandAll = () => {
    const all = {};
    groupedCompanies.forEach(g => { all[g.company_id] = true; });
    setExpandedCompanies(all);
  };

  const collapseAll = () => {
    setExpandedCompanies({});
  };

  return (
    <div className="flex flex-col h-full bg-transparent">
      {loading && (
        <div className="fixed inset-0 bg-slate-900/10 z-[100] flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-xl w-16 h-16 flex flex-col items-center justify-center border border-slate-100">
            <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        </div>
      )}
      {document.getElementById('navbar-portal-target') && createPortal(
        <>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-bold text-slate-800">Product Master</span>
          </div>
          <div className="flex items-center space-x-2">
            <button onClick={handleClear} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> Clear
          </button>
          <button onClick={handleSave} className="flex items-center px-3 py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg> Save
          </button>
          <button disabled={!current.product_id} onClick={handleDelete} className="flex items-center px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Delete
          </button>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      {/* Main Content Split */}
      <div className="flex flex-1 gap-6 overflow-hidden">
        
        {/* Left Pane - Company Wise Products Accordion */}
        <div className="w-[420px] shrink-0 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-800 text-base">Company-wise Products</h2>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">Click + to expand company products</p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-2.5 py-1 rounded-full border border-indigo-100">
                {groupedCompanies.length} Companies
              </span>
              <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2.5 py-1 rounded-full border border-slate-200">
                {totalFilteredProducts} Prods
              </span>
            </div>
          </div>

          <div className="p-3 border-b border-slate-100 bg-slate-50/50 space-y-2">
            <div className="relative">
              <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input 
                type="text" placeholder="Search product or company..." 
                className="w-full pl-9 pr-8 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder-slate-400"
                value={search} onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button 
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 font-medium">Quick actions:</span>
              <div className="flex items-center gap-2">
                <button 
                  type="button"
                  onClick={expandAll}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span className="text-xs font-bold">+</span> Expand All
                </button>
                <span className="text-slate-300">|</span>
                <button 
                  type="button"
                  onClick={collapseAll}
                  className="text-slate-500 hover:text-slate-700 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span className="text-xs font-bold">−</span> Collapse All
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {groupedCompanies.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No matching companies or products found.
              </div>
            ) : (
              groupedCompanies.map(group => {
                const isExpanded = !!expandedCompanies[group.company_id];
                const hasSelectedProduct = group.products.some(p => p.product_id === current.product_id);

                return (
                  <div 
                    key={group.company_id}
                    className={`rounded-xl border transition-all duration-150 overflow-hidden ${
                      hasSelectedProduct 
                        ? 'border-indigo-300 bg-indigo-50/20' 
                        : isExpanded 
                          ? 'border-slate-200 bg-white shadow-xs' 
                          : 'border-slate-200/80 bg-white hover:border-slate-300'
                    }`}
                  >
                    {/* Company Header Row */}
                    <div 
                      className={`flex items-center justify-between px-3 py-2 cursor-pointer transition-colors select-none ${
                        isExpanded ? 'bg-slate-50/80 border-b border-slate-100' : 'hover:bg-slate-50/60'
                      }`}
                      onClick={() => toggleCompany(group.company_id)}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        {/* + / - Button */}
                        <button
                          type="button"
                          aria-label={isExpanded ? 'Collapse' : 'Expand'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompany(group.company_id);
                          }}
                          className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-md font-extrabold text-xs transition-all shadow-xs cursor-pointer ${
                            isExpanded 
                              ? 'bg-indigo-600 text-white shadow-indigo-200 scale-100' 
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 hover:scale-105'
                          }`}
                          title={isExpanded ? 'Click to collapse' : 'Click + to show products'}
                        >
                          {isExpanded ? '−' : '+'}
                        </button>

                        <div className="min-w-0">
                          <span className={`text-xs font-bold truncate block ${
                            hasSelectedProduct ? 'text-indigo-950' : 'text-slate-800'
                          }`}>
                            {group.company_name}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          hasSelectedProduct
                            ? 'bg-indigo-600 text-white'
                            : isExpanded
                              ? 'bg-indigo-100 text-indigo-800 font-extrabold'
                              : 'bg-slate-100 text-slate-600'
                        }`}>
                          {group.products.length} {group.products.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                    </div>

                    {/* Expandable Products List */}
                    {isExpanded && (
                      <div className="p-1.5 bg-slate-50/40">
                        {group.products.length === 0 ? (
                          <div className="py-2.5 text-center text-slate-400 text-xs italic">
                            No products in this company
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {group.products.map(p => {
                              const isSelected = current.product_id === p.product_id;
                              return (
                                <div
                                  key={p.product_id}
                                  onClick={() => {
                                    setCurrent(enrichProductRow(p));
                                    if (nameInputRef.current) nameInputRef.current.focus();
                                  }}
                                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-all text-xs group ${
                                    isSelected
                                      ? 'bg-indigo-600 text-white shadow-sm font-bold'
                                      : 'hover:bg-white hover:shadow-xs text-slate-700 hover:text-slate-900 border border-transparent hover:border-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 pr-2">
                                    <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                                      isSelected 
                                        ? 'bg-indigo-700/80 text-white' 
                                        : 'bg-slate-100 group-hover:bg-indigo-50 text-slate-600 group-hover:text-indigo-700'
                                    }`}>
                                      {p.product_code}
                                    </span>
                                    <span className="truncate font-medium group-hover:font-semibold">
                                      {p.product_name}
                                    </span>
                                  </div>

                                  {p.stock_qty !== undefined && p.stock_qty !== null && (
                                    <span className={`text-[10px] shrink-0 font-semibold px-1.5 py-0.5 rounded ${
                                      isSelected
                                        ? 'text-indigo-100'
                                        : 'text-slate-400 group-hover:text-slate-600'
                                    }`}>
                                      {formatStockShort(p)}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>{groupedCompanies.length} companies shown</span>
            <span className="font-bold text-slate-700">{totalFilteredProducts} products</span>
          </div>
        </div>

        {/* Right Pane - Form Card */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-auto">
          <div className="p-5 border-b border-slate-100 flex items-center">
            <svg className="w-5 h-5 mr-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            <h2 className="font-bold text-slate-800 text-lg">Product Details</h2>
          </div>
          
          <div className="p-6 flex-1">
            {error && <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-3 rounded-lg text-sm mb-6 flex items-center shadow-sm">
              <span className="mr-2 font-bold text-red-500">!</span> {error}
            </div>}
            
            <div className="grid grid-cols-2 gap-6 max-w-md mx-auto">
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Product Code</label>
                <input 
                  type="text" className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-sm"
                  value={current.product_code || '(Auto)'} disabled
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Product Name</label>
                <input 
                  type="text" ref={nameInputRef} autoFocus
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={current.product_name || ''}
                  onChange={e => setCurrent({...current, product_name: e.target.value})} maxLength={250}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company</label>
                <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                  <input 
                    type="text" className="w-full px-3 py-1.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500"
                    value={companyObj.company_name || ''} readOnly
                  />
                  <button tabIndex="-1" 
                    onClick={() => setLovConfig({ isOpen: true, type: 'COMPANY' })}
                    className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg transition-colors"
                  ><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Unit</label>
                <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                  <input 
                    type="text" className="w-full px-3 py-1.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500"
                    value={unitObj.unit_name || ''} readOnly
                  />
                  <button tabIndex="-1" 
                    onClick={() => setLovConfig({ isOpen: true, type: 'UNIT' })}
                    className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg transition-colors"
                  ><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  1 Pack contains <span className="text-slate-400 font-normal">(in selected unit above)</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={current.pack_contains ?? ''}
                    onChange={(e) => setCurrent({ ...current, pack_contains: e.target.value })}
                  />
                  <span className="text-sm font-bold text-slate-600 min-w-[3rem]">{unitObj.unit_name || '—'}</span>
                </div>
                <ul className="text-[11px] text-slate-600 mt-2 space-y-1 list-disc pl-4 marker:text-indigo-400">
                  <li>
                    <strong>Unit KG</strong> — 1 KG bag: enter <strong>1</strong> · 500 GM pouch (0.5 KG): enter <strong>0.5</strong>
                  </li>
                  <li>
                    <strong>Unit GM</strong> — same 1 KG bag: enter <strong>1000</strong> · 50 GM sachet: enter <strong>50</strong>
                  </li>
                  <li>
                    <strong>Unit LTR</strong> — 1 liter bottle: enter <strong>1</strong> · 500 ML bottle: enter <strong>0.5</strong>
                  </li>
                  <li>
                    <strong>Unit ML</strong> — same 1 LTR bottle: enter <strong>1000</strong> · 500 ML bottle: enter <strong>500</strong>
                  </li>
                  <li>
                    <strong>PC / Nos</strong> — 1 piece = 1 pack: enter <strong>1</strong> (no ×1000 conversion)
                  </li>
                  <li className="text-slate-500 list-none -ml-4 pl-0">
                    GRN &amp; Opening qty hamesha <strong>packs</strong> mein — 1 pack = upar wali value.
                  </li>
                </ul>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Status</label>
                <select 
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={current.active || 'Y'}
                  onChange={e => setCurrent({...current, active: e.target.value})}
                >
                  <option value="Y">Active</option><option value="N">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Purchase Price</label>
                <input 
                  type="number" step="any" min="0"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={current.purchase_price || ''}
                  onChange={e => setCurrent({...current, purchase_price: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Retail Price</label>
                <input 
                  type="number" step="any" min="0"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={current.retail_price || ''}
                  onChange={e => setCurrent({...current, retail_price: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Opening Qty <span className="text-slate-400 font-normal">(in packs, cumulative)</span>
                </label>
                <input 
                  type="number" step="any" min="0" placeholder="0"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={current.opening_qty !== undefined && current.opening_qty !== null ? current.opening_qty : ''}
                  onChange={e => setCurrent({...current, opening_qty: e.target.value})}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Save karte waqt sirf <strong>increment</strong> stock mein jata hai (auto GRN). Pehli dafa 0→1 = 1 pack add.
                  Zyada stock ke liye naya number likhein (e.g. 0→1, phir 1→3 = +2 pack).
                </p>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Current Stock</label>
                <div className="w-full px-4 py-3 bg-indigo-50/80 border border-indigo-100 rounded-xl min-h-[52px]">
                  {(() => {
                    const prod = {
                      ...current,
                      base_unit_name: unitObj.unit_name || current.base_unit_name,
                    };
                    const b = getStockBreakdown({
                      stock_qty_pack: prod.stock_qty,
                      base_stock_qty: prod.base_stock_qty,
                      pack_size: prod.product_id
                        ? prod.pack_size
                        : packSizeStorageFromContains(
                            parseFloat(prod.pack_contains ?? prod.pack_size) || 1,
                            prod.base_unit_name || 'PC'
                          ),
                      base_unit_name: prod.base_unit_name,
                    });
                    const { main, alt } = primaryStockDisplay(b);
                    return (
                      <>
                        <div className="text-2xl font-black text-indigo-800 tracking-tight">
                          {b.packs.toFixed(3)} pack · {main}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 mt-1">
                          1 pack = {b.perPack} {b.unit}
                          {alt && alt !== main ? ` · ${alt}` : ''}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
      
      <LovModal 
        isOpen={lovConfig.isOpen && lovConfig.type === 'COMPANY'}
        onClose={() => setLovConfig({ isOpen: false, type: null })}
        title="Select Company"
        data={companies}
        columns={[{ header: 'Code', field: 'company_code' }, { header: 'Name', field: 'company_name' }]}
        onSelect={(row) => { setCurrent({...current, company_id: row.company_id}); setLovConfig({ isOpen: false, type: null }); }}
      />

      <LovModal 
        isOpen={lovConfig.isOpen && lovConfig.type === 'UNIT'}
        onClose={() => setLovConfig({ isOpen: false, type: null })}
        title="Select Unit"
        data={units}
        columns={[{ header: 'Code', field: 'unit_code' }, { header: 'Name', field: 'unit_name' }]}
        onSelect={(row) => {
          const oldName = unitObj.unit_name || current.base_unit_name;
          const storagePerPack =
            current.pack_contains != null && current.pack_contains !== ''
              ? toStorageQty(oldName, current.pack_contains)
              : Number(current.pack_size) || 1;
          setCurrent({
            ...current,
            base_unit_id: row.unit_id,
            pack_contains: fromStorageQty(row.unit_name, storagePerPack),
          });
          setLovConfig({ isOpen: false, type: null });
        }}
      />
    </div>
  );
}

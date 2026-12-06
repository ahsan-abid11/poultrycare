import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import LovModal from '../components/LovModal';
import { API_BASE } from '../api';
import { lovStockFields } from '../utils/stockUnits';

const API_URL = `${API_BASE}/api/grn`;
const COMPANY_API = `${API_BASE}/api/companies`;
const PRODUCT_API = `${API_BASE}/api/products`;

export default function GrnMaster() {
  const [grns, setGrns] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [current, setCurrent] = useState({
    grn_id: null, grn_no: '', grn_date: new Date().toISOString().split('T')[0],
    company_id: '', remarks: '', posted: 'N', details: Array.from({ length: 20 }, () => ({ product_id: '', qty: '', unit_price: '', amount: 0 }))
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); ``

  const [lovConfig, setLovConfig] = useState({ isOpen: false, type: null, rowIndex: null });

  const dateInputRef = useRef(null);

  useEffect(() => {
    fetchLookups();
    fetchGrns();
  }, []); ``

  const fetchLookups = async () => {
    try {
      const [cRes, pRes] = await Promise.all([fetch(COMPANY_API), fetch(PRODUCT_API)]);
      setCompanies(await cRes.json());
      setProducts(await pRes.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchGrns = async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('Failed to fetch GRNs');
      const data = await res.json();
      setGrns(data);

    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const fetchSingleGrn = async (id) => {
    try {
      const res = await fetch(`${API_URL}/${id}`);
      if (!res.ok) throw new Error('Failed to fetch GRN details');
      const data = await res.json();
      if (data.grn_date) data.grn_date = new Date(data.grn_date).toISOString().split('T')[0];
      if (!data.details) data.details = [];
      while (data.details.length < 20) data.details.push({ product_id: '', qty: '', unit_price: '', amount: 0 });
      setCurrent(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({
      grn_id: null, grn_no: '', grn_date: new Date().toISOString().split('T')[0],
      company_id: '', remarks: '', posted: 'N', details: Array.from({ length: 20 }, () => ({ product_id: '', qty: '', unit_price: '', amount: 0 }))
    });
    setError(null);
    if (dateInputRef.current) dateInputRef.current.focus();
  };

  const handleAddRow = () => {
    if (current.posted === 'Y') return;
    setCurrent(prev => ({
      ...prev, details: [...prev.details, { product_id: '', qty: '', unit_price: '', amount: 0 }]
    }));
  };

  const handleRemoveRow = (index) => {
    if (current.posted === 'Y') return;
    const newDetails = [...current.details];
    newDetails.splice(index, 1);
    setCurrent({ ...current, details: newDetails });
  };

  const handleDetailChange = (index, field, value) => {
    if (current.posted === 'Y') return;
    const newDetails = [...current.details];
    newDetails[index][field] = value;

    if (field === 'qty' || field === 'unit_price') {
      const q = parseFloat(newDetails[index].qty) || 0;
      const p = parseFloat(newDetails[index].unit_price) || 0;
      newDetails[index].amount = q * p;
    }

    if (field === 'product_id') {
      const prod = products.find(p => p.product_id === value);
      if (prod) {
        newDetails[index].unit_price = prod.purchase_price || 0;
        const q = parseFloat(newDetails[index].qty) || 0;
        newDetails[index].amount = q * (prod.purchase_price || 0);
      }
    }

    setCurrent({ ...current, details: newDetails });
  };

  const handleSave = async () => {
    if (!current.company_id) { setError("Company is required."); return; }
    const validDetails = (current.details || []).filter(d => d.product_id && d.qty > 0 && d.unit_price >= 0);
    if (validDetails.length === 0) { setError("At least one valid product line is required."); return; }

    try {
      setLoading(true);
      const isNew = !current.grn_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.grn_id}`;

      const payload = { company_id: current.company_id, remarks: current.remarks, details: validDetails };
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to save');
      await fetchGrns();
      setError(null);
      toast.success('Saved successfully!');
      if (isNew) handleClear();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!current.grn_id) return;
    if (!confirm("Are you sure you want to delete this GRN?")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.grn_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      await fetchGrns();
      handleClear();
      toast.success('Deleted successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReverse = async () => {
    if (!current.grn_id) return;
    if (
      !confirm(
        'Reverse this posted GRN? Stock will be reduced and status will return to DRAFT. Opening GRNs also reset opening qty on the product.'
      )
    ) {
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.grn_id}/reverse`, { method: 'POST' });
      const text = await res.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        if (res.status === 404) {
          throw new Error(
            'Reverse API not found — restart backend (backend folder: npm start) and try again.'
          );
        }
        throw new Error(text || 'Failed to reverse GRN');
      }
      if (!res.ok) throw new Error(data.error || 'Failed to reverse GRN');
      await fetchGrns();
      fetchSingleGrn(current.grn_id);
      setError(null);
      toast.success('GRN reversed. You can edit or delete it now.');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!current.grn_id) return;
    if (!confirm("Are you sure you want to POST this GRN? It will update stock and become read-only.")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.grn_id}/post`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to post');
      await fetchGrns();
      fetchSingleGrn(current.grn_id);
      setError(null);
      toast.success('Posted successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const companyObj = companies.find(c => c.company_id === current.company_id) || {};
  const totalAmount = (current.details || []).reduce((sum, d) => sum + (parseFloat(d.amount) || 0), 0);
  const isPosted = current.posted === 'Y';

  const filteredGrns = grns.filter(g =>
    g.grn_no.toLowerCase().includes(search.toLowerCase())
  );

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
            <span className="text-sm font-bold text-slate-800">Purchase (GRN)</span>
          </div>
          <div className="flex items-center space-x-2">
            <button onClick={() => setIsDrawerOpen(true)} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg> Find
            </button>
            <div className="w-px h-6 bg-slate-300 mx-1"></div>
            <button onClick={handleClear} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> Clear
            </button>
            <button disabled={isPosted} onClick={handleSave} className="flex items-center px-3 py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200 disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg> Save
            </button>
            <button disabled={isPosted || !current.grn_id} onClick={handleDelete} className="flex items-center px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Delete
            </button>
            <div className="w-px h-6 bg-slate-300 mx-1"></div>
            <button disabled={isPosted || !current.grn_id} onClick={handlePost} className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg> Post GRN
            </button>
            <button disabled={!isPosted || !current.grn_id} onClick={handleReverse} className="flex items-center px-3 py-1.5 bg-amber-600 border border-amber-700 rounded-lg text-xs font-bold text-white hover:bg-amber-700 transition-colors shadow-sm disabled:opacity-50">
              Reverse
            </button>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      <div className="flex flex-1 gap-6 overflow-hidden">
        {isDrawerOpen && (
          <div className="fixed inset-0 bg-slate-900/50 z-40 transition-opacity" onClick={() => setIsDrawerOpen(false)} />
        )}

        <div className={`fixed top-0 right-0 h-full w-full sm:w-[400px] bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h2 className="font-bold text-slate-800 text-lg">Transactions List</h2>
            <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 p-1 rounded-full transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-800 text-lg">GRNs</h2>
              <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{filteredGrns.length} records</span>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input
                  type="text" placeholder="Search GRN no..."
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={search} onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="flex-1 overflow-auto p-2">
              <table className="w-full text-sm text-left border-collapse border border-slate-300">
                <thead className="text-xs font-bold text-slate-500 bg-slate-50 rounded-lg">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 rounded-l-lg">GRN No</th>
                    <th className="border border-slate-300 px-2 py-1">Date</th>
                    <th className="border border-slate-300 px-2 py-1 rounded-r-lg text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="space-y-1">
                  {filteredGrns.map(g => (
                    <tr
                      key={g.grn_id}
                      className={`cursor-pointer rounded-lg transition-colors group ${current.grn_id === g.grn_id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                      onClick={() => { setCurrent(g); fetchSingleGrn(g.grn_id); }}
                    >
                      <td className={`px-3 py-3 font-semibold rounded-l-lg ${current.grn_id === g.grn_id ? 'text-indigo-900' : 'text-slate-700'}`}>{g.grn_no}</td>
                      <td className="px-3 py-3 text-slate-500">{new Date(g.grn_date).toLocaleDateString()}</td>
                      <td className="px-3 py-3 rounded-r-lg text-center">
                        {g.posted === 'Y'
                          ? <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded">POSTED</span>
                          : <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-1 rounded">DRAFT</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center">
            <svg className="w-5 h-5 mr-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            <h2 className="font-bold text-slate-800 text-lg">GRN Details</h2>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-6 flex flex-col flex-1 overflow-hidden">
              {error && <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-3 rounded-lg text-sm mb-6 flex items-center shadow-sm">
                <span className="mr-2 font-bold text-red-500">!</span> {error}
              </div>}

              <div className="grid grid-cols-2 gap-6 max-w-4xl mb-8">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">GRN No</label>
                  <input type="text" className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-sm" value={current.grn_no || '(Auto)'} disabled />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Date</label>
                  <input type="date" ref={dateInputRef} className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.grn_date || ''} onChange={e => setCurrent({ ...current, grn_date: e.target.value })} disabled={isPosted} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company</label>
                  <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                    <input type="text" className="w-full px-3 py-1.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500" value={companyObj.company_name || ''} readOnly />
                    <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'COMPANY', rowIndex: null })} className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Remarks</label>
                  <input type="text" className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.remarks || ''} onChange={e => setCurrent({ ...current, remarks: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('grid-product-desc-0')?.focus(); } }} disabled={isPosted} maxLength={250} />
                </div>
              </div>

              {/* Details Table */}
              <div className="border border-slate-200 rounded-xl shadow-sm flex flex-col flex-1 overflow-hidden">
                <div className="bg-slate-50 px-3 py-3 flex justify-between items-center border-b border-slate-200">
                  <h3 className="font-bold text-slate-700">Products</h3>
                  {!isPosted && (
                    <button tabIndex="-1" onClick={handleAddRow} className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
                      + Add Row
                    </button>
                  )}
                </div>
                <div className="overflow-auto flex-1">
                  <table className="w-full text-sm text-left border-collapse border border-slate-300">
                    <thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1 w-[40%]">Product</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Quantity</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[20%] text-right">Amount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[5%] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {(current.details || []).map((row, idx) => {
                        const rowProd = products.find(p => p.product_id === row.product_id) || {};
                        return (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="border border-slate-300 p-0">
                              <div className="flex w-full h-full bg-transparent focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">
                                <input id={`grid-product-desc-${idx}`} type="text" className="w-full h-full px-2 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 text-slate-800 text-sm focus:outline-none truncate disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none cursor-pointer" value={rowProd.product_name || ''} readOnly onKeyDown={(e) => { if (e.key === 'Enter' && !isPosted) { e.preventDefault(); setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx }); } }} onClick={() => { if (!isPosted) setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx }); }} />
                                <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })} className="px-2 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                              </div>
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input id={`grid-qty-${idx}`} type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.qty || ''} onChange={e => handleDetailChange(idx, 'qty', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById(`grid-unit-price-${idx}`)?.focus(); } }} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input id={`grid-unit-price-${idx}`} type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.unit_price || ''} onChange={e => handleDetailChange(idx, 'unit_price', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-bold text-slate-700 bg-slate-50/50">
                              {Number(row.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="border border-slate-300 p-0 text-center">
                              {!isPosted && (
                                <button tabIndex="-1" onClick={() => handleRemoveRow(idx)} className="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-lg transition-colors">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-slate-50 border-t border-slate-200 sticky bottom-0 z-20 shadow-[0_-2px_4px_rgba(0,0,0,0.05)]">
                      <tr>
                        <td colSpan="3" className="border border-slate-300 px-3 py-3 text-right font-bold text-slate-600">TOTAL AMOUNT:</td>
                        <td className="border border-slate-300 px-3 py-3 text-right font-black text-indigo-700 text-lg">
                          {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="border border-slate-300"></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
      <LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'COMPANY'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Company" data={companies} columns={[{ header: 'Code', field: 'company_code' }, { header: 'Name', field: 'company_name' }]} onSelect={(row) => { setCurrent({ ...current, company_id: row.company_id }); setLovConfig({ isOpen: false, type: null, rowIndex: null }); }} />
      <LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'PRODUCT'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Product" data={products.map((p) => ({ ...p, ...lovStockFields(p) }))} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }, { header: 'Company', field: 'company_name' }, { header: 'Pack', field: 'stock_pack' }, { header: 'Unit Qty', field: 'stock_unit' }]} onSelect={(row) => { const rIdx = lovConfig.rowIndex; handleDetailChange(rIdx, 'product_id', row.product_id); setLovConfig({ isOpen: false, type: null, rowIndex: null }); setTimeout(() => { document.getElementById(`grid-qty-${rIdx}`)?.focus(); }, 50); }} />
    </div>
  );
}

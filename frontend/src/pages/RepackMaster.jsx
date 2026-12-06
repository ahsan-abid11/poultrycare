import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import LovModal from '../components/LovModal';
import { API_BASE } from '../api';
import { formatStockShort, lovStockFields, storagePerPack } from '../utils/stockUnits';

const API_URL = `${API_BASE}/api/repack`;
const PRODUCT_API = `${API_BASE}/api/products`;

const productById = (products, id) =>
  products.find((p) => String(p.product_id) === String(id));

const packSizeOf = (product) => storagePerPack(product?.pack_size);

export default function RepackMaster() {
  const [repacks, setRepacks] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [current, setCurrent] = useState({
    repack_id: null, repack_no: '', repack_date: new Date().toISOString().split('T')[0],
    remarks: '', posted: 'N',
    details: Array.from({ length: 10 }, () => ({ from_product_id: '', from_qty: '', to_product_id: '', to_qty: '' }))
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lovConfig, setLovConfig] = useState({ isOpen: false, type: null, rowIndex: null });

  const dateInputRef = useRef(null);

  useEffect(() => {
    fetchProducts();
    fetchRepacks();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch(PRODUCT_API);
      setProducts(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRepacks = async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('Failed to fetch Repacks');
      const data = await res.json();
      setRepacks(data);

    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const fetchSingleRepack = async (id) => {
    try {
      const res = await fetch(`${API_URL}/${id}`);
      if (!res.ok) throw new Error('Failed to fetch Repack details');
      const data = await res.json();
      if (data.repack_date) data.repack_date = new Date(data.repack_date).toISOString().split('T')[0];

      if (!data.details) data.details = [];
      while (data.details.length < 10) data.details.push({ from_product_id: '', from_qty: '', to_product_id: '', to_qty: '' });

      setCurrent(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({
      repack_id: null, repack_no: '', repack_date: new Date().toISOString().split('T')[0],
      remarks: '', posted: 'N',
      details: Array.from({ length: 10 }, () => ({ from_product_id: '', from_qty: '', to_product_id: '', to_qty: '' }))
    });
    setError(null);
    if (dateInputRef.current) dateInputRef.current.focus();
  };

  const handleAddRow = () => {
    if (current.posted === 'Y') return;
    setCurrent(prev => ({
      ...prev, details: [...prev.details, { from_product_id: '', from_qty: '', to_product_id: '', to_qty: '' }]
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
    setCurrent({ ...current, details: newDetails });
  };

  const handleSave = async () => {
    const validDetails = current.details.filter(d => d.from_product_id && d.to_product_id && parseFloat(d.from_qty) > 0 && parseFloat(d.to_qty) > 0);

    if (validDetails.length === 0) {
      setError("Please enter at least one valid repack row with both products and quantities.");
      return;
    }

    try {
      setLoading(true);
      const isNew = !current.repack_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.repack_id}`;

      for (const d of validDetails) {
        const sourceP = productById(products, d.from_product_id);
        const targetP = productById(products, d.to_product_id);
        if (!sourceP || !targetP) {
          throw new Error('Please re-select source and target products on all rows.');
        }
        const fromBase = parseFloat(d.from_qty) * packSizeOf(sourceP);
        const toBase = parseFloat(d.to_qty) * packSizeOf(targetP);
        if (Math.abs(fromBase - toBase) > 0.001) {
          throw new Error(
            `Base quantity must match (source ${fromBase}, target ${toBase}). Adjust pack quantities.`
          );
        }
      }

      const payload = {
        remarks: current.remarks,
        details: validDetails.map(d => {
          const sourceP = productById(products, d.from_product_id) || {};
          const targetP = productById(products, d.to_product_id) || {};
          return {
            from_product_id: d.from_product_id,
            from_qty: d.from_qty,
            from_base_qty: parseFloat(d.from_qty) * packSizeOf(sourceP),
            to_product_id: d.to_product_id,
            to_qty: d.to_qty,
            to_base_qty: parseFloat(d.to_qty) * packSizeOf(targetP)
          };
        })
      };

      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to save');
      await fetchRepacks();
      setError(null);
      toast.success('Saved successfully!');
      if (isNew) handleClear();
      else fetchSingleRepack(current.repack_id);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!current.repack_id) return;
    if (!confirm("Are you sure you want to delete this Repack entry?")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.repack_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      await fetchRepacks();
      handleClear();
      toast.success('Deleted successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const validateStockForPost = () => {
    const rows = current.details.filter(
      (d) => d.from_product_id && d.to_product_id && parseFloat(d.from_qty) > 0 && parseFloat(d.to_qty) > 0
    );
    for (const d of rows) {
      const sourceP = productById(products, d.from_product_id);
      if (!sourceP) continue;
      const packSize = packSizeOf(sourceP);
      const requiredBase =
        d.from_base_qty != null && d.from_base_qty !== ''
          ? parseFloat(d.from_base_qty)
          : parseFloat(d.from_qty) * packSize;
      const availBase =
        sourceP.base_stock_qty != null
          ? parseFloat(sourceP.base_stock_qty)
          : (parseFloat(sourceP.stock_qty) || 0) * packSize;
      if (requiredBase > availBase + 0.0001) {
        return `Insufficient stock for ${sourceP.product_name}. Available: ${(availBase / packSize).toFixed(3)} pack, Required: ${(requiredBase / packSize).toFixed(3)} pack`;
      }
    }
    return null;
  };

  const handlePost = async () => {
    if (!current.repack_id) return;
    const stockErr = validateStockForPost();
    if (stockErr) {
      setError(stockErr);
      toast.error(stockErr);
      return;
    }
    if (!confirm("Are you sure you want to POST this Repack? It will update stock for all products.")) return;
    try {
      setLoading(true);
      await fetchProducts();
      const res = await fetch(`${API_URL}/${current.repack_id}/post`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to post');
      await fetchRepacks();
      fetchSingleRepack(current.repack_id);
      setError(null);
      toast.success('Posted successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReverse = async () => {
    if (!current.repack_id || current.posted !== 'Y') return;
    if (!confirm("Are you sure you want to REVERSE this Repack? It will restore the original stock.")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.repack_id}/unpost`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to reverse');
      await fetchProducts();
      await fetchRepacks();
      fetchSingleRepack(current.repack_id);
      setError(null);
      toast.success('Repack reversed successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isPosted = current.posted === 'Y';

  const filteredRepacks = repacks.filter(r =>
    r.repack_no.toLowerCase().includes(search.toLowerCase())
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
            <span className="text-sm font-bold text-slate-800">Repack Master</span>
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
            <button disabled={isPosted || !current.repack_id} onClick={handleDelete} className="flex items-center px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Delete
            </button>
            <div className="w-px h-6 bg-slate-300 mx-1"></div>
            {isPosted ? (
              <button onClick={handleReverse} className="flex items-center px-3 py-1.5 bg-amber-500 border border-amber-600 rounded-lg text-xs font-bold text-white hover:bg-amber-600 transition-colors shadow-sm">
                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg> Reverse Repack
              </button>
            ) : (
              <button disabled={!current.repack_id} onClick={handlePost} className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50">
                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg> Post Repack
              </button>
            )}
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
              <h2 className="font-bold text-slate-800 text-lg">Repacks</h2>
              <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{filteredRepacks.length} records</span>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input type="text" placeholder="Search repack no..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
            <div className="flex-1 overflow-auto p-2">
              <table className="w-full text-sm text-left">
                <thead className="text-xs font-bold text-slate-500 bg-slate-50 rounded-lg">
                  <tr><th className="px-3 py-3 rounded-l-lg">Repack No</th><th className="px-3 py-3">Date</th><th className="px-3 py-3 rounded-r-lg text-center">Status</th></tr>
                </thead>
                <tbody className="space-y-1">
                  {filteredRepacks.map(r => (
                    <tr key={r.repack_id} className={`cursor-pointer rounded-lg transition-colors group ${current.repack_id === r.repack_id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`} onClick={() => { setCurrent(r); fetchSingleRepack(r.repack_id); setIsDrawerOpen(false); }}>
                      <td className={`px-3 py-3 font-semibold rounded-l-lg ${current.repack_id === r.repack_id ? 'text-indigo-900' : 'text-slate-700'}`}>{r.repack_no}</td>
                      <td className="px-3 py-3 text-slate-500">{new Date(r.repack_date).toLocaleDateString()}</td>
                      <td className="px-3 py-3 rounded-r-lg text-center">
                        {r.posted === 'Y' ? <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded">POSTED</span> : <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-1 rounded">DRAFT</span>}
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
            <h2 className="font-bold text-slate-800 text-lg">Repack Details</h2>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-6 pb-2">
              {error && <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-3 rounded-lg text-sm mb-6 flex items-center shadow-sm">
                <span className="mr-2 font-bold text-red-500">!</span> {error}
              </div>}

              <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto mb-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Repack No</label>
                  <input type="text" className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-sm" value={current.repack_no || '(Auto)'} disabled />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Date</label>
                  <input type="date" ref={dateInputRef} className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.repack_date || ''} onChange={e => setCurrent({ ...current, repack_date: e.target.value })} disabled={isPosted} />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Remarks</label>
                  <input type="text" className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.remarks || ''} onChange={e => setCurrent({ ...current, remarks: e.target.value })} disabled={isPosted} maxLength={250} />
                </div>
              </div>
            </div>

            {/* Details Table */}
            <div className="flex-1 overflow-hidden px-6 pb-6 flex flex-col">
              <div className="border border-slate-200 rounded-xl shadow-sm flex flex-col flex-1 overflow-hidden">
                <div className="bg-slate-50 px-3 py-3 flex justify-between items-center border-b border-slate-200">
                  <h3 className="font-bold text-slate-700">Products Repack</h3>
                  {!isPosted && (
                    <button onClick={handleAddRow} className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-colors shadow-sm">
                      + Add Row
                    </button>
                  )}
                </div>
                <div className="overflow-auto flex-1">
                  <table className="w-full text-sm text-left border-collapse border border-slate-300">
                    <thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1 w-[35%]">Source Product (Deduct)</th>
                        <th className="border border-slate-300 px-2 py-1 w-[12%] text-right">Deduct Qty</th>
                        <th className="border border-slate-300 px-2 py-1 w-[35%]">Target Product (Add)</th>
                        <th className="border border-slate-300 px-2 py-1 w-[12%] text-right">Add Qty</th>
                        <th className="border border-slate-300 px-2 py-1 w-[6%] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {(current.details || []).map((row, idx) => {
                        const sProd = productById(products, row.from_product_id) || {};
                        const tProd = productById(products, row.to_product_id) || {};
                        const stockLine = sProd.product_id ? formatStockShort(sProd) : null;
                        return (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="border border-slate-300 p-0">
                              <div className="flex w-full h-full bg-transparent focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">
                                <input type="text" className="w-full h-full px-2 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 text-slate-800 text-sm focus:outline-none truncate disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={sProd.product_name || ''} readOnly />
                                <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'SOURCE', rowIndex: idx })} className="px-2 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                              </div>
                            </td>
                            <td className="border border-slate-300 p-0 align-top">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.from_qty || ''} onChange={e => handleDetailChange(idx, 'from_qty', e.target.value)} disabled={isPosted} />
                              {sProd.product_id && !isPosted && stockLine && (
                                <div className="px-2 pb-1 text-[10px] text-slate-500 text-right">
                                  Avail: {stockLine}
                                </div>
                              )}
                            </td>
                            <td className="border border-slate-300 p-0">
                              <div className="flex w-full h-full bg-transparent focus-within:ring-2 focus-within:ring-indigo-500 inset-0 relative z-10">
                                <input type="text" className="w-full h-full px-2 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 text-slate-800 text-sm focus:outline-none truncate disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={tProd.product_name || ''} readOnly />
                                <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'TARGET', rowIndex: idx })} className="px-2 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                              </div>
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input type="number" step="any" min="0" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.to_qty || ''} onChange={e => handleDetailChange(idx, 'to_qty', e.target.value)} disabled={isPosted} />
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
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <LovModal isOpen={lovConfig.isOpen} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Product" data={(lovConfig.type === 'SOURCE' ? products.filter((p) => (p.base_stock_qty ?? 0) > 0 || (p.stock_qty ?? 0) > 0) : products).map((p) => ({
        ...p,
        ...lovStockFields(p),
      }))} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }, { header: 'Company', field: 'company_name' }, { header: 'Pack', field: 'stock_pack' }, { header: 'Unit Qty', field: 'stock_unit' }]} onSelect={(row) => {
        if (lovConfig.rowIndex !== null) {
          if (lovConfig.type === 'SOURCE') handleDetailChange(lovConfig.rowIndex, 'from_product_id', row.product_id);
          else if (lovConfig.type === 'TARGET') handleDetailChange(lovConfig.rowIndex, 'to_product_id', row.product_id);
        }
        setLovConfig({ isOpen: false, type: null, rowIndex: null });
      }} />
    </div>
  );
}

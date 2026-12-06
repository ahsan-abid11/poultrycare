import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import LovModal from '../components/LovModal';
import { API_BASE } from '../api';

export default function LedgerReport() {
  const [data, setData] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lovConfig, setLovConfig] = useState(false);
  
  const [productId, setProductId] = useState('');
  const [productName, setProductName] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/api/products`)
      .then(r => r.json())
      .then(d => setProducts(d))
      .catch(e => console.error(e));
  }, []);

  const fetchLedger = async () => {
    if (!productId) {
      setError("Please select a product first.");
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/ledger/${productId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch ledger');
      setData(Array.isArray(json) ? json : []);
      setError(null);
    } catch (err) {
      setError(err.message);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDocNo = (row) => {
    if (row.remarks) {
      const match = String(row.remarks).match(/:\s*(.+)$/);
      if (match) return match[1].trim();
      return row.remarks;
    }
    return row.ref_id || '-';
  };

  return (
    <div className="flex flex-col h-full bg-transparent">
      {document.getElementById('navbar-portal-target') && createPortal(
        <>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-bold text-slate-800">Stock Ledger</span>
          </div>
          <div className="flex items-center space-x-2">
            {/* Action buttons are in the filter card for Ledger */}
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      <div className="flex flex-1 gap-6 overflow-hidden flex-col">
        {/* Filters Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex items-end space-x-4 shrink-0">
          <div className="flex-1 max-w-md">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Select Product</label>
            <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
              <input type="text" className="w-full px-4 py-2.5 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-sm focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500 truncate" value={productName} readOnly placeholder="Choose a product..." />
              <button tabIndex="-1" onClick={() => setLovConfig(true)} className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg transition-colors"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
            </div>
          </div>
          <button onClick={fetchLedger} className="flex items-center px-6 py-2.5 bg-indigo-600 border border-indigo-700 rounded-lg text-sm font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg> Run Ledger
          </button>
        </div>

        {/* Data Card */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="font-bold text-slate-800">Transactions</h2>
            <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{data.length} records</span>
          </div>

          <div className="flex-1 overflow-auto p-4">
            {error && <div className="text-red-500 mb-4 font-medium">{error}</div>}
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-xs font-bold text-slate-500 bg-slate-50 rounded-lg">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg border-b border-slate-200">Date</th>
                  <th className="px-4 py-3 border-b border-slate-200">Doc Type</th>
                  <th className="px-4 py-3 border-b border-slate-200">Doc No</th>
                  <th className="px-4 py-3 border-b border-slate-200 text-right text-emerald-600">IN (Qty)</th>
                  <th className="px-4 py-3 border-b border-slate-200 text-right text-red-500">OUT (Qty)</th>
                  <th className="px-4 py-3 rounded-r-lg border-b border-slate-200 text-right text-indigo-700">Running Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((row, idx) => (
                  <tr key={row.ledger_id || idx} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-600 font-medium whitespace-nowrap">
                      {row.trans_date ? new Date(row.trans_date).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider ${
                        row.trans_type === 'GRN' ? 'bg-emerald-100 text-emerald-700'
                        : row.trans_type === 'SALE' ? 'bg-amber-100 text-amber-700'
                        : row.trans_type === 'SALE_RETURN' ? 'bg-blue-100 text-blue-700'
                        : 'bg-purple-100 text-purple-700'
                      }`}>
                        {String(row.trans_type || '-').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDocNo(row)}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-600">
                      {Number(row.qty_in) > 0 ? Number(row.qty_in).toLocaleString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-500">
                      {Number(row.qty_out) > 0 ? Number(row.qty_out).toLocaleString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-indigo-700 bg-indigo-50/30">
                      {Number(row.balance_qty || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {data.length === 0 && !loading && (
                  <tr><td colSpan="6" className="text-center py-8 text-slate-400 italic font-medium">Please select a product and run ledger.</td></tr>
                )}
                {loading && (
                  <tr><td colSpan="6" className="text-center py-8 text-slate-400 font-medium">Loading ledger...</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <LovModal isOpen={lovConfig} onClose={() => setLovConfig(false)} title="Select Product" data={products} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }]} onSelect={(row) => { setProductId(row.product_id); setProductName(row.product_name); setLovConfig(false); }} />
    </div>
  );
}

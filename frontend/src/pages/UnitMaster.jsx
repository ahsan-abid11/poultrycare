import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import { API_BASE } from '../api';

const API_URL = `${API_BASE}/api/units`;

export default function UnitMaster() {
  const [units, setUnits] = useState([]);
  const [current, setCurrent] = useState({ unit_code: '', unit_name: '', active: 'Y' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  
  const nameInputRef = useRef(null);

  useEffect(() => {
    fetchUnits();
  }, []);

  const fetchUnits = async () => {
    try {
      const res = await fetch(API_URL);
      if(!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setUnits(data);
      
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({ unit_code: '', unit_name: '', active: 'Y' });
    setError(null);
    if (nameInputRef.current) nameInputRef.current.focus();
  };

  const handleSave = async () => {
    if(!current.unit_name) {
      setError("Unit Name is required.");
      return;
    }
    try {
      setLoading(true);
      const isNew = !current.unit_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.unit_id}`;
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current)
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to save');
      await fetchUnits();
      setError(null);
      toast.success('Saved successfully!');
      if (isNew) handleClear();
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if(!current.unit_id) return;
    if(!confirm("Are you sure you want to delete this unit?")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.unit_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      await fetchUnits();
      handleClear();
      toast.success('Deleted successfully!');
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredUnits = units.filter(u => 
    u.unit_name.toLowerCase().includes(search.toLowerCase()) || 
    u.unit_code.toLowerCase().includes(search.toLowerCase())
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
            <span className="text-sm font-bold text-slate-800">Unit Master</span>
          </div>
          <div className="flex items-center space-x-2">
            <button onClick={handleClear} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            Clear
          </button>
          <button onClick={handleSave} className="flex items-center px-3 py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
            Save
          </button>
          <button disabled={!current.unit_id} onClick={handleDelete} className="flex items-center px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Delete
          </button>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      {/* Main Content Split */}
      <div className="flex flex-1 gap-6 overflow-hidden">
        
        {/* Left Pane - List Card */}
        <div className="w-96 shrink-0 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-slate-800 text-lg">Units</h2>
            <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{filteredUnits.length} records</span>
          </div>
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input 
                type="text" placeholder="Search unit..." 
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                value={search} onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-auto p-2">
            <table className="w-full text-sm text-left">
              <thead className="text-xs font-bold text-slate-500 bg-slate-50 rounded-lg">
                <tr><th className="px-3 py-3 rounded-l-lg">Code</th><th className="px-3 py-3 rounded-r-lg">Name</th></tr>
              </thead>
              <tbody className="space-y-1">
                {filteredUnits.map(u => (
                  <tr 
                    key={u.unit_id} 
                    className={`cursor-pointer rounded-lg transition-colors group ${current.unit_id === u.unit_id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                    onClick={() => { setCurrent(u); if (nameInputRef.current) nameInputRef.current.focus(); }}
                  >
                    <td className={`px-3 py-3 font-semibold rounded-l-lg ${current.unit_id === u.unit_id ? 'text-indigo-900' : 'text-slate-700'}`}>{u.unit_code}</td>
                    <td className={`px-3 py-3 font-bold rounded-r-lg ${current.unit_id === u.unit_id ? 'text-indigo-900' : 'text-slate-800'}`}>{u.unit_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-slate-100 text-xs text-slate-500 font-medium">
            1 - {filteredUnits.length} of {units.length}
          </div>
        </div>

        {/* Right Pane - Form Card */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-auto">
          <div className="p-5 border-b border-slate-100 flex items-center">
            <svg className="w-5 h-5 mr-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            <h2 className="font-bold text-slate-800 text-lg">Unit Details</h2>
          </div>
          
          <div className="p-6 flex-1">
            {error && <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-3 rounded-lg text-sm mb-6 flex items-center shadow-sm">
              <span className="mr-2 font-bold text-red-500">!</span> {error}
            </div>}
            
            <div className="space-y-6 max-w-sm mx-auto">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Unit Code</label>
                <input 
                  type="text" className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-sm"
                  value={current.unit_code || '(Auto Generated)'} disabled
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Unit Name</label>
                <input 
                  type="text" ref={nameInputRef} autoFocus
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                  value={current.unit_name || ''}
                  onChange={e => setCurrent({...current, unit_name: e.target.value.toUpperCase()})}
                  maxLength={50}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Status</label>
                <select 
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                  value={current.active || 'Y'}
                  onChange={e => setCurrent({...current, active: e.target.value})}
                >
                  <option value="Y">Active</option><option value="N">Inactive</option>
                </select>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

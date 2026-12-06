import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import { API_BASE } from '../api';

const API_URL = `${API_BASE}/api/customers`;

export default function CustomerMaster() {
  const [customers, setCustomers] = useState([]);
  const [current, setCurrent] = useState({ customer_code: '', customer_name: '', phone: '', address: '', active: 'Y' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  
  const nameInputRef = useRef(null);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const res = await fetch(API_URL);
      if(!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setCustomers(data);
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({ customer_code: '', customer_name: '', phone: '', address: '', active: 'Y' });
    setError(null);
    if (nameInputRef.current) nameInputRef.current.focus();
  };

  const handleSave = async () => {
    if(!current.customer_name) {
      setError("Customer Name is required.");
      return;
    }
    
    try {
      setLoading(true);
      const isNew = !current.customer_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.customer_id}`;
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current)
      });
      
      if(!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to save');
      }
      
      await fetchCustomers();
      setError(null);
      if (isNew) handleClear();
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if(!current.customer_id) return;
    if(!confirm("Are you sure you want to delete this customer?")) return;
    
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.customer_id}`, { method: 'DELETE' });
      if(!res.ok) throw new Error((await res.json()).error || 'Failed to delete');
      await fetchCustomers();
      handleClear();
    } catch(err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.customer_name.toLowerCase().includes(search.toLowerCase()) || 
    c.customer_code.toLowerCase().includes(search.toLowerCase())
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
          <div className="flex items-center space-x-2">
            <button onClick={handleClear} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> Clear
          </button>
          <button onClick={handleSave} className="flex items-center px-3 py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg> Save
          </button>
          <button disabled={!current.customer_id} onClick={handleDelete} className="flex items-center px-3 py-1.5 bg-white border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Delete
          </button>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      {document.getElementById('navbar-title-target') && createPortal(
        <div className="flex flex-col">
          <span className="text-xs font-bold text-indigo-500 tracking-wider uppercase mb-0.5">Master Data</span>
          <h1 className="text-xl font-black text-slate-800 tracking-tight leading-none">Customer Master</h1>
        </div>,
        document.getElementById('navbar-title-target')
      )}

      <div className="flex gap-6 h-full">
        
        {/* List Section */}
        <div className="w-96 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden shrink-0">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50">
            <div className="relative">
              <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input 
                type="text" 
                placeholder="Search customers..." 
                className="w-full pl-10 pr-4 py-1.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow font-medium"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-auto p-2">
            <table className="w-full text-sm text-left">
              <thead className="text-xs font-bold text-slate-500 uppercase bg-white sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-3 border-b border-slate-200 w-24">Code</th>
                  <th className="px-3 py-3 border-b border-slate-200">Customer Name</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map(c => (
                  <tr 
                    key={c.customer_id} 
                    className={`cursor-pointer rounded-lg transition-colors group ${current.customer_id === c.customer_id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                    onClick={() => setCurrent(c)}
                  >
                    <td className={`px-3 py-3 font-semibold rounded-l-lg ${current.customer_id === c.customer_id ? 'text-indigo-900' : 'text-slate-700'}`}>
                      {c.customer_code}
                    </td>
                    <td className="px-3 py-3 rounded-r-lg">
                      <div className={`font-semibold ${current.customer_id === c.customer_id ? 'text-indigo-900' : 'text-slate-800'}`}>
                        {c.customer_name}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan="2" className="px-3 py-8 text-center text-slate-400 font-medium">
                      No customers found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Form Section */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center">
            <svg className="w-5 h-5 mr-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            <h2 className="font-bold text-slate-800 text-lg">Customer Details</h2>
          </div>
          
          <div className="flex-1 overflow-auto p-6">
            <div className="max-w-md mx-auto">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-3 rounded-lg text-sm mb-6 flex items-center shadow-sm">
                  <span className="mr-2 font-bold text-red-500">!</span>
                  {error}
                </div>
              )}
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Customer Code</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-sm"
                    value={current.customer_code || '(Auto Generated)'} 
                    disabled 
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Customer Name</label>
                  <input 
                    type="text" 
                    ref={nameInputRef}
                    autoFocus
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={current.customer_name || ''} 
                    onChange={e => setCurrent({...current, customer_name: e.target.value})} 
                    maxLength={150}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={current.phone || ''} 
                    onChange={e => setCurrent({...current, phone: e.target.value})} 
                    maxLength={50}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Address</label>
                  <input 
                    type="text" 
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={current.address || ''} 
                    onChange={e => setCurrent({...current, address: e.target.value})} 
                    maxLength={250}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Status</label>
                  <div className="flex gap-4">
                    <label className="flex items-center cursor-pointer group">
                      <input 
                        type="radio" 
                        className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 border-slate-300"
                        name="active" 
                        value="Y" 
                        checked={current.active !== 'N'} 
                        onChange={e => setCurrent({...current, active: e.target.value})} 
                      />
                      <span className="ml-2 text-sm font-semibold text-slate-700 group-hover:text-indigo-600 transition-colors">Active</span>
                    </label>
                    <label className="flex items-center cursor-pointer group">
                      <input 
                        type="radio" 
                        className="w-4 h-4 text-slate-400 focus:ring-slate-500 border-slate-300"
                        name="active" 
                        value="N" 
                        checked={current.active === 'N'} 
                        onChange={e => setCurrent({...current, active: e.target.value})} 
                      />
                      <span className="ml-2 text-sm font-semibold text-slate-500 group-hover:text-slate-800 transition-colors">Inactive</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

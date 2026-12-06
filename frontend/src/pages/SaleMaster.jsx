import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import LovModal from '../components/LovModal';
import { generateSaleInvoicePdf } from '../utils/invoicePdf';
import { API_BASE } from '../api';
import { formatStockShort, lovStockFields } from '../utils/stockUnits';


const API_URL = `${API_BASE}/api/sale`;
const PRODUCT_API = `${API_BASE}/api/products`;

const cleanNum = (val) => {
  if (val === null || val === undefined || val === '') return '';
  const num = parseFloat(val);
  if (isNaN(num)) return '';
  return String(num); // Removes unnecessary trailing zeros like 1.000000 -> "1"
};

export default function SaleMaster() {
  const [searchParams] = useSearchParams();
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [current, setCurrent] = useState({
    sale_id: null, sale_no: '', sale_date: new Date().toISOString().split('T')[0],
    customer_name: '', remarks: '', delivery_charges: '', delivery_type: '', received_amount: '', posted: 'N', details: Array.from({ length: 20 }, () => ({ product_id: '', qty: '', unit_price: '', discount: '', amount: 0 }))
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lovConfig, setLovConfig] = useState({ isOpen: false, rowIndex: null });
  const [customerBalance, setCustomerBalance] = useState(0);
  const [balanceLoading, setBalanceLoading] = useState(false);

  const dateInputRef = useRef(null);

  useEffect(() => {
    fetchProducts();
    fetchSales();
    const urlSaleId = searchParams.get('id');
    if (urlSaleId) {
      fetchSingleSale(urlSaleId);
    }
  }, [searchParams]);

  const fetchCustomerBalance = async (custName, excludeSaleId = current.sale_id) => {
    if (!custName || !custName.trim()) {
      setCustomerBalance(0);
      return;
    }
    try {
      setBalanceLoading(true);
      let url = `${API_BASE}/api/customer-ledger/balance?customer_name=${encodeURIComponent(custName.trim())}`;
      if (excludeSaleId) url += `&exclude_sale_id=${excludeSaleId}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setCustomerBalance(parseFloat(data.outstanding_balance) || 0);
      }
    } catch (err) {
      console.error('Failed to fetch customer balance', err);
    } finally {
      setBalanceLoading(false);
    }
  };

  useEffect(() => {
    if (current.customer_name) {
      fetchCustomerBalance(current.customer_name, current.sale_id);
    } else {
      setCustomerBalance(0);
    }
  }, [current.customer_name, current.sale_id]);

  const fetchProducts = async () => {
    try {
      const res = await fetch(PRODUCT_API);
      setProducts(await res.json());
      const resCust = await fetch(`${API_BASE}/api/customers`);
      setCustomers(await resCust.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSales = async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('Failed to fetch Sales');
      const data = await res.json();
      setSales(data);

    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const fetchSingleSale = async (id) => {
    try {
      const res = await fetch(`${API_URL}/${id}`);
      if (!res.ok) throw new Error('Failed to fetch Sale details');
      const data = await res.json();
      if (data.sale_date) data.sale_date = new Date(data.sale_date).toISOString().split('T')[0];
      if (data.delivery_charges !== undefined && data.delivery_charges !== null) data.delivery_charges = cleanNum(data.delivery_charges);
      if (data.received_amount !== undefined && data.received_amount !== null) data.received_amount = cleanNum(data.received_amount);

      if (!data.details) data.details = [];
      data.details = data.details.map(d => {
        const q = parseFloat(d.qty) || 0;
        const p = parseFloat(d.unit_price) || 0;
        const disc = parseFloat(d.discount) || 0;
        return {
          ...d,
          qty: cleanNum(d.qty),
          unit_price: cleanNum(d.unit_price),
          discount: disc > 0 ? cleanNum(d.discount) : '',
          amount: (q * p) - disc,
          discounted_price: q > 0 ? (p - (disc / q)) : p
        };
      });
      while (data.details.length < 20) data.details.push({ product_id: '', qty: '', unit_price: '', discount: '', amount: 0 });
      setCurrent(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
    }
  };

  const handleClear = () => {
    setCurrent({
      sale_id: null, sale_no: '', sale_date: new Date().toISOString().split('T')[0],
      customer_name: '', remarks: '', delivery_charges: '', delivery_type: '', received_amount: '', posted: 'N', details: Array.from({ length: 20 }, () => ({ product_id: '', qty: '', unit_price: '', discount: '', amount: 0 }))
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

  const handleDetailChange = async (index, field, value) => {
    if (current.posted === 'Y') return;
    const newDetails = [...current.details];
    newDetails[index][field] = value;

    if (field === 'qty' || field === 'unit_price' || field === 'discount') {
      const q = parseFloat(newDetails[index].qty) || 0;
      const p = parseFloat(newDetails[index].unit_price) || 0;
      const d = parseFloat(newDetails[index].discount) || 0;
      newDetails[index].amount = (q * p) - d;
      newDetails[index].discounted_price = q > 0 ? (p - (d / q)) : p;
    }

    if (field === 'product_id') {
      const prod = products.find(p => p.product_id === value);
      if (prod) {
        newDetails[index].unit_price = prod.retail_price || 0;
        const q = parseFloat(newDetails[index].qty) || 0;
        const d = parseFloat(newDetails[index].discount) || 0;
        const rp = prod.retail_price || 0;
        newDetails[index].amount = (q * rp) - d;
        newDetails[index].discounted_price = q > 0 ? (rp - (d / q)) : rp;

        // Fetch last price
        if (current.customer_name) {
          try {
            const res = await fetch(`${API_BASE}/api/sale/last-price?customer_name=${encodeURIComponent(current.customer_name)}&product_id=${value}`);
            const data = await res.json();
            newDetails[index].last_price = data.last_price;
          } catch (e) {
            console.error('Failed to fetch last price', e);
          }
        }
      } else {
        newDetails[index].last_price = null;
      }
    }

    setCurrent({ ...current, details: newDetails });
  };

  const handleSave = async () => {
    const validDetails = (current.details || []).filter(d => d.product_id && d.qty > 0 && d.unit_price >= 0);
    if (validDetails.length === 0) { setError("At least one valid product line is required."); return; }

    try {
      setLoading(true);
      const isNew = !current.sale_id;
      const method = isNew ? 'POST' : 'PUT';
      const url = isNew ? API_URL : `${API_URL}/${current.sale_id}`;

      const payload = {
        customer_name: current.customer_name,
        remarks: current.remarks,
        delivery_charges: current.delivery_charges || 0,
        delivery_type: current.delivery_type,
        received_amount: current.received_amount || 0,
        details: validDetails
      };
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to save');
      await fetchSales();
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
    if (!current.sale_id) return;
    if (!confirm("Are you sure you want to delete this Sale?")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.sale_id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      await fetchSales();
      handleClear();
      toast.success('Deleted successfully!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!current.sale_id) return;
    if (!confirm("Are you sure you want to POST this Sale? It will DEDUCT stock and become read-only.")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.sale_id}/post`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to post');
      await fetchSales();
      fetchSingleSale(current.sale_id);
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
    if (!current.sale_id) return;
    if (!confirm("Are you sure you want to REVERSE this posted Sale? Stock will be restored and status will return to DRAFT.")) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/${current.sale_id}/reverse`, { method: 'POST' });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to reverse Sale');
      await fetchSales();
      await fetchSingleSale(current.sale_id);
      setError(null);
      toast.success('Sale reversed successfully! Stock has been restored.');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };


  const numberToWords = (num) => {
    if (num === 0) return 'Zero Rupees only';
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return '';
    let str = '';
    str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
    str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
    str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
    str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
    str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + 'Rupees only' : 'Rupees only';
    return str;
  };


  const handlePrint = () => {
    if (!current.sale_id) {
      toast.error('Please save or select a sale first.');
      return;
    }

    const cust = customers.find(c =>
      (c.customer_name || '').trim().toLowerCase() === (current.customer_name || '').trim().toLowerCase()
    ) || {};
    const customerPhone = cust.phone || current.phone || '—';
    const customerAddress = cust.address || current.address || '—';
    const validDetails = (current.details || []).filter(d => d.product_id && d.qty > 0);
    const subTotal = validDetails.reduce((s, d) => {
      const q = parseFloat(d.qty) || 0;
      const p = parseFloat(d.unit_price) || 0;
      const disc = parseFloat(d.discount) || 0;
      return s + ((q * p) - disc);
    }, 0);
    const grandTotal = subTotal + parseFloat(current.delivery_charges || 0);
    const amountInWords = numberToWords(Math.round(grandTotal));

    generateSaleInvoicePdf({
      sale: current,
      customerPhone,
      customerAddress,
      products,
      prevBalance: customerBalance,
      amountInWords,
    });
  };

  const totalAmount = (current.details || []).reduce((sum, d) => sum + (parseFloat(d.amount) || 0), 0) + (parseFloat(current.delivery_charges) || 0);
  const prevBalance = parseFloat(customerBalance) || 0;
  const grossTotalPayable = prevBalance + totalAmount;
  const receivedAmount = parseFloat(current.received_amount) || 0;
  const billDue = totalAmount - receivedAmount;
  const balanceDue = grossTotalPayable - receivedAmount;
  const isPosted = current.posted === 'Y';

  const q = search.trim().toLowerCase();
  const filteredSales = sales.filter(s =>
    (s.sale_no || '').toLowerCase().includes(q) ||
    (s.customer_name || '').toLowerCase().includes(q)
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
            <span className="text-xs sm:text-sm font-bold text-slate-800 whitespace-nowrap">Sale Master</span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <button onClick={() => setIsDrawerOpen(true)} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg> Find
            </button>
            <div className="hidden sm:block w-px h-6 bg-slate-300 mx-1"></div>
            <button onClick={handleClear} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> Clear
            </button>
            <button disabled={isPosted} onClick={handleSave} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-[11px] sm:text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200 disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg> Save
            </button>
            <button disabled={isPosted || !current.sale_id} onClick={handleDelete} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-white border border-red-200 rounded-lg text-[11px] sm:text-xs font-bold text-red-600 hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Delete
            </button>
            <div className="hidden sm:block w-px h-6 bg-slate-300 mx-1"></div>
            {!isPosted ? (
              <button disabled={!current.sale_id} onClick={handlePost} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-[11px] sm:text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer">
                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg> Post Sale
              </button>
            ) : (
              <button onClick={handleReverse} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-rose-600 border border-rose-700 rounded-lg text-[11px] sm:text-xs font-bold text-white hover:bg-rose-700 transition-colors shadow-sm shadow-rose-200 cursor-pointer" title="Reverse this posted Sale and restore stock">
                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg> Reverse Sale
              </button>
            )}
            <button disabled={!current.sale_id} onClick={handlePrint} className="flex items-center px-2 py-1 sm:px-3 sm:py-1.5 bg-blue-600 border border-blue-700 rounded-lg text-[11px] sm:text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer">
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg> Print
            </button>
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      <div className="flex flex-1 gap-6 overflow-hidden">
        {isDrawerOpen && (
          <div className="fixed inset-0 bg-slate-900/50 z-40 transition-opacity" onClick={() => setIsDrawerOpen(false)} />
        )}

        <div className={`fixed top-0 right-0 h-full w-[480px] max-w-full bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col ${isDrawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h2 className="font-bold text-slate-800 text-lg">Transactions List</h2>
            <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 p-1 rounded-full transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-800 text-lg">Sales</h2>
              <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{filteredSales.length} records</span>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input
                  type="text" placeholder="Search sale no or customer..."
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={search} onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="flex-1 overflow-auto p-2">
              <table className="w-full text-sm text-left border-collapse border border-slate-300">
                <thead className="text-xs font-bold text-slate-500 bg-slate-50 sticky top-0 z-10">
                  <tr>
                    <th className="border border-slate-300 px-2.5 py-2">Sale No</th>
                    <th className="border border-slate-300 px-2.5 py-2">Customer</th>
                    <th className="border border-slate-300 px-2.5 py-2">Date</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.map(s => (
                    <tr
                      key={s.sale_id}
                      className={`cursor-pointer transition-colors group border-b border-slate-200 ${current.sale_id === s.sale_id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                      onClick={() => { setCurrent(s); fetchSingleSale(s.sale_id); setIsDrawerOpen(false); }}
                    >
                      <td className={`px-2.5 py-2.5 font-semibold whitespace-nowrap text-xs ${current.sale_id === s.sale_id ? 'text-indigo-900' : 'text-slate-700'}`}>{s.sale_no}</td>
                      <td className={`px-2.5 py-2.5 font-medium text-xs ${current.sale_id === s.sale_id ? 'text-indigo-900' : 'text-slate-800'}`}>{s.customer_name || '—'}</td>
                      <td className="px-2.5 py-2.5 text-slate-500 whitespace-nowrap text-xs">{new Date(s.sale_date).toLocaleDateString()}</td>
                      <td className="px-2.5 py-2.5 text-center">
                        {s.posted === 'Y'
                          ? <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">POSTED</span>
                          : <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">DRAFT</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-y-auto lg:overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              <h2 className="font-bold text-slate-800 text-base">Sale Details</h2>
              {current.sale_id && (
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${isPosted
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}>
                  {isPosted ? 'POSTED' : 'DRAFT'}
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col lg:overflow-hidden">
            <div className="p-3 flex flex-col flex-1 lg:overflow-hidden">
              {error && <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-2 rounded-lg text-xs mb-2.5 flex items-center shadow-sm">
                <span className="mr-2 font-bold text-red-500">!</span> {error}
              </div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 w-full mb-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Sale No</label>
                  <input type="text" className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 font-semibold cursor-not-allowed text-xs" value={current.sale_no || '(Auto)'} disabled />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Date</label>
                  <input type="date" ref={dateInputRef} className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer" value={current.sale_date || ''} onChange={e => setCurrent({ ...current, sale_date: e.target.value })} disabled={isPosted} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-xs font-semibold text-slate-700">Customer Name</label>
                    {current.customer_name && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${prevBalance > 0
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : prevBalance < 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                        {prevBalance > 0 ? 'Baqaya' : prevBalance < 0 ? 'Advance' : 'Nil'}
                      </span>
                    )}
                  </div>
                  <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                    <input type="text" className="w-full px-2.5 py-1 bg-transparent focus:bg-indigo-50 focus:text-indigo-900 transition-colors text-slate-800 font-semibold text-xs focus:outline-none rounded-l-lg disabled:bg-slate-50 disabled:text-slate-500" value={current.customer_name || ''} readOnly placeholder="Select Customer" />
                    <button tabIndex="-1" disabled={isPosted} onClick={() => setLovConfig({ isOpen: true, type: 'CUSTOMER', rowIndex: null })} className="px-2.5 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg disabled:opacity-50"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Prev Outstanding</label>
                  <div className={`w-full px-2.5 py-1 rounded-lg font-black text-xs border flex items-center justify-between transition-colors ${prevBalance > 0
                      ? 'bg-amber-50/70 border-amber-300 text-amber-900'
                      : prevBalance < 0
                        ? 'bg-blue-50 border-blue-200 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}>
                    <span>PKR {prevBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-white/90 shadow-xs">
                      {prevBalance > 0 ? 'Due' : prevBalance < 0 ? 'Adv' : 'Clear'}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Delivery Type</label>
                  <select className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.delivery_type || ''} onChange={e => setCurrent({ ...current, delivery_type: e.target.value })} disabled={isPosted}>
                    <option value="">Select Delivery</option>
                    <option value="BYKEA">Bykea</option>
                    <option value="LEOPARDS">Leopards</option>
                    <option value="OWN">Own Rider</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Delivery Charges</label>
                  <input type="number" step="any" min="0" placeholder="0" className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.delivery_charges || ''} onChange={e => setCurrent({ ...current, delivery_charges: e.target.value })} disabled={isPosted} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-xs font-semibold text-slate-700">Rec Amount</label>
                    {!isPosted && (
                      <div className="flex items-center space-x-1">
                        {totalAmount > 0 && (
                          <button
                            type="button"
                            tabIndex="-1"
                            onClick={() => setCurrent({ ...current, received_amount: totalAmount })}
                            className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.2 rounded transition-colors"
                            title="Pay this bill amount"
                          >
                            Bill Paid
                          </button>
                        )}
                        {prevBalance > 0 && totalAmount > 0 && (
                          <button
                            type="button"
                            tabIndex="-1"
                            onClick={() => setCurrent({ ...current, received_amount: grossTotalPayable })}
                            className="text-[10px] font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.2 rounded transition-colors"
                            title="Pay Bill + Prev Outstanding"
                          >
                            All Paid
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0.00"
                    className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-emerald-700 font-bold text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    value={current.received_amount ?? ''}
                    onChange={e => setCurrent({ ...current, received_amount: e.target.value })}
                    disabled={isPosted}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-xs font-semibold text-slate-700">Net Due</label>
                    {prevBalance !== 0 && (
                      <span className="text-[10px] text-slate-400 font-semibold" title="Due on this invoice alone">
                        Bill Due: {billDue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    )}
                  </div>
                  <div className={`w-full px-2.5 py-1 rounded-lg font-black text-xs border flex items-center justify-between ${balanceDue > 0
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}>
                    <span>PKR {balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-white/80 shadow-xs">
                      {balanceDue > 0 ? 'Due' : 'Settled'}
                    </span>
                  </div>
                </div>
                <div className="col-span-1 sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-0.5">Remarks</label>
                  <input type="text" className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" value={current.remarks || ''} onChange={e => setCurrent({ ...current, remarks: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('grid-product-desc-0')?.focus(); } }} disabled={isPosted} maxLength={250} placeholder="Notes / comments..." />
                </div>
              </div>

              {/* Details Table */}
              <div className="border border-slate-200 rounded-xl shadow-sm flex flex-col flex-1 min-h-[300px] overflow-hidden">
                <div className="bg-slate-50 px-3 py-1.5 flex justify-between items-center border-b border-slate-200">
                  <h3 className="font-bold text-slate-700 text-sm">Products Sold</h3>
                  {!isPosted && (
                    <button tabIndex="-1" onClick={handleAddRow} className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
                      + Add Row
                    </button>
                  )}
                </div>
                {/* Mobile Card Entry View (< md) */}
                <div className="md:hidden flex-1 overflow-y-auto p-2.5 space-y-2.5 bg-slate-50/50">
                  {(current.details || []).map((row, idx) => {
                    const rowProd = products.find(p => p.product_id === row.product_id) || {};
                    const netUnit = (parseFloat(row.unit_price) || 0) - ((parseFloat(row.discount) || 0) / (parseFloat(row.qty) || 1));
                    return (
                      <div key={idx} className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Item #{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-800">
                              PKR {Number(row.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                            {!isPosted && (
                              <button tabIndex="-1" onClick={() => handleRemoveRow(idx)} className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded-lg transition-colors" aria-label="Remove item">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                              </button>
                            )}
                          </div>
                        </div>

                        <div>
                          <button
                            type="button"
                            disabled={isPosted}
                            onClick={() => setLovConfig({ isOpen: true, type: 'PRODUCT', rowIndex: idx })}
                            className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-left text-sm font-semibold text-slate-800 disabled:opacity-60"
                          >
                            <span className={`truncate ${rowProd.product_name ? 'text-slate-800' : 'text-slate-400'}`}>
                              {rowProd.product_name || 'Tap to select product...'}
                            </span>
                            <svg className="w-4 h-4 text-slate-400 shrink-0 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                          </button>
                          {rowProd.product_id && (
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
                              <span className="font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                                Avail: {formatStockShort(rowProd)}
                              </span>
                              {row.last_price ? (
                                <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                  Last: {Number(row.last_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                              ) : null}
                              <span className="font-semibold text-slate-500 ml-auto">
                                Net: {Number(netUnit || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Qty</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="0"
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 text-sm text-right font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
                              value={row.qty || ''}
                              onChange={e => handleDetailChange(idx, 'qty', e.target.value)}
                              disabled={isPosted}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Price</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="0.00"
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 text-sm text-right font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
                              value={row.unit_price || ''}
                              onChange={e => handleDetailChange(idx, 'unit_price', e.target.value)}
                              disabled={isPosted}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Disc</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="0"
                              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-red-600 text-sm text-right font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
                              value={row.discount || ''}
                              onChange={e => handleDetailChange(idx, 'discount', e.target.value)}
                              disabled={isPosted}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="bg-white border border-slate-200 rounded-xl p-2.5 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block">BILL AMOUNT</span>
                      <span className="font-bold text-slate-900">PKR {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block">PREV BAL</span>
                      <span className={`font-bold ${prevBalance > 0 ? 'text-amber-800' : prevBalance < 0 ? 'text-emerald-700' : 'text-slate-600'}`}>
                        PKR {prevBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">REC AMOUNT</span>
                      <span className="font-bold text-emerald-700">PKR {receivedAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block">NET DUE</span>
                      <span className={`font-black ${balanceDue > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        PKR {balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-auto flex-1">
                  <table className="w-full min-w-[820px] text-sm text-left border-collapse border border-slate-300">
                    <thead className="text-xs font-bold text-slate-700 bg-slate-100 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="border border-slate-300 px-2 py-1 w-[25%]">Product</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right text-indigo-700">Avail Qty</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Last Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Quantity</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Actual Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Discount</th>
                        <th className="border border-slate-300 px-2 py-1 w-[10%] text-right">Net Unit Price</th>
                        <th className="border border-slate-300 px-2 py-1 w-[15%] text-right">Amount</th>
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
                            <td className="border border-slate-300 px-2 py-1 text-right text-xs font-bold text-indigo-600 bg-indigo-50/30">
                              {rowProd.product_id ? formatStockShort(rowProd) : '-'}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right text-xs font-bold text-emerald-600 bg-emerald-50/30">
                              {row.last_price ? Number(row.last_price).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input id={`grid-qty-${idx}`} type="text" inputMode="decimal" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.qty || ''} onChange={e => handleDetailChange(idx, 'qty', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById(`grid-unit-price-${idx}`)?.focus(); } }} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input id={`grid-unit-price-${idx}`} type="text" inputMode="decimal" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none" value={row.unit_price || ''} onChange={e => handleDetailChange(idx, 'unit_price', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 p-0">
                              <input type="text" inputMode="decimal" className="w-full h-full px-2 py-1 bg-transparent text-slate-800 text-sm text-right focus:outline-none focus:bg-indigo-50 focus:ring-2 focus:ring-indigo-500 z-10 relative disabled:bg-slate-50 disabled:text-slate-500 border-none rounded-none text-red-600" value={row.discount || ''} onChange={e => handleDetailChange(idx, 'discount', e.target.value)} disabled={isPosted} />
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-bold text-indigo-600 bg-indigo-50/30">
                              {Number(((parseFloat(row.unit_price) || 0) - ((parseFloat(row.discount) || 0) / (parseFloat(row.qty) || 1))) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
                        <td colSpan="4" className="border border-slate-300 px-3 py-2 text-right font-bold text-slate-600 text-xs">
                          INVOICE SUMMARY:
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-right text-xs">
                          <span className="text-[10px] text-slate-500 block font-normal">BILL AMOUNT</span>
                          <span className="font-bold text-slate-900">{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-right text-xs">
                          <span className="text-[10px] text-slate-500 block font-normal">PREV BAL</span>
                          <span className={`font-bold ${prevBalance > 0 ? 'text-amber-800' : prevBalance < 0 ? 'text-emerald-700' : 'text-slate-600'}`}>
                            {prevBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-right text-xs">
                          <span className="text-[10px] text-slate-500 block font-normal">REC AMOUNT</span>
                          <span className="font-bold text-emerald-700">{receivedAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </td>
                        <td className={`border border-slate-300 px-2 py-2 text-right font-black text-sm ${balanceDue > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          <span className="text-[10px] text-slate-500 block font-normal">NET DUE</span>
                          {balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
      <LovModal isOpen={lovConfig.isOpen && lovConfig.type === 'PRODUCT'} onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })} title="Select Product" data={products.filter((p) => (Number(p.base_stock_qty) || 0) > 0).map((p) => ({ ...p, ...lovStockFields(p) }))} columns={[{ header: 'Code', field: 'product_code' }, { header: 'Name', field: 'product_name' }, { header: 'Company', field: 'company_name' }, { header: 'Pack', field: 'stock_pack' }, { header: 'Unit Qty', field: 'stock_unit' }]} onSelect={(row) => { const rIdx = lovConfig.rowIndex; handleDetailChange(rIdx, 'product_id', row.product_id); setLovConfig({ isOpen: false, type: null, rowIndex: null }); setTimeout(() => { document.getElementById(`grid-qty-${rIdx}`)?.focus(); }, 50); }} />
      <LovModal
        isOpen={lovConfig.isOpen && lovConfig.type === 'CUSTOMER'}
        onClose={() => setLovConfig({ isOpen: false, type: null, rowIndex: null })}
        title="Select Customer (Khata / Ledger)"
        data={customers.map(c => ({
          ...c,
          outstanding_display: 'PKR ' + Number(c.outstanding_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })
        }))}
        columns={[
          { header: 'Code', field: 'customer_code' },
          { header: 'Name', field: 'customer_name' },
          { header: 'Phone', field: 'phone' },
          { header: 'Outstanding', field: 'outstanding_display' }
        ]}
        onSelect={(row) => {
          setCurrent({ ...current, customer_name: row.customer_name });
          fetchCustomerBalance(row.customer_name, current.sale_id);
          setLovConfig({ isOpen: false, type: null, rowIndex: null });
        }}
      />
    </div>
  );
}

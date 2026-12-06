import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import LovModal from '../components/LovModal';
import html2pdf from 'html2pdf.js';
import { API_BASE } from '../api';

export default function CustomerLedger() {
  const [activeTab, setActiveTab] = useState('statement'); // 'statement' | 'payments' | 'balances'
  
  // Statement filters
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  
  // Data
  const [customers, setCustomers] = useState([]);
  const [ledgerData, setLedgerData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [summarySearch, setSummarySearch] = useState('');
  
  // Payments list data
  const [paymentsList, setPaymentsList] = useState([]);
  const [paymentsSearch, setPaymentsSearch] = useState('');
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lovOpen, setLovOpen] = useState(false);
  
  // Payment Modal (for both Add and Edit)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null); // null if Add, object if Edit
  const [paymentForm, setPaymentForm] = useState({
    customer_name: '',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_mode: 'Cash',
    remarks: ''
  });
  const [savingPayment, setSavingPayment] = useState(false);

  // Delete Confirmation Modal
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    payment: null,
    deleting: false
  });

  useEffect(() => {
    fetchCustomers();
    fetchSummary();
    fetchPayments();
  }, []);

  const fetchCustomers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/customers`);
      if (res.ok) {
        const data = await res.json();
        setCustomers(data);
      }
    } catch (err) {
      console.error('Failed to fetch customers', err);
    }
  };

  const fetchSummary = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/customer-ledger/summary`);
      if (res.ok) {
        const data = await res.json();
        setSummaryData(data);
      }
    } catch (err) {
      console.error('Failed to fetch ledger summary', err);
    }
  };

  const fetchPayments = async () => {
    try {
      setPaymentsLoading(true);
      const res = await fetch(`${API_BASE}/api/customer-ledger/payments`);
      if (res.ok) {
        const data = await res.json();
        setPaymentsList(data);
      }
    } catch (err) {
      console.error('Failed to fetch payments', err);
    } finally {
      setPaymentsLoading(false);
    }
  };

  const fetchLedger = async (custName) => {
    const target = custName || selectedCustomer;
    if (!target) {
      setError('Please select a customer first.');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      let url = `${API_BASE}/api/customer-ledger/detail?customer_name=${encodeURIComponent(target)}`;
      if (fromDate) url += `&fromDate=${fromDate}`;
      if (toDate) url += `&toDate=${toDate}`;

      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch customer ledger');
      setLedgerData(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCustomer = (cust) => {
    setSelectedCustomer(cust.customer_name);
    setLovOpen(false);
    fetchLedger(cust.customer_name);
  };

  // Open modal in Add mode
  const handleOpenAddPayment = (custName = '') => {
    setEditingPayment(null);
    setPaymentForm({
      customer_name: custName || selectedCustomer || '',
      amount: '',
      payment_date: new Date().toISOString().split('T')[0],
      payment_mode: 'Cash',
      remarks: ''
    });
    setPaymentModalOpen(true);
  };

  // Open modal in Edit mode
  const handleOpenEditPayment = (payment) => {
    setEditingPayment(payment);
    
    // Extract mode if remarks has pattern "[Mode]"
    let mode = 'Cash';
    let cleanRemarks = payment.remarks || '';
    const match = cleanRemarks.match(/\[(.*?)\]$/);
    if (match) {
      mode = match[1];
      cleanRemarks = cleanRemarks.replace(/\s*\[.*?\]$/, '').trim();
    }

    // Format date YYYY-MM-DD
    let pDate = new Date().toISOString().split('T')[0];
    if (payment.trans_date) {
      pDate = new Date(payment.trans_date).toISOString().split('T')[0];
    }

    setPaymentForm({
      customer_name: payment.customer_name || selectedCustomer || '',
      amount: String(payment.amount || payment.credit || ''),
      payment_date: pDate,
      payment_mode: mode,
      remarks: cleanRemarks
    });
    setPaymentModalOpen(true);
  };

  // Submit Handler for Add / Edit
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!paymentForm.customer_name || !paymentForm.customer_name.trim()) {
      toast.error('Please select customer');
      return;
    }
    const amt = parseFloat(paymentForm.amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Enter a valid amount greater than 0');
      return;
    }

    try {
      setSavingPayment(true);
      const isEdit = !!editingPayment;
      const url = isEdit 
        ? `${API_BASE}/api/customer-ledger/payment/${editingPayment.ledger_id}`
        : `${API_BASE}/api/customer-ledger/payment`;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save payment');

      toast.success(isEdit ? 'Payment updated successfully!' : 'Payment recorded successfully!');
      setPaymentModalOpen(false);
      setEditingPayment(null);
      
      // Refresh all views
      fetchSummary();
      fetchPayments();
      if (selectedCustomer) fetchLedger(selectedCustomer);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPayment(false);
    }
  };

  // Open Delete confirmation
  const handleOpenDeleteModal = (payment) => {
    setDeleteModal({
      isOpen: true,
      payment,
      deleting: false
    });
  };

  // Execute Delete
  const handleExecuteDelete = async () => {
    const payment = deleteModal.payment;
    if (!payment || !payment.ledger_id) return;

    try {
      setDeleteModal(prev => ({ ...prev, deleting: true }));
      const res = await fetch(`${API_BASE}/api/customer-ledger/payment/${payment.ledger_id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete payment');

      toast.success('Payment receipt deleted successfully');
      setDeleteModal({ isOpen: false, payment: null, deleting: false });
      
      // Refresh all views
      fetchSummary();
      fetchPayments();
      if (selectedCustomer) fetchLedger(selectedCustomer);
    } catch (err) {
      toast.error(err.message);
      setDeleteModal(prev => ({ ...prev, deleting: false }));
    }
  };

  const formatCurrency = (val) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Print PDF Statement
  const handlePrintStatement = () => {
    if (!ledgerData || !ledgerData.transactions) {
      toast.error('No statement data to print');
      return;
    }

    const element = document.createElement('div');
    element.style.padding = '30px';
    element.style.fontFamily = "'Inter', Arial, sans-serif";
    element.style.color = '#1e293b';
    element.style.backgroundColor = '#ffffff';

    const cust = ledgerData.customer || {};
    const txs = ledgerData.transactions || [];
    const openBal = ledgerData.openingBalance || 0;
    const closingBal = ledgerData.periodSummary?.closingBalance ?? openBal;
    const dateRangeStr = fromDate || toDate ? `${fromDate || 'Beginning'} to ${toDate || 'Today'}` : 'All Time';

    element.innerHTML = `
      <div style="border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 20px;">
        <table style="width: 100%;">
          <tr>
            <td>
              <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #0f172a; letter-spacing: -0.5px;">ANSARI BIRDS & POULTRY CARE</h1>
              <p style="margin: 3px 0 0 0; font-size: 11px; color: #64748b;">Customer Account Statement / Ledger</p>
            </td>
            <td style="text-align: right;">
              <p style="margin: 0; font-size: 11px; font-weight: bold; color: #0f172a;">Date: ${new Date().toLocaleDateString()}</p>
              <p style="margin: 2px 0 0 0; font-size: 10px; color: #64748b;">Period: ${dateRangeStr}</p>
            </td>
          </tr>
        </table>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 20px;">
        <table style="width: 100%;">
          <tr>
            <td style="width: 50%; vertical-align: top;">
              <p style="margin: 0 0 3px 0; font-size: 9px; color: #64748b; text-transform: uppercase; font-weight: bold;">Customer Details</p>
              <p style="margin: 0; font-size: 14px; font-weight: bold; color: #0f172a;">${cust.customer_name || selectedCustomer}</p>
              ${cust.customer_code ? '<p style="margin: 2px 0 0 0; font-size: 10px; color: #64748b;">Code: ' + cust.customer_code + '</p>' : ''}
              ${cust.phone ? '<p style="margin: 2px 0 0 0; font-size: 10px; color: #64748b;">Phone: ' + cust.phone + '</p>' : ''}
              ${cust.address ? '<p style="margin: 2px 0 0 0; font-size: 10px; color: #64748b;">Address: ' + cust.address + '</p>' : ''}
            </td>
            <td style="width: 50%; text-align: right; vertical-align: top;">
              <p style="margin: 0 0 3px 0; font-size: 9px; color: #64748b; text-transform: uppercase; font-weight: bold;">Current Outstanding Balance</p>
              <p style="margin: 0; font-size: 20px; font-weight: 900; color: ${closingBal > 0 ? '#b91c1c' : '#047857'};">
                PKR ${formatCurrency(Math.abs(closingBal))} ${closingBal > 0 ? 'Dr (Due)' : closingBal < 0 ? 'Cr (Adv)' : ''}
              </p>
              <p style="margin: 3px 0 0 0; font-size: 10px; color: #64748b;">
                Billed: PKR ${formatCurrency(ledgerData.periodSummary?.totalDebit)} | Paid: PKR ${formatCurrency(ledgerData.periodSummary?.totalCredit)}
              </p>
            </td>
          </tr>
        </table>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; font-size: 10px;">
        <thead>
          <tr style="background-color: #f1f5f9; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1;">
            <th style="padding: 8px 6px; text-align: left; width: 12%;">Date</th>
            <th style="padding: 8px 6px; text-align: left; width: 12%;">Type</th>
            <th style="padding: 8px 6px; text-align: left; width: 14%;">Ref No</th>
            <th style="padding: 8px 6px; text-align: left; width: 26%;">Description</th>
            <th style="padding: 8px 6px; text-align: right; width: 12%; color: #b91c1c;">Debit (PKR)</th>
            <th style="padding: 8px 6px; text-align: right; width: 12%; color: #047857;">Credit (PKR)</th>
            <th style="padding: 8px 6px; text-align: right; width: 12%; color: #0f172a;">Balance (PKR)</th>
          </tr>
        </thead>
        <tbody>
          ${openBal !== 0 ? `
            <tr style="background-color: #f8fafc; font-weight: bold;">
              <td style="padding: 6px; border-bottom: 1px solid #e2e8f0;" colspan="4">Opening Balance</td>
              <td style="padding: 6px; text-align: right; border-bottom: 1px solid #e2e8f0;">${openBal > 0 ? formatCurrency(openBal) : '-'}</td>
              <td style="padding: 6px; text-align: right; border-bottom: 1px solid #e2e8f0;">${openBal < 0 ? formatCurrency(Math.abs(openBal)) : '-'}</td>
              <td style="padding: 6px; text-align: right; border-bottom: 1px solid #e2e8f0; font-weight: bold;">${formatCurrency(openBal)}</td>
            </tr>
          ` : ''}
          ${txs.map((t, idx) => `
            <tr style="border-bottom: 1px solid #f1f5f9; ${idx % 2 === 1 ? 'background-color: #fafafa;' : ''}">
              <td style="padding: 6px;">${new Date(t.trans_date).toLocaleDateString()}</td>
              <td style="padding: 6px; font-weight: bold;">${t.trans_type}</td>
              <td style="padding: 6px; color: #475569;">${t.ref_no || '-'}</td>
              <td style="padding: 6px; color: #64748b;">${t.remarks || '-'}</td>
              <td style="padding: 6px; text-align: right; font-weight: bold; color: ${t.debit > 0 ? '#b91c1c' : '#94a3b8'};">
                ${t.debit > 0 ? formatCurrency(t.debit) : '-'}
              </td>
              <td style="padding: 6px; text-align: right; font-weight: bold; color: ${t.credit > 0 ? '#047857' : '#94a3b8'};">
                ${t.credit > 0 ? formatCurrency(t.credit) : '-'}
              </td>
              <td style="padding: 6px; text-align: right; font-weight: bold; color: #0f172a;">
                ${formatCurrency(t.balance)}
              </td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="background-color: #f8fafc; border-top: 2px solid #cbd5e1; font-weight: bold;">
            <td style="padding: 8px 6px;" colspan="4">PERIOD TOTALS</td>
            <td style="padding: 8px 6px; text-align: right; color: #b91c1c;">PKR ${formatCurrency(ledgerData.periodSummary?.totalDebit)}</td>
            <td style="padding: 8px 6px; text-align: right; color: #047857;">PKR ${formatCurrency(ledgerData.periodSummary?.totalCredit)}</td>
            <td style="padding: 8px 6px; text-align: right; color: #0f172a;">PKR ${formatCurrency(closingBal)}</td>
          </tr>
        </tfoot>
      </table>

      <div style="margin-top: 40px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 15px;">
        <div>Prepared by: DBI System</div>
        <div>Customer Signature / Acceptance: _____________________</div>
      </div>
    `;

    const opt = {
      margin: [0.3, 0.3, 0.3, 0.3],
      filename: `Statement_${(cust.customer_name || selectedCustomer).replace(/\s+/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(element).save();
  };

  // Filtered customer balance rows
  const filteredBalances = (summaryData?.customers || []).filter(c => {
    if (!summarySearch) return true;
    const q = summarySearch.toLowerCase();
    return (
      (c.customer_name && c.customer_name.toLowerCase().includes(q)) ||
      (c.customer_code && c.customer_code.toLowerCase().includes(q)) ||
      (c.phone && c.phone.includes(q))
    );
  });

  // Filtered payments list
  const filteredPayments = paymentsList.filter(p => {
    if (!paymentsSearch) return true;
    const q = paymentsSearch.toLowerCase();
    return (
      (p.customer_name && p.customer_name.toLowerCase().includes(q)) ||
      (p.ref_no && p.ref_no.toLowerCase().includes(q)) ||
      (p.remarks && p.remarks.toLowerCase().includes(q))
    );
  });

  const totalPaymentsAmount = paymentsList.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

  return (
    <div className="flex flex-col min-h-full lg:h-full bg-slate-50/50 p-1 sm:p-2 overflow-y-auto lg:overflow-hidden">
      {/* Navbar Portal */}
      {document.getElementById('navbar-portal-target') && createPortal(
        <>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-bold text-slate-800">
              Customer Ledger
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <button
              onClick={() => handleOpenAddPayment(selectedCustomer)}
              className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm shadow-emerald-200 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
              Receive Payment
            </button>

            {activeTab === 'statement' && ledgerData && (
              <button
                onClick={handlePrintStatement}
                className="flex items-center px-3 py-1.5 bg-blue-600 border border-blue-700 rounded-lg text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                Print Statement
              </button>
            )}
          </div>
        </>,
        document.getElementById('navbar-portal-target')
      )}

      {/* Main Container */}
      <div className="flex-1 flex flex-col gap-3 lg:overflow-hidden">
        
        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex space-x-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('statement')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'statement'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Statement
            </button>
            <button
              onClick={() => {
                setActiveTab('payments');
                fetchPayments();
              }}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'payments'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Payment Receipts</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                activeTab === 'payments' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {paymentsList.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('balances')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'balances'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>All Balances</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                activeTab === 'balances' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-200 text-slate-600'
              }`}>
                {summaryData?.customers?.length || 0}
              </span>
            </button>
          </div>

          <div className="flex items-center space-x-3 text-xs font-semibold text-slate-500">
            <span>Market Receivable:</span>
            <span className="font-black text-rose-600 text-sm bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
              PKR {formatCurrency(summaryData?.totalReceivable || 0)}
            </span>
          </div>
        </div>

        {/* Tab 1: Single Customer Statement */}
        {activeTab === 'statement' && (
          <div className="flex-1 flex flex-col gap-3 overflow-hidden">
            {/* Filter Bar */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 shrink-0">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Customer</label>
                  <div className="flex shadow-sm rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
                    <input
                      type="text"
                      className="w-full px-3 py-1.5 bg-transparent text-slate-800 font-semibold text-xs focus:outline-none rounded-l-lg cursor-pointer"
                      value={selectedCustomer}
                      readOnly
                      placeholder="Click find button..."
                      onClick={() => setLovOpen(true)}
                    />
                    <button
                      tabIndex="-1"
                      onClick={() => setLovOpen(true)}
                      className="px-3 border-l border-slate-300 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-r-lg cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={e => setFromDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={e => setToDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                  <button
                    onClick={() => fetchLedger()}
                    className="flex-1 py-1.5 bg-indigo-600 border border-indigo-700 rounded-lg text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200 cursor-pointer"
                  >
                    Load Statement
                  </button>
                  {selectedCustomer && (
                    <button
                      onClick={() => handleOpenAddPayment(selectedCustomer)}
                      className="px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                      title="Receive Payment from this customer"
                    >
                      + Payment
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Summary & Statement Details */}
            {ledgerData && (
              <div className="flex-1 flex flex-col gap-3 overflow-hidden">
                {/* KPI Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 shrink-0">
                  <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Customer Profile</p>
                    <p className="text-sm font-black text-slate-800 truncate" title={ledgerData.customer?.customer_name}>{ledgerData.customer?.customer_name}</p>
                    <p className="text-[11px] text-slate-500 font-semibold mt-0.5">{ledgerData.customer?.phone || 'No phone'}</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Total Billed (Dr)</p>
                    <p className="text-base font-black text-rose-600">PKR {formatCurrency(ledgerData.lifetimeSummary?.totalDebit)}</p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">Period: PKR {formatCurrency(ledgerData.periodSummary?.totalDebit)}</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Total Paid / Ret (Cr)</p>
                    <p className="text-base font-black text-emerald-600">PKR {formatCurrency(ledgerData.lifetimeSummary?.totalCredit)}</p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">Period: PKR {formatCurrency(ledgerData.periodSummary?.totalCredit)}</p>
                  </div>

                  <div className={`rounded-2xl border p-3.5 shadow-sm ${
                    (ledgerData.lifetimeSummary?.outstandingBalance || 0) > 0
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-emerald-50/70 border-emerald-200'
                  }`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5 opacity-80">Outstanding Balance</p>
                    <p className={`text-base font-black tracking-tight ${
                      (ledgerData.lifetimeSummary?.outstandingBalance || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}>
                      PKR {formatCurrency(ledgerData.lifetimeSummary?.outstandingBalance || 0)}
                    </p>
                    <p className="text-[10px] font-bold uppercase mt-0.5 opacity-80">
                      {(ledgerData.lifetimeSummary?.outstandingBalance || 0) > 0 ? 'Receivable (Due)' : 'Settled / No Dues'}
                    </p>
                  </div>
                </div>

                {/* Ledger Transactions Table */}
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                      <h3 className="font-bold text-slate-800 text-sm">Ledger Entries</h3>
                      <span className="text-xs bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full">
                        {ledgerData.transactions?.length || 0} Records
                      </span>
                    </div>

                    {ledgerData.openingBalance !== 0 && (
                      <span className="text-xs font-bold text-slate-600">
                        Opening Balance: PKR {formatCurrency(ledgerData.openingBalance)}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 overflow-auto p-2">
                    <table className="w-full min-w-[720px] text-xs text-left border-collapse border border-slate-200">
                      <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-xs">
                        <tr>
                          <th className="border border-slate-200 px-3 py-2 w-[10%]">Date</th>
                          <th className="border border-slate-200 px-3 py-2 w-[9%] text-center">Type</th>
                          <th className="border border-slate-200 px-3 py-2 w-[11%]">Doc / Ref No</th>
                          <th className="border border-slate-200 px-3 py-2 w-[24%]">Description</th>
                          <th className="border border-slate-200 px-3 py-2 w-[12%] text-right text-rose-600">Debit (Billed)</th>
                          <th className="border border-slate-200 px-3 py-2 w-[12%] text-right text-emerald-600">Credit (Paid)</th>
                          <th className="border border-slate-200 px-3 py-2 w-[12%] text-right text-slate-900">Balance</th>
                          <th className="border border-slate-200 px-3 py-2 w-[10%] text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledgerData.transactions?.length === 0 ? (
                          <tr>
                            <td colSpan="8" className="text-center py-8 text-slate-400 font-semibold">
                              No ledger transactions found for this customer.
                            </td>
                          </tr>
                        ) : (
                          ledgerData.transactions.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                              <td className="border border-slate-200 px-3 py-2 font-medium text-slate-600">
                                {new Date(row.trans_date).toLocaleDateString()}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-center">
                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                  row.trans_type === 'SALE'
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                    : row.trans_type === 'PAYMENT'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                    : 'bg-amber-50 text-amber-700 border border-amber-100'
                                }`}>
                                  {row.trans_type}
                                </span>
                              </td>
                              <td className="border border-slate-200 px-3 py-2 font-bold text-slate-700">
                                {row.ref_no || '-'}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-slate-600 truncate max-w-[200px]" title={row.remarks}>
                                {row.remarks || '-'}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-right font-black text-rose-600">
                                {row.debit > 0 ? formatCurrency(row.debit) : '-'}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-right font-black text-emerald-600">
                                {row.credit > 0 ? formatCurrency(row.credit) : '-'}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-right font-black text-slate-800 bg-slate-50/50">
                                {formatCurrency(row.balance)}
                              </td>
                              <td className="border border-slate-200 px-3 py-2 text-center">
                                {row.trans_type === 'PAYMENT' ? (
                                  <div className="flex items-center justify-center space-x-1.5">
                                    <button
                                      onClick={() => handleOpenEditPayment(row)}
                                      className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded transition-colors"
                                      title="Edit Payment"
                                    >
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </button>
                                    <button
                                      onClick={() => handleOpenDeleteModal(row)}
                                      className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded transition-colors"
                                      title="Delete Payment"
                                    >
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-300 font-bold">-</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="bg-slate-100 font-bold sticky bottom-0 z-10 shadow-sm">
                        <tr>
                          <td colSpan="4" className="border border-slate-300 px-3 py-2 text-right text-slate-600">
                            PERIOD TOTALS:
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-black text-rose-600">
                            PKR {formatCurrency(ledgerData.periodSummary?.totalDebit)}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-black text-emerald-600">
                            PKR {formatCurrency(ledgerData.periodSummary?.totalCredit)}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-black text-slate-900 bg-indigo-50/50">
                            PKR {formatCurrency(ledgerData.periodSummary?.closingBalance)}
                          </td>
                          <td className="border border-slate-300 px-3 py-2"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Payment Receipts History (Search, Edit, Delete all payments) */}
        {activeTab === 'payments' && (
          <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <div className="flex items-center space-x-3">
                <h3 className="font-extrabold text-slate-800 text-sm">Payment Receipts & Vouchers</h3>
                <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-100">
                  {filteredPayments.length} Receipts
                </span>
                <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-full">
                  Total Collected: PKR {formatCurrency(totalPaymentsAmount)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search receipt, customer, remarks..."
                    value={paymentsSearch}
                    onChange={e => setPaymentsSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 bg-white text-xs font-semibold text-slate-700 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none w-64 shadow-xs"
                  />
                  <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>

                <button
                  onClick={() => handleOpenAddPayment()}
                  className="px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-xl text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm shadow-emerald-200 cursor-pointer flex items-center"
                >
                  <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                  New Payment
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-2">
              <table className="w-full min-w-[720px] text-xs text-left border-collapse border border-slate-200">
                <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-xs">
                  <tr>
                    <th className="border border-slate-200 px-3 py-2 w-[5%] text-center">#</th>
                    <th className="border border-slate-200 px-3 py-2 w-[11%]">Date</th>
                    <th className="border border-slate-200 px-3 py-2 w-[12%]">Receipt / Doc No</th>
                    <th className="border border-slate-200 px-3 py-2 w-[22%]">Customer Name</th>
                    <th className="border border-slate-200 px-3 py-2 w-[14%] text-right text-emerald-600">Amount (PKR)</th>
                    <th className="border border-slate-200 px-3 py-2 w-[24%]">Remarks / Mode</th>
                    <th className="border border-slate-200 px-3 py-2 w-[12%] text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentsLoading ? (
                    <tr>
                      <td colSpan="7" className="text-center py-8 text-slate-400 font-semibold">
                        Loading payment receipts...
                      </td>
                    </tr>
                  ) : filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-8 text-slate-400 font-semibold">
                        No payment receipts found.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p, i) => (
                      <tr key={i} className="hover:bg-slate-50 transition-colors">
                        <td className="border border-slate-200 px-3 py-2.5 text-center font-bold text-slate-400">
                          {i + 1}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-medium text-slate-600">
                          {new Date(p.trans_date).toLocaleDateString()}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-700">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px] font-mono border border-slate-200">
                            {p.ref_no || '-'}
                          </span>
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-800">
                          {p.customer_name}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-black text-emerald-600">
                          PKR {formatCurrency(p.amount)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-slate-600 truncate max-w-[200px]" title={p.remarks}>
                          {p.remarks || '-'}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-center space-x-2">
                          <button
                            onClick={() => handleOpenEditPayment(p)}
                            className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg font-bold text-[10px] transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="Edit this payment"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                            Edit
                          </button>
                          <button
                            onClick={() => handleOpenDeleteModal(p)}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-bold text-[10px] transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="Delete this payment"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: All Customers Balances */}
        {activeTab === 'balances' && (
          <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <div className="flex items-center space-x-3">
                <h3 className="font-extrabold text-slate-800 text-sm">Customer Outstanding Balances</h3>
                <span className="text-xs bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full">
                  {filteredBalances.length} Customers
                </span>
              </div>

              <div className="relative">
                <input
                  type="text"
                  placeholder="Search customer, code, or phone..."
                  value={summarySearch}
                  onChange={e => setSummarySearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-white text-xs font-semibold text-slate-700 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all outline-none w-64 shadow-xs"
                />
                <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-2">
              <table className="w-full min-w-[720px] text-xs text-left border-collapse border border-slate-200">
                <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-xs">
                  <tr>
                    <th className="border border-slate-200 px-3 py-2 w-[5%] text-center">#</th>
                    <th className="border border-slate-200 px-3 py-2 w-[25%]">Customer Name</th>
                    <th className="border border-slate-200 px-3 py-2 w-[12%]">Phone</th>
                    <th className="border border-slate-200 px-3 py-2 w-[14%] text-right text-rose-600">Total Billed (Dr)</th>
                    <th className="border border-slate-200 px-3 py-2 w-[14%] text-right text-emerald-600">Total Paid (Cr)</th>
                    <th className="border border-slate-200 px-3 py-2 w-[18%] text-right">Outstanding Balance</th>
                    <th className="border border-slate-200 px-3 py-2 w-[12%] text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBalances.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-8 text-slate-400 font-semibold">
                        No customer balances found.
                      </td>
                    </tr>
                  ) : (
                    filteredBalances.map((cust, i) => (
                      <tr key={i} className="hover:bg-slate-50 transition-colors">
                        <td className="border border-slate-200 px-3 py-2.5 text-center font-bold text-slate-400">
                          {i + 1}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-800">
                          <div>{cust.customer_name}</div>
                          {cust.customer_code && <span className="text-[10px] text-slate-400">Code: {cust.customer_code}</span>}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-semibold text-slate-600">
                          {cust.phone || '-'}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-black text-rose-600">
                          PKR {formatCurrency(cust.total_debit)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-black text-emerald-600">
                          PKR {formatCurrency(cust.total_credit)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-right font-black">
                          <span className={`inline-block px-2 py-0.5 rounded text-xs ${
                            cust.outstanding_balance > 0
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : cust.outstanding_balance < 0
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}>
                            PKR {formatCurrency(cust.outstanding_balance)}
                          </span>
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 text-center space-x-1">
                          <button
                            onClick={() => {
                              setSelectedCustomer(cust.customer_name);
                              setActiveTab('statement');
                              fetchLedger(cust.customer_name);
                            }}
                            className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded font-bold text-[10px] transition-colors cursor-pointer"
                          >
                            Statement
                          </button>
                          <button
                            onClick={() => handleOpenAddPayment(cust.customer_name)}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-bold text-[10px] transition-colors cursor-pointer"
                          >
                            Pay
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* LOV Modal for Customer selection */}
      <LovModal
        isOpen={lovOpen}
        onClose={() => setLovOpen(false)}
        title="Select Customer for Ledger"
        data={customers}
        columns={[
          { header: 'Code', field: 'customer_code' },
          { header: 'Name', field: 'customer_name' },
          { header: 'Phone', field: 'phone' }
        ]}
        onSelect={handleSelectCustomer}
      />

      {/* Receive / Edit Payment Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className={`p-4 border-b border-slate-100 flex items-center justify-between ${
              editingPayment ? 'bg-indigo-50/70' : 'bg-emerald-50/50'
            }`}>
              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                  editingPayment ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {editingPayment ? '✎' : 'Rs'}
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-base">
                    {editingPayment ? 'Edit Payment Receipt' : 'Receive Payment'}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-semibold">
                    {editingPayment ? `Voucher: ${editingPayment.ref_no || '-'}` : 'Credit amount to customer account'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setPaymentModalOpen(false);
                  setEditingPayment(null);
                }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-5 space-y-4">
              {editingPayment?.ref_id && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 font-medium">
                  <strong>Notice:</strong> This receipt is linked to Sale Invoice <strong>{editingPayment.ref_no}</strong>. Updating it will also update the received amount on that sale invoice.
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Customer Name</label>
                <input
                  type="text"
                  list="customer-suggestions"
                  placeholder="Select or enter customer name"
                  value={paymentForm.customer_name}
                  onChange={e => setPaymentForm({ ...paymentForm, customer_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                  required
                />
                <datalist id="customer-suggestions">
                  {customers.map((c, i) => (
                    <option key={i} value={c.customer_name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount (PKR)</label>
                  <input
                    type="number"
                    step="any"
                    min="1"
                    placeholder="0.00"
                    value={paymentForm.amount}
                    onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-black text-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={e => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none cursor-pointer"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={paymentForm.payment_mode}
                  onChange={e => setPaymentForm({ ...paymentForm, payment_mode: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none cursor-pointer"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer / Online</option>
                  <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks / Note</label>
                <input
                  type="text"
                  placeholder="e.g. Cleared bill or advance payment"
                  value={paymentForm.remarks}
                  onChange={e => setPaymentForm({ ...paymentForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModalOpen(false);
                    setEditingPayment(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className={`px-5 py-2 border rounded-xl text-xs font-bold text-white transition-colors shadow-sm cursor-pointer disabled:opacity-50 ${
                    editingPayment
                      ? 'bg-indigo-600 border-indigo-700 hover:bg-indigo-700 shadow-indigo-200'
                      : 'bg-emerald-600 border-emerald-700 hover:bg-emerald-700 shadow-emerald-200'
                  }`}
                >
                  {savingPayment 
                    ? 'Saving...' 
                    : editingPayment 
                    ? 'Update Payment' 
                    : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>
            
            <h3 className="text-center font-extrabold text-slate-800 text-base mb-1">
              Delete Payment Receipt?
            </h3>
            
            <p className="text-center text-xs text-slate-500 mb-4">
              Are you sure you want to delete payment receipt{' '}
              <strong className="text-slate-700 font-bold">
                {deleteModal.payment?.ref_no || deleteModal.payment?.ledger_id}
              </strong>{' '}
              of{' '}
              <strong className="text-rose-600 font-black">
                PKR {formatCurrency(deleteModal.payment?.amount || deleteModal.payment?.credit)}
              </strong>{' '}
              for{' '}
              <strong className="text-slate-800">
                {deleteModal.payment?.customer_name || selectedCustomer}
              </strong>?
            </p>

            {deleteModal.payment?.ref_id && (
              <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg text-[10px] text-amber-800 font-medium text-center">
                This will also reset the received amount to 0 on Sale Invoice {deleteModal.payment?.ref_no}.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, payment: null, deleting: false })}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteModal.deleting}
                onClick={handleExecuteDelete}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition-colors shadow-sm shadow-rose-200 cursor-pointer disabled:opacity-50"
              >
                {deleteModal.deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

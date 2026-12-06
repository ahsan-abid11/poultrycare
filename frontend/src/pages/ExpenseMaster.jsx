import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { API_BASE } from '../api';
import { downloadExcelWorkbook } from '../utils/exportExcel';

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CATEGORIES = [
  'Shop Rent',
  'Electricity / Utilities',
  'Staff Salary / Wages',
  'Transportation / Delivery',
  'Packaging / Bags',
  'Tea & Refreshment',
  'Repair & Maintenance',
  'Office Stationery',
  'Marketing / Advertisement',
  'Miscellaneous / Other',
];

export default function ExpenseMaster() {
  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];

  const [expenses, setExpenses] = useState([]);
  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState({ total_count: 0, total_amount: 0 });

  // Form State
  const [current, setCurrent] = useState({
    expense_id: null,
    expense_no: '',
    expense_date: today,
    category: 'Shop Rent',
    description: '',
    amount: '',
    payment_mode: 'CASH',
    paid_to: '',
    remarks: '',
  });

  const amountRef = useRef(null);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);

      const res = await fetch(`${API_BASE}/api/expenses?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch expenses');

      setExpenses(json.expenses || []);
      setSummary(json.summary || { total_count: 0, total_amount: 0 });
    } catch (err) {
      toast.error(err.message || 'Error loading expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [fromDate, toDate, categoryFilter]);

  const handleClear = () => {
    setCurrent({
      expense_id: null,
      expense_no: '',
      expense_date: today,
      category: 'Shop Rent',
      description: '',
      amount: '',
      payment_mode: 'CASH',
      paid_to: '',
      remarks: '',
    });
    if (amountRef.current) amountRef.current.focus();
  };

  const handleSelectRow = (exp) => {
    setCurrent({
      expense_id: exp.expense_id,
      expense_no: exp.expense_no,
      expense_date: exp.expense_date ? new Date(exp.expense_date).toISOString().split('T')[0] : today,
      category: exp.category || 'Shop Rent',
      description: exp.description || '',
      amount: String(exp.amount || ''),
      payment_mode: exp.payment_mode || 'CASH',
      paid_to: exp.paid_to || '',
      remarks: exp.remarks || '',
    });
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();

    const amt = parseFloat(current.amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid expense amount greater than 0');
      if (amountRef.current) amountRef.current.focus();
      return;
    }
    if (!current.category) {
      toast.error('Please select an expense category');
      return;
    }

    try {
      setSaving(true);
      const isNew = !current.expense_id;
      const url = isNew ? `${API_BASE}/api/expenses` : `${API_BASE}/api/expenses/${current.expense_id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save expense');

      toast.success(isNew ? `Expense saved (${json.expense_no})` : 'Expense updated successfully!');
      handleClear();
      fetchExpenses();
    } catch (err) {
      toast.error(err.message || 'Error saving expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!current.expense_id) return;
    if (!window.confirm(`Are you sure you want to delete expense ${current.expense_no}?`)) return;

    try {
      setSaving(true);
      const res = await fetch(`${API_BASE}/api/expenses/${current.expense_id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete expense');

      toast.success('Expense deleted successfully!');
      handleClear();
      fetchExpenses();
    } catch (err) {
      toast.error(err.message || 'Error deleting expense');
    } finally {
      setSaving(false);
    }
  };

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter(
      (e) =>
        (e.expense_no || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.description || '').toLowerCase().includes(q) ||
        (e.paid_to || '').toLowerCase().includes(q) ||
        (e.payment_mode || '').toLowerCase().includes(q)
    );
  }, [expenses, search]);

  const filteredTotal = useMemo(() => {
    return filteredExpenses.reduce((acc, e) => acc + parseFloat(e.amount || 0), 0);
  }, [filteredExpenses]);

  const handleExportExcel = () => {
    const rows = filteredExpenses.map((e, idx) => ({
      'SR #': idx + 1,
      'EXPENSE NO': e.expense_no,
      'DATE': e.expense_date ? new Date(e.expense_date).toLocaleDateString('en-GB') : '',
      'CATEGORY': e.category,
      'DESCRIPTION': e.description || '',
      'PAID TO': e.paid_to || '',
      'PAYMENT MODE': e.payment_mode,
      'AMOUNT': parseFloat(e.amount || 0),
      'REMARKS': e.remarks || '',
    }));

    downloadExcelWorkbook(
      [
        {
          name: 'Expenses',
          rows: [
            { Period: `${fromDate} to ${toDate}`, TotalExpenses: filteredTotal },
            {},
            ...rows,
          ],
        },
      ],
      `Expenses_${fromDate}_${toDate}.xlsx`
    );
    toast.success('Expense report exported!');
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-6 overflow-hidden">
      {/* Top Navbar Portal Action Buttons */}
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <>
            <span className="text-sm font-bold text-slate-800">Expense Management</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={filteredExpenses.length === 0}
                className="flex items-center px-3 py-1.5 bg-emerald-600 border border-emerald-700 rounded-lg text-xs font-bold text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50 transition-colors"
              >
                Export Excel
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
              >
                New / Clear
              </button>
            </div>
          </>,
          document.getElementById('navbar-portal-target')
        )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 shrink-0">
        <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-800 rounded-2xl p-4 text-white shadow-sm border border-indigo-500/30">
          <p className="text-[11px] font-black uppercase tracking-wider text-indigo-200 mb-1">
            Total Expense Vouchers
          </p>
          <p className="text-2xl font-black">{filteredExpenses.length}</p>
        </div>

        <div className="bg-gradient-to-br from-rose-500 via-rose-600 to-red-600 rounded-2xl p-4 text-white shadow-sm border border-rose-400/40">
          <p className="text-[11px] font-black uppercase tracking-wider text-rose-100 mb-1">
            Total Expense Amount
          </p>
          <p className="text-2xl font-black">Rs. {formatMoney(filteredTotal)}</p>
        </div>

        <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 rounded-2xl p-4 text-white shadow-sm border border-amber-400/40">
          <p className="text-[11px] font-black uppercase tracking-wider text-amber-100 mb-1">
            Average Expense / Entry
          </p>
          <p className="text-2xl font-black">
            Rs. {formatMoney(filteredExpenses.length ? filteredTotal / filteredExpenses.length : 0)}
          </p>
        </div>
      </div>

      {/* Main Content: Split Grid (Left: Form, Right: Table) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-0 overflow-hidden">
        {/* Left Column: Expense Entry Form */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div>
              <h2 className="font-extrabold text-sm text-slate-800">
                {current.expense_id ? `Edit Expense: ${current.expense_no}` : 'Record New Expense'}
              </h2>
              <p className="text-[11px] text-slate-500">Fill in the expense details below</p>
            </div>
            {current.expense_id && (
              <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2.5 py-0.5 rounded-full border border-indigo-200">
                Editing
              </span>
            )}
          </div>

          <form onSubmit={handleSave} className="p-5 flex-1 overflow-y-auto space-y-3.5 text-xs">
            {/* Expense Date & Number */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  value={current.expense_date}
                  onChange={(e) => setCurrent({ ...current, expense_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Expense No</label>
                <input
                  type="text"
                  value={current.expense_no || 'AUTO-GENERATED'}
                  readOnly
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-100 rounded-lg text-slate-500 font-mono font-bold"
                />
              </div>
            </div>

            {/* Category Dropdown */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Expense Category *</label>
              <select
                value={current.category}
                onChange={(e) => setCurrent({ ...current, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                required
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Amount */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Amount (PKR) * <span className="text-slate-400 font-normal">(Text or numbers)</span>
              </label>
              <input
                ref={amountRef}
                type="text"
                inputMode="decimal"
                placeholder="e.g. 2500"
                value={current.amount}
                onChange={(e) => setCurrent({ ...current, amount: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-black text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                required
              />
            </div>

            {/* Payment Mode & Paid To */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={current.payment_mode}
                  onChange={(e) => setCurrent({ ...current, payment_mode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="EASYPAISA / JAZZCASH">Easypaisa / JazzCash</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Paid To / Recipient</label>
                <input
                  type="text"
                  placeholder="e.g. Landlord, Electrician"
                  value={current.paid_to}
                  onChange={(e) => setCurrent({ ...current, paid_to: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Description / Title</label>
              <input
                type="text"
                placeholder="Brief description of the expense"
                value={current.description}
                onChange={(e) => setCurrent({ ...current, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            {/* Remarks */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Remarks / Notes</label>
              <textarea
                rows={2}
                placeholder="Additional notes or bill receipt number..."
                value={current.remarks}
                onChange={(e) => setCurrent({ ...current, remarks: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm shadow-indigo-200 transition-colors disabled:opacity-50 text-xs"
              >
                {saving ? 'Saving...' : current.expense_id ? 'Update Expense' : 'Save Expense'}
              </button>

              {current.expense_id && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 rounded-lg transition-colors text-xs"
                >
                  Delete
                </button>
              )}

              <button
                type="button"
                onClick={handleClear}
                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg transition-colors text-xs"
              >
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Expenses Table & Filters */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          {/* Table Filters Bar */}
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-end gap-3 bg-white">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="block mt-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div className="min-w-[160px]">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Category</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="block mt-1 w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="ALL">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Search</label>
              <input
                type="text"
                placeholder="Search expense, recipient, description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block mt-1 w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Table Container */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[11px] border-b border-slate-200">
                  <th className="px-3 py-2.5 text-center w-12 border-r border-slate-200">#</th>
                  <th className="px-3 py-2.5 text-left border-r border-slate-200">VOUCHER #</th>
                  <th className="px-3 py-2.5 text-center border-r border-slate-200">DATE</th>
                  <th className="px-3 py-2.5 text-left border-r border-slate-200">CATEGORY</th>
                  <th className="px-3 py-2.5 text-left border-r border-slate-200">DESCRIPTION</th>
                  <th className="px-3 py-2.5 text-left border-r border-slate-200">PAID TO</th>
                  <th className="px-3 py-2.5 text-center border-r border-slate-200">MODE</th>
                  <th className="px-3 py-2.5 text-right border-r border-slate-200">AMOUNT (PKR)</th>
                  <th className="px-3 py-2.5 text-center w-16">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-400 font-medium">
                      Loading expenses...
                    </td>
                  </tr>
                ) : filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-400 font-medium">
                      No expenses recorded for this period.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp, idx) => {
                    const isSelected = current.expense_id === exp.expense_id;
                    return (
                      <tr
                        key={exp.expense_id}
                        onClick={() => handleSelectRow(exp)}
                        className={`cursor-pointer border-b transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/80 border-indigo-200'
                            : 'hover:bg-slate-50 border-slate-100'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center text-slate-400 font-mono border-r border-slate-100">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-indigo-700 border-r border-slate-100">
                          {exp.expense_no}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600 border-r border-slate-100 whitespace-nowrap">
                          {exp.expense_date
                            ? new Date(exp.expense_date).toLocaleDateString('en-GB')
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-800 border-r border-slate-100">
                          <span className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px]">
                            {exp.category}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 border-r border-slate-100 max-w-[200px] truncate" title={exp.description}>
                          {exp.description || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 border-r border-slate-100">
                          {exp.paid_to || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center border-r border-slate-100">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                            {exp.payment_mode}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-black text-rose-600 border-r border-slate-100 text-sm">
                          {formatMoney(exp.amount)}
                        </td>
                        <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleSelectRow(exp)}
                            className="text-indigo-600 hover:text-indigo-800 font-bold px-2 py-0.5 rounded hover:bg-indigo-50"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {/* Grand Total Footer */}
              {filteredExpenses.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-800">
                    <td colSpan={7} className="px-3 py-2.5 text-right uppercase tracking-wider">
                      Total Expenses:
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-rose-600 text-sm font-black">
                      Rs. {formatMoney(filteredTotal)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

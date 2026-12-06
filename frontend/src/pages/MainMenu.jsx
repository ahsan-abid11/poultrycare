import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { getAuth } from '../auth';

const menuSections = [
  {
    title: 'Quick Actions',
    items: [
      {
        to: '/transactions/sale',
        title: 'New Sale',
        desc: 'Create sale invoice',
        color: 'bg-indigo-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        ),
      },
      {
        to: '/transactions/grn',
        title: 'GRN / Purchase',
        desc: 'Receive stock',
        color: 'bg-teal-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        ),
      },
      {
        to: '/reports/dashboard',
        title: 'Sales Dashboard',
        desc: 'View sales summary',
        color: 'bg-violet-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        ),
      },
    ],
  },
  {
    title: 'Master',
    items: [
      {
        to: '/master/company',
        title: 'Company',
        desc: 'Company master',
        color: 'bg-sky-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        ),
      },
      {
        to: '/master/product',
        title: 'Product',
        desc: 'Product master',
        color: 'bg-blue-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        to: '/master/customer',
        title: 'Customer',
        desc: 'Customer master',
        color: 'bg-cyan-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        to: '/master/unit',
        title: 'Unit',
        desc: 'Unit master',
        color: 'bg-slate-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        ),
      },
    ],
  },
  {
    title: 'Transactions',
    items: [
      {
        to: '/transactions/sale',
        title: 'Sale',
        desc: 'Sale invoices',
        color: 'bg-indigo-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
          </svg>
        ),
      },
      {
        to: '/transactions/sale-return',
        title: 'Sale Return',
        desc: 'Return entries',
        color: 'bg-rose-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
        ),
      },
      {
        to: '/transactions/repack',
        title: 'Loose / Repack',
        desc: 'Repack stock',
        color: 'bg-amber-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        ),
      },
      {
        to: '/transactions/expense',
        title: 'Daily Expenses',
        desc: 'Record & view expenses',
        color: 'bg-fuchsia-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        ),
      },
    ],
  },
  {
    title: 'Reports',
    items: [
      {
        to: '/reports/stock',
        title: 'Stock Report',
        desc: 'Current stock',
        color: 'bg-emerald-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
      },
      {
        to: '/reports/ledger',
        title: 'Stock Ledger',
        desc: 'Stock movements',
        color: 'bg-lime-700',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        ),
      },
      {
        to: '/reports/customer-ledger',
        title: 'Customer Ledger',
        desc: 'Customer statement & balance',
        color: 'bg-indigo-700',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        ),
      },
      {
        to: '/reports/sales-by-customer',
        title: 'Customer-wise Sales',
        desc: 'Sales by customer',
        color: 'bg-violet-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        to: '/reports/sales-by-product',
        title: 'Product-wise Sales',
        desc: 'Sales by product',
        color: 'bg-teal-600',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        to: '/reports/sales-by-delivery',
        title: 'Sales by Delivery',
        desc: 'Bykea, Leopards, Own delivery',
        color: 'bg-amber-700',
        icon: (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
          </svg>
        ),
      },
    ],
  },
];

function MenuTile({ to, title, desc, color, icon }) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md hover:-translate-y-0.5"
    >
      <div className={`${color} text-white rounded-lg p-2.5 shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">
          {title}
        </div>
        <div className="text-xs text-slate-500 mt-0.5">{desc}</div>
      </div>
    </Link>
  );
}

export default function MainMenu() {
  const auth = getAuth();
  const name = auth?.user?.name || auth?.user?.username || 'Admin';
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="h-full overflow-auto p-4 md:p-6">
      {document.getElementById('navbar-portal-target') &&
        createPortal(
          <div className="flex items-center space-x-3">
            <h2 className="text-lg font-bold text-slate-800">Main Menu</h2>
          </div>,
          document.getElementById('navbar-portal-target')
        )}

      <div className="max-w-6xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-5 md:px-6 md:py-6 mb-6 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
          <img src="/logo.png" alt="Ansari" className="w-16 h-16 object-contain shrink-0" />
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-indigo-700 tracking-tight">
              ANSARI BIRDS &amp; POULTRY CARE
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Welcome, <span className="font-semibold text-slate-700">{name}</span> · {today}
            </p>
          </div>
        </div>

        <div className="space-y-7">
          {menuSections.map((section) => (
            <section key={section.title}>
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-0.5">
                {section.title}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {section.items.map((item) => (
                  <MenuTile key={`${section.title}-${item.to}-${item.title}`} {...item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';

export default function MasterTabs() {
  const location = useLocation();
  
  // If we're exactly at /master, redirect to the first tab
  if (location.pathname === '/master' || location.pathname === '/master/') {
    return <Navigate to="/master/company" replace />;
  }

  const TabLink = ({ to, children }) => (
    <NavLink 
      to={to}
      className={({ isActive }) => 
        `px-6 py-2.5 text-sm font-bold transition-colors border-b-2 whitespace-nowrap ${
          isActive 
            ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50' 
            : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
        }`
      }
    >
      {children}
    </NavLink>
  );

  return (
    <div className="flex flex-col h-full bg-slate-50/30">
      {/* Tabs Header */}
      <div className="bg-white border-b border-slate-200 shrink-0 shadow-sm flex overflow-x-auto hide-scrollbar">
        <TabLink to="/master/company">Company</TabLink>
        <TabLink to="/master/unit">Unit</TabLink>
        <TabLink to="/master/product">Product</TabLink>
        <TabLink to="/master/customer">Customer</TabLink>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        <Outlet />
      </div>
    </div>
  );
}

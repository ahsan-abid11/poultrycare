import { useNavigate } from 'react-router-dom';
import { clearAuth, getAuth } from '../auth';

export default function Header({ onToggleMobileNav }) {
  const navigate = useNavigate();
  const auth = getAuth();
  const displayName = auth?.user?.name || auth?.user?.username || 'Admin';
  const initial = displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    clearAuth();
    navigate('/login', { replace: true });
  };

  return (
    <header className="bg-white border-b border-slate-200 min-h-[56px] lg:h-[60px] flex flex-wrap lg:flex-nowrap items-center justify-between px-3 sm:px-6 py-1.5 lg:py-0 gap-y-1.5 shrink-0 z-20">
      <div className="flex items-center space-x-2.5 sm:space-x-3 w-auto lg:w-72 shrink-0 lg:border-r lg:border-slate-100 pr-2 lg:pr-4">
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="lg:hidden p-1.5 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-700 transition-colors"
          aria-label="Toggle navigation"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <img
          src="/logo.png"
          alt="Ansari"
          className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-md"
        />
        <div className="min-w-0">
          <div className="font-extrabold text-xs sm:text-sm text-indigo-700 tracking-tight truncate leading-tight">
            ANSARI BIRDS
          </div>
          <div className="hidden sm:block text-[10px] font-semibold text-slate-400 uppercase tracking-wider truncate">
            &amp; Poultry Care
          </div>
        </div>
      </div>
      
      <div id="navbar-portal-target" className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 flex flex-wrap items-center justify-between px-0 lg:px-6 gap-1.5 border-t border-slate-100 pt-1.5 lg:border-t-0 lg:pt-0 min-w-0">
      </div>
      
      <div className="order-2 lg:order-3 flex items-center space-x-3 lg:space-x-5 shrink-0 pl-2 lg:pl-4 lg:border-l lg:border-slate-100">
        <button className="text-slate-400 hover:text-indigo-600 transition-colors relative" type="button">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
          <span className="absolute top-0 right-0 w-2 h-2 bg-indigo-600 rounded-full border border-white"></span>
        </button>
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm text-white shadow-sm bg-indigo-600">
              {initial}
            </div>
            <span className="text-sm font-semibold text-slate-700 hidden sm:block">{displayName}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

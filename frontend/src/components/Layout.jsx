import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function Layout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Enter key -> act like Tab (navigate to next focusable element)
      if (e.key === 'Enter') {
        const target = e.target;
        if (target.closest('.lov-modal')) return; // Let LOV handle its own Enter
        
        // If it's an empty LOV input, open the LOV instead of tabbing
        if (target.tagName === 'INPUT' && target.readOnly && !target.value.trim()) {
          const nextSibling = target.nextElementSibling;
          if (nextSibling && nextSibling.tagName === 'BUTTON') {
            e.preventDefault();
            nextSibling.click();
            return;
          }
        }

        if (target.tagName === 'INPUT' || target.tagName === 'SELECT') {
          e.preventDefault();
          // Select all focusable elements
          const focusable = Array.from(document.querySelectorAll('input:not([disabled]), select:not([disabled]), button:not([disabled])'))
            .filter(el => el.tabIndex >= 0);
          
          const index = focusable.indexOf(target);
          if (index > -1 && index < focusable.length - 1) {
            focusable[index + 1].focus();
          }
        }
      }
      
      // F9 key -> click the next sibling button (which is the LOV trigger)
      if (e.key === 'F9') {
        const target = e.target;
        if (target.tagName === 'INPUT' && target.readOnly) {
          const nextSibling = target.nextElementSibling;
          if (nextSibling && nextSibling.tagName === 'BUTTON') {
            e.preventDefault();
            nextSibling.click();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex flex-col min-h-screen lg:h-screen bg-[#f5f7fc] text-slate-800 font-sans antialiased">
      <Header onToggleMobileNav={() => setMobileNavOpen(prev => !prev)} />
      <div className="flex flex-1 lg:overflow-hidden relative">
        <Sidebar isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
        <main className="flex-1 overflow-auto p-2 sm:p-3 relative flex flex-col min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

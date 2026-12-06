import { useState, useEffect, useRef } from 'react';

export default function LovModal({ isOpen, onClose, onSelect, title, columns, data }) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const rowRefs = useRef([]);
  const previousFocusRef = useRef(null);
  const searchInputRef = useRef(null);

  // Reset search and selection when modal opens
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => {
        if (searchInputRef.current) searchInputRef.current.focus();
      }, 0);
    } else {
      // Restore focus on close
      if (previousFocusRef.current) {
        let target = previousFocusRef.current;
        // If the button was clicked to open it, shift focus back to the input
        if (target.tagName === 'BUTTON' && target.previousElementSibling?.tagName === 'INPUT') {
          target = target.previousElementSibling;
        }
        setTimeout(() => {
          if (target && typeof target.focus === 'function') {
            target.focus();
          }
        }, 10);
      }
    }
  }, [isOpen]);

  const filteredData = data.filter(row => 
    columns.some(col => 
      String(row[col.field]).toLowerCase().includes(search.toLowerCase())
    )
  );

  // Reset selected index when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  // Scroll the selected item into view
  useEffect(() => {
    if (rowRefs.current[selectedIndex]) {
      rowRefs.current[selectedIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < filteredData.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredData[selectedIndex]) {
        onSelect(filteredData[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/20 flex items-center justify-center z-50 p-4 lov-modal">
      <div className="bg-white border border-gray-200 shadow-2xl rounded-2xl w-full max-w-[600px] flex flex-col max-h-[85vh] sm:max-h-[450px] overflow-hidden transform transition-all">
        <div className="bg-gradient-to-r from-indigo-50 to-white px-5 py-4 flex justify-between items-center border-b border-indigo-100">
          <span className="font-bold text-indigo-900 text-lg">{title}</span>
          <button onClick={onClose} className="text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full p-1.5 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <div className="p-4 border-b border-gray-100 bg-white">
          <div className="relative flex items-center">
            <svg className="w-5 h-5 text-gray-400 absolute left-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input 
              ref={searchInputRef}
              type="text" 
              placeholder="Search... (Use Arrows to navigate, Enter to select)"
              className="border border-gray-300 rounded-lg pl-10 pr-4 py-2 text-sm w-full focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-shadow bg-gray-50 focus:bg-white font-medium"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-auto bg-white p-2">
          <table className="w-full text-sm border-separate border-spacing-0">
            <thead className="bg-white sticky top-0 z-10 shadow-sm">
              <tr>
                {columns.map(col => (
                  <th key={col.field} className="border-b border-gray-200 px-4 py-2.5 text-left font-semibold text-xs text-gray-500 uppercase tracking-wider bg-gray-50/80 backdrop-blur-md">
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredData.map((row, i) => (
                <tr 
                  key={i} 
                  ref={(el) => (rowRefs.current[i] = el)}
                  className={`cursor-pointer border-b border-gray-100 transition-colors group ${selectedIndex === i ? 'bg-indigo-100' : 'hover:bg-indigo-50/60'}`}
                  onClick={() => onSelect(row)}
                >
                  {columns.map(col => (
                    <td key={col.field} className={`px-4 py-3 whitespace-nowrap ${selectedIndex === i ? 'text-indigo-900 font-bold' : 'text-gray-700 group-hover:text-indigo-900'}`}>
                      {row[col.field]}
                    </td>
                  ))}
                </tr>
              ))}
              {filteredData.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-400 text-sm">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      <span>No records found.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        <div className="bg-gray-50 px-5 py-3 border-t border-gray-200 flex justify-end">
          <button onClick={onClose} className="border border-gray-300 bg-white hover:bg-gray-50 hover:text-gray-900 px-5 py-2 text-sm font-medium rounded-lg text-gray-700 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-gray-200">
            Cancel (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}

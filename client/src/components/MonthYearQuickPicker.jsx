import React, { useState, useEffect, useRef } from 'react';
import { 
  CalendarDays, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  Calendar as CalendarIcon,
  Clock
} from 'lucide-react';

/**
 * MonthYearQuickPicker
 * A professional month/year picker popover allowing direct navigation across years and months
 * without clicking next/prev one by one.
 */
export default function MonthYearQuickPicker({
  currentDate = new Date(),
  onChange,
  isLight = true,
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => currentDate.getFullYear());
  const popoverRef = useRef(null);

  useEffect(() => {
    setPickerYear(currentDate.getFullYear());
  }, [currentDate, isOpen]);

  // Close popover on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const monthShortNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  const fullMonthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const currentYear = currentDate.getFullYear();
  const currentMonthIdx = currentDate.getMonth();

  const handleSelectMonth = (monthIdx) => {
    const newDate = new Date(pickerYear, monthIdx, 1);
    if (onChange) onChange(newDate);
    setIsOpen(false);
  };

  const handleNativeMonthChange = (e) => {
    if (!e.target.value) return;
    const [y, m] = e.target.value.split('-').map(Number);
    if (onChange) onChange(new Date(y, m - 1, 1));
    setIsOpen(false);
  };

  // Generate Year Range: -4 years to +6 years around current year, clamped
  const yearOptions = [];
  const startYear = Math.min(currentYear - 4, 2022);
  const endYear = Math.max(currentYear + 6, 2032);
  for (let y = startYear; y <= endYear; y++) {
    yearOptions.push(y);
  }

  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth();

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      {/* Trigger: Month Year Badge with Dropdown Arrow (Fixed Width to prevent button jumping) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`px-2.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider w-[185px] text-center font-mono flex items-center justify-between gap-1.5 transition cursor-pointer select-none shrink-0 ${
          isOpen
            ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-500/40'
            : isLight
            ? 'text-slate-900 hover:bg-slate-200/80 hover:text-amber-600'
            : 'text-white hover:bg-white/10 hover:text-amber-400'
        }`}
        title="Click to jump directly to any Month or Year"
      >
        <CalendarDays className="w-3.5 h-3.5 text-amber-500 shrink-0" />
        <span className="truncate flex-1 text-center font-mono font-black">{fullMonthNames[currentMonthIdx]} {currentYear}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Floating Popover Panel */}
      {isOpen && (
        <div 
          className={`absolute left-0 top-full mt-2 z-[100] w-72 p-3.5 rounded-2xl border shadow-2xl animate-fadeIn ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900 shadow-slate-300/70'
              : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
          }`}
        >
          {/* Popover Header: Year Stepper & Dropdown */}
          <div className="flex items-center justify-between gap-1 pb-3 mb-3 border-b border-slate-100 dark:border-white/10">
            <button
              type="button"
              onClick={() => setPickerYear(y => y - 1)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-amber-500 transition cursor-pointer"
              title="Previous Year (-1 Year)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Year:</span>
              <select
                value={pickerYear}
                onChange={(e) => setPickerYear(Number(e.target.value))}
                className={`px-2.5 py-1 rounded-lg text-xs font-black font-mono border focus:outline-none focus:ring-2 focus:ring-amber-500/50 cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/40 border-[#30363d] text-white'
                }`}
              >
                {yearOptions.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setPickerYear(y => y + 1)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-amber-500 transition cursor-pointer"
              title="Next Year (+1 Year)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 12 Months Grid */}
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {monthShortNames.map((mName, idx) => {
              const isSelected = pickerYear === currentYear && currentMonthIdx === idx;
              const isCurrentActualMonth = pickerYear === todayYear && todayMonth === idx;

              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={`py-2 px-1 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer relative flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 font-black shadow-sm ring-2 ring-amber-500/50'
                      : isLight
                      ? 'hover:bg-slate-100 text-slate-700 hover:text-slate-950'
                      : 'hover:bg-white/10 text-slate-200 hover:text-white'
                  }`}
                >
                  <span>{mName}</span>
                  {isCurrentActualMonth && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5" title="Current Month" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Popover Footer: Quick Jump & Native Month Input */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                if (onChange) onChange(new Date());
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-lg font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer"
            >
              Today's Month
            </button>

            {/* Native Month Input Trigger */}
            <label className="relative inline-flex items-center gap-1 font-bold text-slate-500 dark:text-slate-400 hover:text-amber-500 transition cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5">
              <CalendarIcon className="w-3.5 h-3.5 text-amber-500" />
              <span>Jump Date</span>
              <input
                type="month"
                value={`${pickerYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`}
                onChange={handleNativeMonthChange}
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                title="Open system month picker"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

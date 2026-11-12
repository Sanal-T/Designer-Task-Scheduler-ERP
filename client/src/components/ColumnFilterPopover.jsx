import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Filter, 
  ArrowUp, 
  ArrowDown, 
  Search, 
  Check, 
  X, 
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';

export default function ColumnFilterPopover({
  isOpen,
  columnKey,
  columnTitle,
  triggerRect,
  onClose,
  uniqueValues = [], // Array<{ value: string, label: string, count: number, bg_color?: string, color?: string }>
  selectedValues = null, // Set of string values or null (null = all selected)
  onApplyFilter,
  currentSort = null, // { column: string, direction: 'asc' | 'desc' }
  onApplySort,
  isLight = false,
  dataType = 'text' // 'text' | 'number' | 'date'
}) {
  const popoverRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Local selection state inside the popover (initialized to selectedValues or all values)
  const [localSelected, setLocalSelected] = useState(() => {
    if (selectedValues instanceof Set) {
      return new Set(selectedValues);
    }
    return new Set(uniqueValues.map(v => v.value));
  });

  // Sync local selection when uniqueValues or selectedValues change
  useEffect(() => {
    if (selectedValues instanceof Set) {
      setLocalSelected(new Set(selectedValues));
    } else {
      setLocalSelected(new Set(uniqueValues.map(v => v.value)));
    }
    setSearchTerm('');
  }, [selectedValues, uniqueValues, isOpen]);

  // Close on outside click or escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  // Filter the list of values by search term
  const filteredUniqueValues = useMemo(() => {
    if (!searchTerm.trim()) return uniqueValues;
    const term = searchTerm.toLowerCase().trim();
    return uniqueValues.filter(v => 
      (v.label || v.value || '').toLowerCase().includes(term)
    );
  }, [uniqueValues, searchTerm]);

  // Checkbox handlers
  const handleToggleValue = (val) => {
    const next = new Set(localSelected);
    if (next.has(val)) {
      next.delete(val);
    } else {
      next.add(val);
    }
    setLocalSelected(next);
  };

  const handleSelectAll = () => {
    setLocalSelected(new Set(uniqueValues.map(v => v.value)));
  };

  const handleClearAll = () => {
    setLocalSelected(new Set());
  };

  const handleApply = () => {
    // If all values are selected, set to null (meaning no filter applied)
    if (localSelected.size === uniqueValues.length) {
      onApplyFilter(null);
    } else {
      onApplyFilter(new Set(localSelected));
    }
    onClose();
  };

  const handleResetFilter = () => {
    onApplyFilter(null);
    onClose();
  };

  if (!isOpen || !triggerRect) return null;

  // Calculate popover positioning
  const popoverWidth = 270;
  const popoverHeight = 410;
  const spaceBelow = window.innerHeight - triggerRect.bottom;
  const openAbove = spaceBelow < popoverHeight && triggerRect.top > popoverHeight;

  const top = openAbove 
    ? Math.max(10, triggerRect.top - popoverHeight - 4) 
    : Math.min(window.innerHeight - popoverHeight - 10, triggerRect.bottom + 4);
    
  const left = Math.max(
    10, 
    Math.min(window.innerWidth - popoverWidth - 10, triggerRect.left - (popoverWidth / 2) + (triggerRect.width / 2))
  );

  const isSortedAsc = currentSort?.column === columnKey && currentSort?.direction === 'asc';
  const isSortedDesc = currentSort?.column === columnKey && currentSort?.direction === 'desc';
  const isFilterActive = selectedValues instanceof Set && selectedValues.size < uniqueValues.length;

  // Sort labels based on data type
  const ascLabel = dataType === 'number' ? 'Sort Smallest to Largest (1 → 9)' : dataType === 'date' ? 'Sort Oldest to Newest (A → Z)' : 'Sort A to Z (Ascending)';
  const descLabel = dataType === 'number' ? 'Sort Largest to Smallest (9 → 1)' : dataType === 'date' ? 'Sort Newest to Oldest (Z → A)' : 'Sort Z to A (Descending)';

  return createPortal(
    <div
      ref={popoverRef}
      className={`fixed z-[99999] w-[270px] rounded-2xl border shadow-2xl overflow-hidden flex flex-col transition animate-in fade-in zoom-in-95 duration-100 ${
        isLight 
          ? 'bg-white border-slate-200/90 text-slate-800 shadow-slate-900/20' 
          : 'bg-[#1c2128] border-white/10 text-slate-100 shadow-black/80'
      }`}
      style={{
        top: `${top}px`,
        left: `${left}px`,
        maxHeight: `${popoverHeight}px`
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* 1. Header Bar */}
      <div className={`px-3 py-2 border-b flex items-center justify-between shrink-0 select-none ${
        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-white/10'
      }`}>
        <div className="flex items-center space-x-1.5 truncate">
          <Filter className={`w-3.5 h-3.5 shrink-0 ${isFilterActive ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
          <span className="font-extrabold text-xs truncate">
            {columnTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 2. Sort Options (Google Sheets / Excel Style) */}
      <div className={`p-1.5 border-b space-y-0.5 shrink-0 ${
        isLight ? 'bg-white border-slate-100' : 'bg-[#1c2128] border-white/[0.06]'
      }`}>
        <button
          type="button"
          onClick={() => onApplySort(isSortedAsc ? null : 'asc')}
          className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
            isSortedAsc
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.06] text-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            <ArrowUp className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">{ascLabel}</span>
          </div>
          {isSortedAsc && <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
        </button>

        <button
          type="button"
          onClick={() => onApplySort(isSortedDesc ? null : 'desc')}
          className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
            isSortedDesc
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.06] text-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            <ArrowDown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">{descLabel}</span>
          </div>
          {isSortedDesc && <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
        </button>
      </div>

      {/* 3. Search Values Box */}
      <div className={`p-2 border-b shrink-0 ${
        isLight ? 'bg-slate-50/70 border-slate-100' : 'bg-[#161b22]/50 border-white/[0.06]'
      }`}>
        <div className="relative">
          <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search values..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-7 pr-2.5 py-1 text-xs rounded-lg border font-medium focus:outline-hidden focus:border-amber-500 transition ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#0d1117] border-white/10 text-white'
            }`}
          />
        </div>

        {/* Quick Select All / Clear All */}
        <div className="flex items-center justify-between mt-1.5 px-0.5 text-[11px] select-none">
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-amber-600 dark:text-amber-400 hover:underline font-bold cursor-pointer"
          >
            Select All
          </button>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <button
            type="button"
            onClick={handleClearAll}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:underline font-medium cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {/* 4. Values Checkbox List */}
      <div className="p-1.5 overflow-y-auto space-y-0.5 flex-1 max-h-[170px] custom-scrollbar">
        {filteredUniqueValues.length === 0 ? (
          <div className="p-3 text-center text-xs text-slate-400">
            No matching values
          </div>
        ) : (
          filteredUniqueValues.map((item) => {
            const isChecked = localSelected.has(item.value);
            return (
              <label
                key={item.value}
                className={`w-full px-2 py-1 rounded-lg flex items-center justify-between text-xs cursor-pointer select-none transition ${
                  isChecked 
                    ? isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.06]'
                    : isLight ? 'hover:bg-slate-50 opacity-60' : 'hover:bg-white/[0.03] opacity-50'
                }`}
              >
                <div className="flex items-center space-x-2 truncate min-w-0 pr-1">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleValue(item.value)}
                    className="w-3.5 h-3.5 rounded text-amber-500 focus:ring-amber-500 border-slate-300 dark:border-white/20 cursor-pointer"
                  />
                  {item.bg_color ? (
                    <span
                      className="px-2 py-0.2 rounded-full text-[10px] font-bold border truncate shrink-0"
                      style={{
                        backgroundColor: item.bg_color,
                        color: item.color || '#334151',
                        borderColor: item.color ? `${item.color}30` : '#cbd5e1'
                      }}
                    >
                      {item.label || item.value}
                    </span>
                  ) : (
                    <span className="truncate text-xs font-medium">
                      {item.label || item.value}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {item.count}
                </span>
              </label>
            );
          })
        )}
      </div>

      {/* 5. Footer Actions (OK / Clear Filter) */}
      <div className={`p-2 border-t flex items-center justify-between shrink-0 text-xs ${
        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-white/10'
      }`}>
        <button
          type="button"
          onClick={handleResetFilter}
          disabled={!isFilterActive}
          className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer flex items-center space-x-1 ${
            isFilterActive
              ? 'text-rose-500 hover:bg-rose-500/10'
              : 'text-slate-400 opacity-40 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={handleApply}
          className="px-3.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition shadow-xs active:scale-95 cursor-pointer"
        >
          Apply Filter
        </button>
      </div>
    </div>,
    document.body
  );
}

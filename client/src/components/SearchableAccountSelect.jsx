import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, User, Check, ChevronDown, X, Briefcase, Sparkles } from 'lucide-react';

export default function SearchableAccountSelect({
  accounts = [],
  value = '',
  onChange,
  placeholder = 'Type name or role to search...',
  isLight = true,
  disabled = false,
  autoFocus = false
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0, openUpwards: false, maxHeight: 280 });

  const containerRef = useRef(null);
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Sync internal search query with external value when value changes externally
  useEffect(() => {
    if (value) {
      setSearchQuery(value);
    } else {
      setSearchQuery('');
    }
  }, [value]);

  // Dynamically compute viewport position so dropdown never gets clipped by any container
  const updateDropdownPos = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const minPreferred = 240;
      const openUpwards = spaceBelow < minPreferred && spaceAbove > spaceBelow;
      const availableHeight = openUpwards ? spaceAbove - 12 : spaceBelow - 12;
      const finalMaxHeight = Math.min(280, Math.max(160, availableHeight));

      setDropdownPos({
        top: openUpwards ? rect.top - 6 : rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        openUpwards,
        maxHeight: finalMaxHeight
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      updateDropdownPos();
      window.addEventListener('resize', updateDropdownPos);
      window.addEventListener('scroll', updateDropdownPos, true);
      return () => {
        window.removeEventListener('resize', updateDropdownPos);
        window.removeEventListener('scroll', updateDropdownPos, true);
      };
    }
  }, [isOpen, updateDropdownPos]);

  // Click outside listener to close dropdown (checks both container and portaled dropdown)
  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedContainer = containerRef.current && containerRef.current.contains(event.target);
      const clickedDropdown = dropdownRef.current && dropdownRef.current.contains(event.target);
      if (!clickedContainer && !clickedDropdown) {
        setIsOpen(false);
        // If query was typed but nothing selected, restore previous selection or clear
        if (value) {
          setSearchQuery(value);
        } else {
          setSearchQuery('');
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value]);

  // Filter accounts based on partial name, specialization, role, or department
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAccounts = accounts.filter((acc) => {
    if (!normalizedQuery) return true;
    const nameMatch = (acc.name || '').toLowerCase().includes(normalizedQuery);
    const roleMatch = (acc.role || '').toLowerCase().includes(normalizedQuery);
    const specMatch = (acc.specialization || '').toLowerCase().includes(normalizedQuery);
    const deptMatch = (acc.department || '').toLowerCase().includes(normalizedQuery);
    return nameMatch || roleMatch || specMatch || deptMatch;
  });

  // Keep highlighted index in bounds
  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (isOpen && listRef.current) {
      const activeEl = listRef.current.children[highlightedIndex];
      if (activeEl && typeof activeEl.scrollIntoView === 'function') {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  const handleSelect = (account) => {
    setSearchQuery(account.name);
    setIsOpen(false);
    if (onChange) {
      onChange(account.name, account);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setSearchQuery('');
    if (onChange) {
      onChange('', null);
    }
    if (inputRef.current) {
      inputRef.current.focus();
    }
    setIsOpen(true);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredAccounts.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredAccounts[highlightedIndex]) {
        handleSelect(filteredAccounts[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      if (value) {
        setSearchQuery(value);
      }
    }
  };

  // Helper to color-code role tags cleanly
  const getRoleBadgeStyle = (acc) => {
    const r = (acc.role || '').toLowerCase();
    const s = (acc.specialization || '').toLowerCase();
    if (r === 'director' || s.includes('director')) {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }
    if (r === 'developer' || s.includes('developer')) {
      return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
    }
    if (r === 'manager' || s.includes('manager')) {
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
    }
    if (r === 'accounts' || s.includes('account')) {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    }
    return 'bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300/50 dark:border-slate-700';
  };

  const selectedAccount = accounts.find((a) => a.name === value);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Combobox Trigger & Input Box */}
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            if (inputRef.current) inputRef.current.focus();
          }
        }}
        className={`w-full border rounded-xl flex items-center transition-all cursor-pointer relative ${
          isOpen
            ? 'ring-2 ring-amber-500 border-amber-500 shadow-md'
            : isLight
            ? 'bg-slate-50 border-slate-300 hover:border-slate-400'
            : 'bg-[#21262d] border-[#30363d] hover:border-slate-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {/* Left Avatar / Search Icon */}
        <div className="pl-3.5 pr-2 flex items-center justify-center shrink-0 pointer-events-none">
          {selectedAccount ? (
            <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 font-extrabold text-xs flex items-center justify-center border border-amber-500/30">
              {selectedAccount.name.charAt(0)}
            </div>
          ) : (
            <Search className="w-4 h-4 text-slate-400" />
          )}
        </div>

        {/* Typing Input Field */}
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          className={`flex-1 min-w-0 py-3 pr-2 text-sm font-bold bg-transparent border-0 focus:outline-none focus:ring-0 ${
            isLight ? 'text-slate-900 placeholder-slate-400' : 'text-[#e6edf3] placeholder-[#8b949e]'
          }`}
        />

        {/* Right Action Buttons: Clear (X) and Dropdown Arrow */}
        <div className="pr-3 flex items-center space-x-1 shrink-0">
          {searchQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
              title="Clear selection and search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) {
                setIsOpen(!isOpen);
                if (!isOpen && inputRef.current) inputRef.current.focus();
              }
            }}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white transition cursor-pointer"
            title={isOpen ? 'Close accounts menu' : 'Open all accounts'}
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180 text-amber-500' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Floating Filtered Dropdown Menu (via Portal to document.body) */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            left: `${dropdownPos.left}px`,
            width: `${dropdownPos.width}px`,
            top: dropdownPos.openUpwards ? 'auto' : `${dropdownPos.top}px`,
            bottom: dropdownPos.openUpwards ? `${window.innerHeight - dropdownPos.top}px` : 'auto',
            maxHeight: `${dropdownPos.maxHeight || 280}px`,
            zIndex: 99999
          }}
          className={`rounded-2xl border shadow-2xl flex flex-col overflow-hidden backdrop-blur-md transition-all animate-fade-slide ${
            isLight
              ? 'bg-white/98 border-slate-200 text-slate-900 shadow-slate-400/50'
              : 'bg-[#161b22]/98 border-[#30363d] text-[#e6edf3] shadow-black/90'
          }`}
        >
          {/* Header Stats Bar */}
          <div className={`px-3.5 py-2 border-b shrink-0 flex items-center justify-between text-[11px] font-bold ${
            isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#1c2128] border-[#30363d] text-slate-400'
          }`}>
            <span>
              {normalizedQuery ? `Matching accounts (${filteredAccounts.length})` : `All workstation accounts (${accounts.length})`}
            </span>
            <span className="text-[10px] font-mono text-slate-400">↑↓ to navigate • ↵ to select</span>
          </div>

          {/* Accounts List */}
          <ul
            ref={listRef}
            className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60"
          >
            {filteredAccounts.length === 0 ? (
              <li className="p-6 text-center text-xs text-slate-400 italic flex flex-col items-center justify-center space-y-1.5">
                <Search className="w-5 h-5 text-slate-400 opacity-60" />
                <span>No accounts match "{searchQuery}"</span>
                <span className="text-[10px] font-normal not-italic text-slate-500">
                  Try typing name, role, or department
                </span>
              </li>
            ) : (
              filteredAccounts.map((acc, idx) => {
                const isSelected = value === acc.name;
                const isHighlighted = idx === highlightedIndex;

                return (
                  <li
                    key={acc.id || acc.name}
                    onClick={() => handleSelect(acc)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`px-3.5 py-2 transition flex items-center justify-between gap-3 cursor-pointer select-none ${
                      isHighlighted
                        ? isLight
                          ? 'bg-amber-500/10'
                          : 'bg-amber-500/15'
                        : isLight
                        ? 'hover:bg-slate-50'
                        : 'hover:bg-[#21262d]/60'
                    } ${isSelected ? 'font-black' : ''}`}
                  >
                    {/* Left: Avatar + Account Name */}
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-xs shrink-0 border ${
                        isSelected
                          ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                          : isLight
                          ? 'bg-slate-100 text-slate-700 border-slate-200'
                          : 'bg-[#21262d] text-slate-300 border-[#30363d]'
                      }`}>
                        {acc.name ? acc.name.charAt(0) : '?'}
                      </div>

                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${
                          isSelected ? 'text-amber-600 dark:text-amber-400' : isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                        }`}>
                          {acc.name}
                        </div>
                        {acc.email && (
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            {acc.email}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Role Badge & Checkmark */}
                    <div className="flex items-center space-x-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getRoleBadgeStyle(acc)}`}>
                        {acc.specialization || acc.role}
                      </span>

                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}

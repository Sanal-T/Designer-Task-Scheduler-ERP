import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Edit3, Search, Plus } from 'lucide-react';

/**
 * Convert Hex to HSL to intelligently extract hue & saturation
 */
export function hexToHsl(hex) {
  if (!hex || typeof hex !== 'string') return { h: 0, s: 0, l: 50 };
  let c = hex.replace('#', '').trim();
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (c.length !== 6) return { h: 0, s: 0, l: 50 };
  const num = parseInt(c, 16);
  if (isNaN(num)) return { h: 0, s: 0, l: 50 };
  const r = (num >> 16) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/**
 * Intelligently adapt Google Sheets colors for Dark Mode vs Light Mode.
 * - In Light Mode: preserves 100% authentic pastel background with dark text.
 * - In Dark Mode: converts harsh blinding pastel blobs into soothing, translucent,
 *   eye-friendly badges with soft glowing text and low-contrast borders.
 */
export function getAdaptivePillStyle(bgColor, textColor, isLight) {
  if (isLight) {
    return {
      backgroundColor: bgColor || '#f8fafc',
      color: textColor || '#334155',
      borderColor: textColor ? `${textColor}30` : '#e2e8f0'
    };
  }

  // DARK MODE: Sophisticated, soft, eye-friendly badges with low saturation
  const sampleColor = (textColor && textColor.toLowerCase() !== '#ffffff' && textColor.toLowerCase() !== '#fff')
    ? textColor 
    : (bgColor || '#475569');

  const hsl = hexToHsl(sampleColor);

  // If low saturation, it's neutral slate/gray (e.g. Direct Enquiry, General, etc.)
  if (hsl.s < 20) {
    return {
      backgroundColor: 'rgba(255, 255, 255, 0.05)',
      color: '#cbd5e1',
      borderColor: 'rgba(255, 255, 255, 0.10)'
    };
  }

  let text, bg, border;
  if (hsl.h >= 345 || hsl.h < 15) {
    // Red / Rose (High Priority, Details Pending, etc.)
    text = '#fca5a5';
    bg = 'rgba(239, 68, 68, 0.10)';
    border = 'rgba(239, 68, 68, 0.20)';
  } else if (hsl.h >= 15 && hsl.h < 42) {
    // Orange / Warm Amber
    text = '#fdba74';
    bg = 'rgba(249, 115, 22, 0.10)';
    border = 'rgba(249, 115, 22, 0.20)';
  } else if (hsl.h >= 42 && hsl.h < 75) {
    // Amber / Gold / Yellow (Exterior, Normal Priority, Manoj PM, etc.)
    text = '#fde047';
    bg = 'rgba(234, 179, 8, 0.10)';
    border = 'rgba(234, 179, 8, 0.20)';
  } else if (hsl.h >= 75 && hsl.h < 170) {
    // Green / Emerald (Signage, Completed, Interext Existing Client, etc.)
    text = '#86efac';
    bg = 'rgba(34, 197, 94, 0.10)';
    border = 'rgba(34, 197, 94, 0.20)';
  } else if (hsl.h >= 170 && hsl.h < 250) {
    // Sky / Blue / Cyan (Interior, Cutting, etc.)
    text = '#93c5fd';
    bg = 'rgba(59, 130, 246, 0.10)';
    border = 'rgba(59, 130, 246, 0.20)';
  } else if (hsl.h >= 250 && hsl.h < 345) {
    // Purple / Indigo (Pratheesh, Designing, Dropped, etc.)
    text = '#d8b4fe';
    bg = 'rgba(168, 85, 247, 0.10)';
    border = 'rgba(168, 85, 247, 0.20)';
  } else {
    text = '#cbd5e1';
    bg = 'rgba(255, 255, 255, 0.05)';
    border = 'rgba(255, 255, 255, 0.10)';
  }

  return { backgroundColor: bg, color: text, borderColor: border };
}

export default function GoogleSheetDropdownCell({
  value,
  category, // 'department' | 'priority' | 'reference' | 'status'
  options = [],
  onChange,
  onOpenEditor,
  isLight = false,
  className = '',
  placeholder = 'Select...'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 180, openAbove: false });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  // Fallback detection if isLight is not explicitly passed
  const isCurrentlyLight = isLight !== undefined 
    ? isLight 
    : typeof document !== 'undefined' && !document.documentElement.classList.contains('dark');

  // Match current option
  const currentOption = useMemo(() => {
    if (!value) return null;
    return options.find(
      opt => opt.value.toLowerCase().trim() === String(value).toLowerCase().trim()
    );
  }, [value, options]);

  // Position popover relative to trigger button
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const popoverHeight = 280;
    const openAbove = spaceBelow < popoverHeight && rect.top > popoverHeight;
    const popoverWidth = Math.min(280, Math.max(190, window.innerWidth - 24));

    setCoords({
      top: openAbove ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(12, Math.min(window.innerWidth - popoverWidth - 12, rect.left)),
      width: popoverWidth,
      openAbove
    });
  };

  const handleOpen = (e) => {
    e.stopPropagation();
    updatePosition();
    setSearch('');
    setIsOpen(true);
  };

  // Close on outside click or scroll or escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (
        popoverRef.current && 
        !popoverRef.current.contains(e.target) &&
        triggerRef.current && 
        !triggerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    const handleScroll = (e) => {
      // If scroll inside popover, ignore
      if (popoverRef.current && popoverRef.current.contains(e.target)) return;
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen]);

  // Filtered options
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase().trim();
    return options.filter(opt => opt.value.toLowerCase().includes(q));
  }, [options, search]);

  // Render trigger pill with adaptive theme styling
  const pillStyle = getAdaptivePillStyle(
    currentOption?.bg_color,
    currentOption?.color,
    isCurrentlyLight
  );

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        className="group max-w-full px-2.5 py-1 rounded-full text-[11px] font-bold tracking-tight inline-flex items-center space-x-1.5 transition-all shadow-xs hover:shadow-sm active:scale-95 cursor-pointer border select-none"
        style={pillStyle}
        title={`Click to change ${category}`}
      >
        <span className="truncate max-w-[210px] whitespace-nowrap">
          {currentOption ? currentOption.value : (value || placeholder)}
        </span>
        <ChevronDown 
          className="w-3 h-3 opacity-60 group-hover:opacity-100 transition-transform shrink-0" 
          style={{ color: pillStyle.color }}
        />
      </button>

      {/* Floating Popover via Portal to document.body */}
      {isOpen && createPortal(
        <div
          ref={popoverRef}
          className={`fixed z-[99999] rounded-2xl border shadow-2xl overflow-hidden flex flex-col transition animate-in fade-in zoom-in-95 duration-100 ${
            coords.openAbove ? '-translate-y-full' : ''
          } ${
            isCurrentlyLight ? 'bg-white border-slate-200 text-slate-800 shadow-slate-900/20' : 'bg-[#1c2128] border-white/10 text-slate-100 shadow-black/80'
          }`}
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            minWidth: `${coords.width}px`,
            maxWidth: '280px',
            maxHeight: '320px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Quick Search if more than 5 options */}
          {options.length > 5 && (
            <div className={`p-2 border-b shrink-0 ${isCurrentlyLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-white/10'}`}>
              <div className="relative">
                <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter choices..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={`w-full pl-6 pr-2 py-1 text-xs rounded-lg border font-medium focus:outline-hidden focus:border-amber-500 transition ${
                    isCurrentlyLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1117] border-white/10 text-white'
                  }`}
                  autoFocus
                />
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="p-1.5 overflow-y-auto space-y-1 custom-scrollbar flex-1 max-h-[220px]">
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                No matching options
              </div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = value && String(value).toLowerCase().trim() === opt.value.toLowerCase().trim();
                const optStyle = getAdaptivePillStyle(opt.bg_color, opt.color, isCurrentlyLight);

                return (
                  <React.Fragment key={opt.id || opt.value}>
                  {category === 'status' && opt.stage && (index === 0 || filteredOptions[index - 1].stage !== opt.stage) && (
                    <p className="px-2 pt-2 text-[10px] font-bold uppercase text-slate-400">{opt.stage}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`w-full px-2 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? isCurrentlyLight ? 'bg-amber-500/10 text-amber-900' : 'bg-amber-500/15 text-amber-300'
                        : isCurrentlyLight ? 'hover:bg-slate-100/80 text-slate-700' : 'hover:bg-white/[0.06] text-slate-200'
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <span
                        className="px-3 py-1 rounded-full text-xs font-bold border shrink-0 shadow-2xs transition-transform active:scale-95"
                        style={optStyle}
                      >
                        {opt.value}
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-amber-500 shrink-0 ml-1.5" />
                    )}
                  </button>
                  </React.Fragment>
                );
              })
            )}
          </div>

          {/* Footer Bar with Google Sheets bottom-right Edit Pencil ✎ */}
          <div className={`px-2.5 py-1.5 border-t shrink-0 flex items-center justify-between text-xs ${
            isCurrentlyLight ? 'bg-slate-50/90 border-slate-200' : 'bg-[#161b22] border-white/10'
          }`}>
            <span className="text-[10px] text-slate-400 font-medium select-none">
              {filteredOptions.length} choices
            </span>
            {category !== 'status' && <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                if (onOpenEditor) onOpenEditor(category);
              }}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center space-x-1 ${
                isCurrentlyLight 
                  ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/80' 
                  : 'text-slate-400 hover:text-white hover:bg-white/10'
              }`}
              title="Add, remove, or edit dropdown options"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

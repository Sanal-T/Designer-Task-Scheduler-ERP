import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { getAdaptivePillStyle } from './GoogleSheetDropdownCell';
import { 
  X, 
  Plus, 
  Trash2, 
  Check, 
  Edit3, 
  SlidersHorizontal, 
  Palette, 
  Save, 
  Sparkles,
  Layers,
  AlertCircle
} from 'lucide-react';

export const COLOR_PALETTE_PRESETS = [
  { name: 'Light Grey', bg: '#e5e7eb', text: '#374151', border: '#d1d5db' },
  { name: 'Crimson Red', bg: '#b91c1c', text: '#ffffff', border: '#991b1b' },
  { name: 'Soft Rose', bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5' },
  { name: 'Forest Green', bg: '#15803d', text: '#ffffff', border: '#166534' },
  { name: 'Mint Green', bg: '#bbf7d0', text: '#166534', border: '#86efac' },
  { name: 'Ocean Blue', bg: '#0284c7', text: '#ffffff', border: '#0369a1' },
  { name: 'Sky Blue', bg: '#bae6fd', text: '#0369a1', border: '#7dd3fc' },
  { name: 'Vibrant Orange', bg: '#ea580c', text: '#ffffff', border: '#c2410c' },
  { name: 'Peach Coral', bg: '#fed7aa', text: '#9a3412', border: '#fdba74' },
  { name: 'Pastel Yellow', bg: '#fef08a', text: '#854d0e', border: '#fde047' },
  { name: 'Vibrant Yellow', bg: '#facc15', text: '#713f12', border: '#eab308' },
  { name: 'Soft Purple', bg: '#e9d5ff', text: '#6b21a8', border: '#d8b4fe' },
  { name: 'Deep Purple', bg: '#581c87', text: '#ffffff', border: '#3b0764' },
  { name: 'Dark Teal', bg: '#0f766e', text: '#ffffff', border: '#115e59' },
  { name: 'Charcoal Black', bg: '#374151', text: '#ffffff', border: '#1f2937' },
  { name: 'Dark Brown', bg: '#451a03', text: '#ffffff', border: '#291002' },
];

export default function DropdownListEditorModal({
  isOpen,
  category, // 'department' | 'priority' | 'reference' | 'status'
  categoryLabel,
  options = [],
  onClose,
  onOptionsChange,
  showToast,
  isLight = false
}) {
  const isCurrentlyLight = isLight !== undefined 
    ? isLight 
    : typeof document !== 'undefined' && !document.documentElement.classList.contains('dark');

  const [items, setItems] = useState([]);
  const [newValue, setNewValue] = useState('');
  const [newColorPreset, setNewColorPreset] = useState(COLOR_PALETTE_PRESETS[0]);
  const [editingId, setEditingId] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const [editingColorPreset, setEditingColorPreset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activePaletteIndex, setActivePaletteIndex] = useState(null);

  const mouseDownOnBackdropRef = useRef(false);

  useEffect(() => {
    setItems(options || []);
  }, [options]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropMouseDown = (e) => {
    mouseDownOnBackdropRef.current = (e.target === e.currentTarget);
  };

  const handleBackdropMouseUp = (e) => {
    if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
      onClose();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const handleAddOption = async (e) => {
    if (e) e.preventDefault();
    if (!newValue.trim()) return;

    const exists = items.some(item => item.value.toLowerCase() === newValue.trim().toLowerCase());
    if (exists) {
      if (showToast) showToast(`Option "${newValue.trim()}" already exists!`, 'warning');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/enquiries/dropdown-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          value: newValue.trim(),
          bg_color: newColorPreset.bg,
          color: newColorPreset.text
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updated = [...items, data.option];
        setItems(updated);
        setNewValue('');
        if (onOptionsChange) onOptionsChange(category, updated);
        if (showToast) showToast(`Added "${data.option.value}" to ${categoryLabel || category}!`, 'success');
      } else {
        if (showToast) showToast(data.error || 'Failed to add option', 'error');
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Network error adding option', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async (item) => {
    if (!editingValue.trim()) return;
    setLoading(true);
    try {
      const payload = {
        value: editingValue.trim(),
        bg_color: editingColorPreset ? editingColorPreset.bg : item.bg_color,
        color: editingColorPreset ? editingColorPreset.text : item.color
      };

      const res = await fetch(`/api/enquiries/dropdown-options/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updated = items.map(it => it.id === item.id ? data.option : it);
        setItems(updated);
        setEditingId(null);
        setActivePaletteIndex(null);
        if (onOptionsChange) onOptionsChange(category, updated);
        if (showToast) showToast(`Updated "${data.option.value}" successfully!`, 'success');
      } else {
        if (showToast) showToast(data.error || 'Failed to update option', 'error');
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Network error updating option', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOption = async (item) => {
    if (!window.confirm(`Are you sure you want to delete "${item.value}" from ${categoryLabel || category}?`)) {
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/enquiries/dropdown-options/${item.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updated = items.filter(it => it.id !== item.id);
        setItems(updated);
        if (onOptionsChange) onOptionsChange(category, updated);
        if (showToast) showToast(`Deleted "${item.value}"`, 'success');
      } else {
        if (showToast) showToast(data.error || 'Failed to delete option', 'error');
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Network error deleting option', 'error');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] transition-all ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' : 'bg-[#161b22] border-white/10 text-white shadow-black/80'
        }`}
      >
        {/* Header */}
        <div className={`p-4 border-b flex items-center justify-between shrink-0 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-white/10'
        }`}>
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-black text-sm tracking-tight">Customize Dropdown Options</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400">
                  {categoryLabel || category} ({items.length})
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Add, edit names, customize color chips, or remove options.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
          {/* Add New Option Form */}
          <div className={`p-3 rounded-xl border space-y-2.5 ${
            isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-white/[0.02] border-white/[0.08]'
          }`}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>Add New Choice to Dropdown</span>
              <span className="text-[10px] font-mono text-amber-500 font-normal">Live Auto-Sync</span>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="text"
                placeholder="Option name (e.g. In Discussion, VIP Client)..."
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddOption(e);
                }}
                className={`flex-1 px-3 py-1.5 text-xs rounded-xl border font-medium focus:outline-hidden focus:border-amber-500 transition ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
              <button
                type="button"
                onClick={handleAddOption}
                disabled={!newValue.trim() || loading}
                className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-400 active:scale-95 disabled:opacity-40 transition cursor-pointer flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {/* Color Swatch Picker for New Option */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                <span>Select Chip Color:</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold border shadow-xs"
                  style={getAdaptivePillStyle(newColorPreset.bg, newColorPreset.text, isCurrentlyLight)}
                >
                  {newValue.trim() || 'Sample Preview'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PALETTE_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setNewColorPreset(preset)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer relative flex items-center justify-center ${
                      newColorPreset.bg === preset.bg ? 'scale-110 shadow-md ring-2 ring-amber-400' : 'hover:scale-105 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: preset.bg, borderColor: preset.border }}
                    title={preset.name}
                  >
                    {newColorPreset.bg === preset.bg && (
                      <Check className="w-3 h-3 stroke-[3]" style={{ color: preset.text }} />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* List of Existing Options */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-400 flex items-center justify-between px-1">
              <span>Existing Options ({items.length})</span>
              <span className="text-[10px] text-slate-500">Click pencil to edit or rename</span>
            </div>

            {items.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                No options configured yet. Add your first option above!
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                {items.map((item, idx) => {
                  const isEditing = editingId === item.id;
                  const activePreset = editingColorPreset || { bg: item.bg_color, text: item.color };

                  return (
                    <div
                      key={item.id}
                      className={`p-2 rounded-xl border transition flex flex-col space-y-2 ${
                        isEditing
                          ? isLight ? 'bg-amber-500/10 border-amber-500/30' : 'bg-amber-500/10 border-amber-500/30'
                          : isLight ? 'bg-slate-50 border-slate-200 hover:border-slate-300' : 'bg-white/[0.03] border-white/[0.06] hover:border-white/15'
                      }`}
                    >
                      {/* Normal view */}
                      {!isEditing ? (
                        <div className="flex items-center justify-between space-x-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="text-[10px] font-mono text-slate-500 w-4">{idx + 1}.</span>
                            <span
                              className="px-2.5 py-0.5 rounded-full text-xs font-semibold border truncate max-w-[240px] shadow-xs"
                              style={getAdaptivePillStyle(item.bg_color, item.color, isCurrentlyLight)}
                            >
                              {item.value}
                            </span>
                          </div>

                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditingValue(item.value);
                                setEditingColorPreset({ bg: item.bg_color, text: item.color });
                                setActivePaletteIndex(item.id);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-amber-400 hover:bg-amber-500/15 transition cursor-pointer"
                              title="Edit name or color"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOption(item)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                              title="Delete option"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Editing view */
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <input
                              type="text"
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit(item);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              className={`flex-1 px-2.5 py-1 text-xs rounded-lg border font-bold focus:outline-hidden focus:border-amber-500 ${
                                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0d1117] border-white/20 text-white'
                              }`}
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(item)}
                              disabled={loading || !editingValue.trim()}
                              className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-400 active:scale-95 transition cursor-pointer"
                              title="Save changes"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Color Palette during edit */}
                          <div className="pt-1 border-t border-white/10 space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span>Change Chip Color:</span>
                              <span
                                className="px-2 py-0.2 rounded-full text-[10px] font-semibold border"
                                style={{
                                  backgroundColor: activePreset.bg,
                                  color: activePreset.text
                                }}
                              >
                                {editingValue.trim() || item.value}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {COLOR_PALETTE_PRESETS.map((preset, pIdx) => (
                                <button
                                  key={pIdx}
                                  type="button"
                                  onClick={() => setEditingColorPreset(preset)}
                                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer relative flex items-center justify-center ${
                                    activePreset.bg === preset.bg ? 'scale-110 ring-2 ring-amber-400' : 'opacity-70 hover:opacity-100 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: preset.bg, borderColor: preset.border }}
                                  title={preset.name}
                                >
                                  {activePreset.bg === preset.bg && (
                                    <Check className="w-2.5 h-2.5 stroke-[3]" style={{ color: preset.text }} />
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={`p-3 border-t flex items-center justify-between shrink-0 text-xs ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-white/10'
        }`}>
          <div className="text-[11px] text-slate-400 flex items-center space-x-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Options sync in real time across the ERP</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-700 active:scale-95 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

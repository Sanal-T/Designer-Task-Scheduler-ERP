import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Fuel, Zap, Check, AlertCircle, RefreshCw, MapPin, Plus, Trash2 } from 'lucide-react';

export const FUEL_PRIORITY = [
  'Petrol',
  'Diesel',
  'Premium Petrol',
  'Premium Diesel',
  'EV',
  'CNG',
  'LPG'
];

export default function DailyFuelRatesModal({
  isOpen,
  onClose,
  isLight = false,
  currentUser,
  onRatesUpdated
}) {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  // Add Fuel Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFuel, setNewFuel] = useState({
    fuel_type: '',
    rate: '',
    unit: 'L'
  });
  const [adding, setAdding] = useState(false);

  const sortRates = (list) => {
    return (list || []).slice().sort((a, b) => {
      const indexA = FUEL_PRIORITY.indexOf(a.fuel_type);
      const indexB = FUEL_PRIORITY.indexOf(b.fuel_type);
      const posA = indexA === -1 ? 99 : indexA;
      const posB = indexB === -1 ? 99 : indexB;
      return posA - posB;
    });
  };

  const fetchRates = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/sourcing/fuel-rates');
      if (res.ok) {
        const json = await res.json();
        setRates(sortRates(json));
      }
    } catch (e) {
      console.error('Error fetching fuel rates:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchRates();
      setStatusMsg(null);
      setShowAddForm(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleRateChange = (fuelType, newVal) => {
    setRates(prev => prev.map(r => r.fuel_type === fuelType ? { ...r, rate: newVal } : r));
  };

  // Add a new custom fuel type
  const handleAddNewFuel = async (e) => {
    e.preventDefault();
    const trimmed = newFuel.fuel_type.trim();
    if (!trimmed || !newFuel.rate) return;

    try {
      setAdding(true);
      const res = await fetch('/api/sourcing/fuel-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fuel_type: trimmed,
          rate: Number(newFuel.rate),
          unit: newFuel.unit || 'L',
          updated_by: currentUser?.name || 'Fleet Manager'
        })
      });

      if (res.ok) {
        const data = await res.json();
        const updated = sortRates(data.rates || rates);
        setRates(updated);
        setNewFuel({ fuel_type: '', rate: '', unit: 'L' });
        setShowAddForm(false);
        setStatusMsg(`Fuel type '${trimmed}' added successfully!`);
        if (onRatesUpdated) onRatesUpdated(updated);
      } else {
        alert('Failed to add fuel type');
      }
    } catch (err) {
      alert('Error adding fuel: ' + err.message);
    } finally {
      setAdding(false);
    }
  };

  // Delete a fuel type
  const handleDeleteFuel = async (id, fuelType) => {
    if (!confirm(`Delete fuel type "${fuelType}" from active fleet rates?`)) return;

    try {
      const res = await fetch(`/api/sourcing/fuel-rates/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        const data = await res.json();
        const updated = sortRates(data.rates || rates.filter(r => r.id !== id));
        setRates(updated);
        setStatusMsg(`Fuel type '${fuelType}' deleted.`);
        if (onRatesUpdated) onRatesUpdated(updated);
      } else {
        alert('Failed to delete fuel type');
      }
    } catch (err) {
      alert('Error deleting fuel: ' + err.message);
    }
  };

  // Save all updated rates
  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch('/api/sourcing/fuel-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rates: rates.map(r => ({
            fuel_type: r.fuel_type,
            rate: Number(r.rate) || 0,
            unit: r.unit || 'L'
          })),
          updated_by: currentUser?.name || 'Fleet Manager'
        })
      });

      if (res.ok) {
        const data = await res.json();
        setStatusMsg('Daily rates updated successfully!');
        if (onRatesUpdated) onRatesUpdated(data.rates || rates);
        setTimeout(() => {
          onClose();
        }, 600);
      } else {
        alert('Failed to update fuel rates');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating rates: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const getFuelBadgeColor = (type) => {
    switch (type) {
      case 'Petrol': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'Diesel': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'Premium Petrol': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'Premium Diesel': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'EV': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'CNG': return 'bg-teal-500/10 text-teal-500 border-teal-500/20';
      case 'LPG': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100200] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-backdrop-fade overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl border shadow-2xl p-5 sm:p-6 flex flex-col max-h-[92vh] overflow-hidden ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/30' : 'bg-[#1c2128] border-slate-700 text-white shadow-black/80'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5 flex-wrap">
                <h3 className="font-heading font-black text-base">Today's Daily Fuel Rates</h3>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-[10px] flex items-center space-x-1">
                  <MapPin className="w-2.5 h-2.5" />
                  <span>Thodupuzha, Idukki</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Petrol and Diesel prioritized (revises daily at 6:00 AM)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
            <span className="text-xs text-slate-400">Loading daily fuel rates...</span>
          </div>
        ) : (
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto pr-1 flex flex-col space-y-4">
            
            {/* Top Toolbar: Add Fuel Type Button */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400">
                Active Fuel Types ({rates.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/30 flex items-center space-x-1 cursor-pointer transition"
              >
                {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showAddForm ? 'Cancel Add' : 'Add Fuel Type'}</span>
              </button>
            </div>

            {/* Inline Add Fuel Form */}
            {showAddForm && (
              <div className={`p-3.5 rounded-2xl border space-y-3 animate-fade-slide ${
                isLight ? 'bg-amber-50/60 border-amber-300' : 'bg-amber-950/20 border-amber-800/60'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-700 dark:text-amber-400">Add New Fleet Fuel Category</span>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Fuel Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Bio-Diesel"
                      value={newFuel.fuel_type}
                      onChange={(e) => setNewFuel({ ...newFuel, fuel_type: e.target.value })}
                      className={`w-full mt-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                        isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-slate-700'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Rate (₹)</label>
                    <div className="relative mt-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={newFuel.rate}
                        onChange={(e) => setNewFuel({ ...newFuel, rate: e.target.value })}
                        className={`w-full pl-6 pr-2 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                          isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-slate-700'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Unit</label>
                    <select
                      value={newFuel.unit}
                      onChange={(e) => setNewFuel({ ...newFuel, unit: e.target.value })}
                      className={`w-full mt-1 px-2 py-1.5 rounded-xl text-xs font-bold border ${
                        isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-slate-700'
                      }`}
                    >
                      <option value="L">L (Liter)</option>
                      <option value="kg">kg (Kilogram)</option>
                      <option value="kWh">kWh (Electric)</option>
                      <option value="m³">m³ (Cubic Meter)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={adding || !newFuel.fuel_type || !newFuel.rate}
                    onClick={handleAddNewFuel}
                    className="px-3 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {adding ? 'Adding...' : 'Save Fuel Type'}
                  </button>
                </div>
              </div>
            )}

            {/* Fuel Rates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rates.map((r) => {
                const isEV = r.fuel_type === 'EV';
                return (
                  <div
                    key={r.id || r.fuel_type}
                    className={`p-3 rounded-2xl border transition-all relative group ${
                      isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-1.5 min-w-0 pr-1">
                        {isEV ? <Zap className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> : <Fuel className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                          {r.fuel_type}
                        </span>
                      </div>
                      
                      <div className="flex items-center space-x-1.5 shrink-0">
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border uppercase ${getFuelBadgeColor(r.fuel_type)}`}>
                          {r.unit}
                        </span>
                        {/* Delete Fuel Type Option */}
                        <button
                          type="button"
                          onClick={() => handleDeleteFuel(r.id, r.fuel_type)}
                          title={`Delete fuel type "${r.fuel_type}"`}
                          className="p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer transition opacity-70 group-hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={r.rate}
                        onChange={(e) => handleRateChange(r.fuel_type, e.target.value)}
                        placeholder="0.00"
                        className={`w-full pl-7 pr-3 py-2 rounded-xl text-xs font-mono font-bold border transition ${
                          isLight ? 'bg-white border-slate-200 text-slate-900 focus:border-amber-500' : 'bg-[#161b22] border-slate-700 text-white focus:border-amber-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {statusMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center space-x-2">
                <Check className="w-4 h-4" />
                <span>{statusMsg}</span>
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px] space-y-1">
              <div className="flex items-center space-x-1 font-bold text-slate-700 dark:text-slate-300">
                <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                <span>Automated Sync Across Fleet</span>
              </div>
              <p>
                When updated, newly recorded fuel logs for all matching fleet vehicles will automatically use today's rate as their default benchmark.
              </p>
            </div>

            <div className="pt-3 mt-auto border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : "Save Today's Rates"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}

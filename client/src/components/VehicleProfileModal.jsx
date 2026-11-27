import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Truck, Fuel, Gauge, Calendar, AlertTriangle, ShieldCheck, CheckCircle2, 
  Clock, Plus, Trash2, Edit2, X, RefreshCw, FileText, ChevronRight, 
  Activity, DollarSign, Check, AlertCircle, ArrowUpRight, Zap, Info, MapPin, User,
  Box, ExternalLink, Upload
} from 'lucide-react';
import { useEscapeKey } from '../utils/escapeStack';
import { exportAoaToExcel } from '../utils/excelExport';
import DailyFuelRatesModal, { FUEL_PRIORITY } from './DailyFuelRatesModal';

function formatDateDisplay(isoStr) {
  if (!isoStr) return 'Not Set';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export default function VehicleProfileModal({
  vehicleId,
  initialTab = 'compliance', // 'compliance' | 'fuel' | 'odometer' | 'edit'
  onClose,
  onVehicleUpdated,
  onUpdate,
  isLight = true,
  currentUser = null
}) {
  const triggerUpdate = useCallback(() => {
    if (onVehicleUpdated) onVehicleUpdated();
    if (onUpdate) onUpdate();
  }, [onVehicleUpdated, onUpdate]);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // Sub-modal states
  const [showAddFuel, setShowAddFuel] = useState(false);
  const [showAddOdometer, setShowAddOdometer] = useState(false);
  const [showDailyRatesModal, setShowDailyRatesModal] = useState(false);
  const [fuelRates, setFuelRates] = useState([]);
  const [odometerInputMode, setOdometerInputMode] = useState('new_reading'); // 'new_reading' | 'add_km'

  // Fuel Form state
  const [fuelForm, setFuelForm] = useState({
    fuel_date: new Date().toISOString().split('T')[0],
    odometer_reading: '',
    liters: '',
    total_amount: '',
    price_per_liter: '90.00',
    is_full_tank: true,
    station_name: 'HPCL Fuel Station, Kalamassery',
    payment_mode: 'Company Card',
    logged_by: currentUser?.name || 'Ajeesh Vijayan',
    notes: ''
  });

  // Odometer Form state
  const [odometerForm, setOdometerForm] = useState({
    log_date: new Date().toISOString().split('T')[0],
    reading: '',
    km_added: '',
    logged_by: currentUser?.name || 'Ajeesh Vijayan',
    purpose: 'Material transport & site dispatch',
    notes: ''
  });

  // Edit Vehicle Form state
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Fetch complete profile from backend
  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/profile`);
      if (!res.ok) {
        throw new Error('Failed to load vehicle profile data.');
      }
      const json = await res.json();
      setData(json);
      setEditForm({
        name: json.vehicle.name || '',
        reg_no: json.vehicle.reg_no || '',
        type: json.vehicle.type || 'Pickup Truck',
        fuel_type: json.vehicle.fuel_type || 'Diesel',
        status: json.vehicle.status || 'available',
        service_status: json.vehicle.service_status || 'Good Condition',
        current_odometer: json.vehicle.current_odometer || 0,
        rc_expiry: json.vehicle.rc_expiry || '',
        rc_number: json.vehicle.rc_number || '',
        permit_expiry: json.vehicle.permit_expiry || '',
        permit_no: json.vehicle.permit_no || '',
        insurance_policy_no: json.vehicle.insurance_policy_no || '',
        insurance_provider: json.vehicle.insurance_provider || '',
        insurance_expiry: json.vehicle.insurance_expiry || '',
        pollution_cert_no: json.vehicle.pollution_cert_no || '',
        pollution_expiry: json.vehicle.pollution_expiry || '',
        fitness_cert_no: json.vehicle.fitness_cert_no || '',
        fitness_expiry: json.vehicle.fitness_expiry || '',
        road_tax_no: json.vehicle.road_tax_no || '',
        road_tax_expiry: json.vehicle.road_tax_expiry || '',
        next_service_odometer: json.vehicle.next_service_odometer || '',
        next_service_date: json.vehicle.next_service_date || '',
        notes: json.vehicle.notes || '',
        model_3d_url: json.vehicle.model_3d_url || '',
        color: json.vehicle.color || 'black'
      });

      if (json.fuel_rates) {
        const sorted = (json.fuel_rates || []).slice().sort((a, b) => {
          const indexA = FUEL_PRIORITY.indexOf(a.fuel_type);
          const indexB = FUEL_PRIORITY.indexOf(b.fuel_type);
          return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
        });
        setFuelRates(sorted);
      }
      const vehicleFuelType = json.vehicle?.fuel_type || 'Diesel';
      const matchedRate = json.fuel_rates?.find(r => r.fuel_type.toLowerCase() === vehicleFuelType.toLowerCase())?.rate;
      const latestPrice = matchedRate 
        ? String(matchedRate) 
        : (json.fuel_logs?.[0]?.price_per_liter ? String(json.fuel_logs[0].price_per_liter) : (vehicleFuelType.toLowerCase().includes('petrol') ? '115.34' : '104.06'));

      setFuelForm(prev => ({
        ...prev,
        odometer_reading: json.vehicle.current_odometer ? String(json.vehicle.current_odometer) : '',
        price_per_liter: latestPrice
      }));
      setOdometerForm(prev => ({
        ...prev,
        reading: json.vehicle.current_odometer ? String(json.vehicle.current_odometer) : ''
      }));
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEscapeKey(() => {
    if (showDailyRatesModal) {
      setShowDailyRatesModal(false);
    } else if (showAddOdometer) {
      setShowAddOdometer(false);
    } else if (showAddFuel) {
      setShowAddFuel(false);
    } else {
      onClose();
    }
  }, true);

  // Quick update vehicle fuel type (outside the modal)
  const handleUpdateVehicleFuelType = async (newType) => {
    try {
      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/fuel-type`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuel_type: newType })
      });
      if (res.ok) {
        const matched = fuelRates?.find(r => r.fuel_type.toLowerCase() === newType.toLowerCase());
        if (matched) {
          setFuelForm(prev => ({ ...prev, price_per_liter: String(matched.rate) }));
        }
        await fetchProfile();
        triggerUpdate();
      }
    } catch (e) {
      console.error('Error updating vehicle fuel type:', e);
    }
  };

  // Handle Fuel submit
  const handleFuelSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...fuelForm,
        odometer_reading: Number(fuelForm.odometer_reading),
        liters: Number(fuelForm.liters),
        total_amount: Number(fuelForm.total_amount),
        price_per_liter: Number(fuelForm.price_per_liter) || (Number(fuelForm.total_amount) / Number(fuelForm.liters)),
        is_full_tank: fuelForm.is_full_tank ? 1 : 0
      };

      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/fuel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json();
        alert(errJson.error || 'Failed to record fuel log.');
        return;
      }

      setShowAddFuel(false);
      setFuelForm(prev => ({ ...prev, liters: '', total_amount: '', notes: '' }));
      await fetchProfile();
      triggerUpdate();
    } catch (err) {
      alert('Error recording fuel log: ' + err.message);
    }
  };

  // Handle Odometer submit
  const handleOdometerSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        log_date: odometerForm.log_date,
        logged_by: odometerForm.logged_by,
        purpose: odometerForm.purpose,
        notes: odometerForm.notes
      };

      if (odometerInputMode === 'new_reading') {
        payload.reading = Number(odometerForm.reading);
      } else {
        payload.km_added = Number(odometerForm.km_added);
      }

      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/odometer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json();
        alert(errJson.error || 'Failed to update odometer.');
        return;
      }

      setShowAddOdometer(false);
      setOdometerForm(prev => ({ ...prev, km_added: '', notes: '' }));
      await fetchProfile();
      triggerUpdate();
    } catch (err) {
      alert('Error logging odometer: ' + err.message);
    }
  };

  // Handle Edit Vehicle submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setSavingEdit(true);
      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });

      if (!res.ok) {
        const errJson = await res.json();
        alert(errJson.error || 'Failed to update vehicle.');
        return;
      }

      await fetchProfile();
      triggerUpdate();
      setActiveTab('compliance');
    } catch (err) {
      alert('Error updating vehicle: ' + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete fuel log
  const handleDeleteFuelLog = async (logId) => {
    if (!confirm('Are you sure you want to delete this fuel log?')) return;
    try {
      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/fuel/${logId}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchProfile();
        triggerUpdate();
      }
    } catch (err) {
      alert('Error deleting fuel log: ' + err.message);
    }
  };

  // Delete odometer log
  const handleDeleteOdoLog = async (logId) => {
    if (!confirm('Are you sure you want to delete this odometer log?')) return;
    try {
      const res = await fetch(`/api/sourcing/vehicles/${vehicleId}/odometer/${logId}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchProfile();
        triggerUpdate();
      }
    } catch (err) {
      alert('Error deleting odometer log: ' + err.message);
    }
  };

  const v = data?.vehicle;
  const compliance = data?.compliance || [];
  const fuelLogs = data?.fuel_logs || [];
  const odoLogs = data?.odometer_logs || [];

  // Expiry analysis (1-month advance reminders)
  const expiredDocs = compliance.filter(c => c.status === 'expired');
  const expiringSoonDocs = compliance.filter(c => c.status === 'expiring_soon'); // <= 30 days

  // Export Fuel History to Excel
  const handleExportFuelExcel = () => {
    if (!fuelLogs || fuelLogs.length === 0) return;
    const headers = ['Date', 'Vehicle', 'Reg No', 'Odometer (km)', 'KM Driven', 'Liters (L)', 'Cost (INR)', 'Price/L (INR)', 'Mileage (km/L)', 'Cost/km (INR)', 'Full Tank', 'Fuel Station', 'Logged By', 'Notes'];
    const rows = fuelLogs.map(l => [
      l.fuel_date, v?.name, v?.reg_no, l.odometer_reading, l.km_since_last_fuel || 0, l.liters, l.total_amount, l.price_per_liter || 0, l.mileage_km_per_liter || 0, l.cost_per_km || 0, l.is_full_tank ? 'Yes' : 'No', l.station_name || '', l.logged_by || '', l.notes || ''
    ]);
    exportAoaToExcel(`Fuel_Logs_${v?.reg_no || 'Vehicle'}_${new Date().toISOString().split('T')[0]}.xlsx`, 'Fuel History', [headers, ...rows]);
  };

  const mainModalPortal = typeof document !== 'undefined' ? createPortal(
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 transform ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/80'
        }`}
      >
        {/* MODAL HEADER */}
        <div className={`px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 ${
          isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/25 shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                <h2 className="font-heading font-black text-xl tracking-tight">
                  {v?.name || 'Loading Vehicle Profile...'}
                </h2>
                {v?.reg_no && (
                  <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    {v.reg_no}
                  </span>
                )}
                {v?.type && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {v.type} • {v.fuel_type}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center space-x-2">
                <span>Fleet Status: <strong className="uppercase text-emerald-600 dark:text-emerald-400">{v?.status || 'available'}</strong></span>
                <span>•</span>
                <span>Odometer: <strong className="text-slate-700 dark:text-slate-200 font-mono font-bold">{(v?.current_odometer || 0).toLocaleString()} km</strong></span>
                {v?.avg_mileage > 0 && (
                  <>
                    <span>•</span>
                    <span>Avg Mileage: <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">{v.avg_mileage} km/L</strong></span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={fetchProfile}
              title="Refresh Vehicle Data"
              className="p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close (Esc)"
              className="p-2 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 1-MONTH ADVANCE NOTIFICATION BANNER (When expiries exist) */}
        {(expiredDocs.length > 0 || expiringSoonDocs.length > 0) && (
          <div className={`px-6 py-2.5 border-b flex items-center justify-between text-xs font-bold gap-3 ${
            expiredDocs.length > 0
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
          }`}>
            <div className="flex items-center space-x-2">
              <AlertTriangle className={`w-4 h-4 shrink-0 ${expiredDocs.length > 0 ? 'text-rose-600 animate-pulse' : 'text-amber-500'}`} />
              <span>
                {expiredDocs.length > 0 ? (
                  <strong>URGENT: {expiredDocs.map(d => d.label).join(', ')} has EXPIRED! Immediate renewal required.</strong>
                ) : (
                  <strong>1-MONTH ADVANCE REMINDER: {expiringSoonDocs.map(d => `${d.label} (due in ${d.days ?? d.km_remaining} ${d.days !== undefined ? 'days' : 'km'})`).join(', ')}. Action required soon.</strong>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('compliance')}
              className="underline font-black hover:opacity-80 shrink-0 cursor-pointer"
            >
              View Dates Schedule &rarr;
            </button>
          </div>
        )}

        {/* NAVIGATION TABS */}
        <div className={`px-6 pt-3 border-b flex items-center space-x-2 overflow-x-auto no-scrollbar shrink-0 ${
          isLight ? 'bg-slate-100/50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer border-b-2 -mb-px ${
              activeTab === 'compliance'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-white dark:bg-[#161b22] font-black shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Important Dates & Compliance</span>
            {(expiredDocs.length > 0 || expiringSoonDocs.length > 0) && (
              <span className={`w-2 h-2 rounded-full ${expiredDocs.length > 0 ? 'bg-rose-500 animate-pulse' : 'bg-amber-400'}`} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fuel')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer border-b-2 -mb-px ${
              activeTab === 'fuel'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-white dark:bg-[#161b22] font-black shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Fuel className="w-3.5 h-3.5" />
            <span>Fuel Updates & Mileage</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              {fuelLogs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('odometer')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer border-b-2 -mb-px ${
              activeTab === 'odometer'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-white dark:bg-[#161b22] font-black shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>Odometer & KM Log</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              {odoLogs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center space-x-2 cursor-pointer border-b-2 -mb-px ${
              activeTab === 'edit'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-white dark:bg-[#161b22] font-black shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Vehicle Details</span>
          </button>
        </div>

        {/* MODAL BODY CONTENT */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock p-4 sm:p-6 space-y-6">

          {/* ========================================================================= */}
          {/* TAB 1: IMPORTANT DATES & EXPIRY COMPLIANCE SCHEDULE                        */}
          {/* ========================================================================= */}
          {activeTab === 'compliance' && (
            <div className="space-y-6 animate-fade-slide">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-heading font-black text-base">
                    Company Vehicle Expiry & Compliance Schedule
                  </h3>
                  <p className="text-xs text-slate-400">
                    Complete renewal timeline for Insurance, Pollution Certificate, Fitness Certificate, Road Tax and Periodic Service.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className="px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 self-start sm:self-auto cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Update Expiry Dates</span>
                </button>
              </div>

              {/* Document Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. Registration Validity (RC) */}
                {(() => {
                  const rc = compliance.find(c => c.type === 'rc_validity');
                  const isExp = rc?.status === 'expired';
                  const isSoon = rc?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Registration Validity (RC)
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : rc?.days !== null && rc?.days !== undefined ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30' : 'bg-slate-500/10 text-slate-400'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : rc?.days !== null && rc?.days !== undefined ? 'Active' : 'Not Set'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          RC Certificate / Validity
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          RC No: {v?.rc_number || v?.reg_no || 'Standard RTO'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Registration Expiry</div>
                          <div className="font-semibold">{formatDateDisplay(v?.rc_expiry)}</div>
                        </div>
                        {rc?.days !== null && rc?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {rc.days < 0 ? `${Math.abs(rc.days)}d ago` : `${rc.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Vehicle Permit */}
                {(() => {
                  const pmt = compliance.find(c => c.type === 'permit');
                  const isExp = pmt?.status === 'expired';
                  const isSoon = pmt?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Vehicle Permit
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : pmt?.days !== null && pmt?.days !== undefined ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30' : 'bg-slate-500/10 text-slate-400'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : pmt?.days !== null && pmt?.days !== undefined ? 'Active' : 'Not Set'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          Route &amp; Goods Permit
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          Permit No: {v?.permit_no || 'Commercial Permit'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Permit Validity</div>
                          <div className="font-semibold">{formatDateDisplay(v?.permit_expiry)}</div>
                        </div>
                        {pmt?.days !== null && pmt?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {pmt.days < 0 ? `${Math.abs(pmt.days)}d ago` : `${pmt.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Insurance Policy */}
                {(() => {
                  const ins = compliance.find(c => c.type === 'insurance');
                  const isExp = ins?.status === 'expired';
                  const isSoon = ins?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Vehicle Insurance
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : 'Active'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          {v?.insurance_provider || 'Insurance Provider Unassigned'}
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          Policy: {v?.insurance_policy_no || 'No Policy Number'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Expiry Date</div>
                          <div className="font-semibold">{formatDateDisplay(v?.insurance_expiry)}</div>
                        </div>
                        {ins?.days !== null && ins?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {ins.days < 0 ? `${Math.abs(ins.days)}d ago` : `${ins.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Pollution Certificate (PUCC) */}
                {(() => {
                  const puc = compliance.find(c => c.type === 'pollution');
                  const isExp = puc?.status === 'expired';
                  const isSoon = puc?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Pollution Details (PUCC)
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : 'Active'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          Emission Test Certificate
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          PUCC No: {v?.pollution_cert_no || 'Pending Upload'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Expiry Date</div>
                          <div className="font-semibold">{formatDateDisplay(v?.pollution_expiry)}</div>
                        </div>
                        {puc?.days !== null && puc?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {puc.days < 0 ? `${Math.abs(puc.days)}d ago` : `${puc.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Fitness Certificate */}
                {(() => {
                  const fit = compliance.find(c => c.type === 'fitness');
                  const isExp = fit?.status === 'expired';
                  const isSoon = fit?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Fitness Certificate (FC)
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : 'Active'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          RTO Vehicle Fitness
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          FC No: {v?.fitness_cert_no || 'Pending Record'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Expiry Date</div>
                          <div className="font-semibold">{formatDateDisplay(v?.fitness_expiry)}</div>
                        </div>
                        {fit?.days !== null && fit?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {fit.days < 0 ? `${Math.abs(fit.days)}d ago` : `${fit.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 4. Road Tax */}
                {(() => {
                  const tax = compliance.find(c => c.type === 'road_tax');
                  const isExp = tax?.status === 'expired';
                  const isSoon = tax?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Road Tax (Token)
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                          }`}>
                            {isExp ? 'Expired' : isSoon ? '1-Mo Reminder' : 'Active'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          Motor Vehicle Tax Token
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          Tax No: {v?.road_tax_no || 'KL RTO Standard'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Tax Validity Date</div>
                          <div className="font-semibold">{formatDateDisplay(v?.road_tax_expiry)}</div>
                        </div>
                        {tax?.days !== null && tax?.days !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-emerald-600 bg-emerald-500/10'
                          }`}>
                            {tax.days < 0 ? `${Math.abs(tax.days)}d ago` : `${tax.days} days left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 5. Scheduled Maintenance / Service Due */}
                {(() => {
                  const srvDate = compliance.find(c => c.type === 'service_date');
                  const srvKm = compliance.find(c => c.type === 'service_km');
                  const isExp = srvDate?.status === 'expired' || srvKm?.status === 'expired';
                  const isSoon = srvDate?.status === 'expiring_soon' || srvKm?.status === 'expiring_soon';
                  return (
                    <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition ${
                      isExp 
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/40' 
                        : isSoon 
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/40' 
                        : isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Scheduled Maintenance
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isExp ? 'bg-rose-500 text-white animate-pulse' : isSoon ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                          }`}>
                            {isExp ? 'Service Due' : isSoon ? 'Due Soon' : 'Good Health'}
                          </span>
                        </div>
                        <div className="font-heading font-black text-sm">
                          Engine Oil & Filter Service
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          Target: {v?.next_service_odometer ? `${v.next_service_odometer.toLocaleString()} km` : 'Not set'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Target Date</div>
                          <div className="font-semibold">{formatDateDisplay(v?.next_service_date)}</div>
                        </div>
                        {srvKm?.km_remaining !== undefined && (
                          <div className={`font-mono text-xs font-bold px-2 py-1 rounded-lg ${
                            isExp ? 'text-rose-600 bg-rose-500/10' : isSoon ? 'text-amber-600 bg-amber-500/10' : 'text-slate-600 bg-slate-500/10'
                          }`}>
                            {srvKm.km_remaining < 0 ? `${Math.abs(srvKm.km_remaining)} km overdue` : `${srvKm.km_remaining} km left`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: FUEL UPDATES & EFFICIENT MILEAGE CALCULATION                         */}
          {/* ========================================================================= */}
          {activeTab === 'fuel' && (
            <div className="space-y-6 animate-fade-slide">
              {/* Summary Mileage & Efficiency Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className={`p-4 rounded-2xl border transition ${isLight ? 'bg-slate-50/80 border-slate-200/90 shadow-2xs' : 'bg-[#1c2128] border-slate-800'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Efficient Mileage
                    </span>
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Zap className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black tracking-tight mt-1 font-mono">
                    {v?.avg_mileage > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400">{v.avg_mileage} <span className="text-sm font-sans font-bold">km/L</span></span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 text-xl font-sans font-semibold">Pending Data</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium mt-1">
                    {v?.avg_mileage > 0 ? 'Full-tank verified yield' : 'Requires 2 full refuels to calculate'}
                  </div>
                </div>

                <div className={`p-4 rounded-2xl border transition ${isLight ? 'bg-slate-50/80 border-slate-200/90 shadow-2xs' : 'bg-[#1c2128] border-slate-800'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Running Cost / KM
                    </span>
                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <DollarSign className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black tracking-tight mt-1 font-mono">
                    {fuelLogs.length > 0 && fuelLogs[0].cost_per_km > 0 ? (
                      <span className="text-amber-600 dark:text-amber-400">₹{fuelLogs[0].cost_per_km} <span className="text-sm font-sans font-bold">/km</span></span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 text-xl font-sans font-semibold">—</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium mt-1">
                    {fuelLogs.length > 0 && fuelLogs[0].cost_per_km > 0 ? 'Average operational fuel expense' : 'No fuel logs recorded yet'}
                  </div>
                </div>

                <div className={`p-4 rounded-2xl border transition ${isLight ? 'bg-slate-50/80 border-slate-200/90 shadow-2xs' : 'bg-[#1c2128] border-slate-800'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Total Fuel Spent
                    </span>
                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Fuel className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-slate-900 dark:text-white mt-1 font-mono">
                    ₹{(v?.total_fuel_cost || 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium mt-1">
                    {(v?.total_fuel_liters || 0).toLocaleString()} Liters cumulative
                  </div>
                </div>

                <div className={`p-4 rounded-2xl border transition ${isLight ? 'bg-slate-50/80 border-slate-200/90 shadow-2xs' : 'bg-[#1c2128] border-slate-800'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Current Odometer
                    </span>
                    <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <Gauge className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-slate-900 dark:text-white mt-1 font-mono">
                    {(v?.current_odometer || 0).toLocaleString()} <span className="text-sm font-sans font-bold text-slate-400">km</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium mt-1">
                    Latest verified benchmark
                  </div>
                </div>
              </div>

              {/* Outside Record Fuel Window: Assigned Fuel Type Option & Daily Rates */}
              {(() => {
                const currentType = v?.fuel_type || 'Diesel';
                const rateObj = (fuelRates || []).find(r => r.fuel_type.toLowerCase() === currentType.toLowerCase());
                const currentRate = rateObj?.rate || (currentType === 'Petrol' ? 106.50 : 94.50);
                const currentUnit = rateObj?.unit || 'L';
                return (
                  <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    isLight ? 'bg-amber-50/40 border-amber-200/80 shadow-2xs' : 'bg-[#1c2128] border-slate-800'
                  }`}>
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black shrink-0 shadow-xs">
                        <Fuel className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Vehicle Fuel Type:</label>
                          <select
                            value={currentType}
                            onChange={(e) => handleUpdateVehicleFuelType(e.target.value)}
                            className={`px-3 py-1 rounded-xl text-xs font-black border cursor-pointer ${
                              isLight ? 'bg-white border-amber-300 text-slate-900 shadow-2xs' : 'bg-[#21262d] border-[#30363d] text-white'
                            }`}
                          >
                            {Array.from(new Set([...FUEL_PRIORITY, ...(fuelRates || []).map(r => r.fuel_type)])).filter(Boolean).map(ft => (
                              <option key={ft} value={ft}>{ft}</option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Fuel profile determines daily benchmarks & running yield for this vehicle.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 self-end md:self-auto shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-mono font-bold text-slate-400 block">
                          Today's {currentType} Rate (Daily)
                        </span>
                        <span className="text-base font-mono font-black text-amber-600 dark:text-amber-400">
                          ₹{currentRate} <span className="text-xs font-normal font-sans text-slate-400">/ {currentUnit}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDailyRatesModal(true)}
                        className="px-3 py-2 rounded-xl border text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center space-x-1.5 transition active:scale-95"
                        title="Fuel rates change daily. Click to edit today's rates."
                      >
                        <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                        <span>Update Daily Rates</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Action Bar */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <div>
                  <h4 className="font-heading font-black text-sm">Fuel Updates & Refueling History</h4>
                  <p className="text-xs text-slate-400">Records of fuel filled, prices, distance traveled between fuel stops, and computed mileage.</p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportFuelExcel}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer hidden sm:flex items-center space-x-1"
                  >
                    <span>Export Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddFuel(true)}
                    className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Fuel Record</span>
                  </button>
                </div>
              </div>

              {/* Fuel Logs Table */}
              <div className="border rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                        isLight ? 'bg-slate-50 text-slate-600' : 'bg-[#1c2128] text-slate-400 border-slate-800'
                      }`}>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4 font-mono">Odometer</th>
                        <th className="py-3 px-4 font-mono">Trip Distance</th>
                        <th className="py-3 px-4 font-mono">Fuel (L)</th>
                        <th className="py-3 px-4 font-mono">Total Cost</th>
                        <th className="py-3 px-4 font-mono text-center">Computed Mileage</th>
                        <th className="py-3 px-4 font-mono">Cost/KM</th>
                        <th className="py-3 px-4">Station / Notes</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                      {fuelLogs.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 px-4 text-center">
                            <div className="max-w-md mx-auto flex flex-col items-center">
                              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                                <Fuel className="w-6 h-6" />
                              </div>
                              <h5 className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                                No Refueling Records Found
                              </h5>
                              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                                Track fuel receipts, price per liter, and trip distances to automatically calculate this vehicle's km/L yield and running cost per km.
                              </p>
                              <button
                                type="button"
                                onClick={() => setShowAddFuel(true)}
                                className="mt-4 px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-bold shadow-md flex items-center space-x-1.5 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>Record First Refueling</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        fuelLogs.map((l) => (
                          <tr key={l.id} className="hover:bg-amber-500/5 transition">
                            <td className="py-3 px-4 whitespace-nowrap font-semibold">
                              {l.fuel_date}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                              {l.odometer_reading.toLocaleString()} km
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap text-slate-500">
                              {l.km_since_last_fuel > 0 ? `+${l.km_since_last_fuel} km` : '—'}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold whitespace-nowrap text-slate-900 dark:text-white">
                              {l.liters} L
                            </td>
                            <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                              ₹{l.total_amount.toLocaleString()}
                              {l.price_per_liter && (
                                <span className="text-[10px] text-slate-400 block font-normal">₹{l.price_per_liter}/L</span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono font-black text-center whitespace-nowrap">
                              {l.mileage_km_per_liter > 0 ? (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                  {l.mileage_km_per_liter} km/L
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px] font-normal">First / Partial</span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap text-amber-600 dark:text-amber-400">
                              {l.cost_per_km > 0 ? `₹${l.cost_per_km}/km` : '—'}
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <div className="font-semibold truncate">{l.station_name || 'Station'}</div>
                              {l.notes && <div className="text-[10px] text-slate-400 truncate">{l.notes}</div>}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleDeleteFuelLog(l.id)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete Log"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: ODOMETER & KM LOG                                                   */}
          {/* ========================================================================= */}
          {activeTab === 'odometer' && (
            <div className="space-y-6 animate-fade-slide">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-heading font-black text-sm">Odometer Reading & KM Progress</h4>
                  <p className="text-xs text-slate-400">Audit trail of odometer milestones, distance additions, site visits and daily trip readings.</p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setOdometerInputMode('add_km');
                      setShowAddOdometer(true);
                    }}
                    className="px-3.5 py-2 rounded-xl border text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Trip KM</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOdometerInputMode('new_reading');
                      setShowAddOdometer(true);
                    }}
                    className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Gauge className="w-4 h-4" />
                    <span>Update Odometer</span>
                  </button>
                </div>
              </div>

              {/* Current Odometer Highlight */}
              <div className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between flex-wrap gap-4 ${
                isLight ? 'bg-gradient-to-r from-amber-50/80 to-orange-50/80 border-amber-200/80' : 'bg-[#1c2128] border-slate-800'
              }`}>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Live Verified Odometer
                  </div>
                  <div className="text-3xl sm:text-4xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white mt-1">
                    {(v?.current_odometer || 0).toLocaleString()} <span className="text-sm font-sans font-bold text-slate-400">km</span>
                  </div>
                </div>

                <div className="flex items-center space-x-4 text-xs font-bold text-slate-500">
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase">Total Entries</span>
                    <span className="font-mono text-base text-slate-800 dark:text-slate-200">{odoLogs.length} Records</span>
                  </div>
                  {v?.next_service_odometer && (
                    <div>
                      <span className="block text-[10px] text-slate-400 uppercase">Next Service At</span>
                      <span className="font-mono text-base text-amber-600 dark:text-amber-400">{v.next_service_odometer.toLocaleString()} km</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Odometer Logs Table */}
              <div className="border rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                        isLight ? 'bg-slate-50 text-slate-600' : 'bg-[#1c2128] text-slate-400 border-slate-800'
                      }`}>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4 font-mono">Odometer Reading</th>
                        <th className="py-3 px-4 font-mono">KM Added</th>
                        <th className="py-3 px-4">Trip Purpose / Location</th>
                        <th className="py-3 px-4">Logged By</th>
                        <th className="py-3 px-4">Notes</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                      {odoLogs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 px-4 text-center">
                            <div className="max-w-md mx-auto flex flex-col items-center">
                              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                                <Gauge className="w-6 h-6" />
                              </div>
                              <h5 className="font-heading font-bold text-sm text-slate-900 dark:text-white">
                                No Odometer Entries Logged
                              </h5>
                              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                                Keep a verified audit trail of trip distances, job site deliveries, and periodic service intervals.
                              </p>
                              <div className="flex items-center space-x-2.5 mt-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOdometerInputMode('add_km');
                                    setShowAddOdometer(true);
                                  }}
                                  className="px-3.5 py-2 rounded-xl border text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center space-x-1.5"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add Trip KM</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOdometerInputMode('new_reading');
                                    setShowAddOdometer(true);
                                  }}
                                  className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-bold shadow-md cursor-pointer flex items-center space-x-1.5"
                                >
                                  <Gauge className="w-4 h-4" />
                                  <span>Update Reading</span>
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        odoLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-amber-500/5 transition">
                            <td className="py-3 px-4 whitespace-nowrap font-semibold">
                              {log.log_date}
                            </td>
                            <td className="py-3 px-4 font-mono font-black text-sm whitespace-nowrap">
                              {log.reading.toLocaleString()} km
                            </td>
                            <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                              {log.km_added > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400">+{log.km_added} km</span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-medium">
                              {log.purpose || 'Routine Checkpoint'}
                            </td>
                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                              {log.logged_by || 'Transport'}
                            </td>
                            <td className="py-3 px-4 text-slate-400 text-[11px] max-w-xs truncate">
                              {log.notes || '—'}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleDeleteOdoLog(log.id)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete Log"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: EDIT VEHICLE DETAILS & SPECIFICATIONS                               */}
          {/* ========================================================================= */}
          {activeTab === 'edit' && editForm && (
            <form onSubmit={handleEditSubmit} className="space-y-4 animate-fade-slide">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h4 className="font-heading font-black text-sm">Vehicle Specifications & Document Information</h4>
                <span className="text-xs text-slate-400 font-mono">{editForm.reg_no}</span>
              </div>

              {/* General Specs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400">Vehicle Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Registration Number</label>
                  <input
                    type="text"
                    required
                    value={editForm.reg_no}
                    onChange={(e) => setEditForm({ ...editForm, reg_no: e.target.value.toUpperCase() })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Vehicle Type</label>
                  <input
                    type="text"
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Fuel Type</label>
                  <select
                    value={editForm.fuel_type}
                    onChange={(e) => setEditForm({ ...editForm, fuel_type: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  >
                    {Array.from(new Set([...FUEL_PRIORITY, ...(fuelRates || []).map(r => r.fuel_type)])).filter(Boolean).map(ft => (
                      <option key={ft} value={ft}>{ft}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status and Health */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400">Body Color</label>
                  <select
                    value={editForm.color || 'black'}
                    onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  >
                    <option value="black">Black (Deep / Metallic)</option>
                    <option value="white">White</option>
                    <option value="silver">Silver / Grey</option>
                    <option value="red">Red</option>
                    <option value="blue">Blue</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Fleet Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  >
                    <option value="available">Available</option>
                    <option value="on_trip">On Trip</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Service Health</label>
                  <input
                    type="text"
                    value={editForm.service_status}
                    onChange={(e) => setEditForm({ ...editForm, service_status: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400">Current Odometer (km)</label>
                  <input
                    type="number"
                    value={editForm.current_odometer}
                    onChange={(e) => setEditForm({ ...editForm, current_odometer: Number(e.target.value) })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
              </div>

              {/* 1. Registration Validity & RC Certificate (Col B) */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  1. Registration Validity &amp; RC Certificate (RC Book)
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">RC / Registration Certificate No</label>
                    <input
                      type="text"
                      placeholder="e.g. RC-KL-38-K-0864"
                      value={editForm.rc_number}
                      onChange={(e) => setEditForm({ ...editForm, rc_number: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Registration Validity Date</label>
                    <input
                      type="date"
                      value={editForm.rc_expiry}
                      onChange={(e) => setEditForm({ ...editForm, rc_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Road Tax (Tax Date - Col C) */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  2. Road Tax (Motor Vehicle Tax)
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Road Tax Token / Challan No</label>
                    <input
                      type="text"
                      placeholder="e.g. TAX-KL-2024-9981"
                      value={editForm.road_tax_no}
                      onChange={(e) => setEditForm({ ...editForm, road_tax_no: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Road Tax Validity Date (Tax Date)</label>
                    <input
                      type="date"
                      value={editForm.road_tax_expiry}
                      onChange={(e) => setEditForm({ ...editForm, road_tax_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* 3. Vehicle Permit (Permit - Col D) */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  3. Commercial Vehicle Permit
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Permit Number</label>
                    <input
                      type="text"
                      placeholder="e.g. KL-PERMIT-2024-551"
                      value={editForm.permit_no}
                      onChange={(e) => setEditForm({ ...editForm, permit_no: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Permit Validity Date</label>
                    <input
                      type="date"
                      value={editForm.permit_expiry}
                      onChange={(e) => setEditForm({ ...editForm, permit_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* 4. Insurance Policy Details (Insurance - Col E) */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  4. Insurance Policy Details
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Policy Number</label>
                    <input
                      type="text"
                      placeholder="e.g. BA-458921-2026"
                      value={editForm.insurance_policy_no}
                      onChange={(e) => setEditForm({ ...editForm, insurance_policy_no: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Insurance Provider</label>
                    <input
                      type="text"
                      placeholder="e.g. Bajaj Allianz / New India"
                      value={editForm.insurance_provider}
                      onChange={(e) => setEditForm({ ...editForm, insurance_provider: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Insurance Expiry Date</label>
                    <input
                      type="date"
                      value={editForm.insurance_expiry}
                      onChange={(e) => setEditForm({ ...editForm, insurance_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* 5. Pollution & Fitness Details (Col F) */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  5. Pollution (PUCC) &amp; Fitness Certificates
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Pollution (PUCC) No</label>
                    <input
                      type="text"
                      placeholder="e.g. KL07-PUCC-882190"
                      value={editForm.pollution_cert_no}
                      onChange={(e) => setEditForm({ ...editForm, pollution_cert_no: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Pollution Expiry Date</label>
                    <input
                      type="date"
                      value={editForm.pollution_expiry}
                      onChange={(e) => setEditForm({ ...editForm, pollution_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Fitness (FC) Certificate No</label>
                    <input
                      type="text"
                      placeholder="e.g. FC-KL07-2024-0012"
                      value={editForm.fitness_cert_no}
                      onChange={(e) => setEditForm({ ...editForm, fitness_cert_no: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Fitness Expiry Date</label>
                    <input
                      type="date"
                      value={editForm.fitness_expiry}
                      onChange={(e) => setEditForm({ ...editForm, fitness_expiry: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* 6. Periodic Service Targets & Maintenance */}
              <div className="pt-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                  6. Periodic Service Targets &amp; Maintenance
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Next Service Target Date</label>
                    <input
                      type="date"
                      value={editForm.next_service_date}
                      onChange={(e) => setEditForm({ ...editForm, next_service_date: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400">Next Service Odometer (km)</label>
                    <input
                      type="number"
                      placeholder="e.g. 50000"
                      value={editForm.next_service_odometer}
                      onChange={(e) => setEditForm({ ...editForm, next_service_odometer: Number(e.target.value) })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-400">Notes &amp; Vehicle Inventory</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('compliance')}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save All Vehicle Details'}
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      {mainModalPortal}

      {/* ========================================================================= */}
      {/* SUB-MODAL 1: ADD FUEL UPDATE MODAL                                        */}
      {/* ========================================================================= */}
      {showAddFuel && typeof document !== 'undefined' && createPortal(
        <div 
          onClick={() => setShowAddFuel(false)}
          className="fixed inset-0 z-[100100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overscroll-contain modal-scroll-lock animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl p-5 sm:p-6 overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/30' : 'bg-[#1c2128] border-slate-700 text-white shadow-black/80'
            }`}
          >
            <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base">Record Fuel Update & Mileage</h3>
                  <p className="text-[11px] text-slate-400 font-mono">{v?.name} • {v?.reg_no}</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowAddFuel(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFuelSubmit} className="space-y-3.5 overflow-y-auto pr-1 flex-1 flex flex-col">
              <div className="space-y-3.5 flex-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Date of Refueling</label>
                    <input
                      type="date"
                      required
                      value={fuelForm.fuel_date}
                      onChange={(e) => setFuelForm({ ...fuelForm, fuel_date: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400">Odometer at Fueling (km)</label>
                    <input
                      type="number"
                      required
                      placeholder={`Current: ${v?.current_odometer || 0}`}
                      value={fuelForm.odometer_reading}
                      onChange={(e) => setFuelForm({ ...fuelForm, odometer_reading: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Total Fuel Cost (₹)</label>
                    <div className="relative mt-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="e.g. 1000"
                        value={fuelForm.total_amount}
                        onChange={(e) => {
                          const amt = e.target.value;
                          const p = Number(fuelForm.price_per_liter);
                          let computedLiters = '';
                          if (amt !== '' && p > 0) {
                            computedLiters = (Number(amt) / p).toFixed(2);
                          }
                          setFuelForm(prev => ({ ...prev, total_amount: amt, liters: computedLiters }));
                        }}
                        className={`w-full pl-7 pr-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                        }`}
                      />
                    </div>
                    {/* Quick rupee preset chips: strictly 1000, 2000, 3000 */}
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-medium">Quick:</span>
                      {[1000, 2000, 3000].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            const p = Number(fuelForm.price_per_liter) || 0;
                            const computedLiters = p > 0 ? (val / p).toFixed(2) : fuelForm.liters;
                            setFuelForm(prev => ({
                              ...prev,
                              total_amount: String(val),
                              liters: computedLiters
                            }));
                          }}
                          className={`text-[10px] px-2.5 py-0.5 rounded-lg border font-mono font-bold transition-all cursor-pointer ${
                            Number(fuelForm.total_amount) === val
                              ? 'bg-amber-500/20 text-amber-500 border-amber-500/50 shadow-xs'
                              : isLight 
                                ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200' 
                                : 'bg-[#21262d] text-slate-300 border-[#30363d] hover:bg-[#30363d]'
                          }`}
                        >
                          ₹{val.toLocaleString('en-IN')}
                        </button>
                      ))}
                    </div>

                    {/* Calculation of amount below fuel cost when liters are entered */}
                    {fuelForm.liters && fuelForm.price_per_liter && (
                      <p className="text-[10px] text-slate-400 mt-1.5 font-mono truncate">
                        {fuelForm.liters} L × ₹{fuelForm.price_per_liter} = ₹{fuelForm.total_amount || (Number(fuelForm.liters) * Number(fuelForm.price_per_liter)).toFixed(2)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400">Fuel Quantity (Liters)</label>
                    <div className="relative mt-1">
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="e.g. 13.26"
                        value={fuelForm.liters}
                        onChange={(e) => {
                          const l = e.target.value;
                          const p = Number(fuelForm.price_per_liter);
                          let computedCost = '';
                          if (l !== '' && p > 0) {
                            computedCost = (Number(l) * p).toFixed(2);
                          }
                          setFuelForm(prev => ({ ...prev, liters: l, total_amount: computedCost }));
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                        }`}
                      />
                    </div>

                    {/* Calculation of liters below fuel quantity when amount is entered */}
                    {fuelForm.total_amount && fuelForm.price_per_liter && (
                      <p className="text-[10px] text-slate-400 mt-1.5 font-mono truncate">
                        ₹{fuelForm.total_amount} ÷ ₹{fuelForm.price_per_liter}/L = {fuelForm.liters || (Number(fuelForm.total_amount) / Number(fuelForm.price_per_liter)).toFixed(2)} L
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-400">Price Per Liter (₹/L)</label>
                    <div className="relative mt-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        value={fuelForm.price_per_liter}
                        onChange={(e) => {
                          const newPrice = e.target.value;
                          const p = Number(newPrice);
                          setFuelForm(prev => {
                            let updated = { ...prev, price_per_liter: newPrice };
                            if (p > 0) {
                              if (prev.total_amount) {
                                updated.liters = (Number(prev.total_amount) / p).toFixed(2);
                              } else if (prev.liters) {
                                updated.total_amount = (Number(prev.liters) * p).toFixed(2);
                              }
                            }
                            return updated;
                          });
                        }}
                        className={`w-full pl-7 pr-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400">Payment Mode</label>
                    <select
                      value={fuelForm.payment_mode}
                      onChange={(e) => setFuelForm({ ...fuelForm, payment_mode: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    >
                      <option value="Company Card">Company Card</option>
                      <option value="Fastag Fuel">Fastag Fuel</option>
                      <option value="UPI / GPay">UPI / GPay</option>
                      <option value="PetroCard">PetroCard</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400">Fuel Station Name & Location</label>
                  <input
                    type="text"
                    value={fuelForm.station_name}
                    onChange={(e) => setFuelForm({ ...fuelForm, station_name: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>

                {/* Live Distance & Mileage Projection */}
                {(() => {
                  const odo = Number(fuelForm.odometer_reading);
                  const lastOdo = v?.current_odometer || 0;
                  const qty = Number(fuelForm.liters);
                  const dist = (odo && odo > lastOdo) ? (odo - lastOdo) : 0;
                  const projMileage = (dist > 0 && qty > 0) ? (dist / qty).toFixed(2) : null;
                  return (
                    <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                      projMileage 
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        : isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}>
                      <div>
                        <span className="block text-[10px] uppercase font-mono opacity-70">Calculated Trip Distance</span>
                        <span>{dist > 0 ? `+${dist} km driven` : 'Benchmark entry'}</span>
                      </div>
                      {projMileage && (
                        <div className="text-right">
                          <span className="block text-[10px] uppercase font-mono opacity-70">Mileage Yield</span>
                          <span className="font-mono text-sm font-black">{projMileage} km/L</span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="pt-3 mt-auto border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddFuel(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md cursor-pointer"
                >
                  Save Fuel Record & Calculate Mileage
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* SUB-MODAL 2: ADD ODOMETER READING / ADD KM MODAL                          */}
      {/* ========================================================================= */}
      {showAddOdometer && typeof document !== 'undefined' && createPortal(
        <div 
          onClick={() => setShowAddOdometer(false)}
          className="fixed inset-0 z-[100100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overscroll-contain modal-scroll-lock animate-backdrop-fade"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl p-5 sm:p-6 overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/30' : 'bg-[#1c2128] border-slate-700 text-white shadow-black/80'
            }`}
          >
            <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Gauge className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base">
                    {odometerInputMode === 'add_km' ? 'Add KM Traveled' : 'Update Odometer Reading'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono">Current: {(v?.current_odometer || 0).toLocaleString()} km</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowAddOdometer(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Toggle */}
            <div className={`p-1 rounded-xl border flex items-center space-x-1 mb-4 shrink-0 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setOdometerInputMode('new_reading')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  odometerInputMode === 'new_reading' ? 'bg-white dark:bg-[#161b22] text-amber-600 dark:text-amber-400 shadow-xs' : 'text-slate-500'
                }`}
              >
                New Total Reading (km)
              </button>
              <button
                type="button"
                onClick={() => setOdometerInputMode('add_km')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  odometerInputMode === 'add_km' ? 'bg-white dark:bg-[#161b22] text-amber-600 dark:text-amber-400 shadow-xs' : 'text-slate-500'
                }`}
              >
                + Add Trip KM
              </button>
            </div>

            <form onSubmit={handleOdometerSubmit} className="space-y-3.5 overflow-y-auto pr-1 flex-1 flex flex-col">
              <div className="space-y-3.5 flex-1">
                <div>
                  <label className="text-xs font-bold text-slate-400">Date of Log</label>
                  <input
                    type="date"
                    required
                    value={odometerForm.log_date}
                    onChange={(e) => setOdometerForm({ ...odometerForm, log_date: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>

                {odometerInputMode === 'new_reading' ? (
                  <div>
                    <label className="text-xs font-bold text-slate-400">New Odometer Reading (km)</label>
                    <input
                      type="number"
                      required
                      placeholder={`Current: ${v?.current_odometer || 0}`}
                      value={odometerForm.reading}
                      onChange={(e) => setOdometerForm({ ...odometerForm, reading: e.target.value })}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-bold text-slate-400">KM Added to Trip (+km)</label>
                    <input
                      type="number"
                      required
                      placeholder="e.g. 120"
                      value={odometerForm.km_added}
                      onChange={(e) => {
                        const added = Number(e.target.value) || 0;
                        const current = v?.current_odometer || 0;
                        setOdometerForm({
                          ...odometerForm,
                          km_added: e.target.value,
                          reading: String(current + added)
                        });
                      }}
                      className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}
                    />
                    <div className="text-[11px] text-slate-400 mt-1 font-mono">
                      Resulting Odometer: <strong className="text-amber-600 dark:text-amber-400">{((v?.current_odometer || 0) + (Number(odometerForm.km_added) || 0)).toLocaleString()} km</strong>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-400">Trip Purpose / Client / Location</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acrylic sheets delivery to Thrissur site"
                    value={odometerForm.purpose}
                    onChange={(e) => setOdometerForm({ ...odometerForm, purpose: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400">Notes / Remarks</label>
                  <input
                    type="text"
                    placeholder="Optional trip notes..."
                    value={odometerForm.notes}
                    onChange={(e) => setOdometerForm({ ...odometerForm, notes: e.target.value })}
                    className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
              </div>

              <div className="pt-3 mt-auto border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddOdometer(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-premium-primary text-white text-xs font-black shadow-md cursor-pointer"
                >
                  Save Odometer Reading
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* SUB-MODAL 3: DAILY FUEL RATES (Set daily rates for Petrol, Diesel, EV, etc.) */}
      <DailyFuelRatesModal
        isOpen={showDailyRatesModal}
        onClose={() => setShowDailyRatesModal(false)}
        currentUser={currentUser}
        isLight={isLight}
        onRatesUpdated={(newRates) => {
          setFuelRates(newRates);
          const currentType = v?.fuel_type || 'Diesel';
          const matched = newRates.find(r => r.fuel_type.toLowerCase() === currentType.toLowerCase());
          if (matched) {
            setFuelForm(prev => ({ ...prev, price_per_liter: String(matched.rate) }));
          }
          fetchProfile();
          triggerUpdate();
        }}
      />
    </>
  );
}

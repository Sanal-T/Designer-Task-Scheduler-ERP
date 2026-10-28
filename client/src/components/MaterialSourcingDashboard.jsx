import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Truck,
  Users,
  FileText,
  Receipt,
  Navigation,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Edit2,
  Trash2,
  Phone,
  Mail,
  Building2,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  X,
  ExternalLink,
  Download,
  Check,
  MapPin,
  ArrowRight,
  Shield,
  Fuel,
  Wrench,
  AlertCircle,
  Package,
  Layers,
  Sparkles,
  CreditCard,
  UserCheck
} from 'lucide-react';
import { exportAoaToExcel } from '../utils/excelExport';
import ConfirmModal from './ConfirmModal';
import SpotlightCard from './ios/SpotlightCard';
import VehicleProfileModal from './VehicleProfileModal';
import WhatsAppDispatchModal from './WhatsAppDispatchModal';
import FleetComplianceWatchModal from './FleetComplianceWatchModal';
import { useNavigate, useLocation } from 'react-router-dom';

function formatCurrency(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '—';
  try {
    const [y, m, d] = dateStr.split('-');
    if (y && m && d) {
      const date = new Date(Number(y), Number(m) - 1, Number(d));
      return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch (e) {}
  return dateStr;
}

function getCategoryInfo(rawCat) {
  const cat = String(rawCat || '').trim();
  const upper = cat.toUpperCase();
  if (upper === 'TR' || (upper.includes('TRANSPORT') && !upper.includes('NON'))) {
    return { badge: 'TR', title: 'Transport', full: 'Transport (TR)' };
  }
  if (upper === 'NT' || upper.includes('NON-TRANSPORT') || upper.includes('NON TRANSPORT')) {
    return { badge: 'NT', title: 'Non-Transport', full: 'Non-Transport (NT)' };
  }
  if (upper.includes('HAZMAT') || upper.includes('HAZARDOUS')) {
    return { badge: 'HAZ', title: 'Hazardous Goods', full: 'Hazardous (HazMat)' };
  }
  if (upper.includes('PSV')) {
    return { badge: 'PSV', title: 'PSV Badge', full: 'PSV Badge' };
  }
  if (upper.includes('HILL')) {
    return { badge: 'HILL', title: 'Hill Driving', full: 'Hill Driving' };
  }
  return { 
    badge: cat ? cat.slice(0, 4).toUpperCase() : 'GEN', 
    title: cat || 'General', 
    full: cat || 'General' 
  };
}

export default function MaterialSourcingDashboard({
  currentUser,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();

  // Route URL to tab mapping
  const getTabFromPath = (pathname) => {
    const clean = (pathname || '').replace(/\/+$/, '').toLowerCase();
    if (clean.endsWith('/drivers')) return 'drivers';
    if (clean.endsWith('/vehicles')) return 'vehicles';
    return 'allocations'; // default
  };

  const getPathForTab = (tab) => {
    switch (tab) {
      case 'drivers': return '/sourcing/drivers';
      case 'vehicles': return '/sourcing/vehicles';
      case 'allocations':
      default: return '/sourcing/allocations';
    }
  };

  const activeTab = getTabFromPath(location.pathname);

  // Normalize /sourcing to /sourcing/allocations
  useEffect(() => {
    const clean = (location.pathname || '').replace(/\/+$/, '');
    if (clean === '/sourcing') {
      navigate('/sourcing/allocations', { replace: true });
    }
  }, [location.pathname, navigate]);

  const handleTabChange = (newTab) => {
    setSearchQuery('');
    navigate(getPathForTab(newTab), { preventScrollReset: true });
  };

  // Data collections
  const [stats, setStats] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals state
  const [driverModal, setDriverModal] = useState({ isOpen: false, driver: null });
  const [vehicleModal, setVehicleModal] = useState({ isOpen: false, vehicle: null });
  const [allocationModal, setAllocationModal] = useState({ isOpen: false, allocation: null });
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Advanced Fleet Profile, Expiry Watch & WhatsApp Dispatch Modals
  const [reminders, setReminders] = useState(null);
  const [profileVehicleModal, setProfileVehicleModal] = useState({ isOpen: false, vehicleId: null, initialTab: 'compliance' });
  const [complianceWatchModalOpen, setComplianceWatchModalOpen] = useState(false);
  const [whatsAppModal, setWhatsAppModal] = useState({ isOpen: false, trip: null });

  // Fetch all Sourcing Data
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [resStats, resDrivers, resVehicles, resAllocs, resReminders] = await Promise.all([
        fetch('/api/sourcing/stats').then(r => r.json()),
        fetch('/api/sourcing/drivers').then(r => r.json()),
        fetch('/api/sourcing/vehicles').then(r => r.json()),
        fetch('/api/sourcing/allocations').then(r => r.json()),
        fetch('/api/sourcing/vehicles/reminders').then(r => r.json()).catch(() => null)
      ]);

      setStats(resStats);
      setDrivers(resDrivers || []);
      setVehicles(resVehicles || []);
      setAllocations(resAllocs || []);
      setReminders(resReminders);
    } catch (err) {
      console.error('Error fetching material sourcing data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Real-time updates sync via window/socket events
  useEffect(() => {
    const handleSourcingUpdate = () => {
      fetchAllData();
    };
    window.addEventListener('sourcing_update', handleSourcingUpdate);
    return () => window.removeEventListener('sourcing_update', handleSourcingUpdate);
  }, [fetchAllData]);

  // Filtered lists
  const filteredDrivers = useMemo(() => {
    let list = [...drivers];
    if (statusFilter !== 'all') {
      list = list.filter(d => d.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(d => 
        (d.name || '').toLowerCase().includes(q) ||
        (d.phone || '').toLowerCase().includes(q) ||
        (d.license_no || '').toLowerCase().includes(q) ||
        (d.notes || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [drivers, statusFilter, searchQuery]);

  const filteredVehicles = useMemo(() => {
    let list = [...vehicles];
    if (statusFilter !== 'all') {
      list = list.filter(v => v.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(v => 
        (v.name || '').toLowerCase().includes(q) ||
        (v.reg_no || '').toLowerCase().includes(q) ||
        (v.type || '').toLowerCase().includes(q) ||
        (v.service_status || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [vehicles, statusFilter, searchQuery]);

  const filteredAllocations = useMemo(() => {
    let list = [...allocations];
    if (statusFilter !== 'all') {
      list = list.filter(a => a.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(a => 
        (a.client_name || '').toLowerCase().includes(q) ||
        (a.allocation_no || '').toLowerCase().includes(q) ||
        (a.driver_name || '').toLowerCase().includes(q) ||
        (a.vehicle_name || '').toLowerCase().includes(q) ||
        (a.vehicle_reg_no || '').toLowerCase().includes(q) ||
        (a.purpose || '').toLowerCase().includes(q) ||
        (a.pickup_location || '').toLowerCase().includes(q) ||
        (a.drop_location || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [allocations, statusFilter, searchQuery]);

  // Quick Trip Status Handler
  const handleUpdateAllocationStatus = async (allocationId, newStatus) => {
    try {
      const res = await fetch(`/api/sourcing/allocations/${allocationId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchAllData();
      }
    } catch (e) {
      console.error('Error updating allocation status:', e);
    }
  };

  // Quick Delete Handler
  const handleDeleteItem = async () => {
    if (!deleteConfirm) return;
    const { endpoint, id } = deleteConfirm;
    try {
      const res = await fetch(`${endpoint}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setDeleteConfirm(null);
        fetchAllData();
      }
    } catch (e) {
      console.error('Error deleting item:', e);
    }
  };

  // Export current tab to Excel
  const handleExportTab = () => {
    const today = new Date().toISOString().split('T')[0];
    if (activeTab === 'allocations') {
      const headers = ['Client / Company / Location', 'Trip Date', 'Status', 'Driver Name', 'Driver Phone', 'Vehicle', 'Reg No', 'Purpose', 'Pickup Location', 'Drop Location', 'Start Time', 'Expected Return'];
      const rows = filteredAllocations.map(a => [
        a.client_name || a.drop_location || a.purpose, a.trip_date, a.status.toUpperCase(), a.driver_name, a.driver_phone, a.vehicle_name, a.vehicle_reg_no, a.purpose, a.pickup_location, a.drop_location, a.start_time, a.expected_return
      ]);
      exportAoaToExcel([headers, ...rows], `Driver_Allocations_${today}`);
    } else if (activeTab === 'drivers') {
      const headers = ['Name', 'Phone', 'Status', 'License No', 'Validity Details', 'Blood Group', 'Emergency Contact', 'Emergency Relation', 'Notes'];
      const rows = filteredDrivers.map(d => {
        const cleanEmergency = d.emergency_contact ? d.emergency_contact.replace(/\s*\(.*\)/, '').trim() : '';
        const rel = d.emergency_contact_relation || (d.emergency_contact?.match(/\(([^)]+)\)/)?.[1] || '');
        let validitiesText = '';
        if (d.license_validities) {
          try {
            const arr = typeof d.license_validities === 'string' ? JSON.parse(d.license_validities) : d.license_validities;
            if (Array.isArray(arr) && arr.length > 0) {
              validitiesText = arr.map(v => {
                const info = getCategoryInfo(v.category || v.mode);
                return `${info.full}: ${v.expiry_date || 'N/A'}`;
              }).join(' | ');
            }
          } catch {
            validitiesText = d.license_expiry || '';
          }
        }
        if (!validitiesText) validitiesText = d.license_expiry || '';
        return [
          d.name, d.phone, d.status.toUpperCase(), d.license_no, validitiesText, d.blood_group, cleanEmergency, rel, d.notes
        ];
      });
      exportAoaToExcel([headers, ...rows], `Company_Drivers_Roster_${today}`);
    } else if (activeTab === 'vehicles') {
      const headers = ['Vehicle Name', 'Reg No', 'Type', 'Fuel', 'Status', 'Service Health', 'Odometer (km)', 'Insurance Expiry', 'Fitness Expiry', 'Pollution Expiry'];
      const rows = filteredVehicles.map(v => [
        v.name, v.reg_no, v.type, v.fuel_type, v.status.toUpperCase(), v.service_status, v.current_odometer, v.insurance_expiry, v.fitness_expiry, v.pollution_expiry
      ]);
      exportAoaToExcel([headers, ...rows], `Company_Vehicles_Fleet_${today}`);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-12 space-y-3 sm:space-y-4 animate-fade-slide">
      {/* Header Banner */}
      <div className={`p-3.5 sm:p-4 lg:p-5 rounded-2xl sm:rounded-3xl border shadow-lg relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div className={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div className={`absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div className="space-y-1 sm:space-y-1.5">
            <div className="flex items-center space-x-2.5">
              <div className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                isLight ? 'bg-amber-50 text-amber-600 border-amber-200/80 shadow-2xs' : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/30 text-amber-400'
              }`}>
                <Truck className="w-4 h-4" />
              </div>
              <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-sm ${
                isLight ? 'bg-amber-50/80 border-amber-200/80 text-amber-700 shadow-2xs' : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}>
                <Sparkles className="w-3 h-3 mr-1 text-amber-500" />
                <span>Sourcing &amp; Fleet Section</span>
              </div>
            </div>

            <h1 className={`text-base sm:text-lg lg:text-xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              Material Sourcing &amp; Fleet Logistics
            </h1>
            <p className={`text-[11px] sm:text-xs max-w-2xl lg:max-w-3xl font-normal leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              Fleet dispatch tracking, driver allocations, company vehicle health, and procurement logistics.
            </p>
          </div>

          {/* Action Buttons Toolbar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setAllocationModal({ isOpen: true, allocation: null })}
              className="ios-btn-spring px-3.5 sm:px-4 py-1.5 sm:py-2 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow-md shadow-amber-500/25 flex items-center justify-center space-x-1.5 transition cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>+ Allocate Trip</span>
            </button>

            <button
              type="button"
              onClick={() => setDriverModal({ isOpen: true, driver: null })}
              className={`ios-btn-spring px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                isLight ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs' : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-amber-500" />
              <span>+ Add Driver</span>
            </button>

            <button
              type="button"
              onClick={() => setVehicleModal({ isOpen: true, vehicle: null })}
              className={`ios-btn-spring px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                isLight ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs' : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5 text-amber-500" />
              <span>+ Add Vehicle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sourcing Executive KPI Ribbon (ReactBits SpotlightCard & iOS Squircle) */}
      <div className="grid gap-3 sm:gap-3.5 grid-cols-1 sm:grid-cols-3">
        {/* 1. Trip Allocations */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(245, 158, 11, 0.15)"
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer ${
            activeTab === 'allocations'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
          onClick={() => { handleTabChange('allocations'); setStatusFilter('all'); }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Driver Allocations</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-xs">
              <Navigation className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {allocations.length}
          </div>
          <div className="mt-2 flex items-center">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 truncate">
              {allocations.filter(a => a.status === 'on_trip').length} Active Trips • {allocations.filter(a => a.status === 'scheduled').length} Scheduled
            </span>
          </div>
        </SpotlightCard>

        {/* 2. Drivers Roster */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(245, 158, 11, 0.15)"
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer ${
            activeTab === 'drivers'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
          onClick={() => { handleTabChange('drivers'); setStatusFilter('all'); }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Drivers Roster</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-xs">
              <Users className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {drivers.length}
          </div>
          <div className="mt-2 flex items-center">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 truncate">
              {drivers.filter(d => d.status === 'available').length} Ready • {drivers.filter(d => d.status === 'on_duty').length} Assigned
            </span>
          </div>
        </SpotlightCard>

        {/* 3. Vehicle Fleet */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(245, 158, 11, 0.15)"
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer ${
            activeTab === 'vehicles'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
          onClick={() => { handleTabChange('vehicles'); setStatusFilter('all'); }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Vehicle Fleet</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-xs">
              <Truck className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {vehicles.length}
          </div>
          <div className="mt-2 flex items-center">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 truncate">
              {vehicles.filter(v => v.status === 'available').length} Vehicles Available • {vehicles.filter(v => v.status === 'in_use').length} On Duty
            </span>
          </div>
        </SpotlightCard>
      </div>

      {/* Primary Workflow Tabs (iOS Segmented Track & Spring Haptics) */}
      <div className={`p-1.5 rounded-[20px] border flex items-center space-x-1.5 overflow-x-auto no-scrollbar scroll-smooth transition-all ${
        isLight 
          ? 'bg-black/[0.04] border-black/[0.06] shadow-inner' 
          : 'bg-white/[0.05] border-white/[0.08] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]'
      }`}>
        <button
          type="button"
          onClick={() => handleTabChange('allocations')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'allocations'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <Navigation className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Driver Allocations</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'allocations'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {allocations.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('drivers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'drivers'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Drivers Roster</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'drivers'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {drivers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('vehicles')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'vehicles'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <Truck className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Vehicle Fleet</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'vehicles'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {vehicles.length}
          </span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        {/* Status Filter Segmented Controls */}
        <div className={`p-1 rounded-xl border flex items-center space-x-1 overflow-x-auto no-scrollbar shrink-0 ${
          isLight ? 'bg-black/[0.04] border-black/[0.06]' : 'bg-white/[0.05] border-white/[0.08]'
        }`}>
          {(activeTab === 'allocations'
            ? ['all', 'on_trip', 'scheduled', 'completed', 'cancelled']
            : activeTab === 'drivers'
            ? ['all', 'available', 'on_duty', 'on_leave']
            : ['all', 'available', 'in_use', 'maintenance']
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ios-btn-spring select-none shrink-0 ${
                statusFilter === st
                  ? 'btn-premium-primary text-white shadow-xs'
                  : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/70' : 'text-slate-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Search & Export Buttons */}
        <div className="flex items-center space-x-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className={`w-full pl-8 pr-7 py-1.5 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white' : 'bg-[#21262d] border-[#30363d] text-white'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportTab}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 border ios-btn-spring cursor-pointer select-none shrink-0 ${
              isLight ? 'bg-white/80 hover:bg-slate-100 border-slate-300 text-slate-700 shadow-2xs' : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            }`}
            title="Export this section to Excel"
          >
            <Download className="w-3.5 h-3.5 text-amber-500" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: DRIVER ALLOCATION & LIVE TRIPS                                  */}
      {/* ========================================================================= */}
      {activeTab === 'allocations' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAllocations.length === 0 ? (
              <div className="col-span-full p-10 text-center border border-dashed rounded-[24px] text-slate-400 text-xs font-semibold">
                No driver trip allocations found. Click "+ Allocate Trip" above to schedule a dispatch.
              </div>
            ) : (
              filteredAllocations.map((a) => {
                const isOnTrip = a.status === 'on_trip';
                const isCompleted = a.status === 'completed';
                const isCancelled = a.status === 'cancelled';

                return (
                  <div
                    key={a.id}
                    className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 transition-all ios-card-interactive ${
                      isOnTrip
                        ? isLight ? 'bg-amber-50/50 border-amber-300 ring-1 ring-amber-400/30' : 'bg-[#1c1917] border-amber-700/60 ring-1 ring-amber-500/20'
                        : isCompleted
                        ? isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
                        : isLight ? 'bg-white/95 border-slate-200 hover:border-amber-300' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                    }`}
                  >
                    {/* Allocation Card Header */}
                    <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-2">
                          <div className="flex items-center space-x-1.5 min-w-0">
                            <Building2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                              {a.client_name || a.drop_location || a.purpose || 'Client Trip'}
                            </h4>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border shrink-0 ${
                            isOnTrip
                              ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse font-black'
                              : isCompleted
                              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                              : isCancelled
                              ? 'bg-rose-500/10 text-rose-600 border-rose-500/30'
                              : 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                          }`}>
                            {a.status === 'on_trip' ? '● ON TRIP' : a.status}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-400 mt-1 flex items-center space-x-1.5">
                          <Calendar className="w-3 h-3" />
                          <span>{formatDateDisplay(a.trip_date)}</span>
                          {a.start_time && (
                            <>
                              <span>•</span>
                              <Clock className="w-3 h-3" />
                              <span>{a.start_time}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Card Edit/Delete Actions */}
                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAllocationModal({ isOpen: true, allocation: a })}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer transition"
                          title="Edit Allocation"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({
                            title: 'Delete Trip Allocation',
                            message: `Are you sure you want to delete allocation for "${a.client_name || a.purpose}"?`,
                            endpoint: '/api/sourcing/allocations',
                            id: a.id
                          })}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer transition"
                          title="Delete Allocation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Trip Purpose & Notes */}
                    <div className="space-y-1">
                      <h4 className="text-sm font-heading font-black text-slate-900 dark:text-white line-clamp-2">
                        {a.purpose}
                      </h4>
                      {a.notes && (
                        <p className="text-[11px] text-slate-400 line-clamp-1 italic">
                          "{a.notes}"
                        </p>
                      )}
                    </div>

                    {/* Logistics Assignment Row */}
                    <div className="grid grid-cols-2 gap-2 text-xs py-2 px-3 rounded-xl bg-slate-50/70 dark:bg-[#161b22]/70 border border-slate-100 dark:border-slate-800">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center space-x-1">
                          <Users className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                          <span>Driver</span>
                        </div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 truncate text-[11px]">
                          {a.driver_name}
                        </div>
                        {a.driver_phone && (
                          <a href={`tel:${a.driver_phone}`} className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 mt-0.5">
                            <Phone className="w-2.5 h-2.5" />
                            <span>{a.driver_phone}</span>
                          </a>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center space-x-1">
                          <Truck className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                          <span>Vehicle</span>
                        </div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 truncate text-[11px]">
                          {a.vehicle_name}
                        </div>
                        <div className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                          {a.vehicle_reg_no}
                        </div>
                      </div>
                    </div>

                    {/* Route Details */}
                    {(a.pickup_location || a.drop_location) && (
                      <div className="text-[11px] space-y-0.5 text-slate-500 dark:text-slate-400">
                        {a.pickup_location && (
                          <div className="flex items-center space-x-1.5 truncate">
                            <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="truncate"><strong>From:</strong> {a.pickup_location}</span>
                          </div>
                        )}
                        {a.drop_location && (
                          <div className="flex items-center space-x-1.5 truncate">
                            <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                            <span className="truncate"><strong>To:</strong> {a.drop_location}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Trip Status Quick Switcher Buttons */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 font-medium">
                        By {a.allocated_by_name || 'Ajeesh Vijayan'}
                      </span>

                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setWhatsAppModal({ isOpen: true, trip: a })}
                          className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px] flex items-center space-x-1 cursor-pointer transition shadow-2xs"
                          title="Dispatch trip details via WhatsApp"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-500" />
                          <span>WhatsApp</span>
                        </button>
                        {a.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateAllocationStatus(a.id, 'on_trip')}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] cursor-pointer shadow-xs transition"
                          >
                            Start Trip &rarr;
                          </button>
                        )}
                        {a.status === 'on_trip' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateAllocationStatus(a.id, 'completed')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer shadow-xs transition flex items-center space-x-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Complete</span>
                          </button>
                        )}
                        {a.status !== 'completed' && a.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateAllocationStatus(a.id, 'cancelled')}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 font-semibold text-[11px] cursor-pointer transition"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: COMPANY DRIVERS ROSTER                                          */}
      {/* ========================================================================= */}
      {activeTab === 'drivers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredDrivers.length === 0 ? (
            <div className="col-span-full p-10 text-center border border-dashed rounded-[24px] text-slate-400 text-xs font-semibold">
              No company drivers registered. Click "+ Add Driver" above to register a driver.
            </div>
          ) : (
            filteredDrivers.map((d) => {
              const isAvailable = d.status === 'available';
              const isOnTrip = d.status === 'on_trip';
              const validities = (() => {
                if (d.license_validities) {
                  try {
                    const arr = typeof d.license_validities === 'string' ? JSON.parse(d.license_validities) : d.license_validities;
                    if (Array.isArray(arr) && arr.length > 0) {
                      return arr.filter(v => v.expiry_date || v.category || v.mode);
                    }
                  } catch {
                    // ignore
                  }
                }
                return d.license_expiry ? [{ category: 'Transport (TR)', expiry_date: d.license_expiry }] : [];
              })();

              return (
                <div
                  key={d.id}
                  className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 transition-all ios-card-interactive ${
                    isLight ? 'bg-white/95 border-slate-200 hover:border-amber-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-sm flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
                        {d.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                          {d.name}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDriverModal({ isOpen: true, driver: d })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer"
                        title="Edit Driver"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm({
                          title: 'Delete Driver',
                          message: `Are you sure you want to delete driver profile for "${d.name}"?`,
                          endpoint: '/api/sourcing/drivers',
                          id: d.id
                        })}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Delete Driver"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Status & Contact */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-400">Status:</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                        isAvailable
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                          : isOnTrip
                          ? 'bg-amber-500/15 text-amber-600 border-amber-500/40 animate-pulse'
                          : 'bg-slate-500/10 text-slate-500 border-slate-500/30'
                      }`}>
                        {d.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-400">Phone:</span>
                      <a href={`tel:${d.phone}`} className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1">
                        <Phone className="w-3 h-3" />
                        <span>{d.phone}</span>
                      </a>
                    </div>

                    {d.license_no && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400">License:</span>
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">{d.license_no}</span>
                      </div>
                    )}

                    {validities.length > 0 && (
                      validities.length === 1 ? (
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-400">
                            {getCategoryInfo(validities[0].category || validities[0].mode).title} Valid Till:
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">{formatDateDisplay(validities[0].expiry_date)}</span>
                        </div>
                      ) : (
                        <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/60">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                            <span>Validity Details:</span>
                          </div>
                          <div className="space-y-1">
                            {validities.map((val, idx) => {
                              const info = getCategoryInfo(val.category || val.mode);
                              const isExpired = val.expiry_date && new Date(val.expiry_date) < new Date();
                              const isExpiringSoon = val.expiry_date && !isExpired && (new Date(val.expiry_date) - new Date() < 45 * 24 * 60 * 60 * 1000);
                              return (
                                <div key={idx} className="flex items-center justify-between py-1 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                                  <div className="flex items-center space-x-2 min-w-0">
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                      {info.badge}
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                                      {info.title}
                                    </span>
                                  </div>
                                  <div className="flex items-center space-x-1 shrink-0 ml-2">
                                    <span className={`text-[11px] font-bold ${
                                      isExpired ? 'text-rose-500' : isExpiringSoon ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
                                    }`}>
                                      {formatDateDisplay(val.expiry_date)}
                                    </span>
                                    {isExpired && <span className="text-[9px] uppercase px-1 rounded bg-rose-500/10 text-rose-500 font-extrabold">Expired</span>}
                                    {isExpiringSoon && <span className="text-[9px] uppercase px-1 rounded bg-amber-500/10 text-amber-500 font-extrabold">Soon</span>}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )
                    )}

                    {d.blood_group && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400">Blood Group:</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 font-extrabold text-[10px]">{d.blood_group}</span>
                      </div>
                    )}

                    {d.emergency_contact && (
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-dashed border-slate-200/60 dark:border-slate-800/80">
                        <span className="text-[11px] font-bold text-slate-400 flex items-center space-x-1 shrink-0">
                          <AlertCircle className="w-3 h-3 text-rose-500" />
                          <span>Emergency:</span>
                        </span>
                        <div className="flex items-center space-x-1.5 text-right flex-wrap justify-end">
                          <a
                            href={`tel:${d.emergency_contact.replace(/\s*\(.*\)/, '').trim()}`}
                            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                            title="Call Emergency Contact"
                          >
                            {d.emergency_contact.replace(/\s*\(.*\)/, '').trim()}
                          </a>
                          {(d.emergency_contact_relation || (d.emergency_contact.match(/\(([^)]+)\)/)?.[1])) && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-extrabold border border-rose-500/20">
                              {d.emergency_contact_relation || d.emergency_contact.match(/\(([^)]+)\)/)?.[1]}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {d.notes && (
                    <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 line-clamp-2 italic">
                      "{d.notes}"
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 3: VEHICLE FLEET MANAGEMENT                                        */}
      {/* ========================================================================= */}
      {activeTab === 'vehicles' && (
        <div className="space-y-6">
          {/* Fleet Expiry & 1-Month Advance Reminders Banner */}
          {reminders && (reminders.expired_count > 0 || reminders.expiring_soon_count > 0 || (reminders.reminders && reminders.reminders.length > 0)) && (
            <div
              onClick={() => setComplianceWatchModalOpen(true)}
              className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-lg active:scale-[0.995] group select-none ${
                reminders.expired_count > 0
                  ? 'bg-rose-500/10 border-rose-500/30 dark:bg-rose-950/20 text-rose-900 dark:text-rose-200'
                  : 'bg-amber-500/10 border-amber-500/30 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start space-x-3">
                  <div className={`p-2.5 rounded-xl ${reminders.expired_count > 0 ? 'bg-rose-500 text-white' : 'bg-amber-500 text-slate-950'} shadow-md shrink-0`}>
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-heading font-black text-sm">
                        Fleet Expiry &amp; Compliance Watch (1-Month Advance Reminders)
                      </h4>
                      {reminders.expired_count > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-600 text-white animate-pulse">
                          {reminders.expired_count} Expired
                        </span>
                      )}
                      {reminders.expiring_soon_count > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500 text-slate-950">
                          {reminders.expiring_soon_count} Due within 30 days
                        </span>
                      )}
                    </div>
                    <p className="text-xs opacity-80 mt-1">
                      Proactive tracking of vehicle insurance, fitness certificates (FC), pollution tests (PUCC), road taxes, and scheduled maintenance. Click to view full compliance calendar.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setComplianceWatchModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-black bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-700 hover:border-amber-400 flex items-center space-x-1.5 shrink-0 self-start md:self-auto cursor-pointer group-hover:bg-amber-500 group-hover:text-slate-950 transition"
                >
                  <span>View All Expiry Dates &amp; Schedule</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quick preview pills */}
              {((reminders.reminders || []).filter(i => i.urgency === 'expired' || i.urgency === 'expiring_soon')).length > 0 && (
                <div className="mt-3.5 pt-3 border-t border-black/5 dark:border-white/5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(reminders.reminders || [])
                    .filter(i => i.urgency === 'expired' || i.urgency === 'expiring_soon')
                    .slice(0, 6)
                    .map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setProfileVehicleModal({ isOpen: true, vehicleId: item.vehicle_id, initialTab: 'compliance' });
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition hover:scale-[1.01] cursor-pointer ${
                          item.urgency === 'expired'
                            ? 'bg-rose-500/15 border-rose-300 dark:border-rose-800'
                            : 'bg-amber-500/15 border-amber-300 dark:border-amber-800'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-bold text-xs truncate text-slate-900 dark:text-white">
                            {item.vehicle_name} <span className="font-mono text-[10px] text-slate-500">({item.vehicle_reg_no})</span>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 capitalize">
                            {item.label || (item.doc_type ? item.doc_type.replace(/_/g, ' ') : 'Document')}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            item.urgency === 'expired'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-600 text-white'
                          }`}>
                            {item.urgency === 'expired' ? `Overdue by ${Math.abs(item.days_remaining)}d` : `In ${item.days_remaining}d`}
                          </span>
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Vehicle Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredVehicles.length === 0 ? (
              <div className="col-span-full p-10 text-center border border-dashed rounded-[24px] text-slate-400 text-xs font-semibold">
                No fleet vehicles registered. Click "+ Add Vehicle" above to register a company vehicle.
              </div>
            ) : (
              filteredVehicles.map((v) => {
                const isAvailable = v.status === 'available';
                const isOnTrip = v.status === 'on_trip';
                const isServiceDue = (v.service_status || '').toLowerCase().includes('due') || (v.service_status || '').toLowerCase().includes('repair');

                return (
                  <div
                    key={v.id}
                    className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5 transition-all ios-card-interactive ${
                      isLight ? 'bg-white/95 border-slate-200 hover:border-amber-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-sm flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
                          <Truck className="w-5 h-5 text-slate-950" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                            {v.name}
                          </h4>
                          <div className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
                            {v.reg_no}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setVehicleModal({ isOpen: true, vehicle: v })}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer"
                          title="Edit Vehicle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({
                            title: 'Delete Vehicle',
                            message: `Are you sure you want to delete vehicle "${v.name}" (${v.reg_no})?`,
                            endpoint: '/api/sourcing/vehicles',
                            id: v.id
                          })}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Delete Vehicle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Vehicle Details */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-400">Type / Fuel:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{v.type} • {v.fuel_type}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-400">Fleet Status:</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          isAvailable
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                            : isOnTrip
                            ? 'bg-amber-500/15 text-amber-600 border-amber-500/40 animate-pulse'
                            : 'bg-slate-500/10 text-slate-500 border-slate-500/30'
                        }`}>
                          {v.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-400">Service Health:</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          isServiceDue
                            ? 'bg-rose-500/10 text-rose-600 border-rose-500/30 font-black'
                            : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                        }`}>
                          {v.service_status || 'Good Condition'}
                        </span>
                      </div>

                      {v.current_odometer > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-400">Odometer:</span>
                          <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{v.current_odometer.toLocaleString()} km</span>
                        </div>
                      )}

                      {v.insurance_expiry && (
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-400">Insurance Exp:</span>
                          <span className="text-[11px] font-semibold text-slate-500">{formatDateDisplay(v.insurance_expiry)}</span>
                        </div>
                      )}
                    </div>

                    {v.notes && (
                      <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 line-clamp-2 italic">
                        "{v.notes}"
                      </p>
                    )}

                    {/* Quick Action Buttons for Fleet Vehicle */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <button
                        type="button"
                        onClick={() => setProfileVehicleModal({ isOpen: true, vehicleId: v.id, initialTab: 'compliance' })}
                        className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center space-x-1.5 shadow-sm shadow-amber-500/20 transition cursor-pointer active:scale-[0.98]"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Vehicle Profile &amp; Dates</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setProfileVehicleModal({ isOpen: true, vehicleId: v.id, initialTab: 'fuel' })}
                          className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] flex items-center justify-center space-x-1 cursor-pointer transition"
                        >
                          <Fuel className="w-3 h-3 text-amber-500" />
                          <span>+ Fuel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setProfileVehicleModal({ isOpen: true, vehicleId: v.id, initialTab: 'odometer' })}
                          className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] flex items-center justify-center space-x-1 cursor-pointer transition"
                        >
                          <Clock className="w-3 h-3 text-amber-500" />
                          <span>+ KM / Odo</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}


      {/* ========================================================================= */}
      {/* SOURCING CRUD MODALS                                                      */}
      {/* ========================================================================= */}
      {driverModal.isOpen && (
        <DriverModal
          driver={driverModal.driver}
          onClose={() => setDriverModal({ isOpen: false, driver: null })}
          onSave={() => {
            setDriverModal({ isOpen: false, driver: null });
            fetchAllData();
          }}
          isLight={isLight}
        />
      )}

      {vehicleModal.isOpen && (
        <VehicleModal
          vehicle={vehicleModal.vehicle}
          drivers={drivers}
          onClose={() => setVehicleModal({ isOpen: false, vehicle: null })}
          onSave={() => {
            setVehicleModal({ isOpen: false, vehicle: null });
            fetchAllData();
          }}
          isLight={isLight}
        />
      )}

      {allocationModal.isOpen && (
        <AllocationModal
          allocation={allocationModal.allocation}
          drivers={drivers}
          vehicles={vehicles}
          onClose={() => setAllocationModal({ isOpen: false, allocation: null })}
          onSave={() => {
            setAllocationModal({ isOpen: false, allocation: null });
            fetchAllData();
          }}
          isLight={isLight}
        />
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                                 */}
      {/* ========================================================================= */}
      {deleteConfirm && (
        <ConfirmModal
          isOpen={Boolean(deleteConfirm)}
          title={deleteConfirm.title}
          message={deleteConfirm.message}
          confirmText="Yes, Delete"
          danger={true}
          onConfirm={handleDeleteItem}
          onClose={() => setDeleteConfirm(null)}
        />
      )}

      {/* ========================================================================= */}
      {/* VEHICLE PROFILE, COMPLIANCE WATCH & WHATSAPP DISPATCH MODALS              */}
      {/* ========================================================================= */}
      {profileVehicleModal.isOpen && (
        <VehicleProfileModal
          vehicleId={profileVehicleModal.vehicleId}
          initialTab={profileVehicleModal.initialTab}
          onClose={() => setProfileVehicleModal({ isOpen: false, vehicleId: null, initialTab: 'compliance' })}
          onVehicleUpdated={fetchAllData}
          onUpdate={fetchAllData}
          isLight={isLight}
          currentUser={currentUser}
        />
      )}

      {complianceWatchModalOpen && (
        <FleetComplianceWatchModal
          isOpen={complianceWatchModalOpen}
          onClose={() => setComplianceWatchModalOpen(false)}
          reminders={reminders}
          onOpenVehicleProfile={(vehicleId, tab) => {
            setComplianceWatchModalOpen(false);
            setProfileVehicleModal({ isOpen: true, vehicleId, initialTab: tab || 'compliance' });
          }}
          isLight={isLight}
        />
      )}

      {whatsAppModal.isOpen && (
        <WhatsAppDispatchModal
          trip={whatsAppModal.trip}
          onClose={() => setWhatsAppModal({ isOpen: false, trip: null })}
          isLight={isLight}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------
// REUSABLE CUSTOM SELECT WITH '+ OTHER / CUSTOM' OPTION
// ----------------------------------------------------

function CustomSelect({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option...',
  customPlaceholder = 'Enter custom value...',
  isLight,
  required = false,
  className = '',
  containerClassName = ''
}) {
  const normalizedOptions = useMemo(() => {
    return options.map(opt => {
      if (typeof opt === 'object' && opt !== null) {
        return { value: String(opt.value), label: String(opt.label || opt.value) };
      }
      return { value: String(opt), label: String(opt) };
    });
  }, [options]);

  const [isCustomMode, setIsCustomMode] = useState(() => {
    if (!value) return false;
    return !normalizedOptions.some(opt => opt.value.toLowerCase() === String(value).toLowerCase());
  });

  const [customText, setCustomText] = useState(() => {
    const known = normalizedOptions.some(opt => opt.value.toLowerCase() === String(value || '').toLowerCase());
    return known ? '' : (value || '');
  });

  // Keep in sync if value changes externally (e.g. editing a different item)
  useEffect(() => {
    const known = normalizedOptions.some(opt => opt.value.toLowerCase() === String(value || '').toLowerCase());
    if (!known && value) {
      setIsCustomMode(true);
      setCustomText(String(value));
    } else if (known && !isCustomMode) {
      setCustomText('');
    }
  }, [value, normalizedOptions]);

  const handleSelectChange = (e) => {
    const val = e.target.value;
    if (val === '__custom__') {
      setIsCustomMode(true);
      const nextCustom = customText || '';
      onChange(nextCustom);
    } else {
      setIsCustomMode(false);
      onChange(val);
    }
  };

  const handleCustomInputChange = (e) => {
    const val = e.target.value;
    setCustomText(val);
    onChange(val);
  };

  const handleRevertToList = () => {
    setIsCustomMode(false);
    const defaultVal = normalizedOptions[0]?.value || '';
    setCustomText('');
    onChange(defaultVal);
  };

  const selectValue = useMemo(() => {
    if (isCustomMode) return '__custom__';
    const match = normalizedOptions.find(opt => opt.value.toLowerCase() === String(value || '').toLowerCase());
    return match ? match.value : (normalizedOptions[0]?.value || '');
  }, [isCustomMode, value, normalizedOptions]);

  return (
    <div className={containerClassName}>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-bold text-slate-400">
            {label}
            {isCustomMode && (
              <span className="ml-1.5 text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">
                (Custom)
              </span>
            )}
          </label>
          {isCustomMode && (
            <button
              type="button"
              onClick={handleRevertToList}
              className="text-[10px] font-bold text-slate-400 hover:text-amber-500 flex items-center space-x-1 cursor-pointer transition select-none"
              title="Switch back to predefined options"
            >
              <span>Choose from list</span>
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
      )}

      {isCustomMode ? (
        <div className="relative mt-1">
          <input
            type="text"
            required={required}
            autoFocus
            placeholder={customPlaceholder}
            value={customText}
            onChange={handleCustomInputChange}
            className={`w-full px-3 py-2 pr-8 rounded-xl text-xs font-bold border transition ${
              isLight 
                ? 'bg-amber-50/50 border-amber-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500' 
                : 'bg-amber-950/20 border-amber-500/50 text-white focus:border-amber-400 focus:ring-1 focus:ring-amber-400'
            } ${className}`}
          />
          <button
            type="button"
            onClick={handleRevertToList}
            className="absolute right-2 top-2 p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer transition"
            title="Cancel custom value and choose from list"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <select
          value={selectValue}
          onChange={handleSelectChange}
          required={required}
          className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
            isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
          } ${className}`}
        >
          {normalizedOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">
            + Other / Custom...
          </option>
        </select>
      )}
    </div>
  );
}

// ----------------------------------------------------
// SUB-MODALS (Allocation, Driver, Vehicle, PO, Purchase)
// ----------------------------------------------------

function AllocationModal({ allocation, drivers, vehicles, onClose, onSave, isLight }) {
  const isEditing = Boolean(allocation);

  const isCustomDriverInit = useMemo(() => {
    if (!allocation?.driver_name && !allocation?.driver_id) return false;
    if (!allocation.driver_id) return true;
    return !drivers.some(d => Number(d.id) === Number(allocation.driver_id));
  }, [allocation, drivers]);

  const isCustomVehicleInit = useMemo(() => {
    if (!allocation?.vehicle_name && !allocation?.vehicle_id) return false;
    if (!allocation.vehicle_id) return true;
    return !vehicles.some(v => Number(v.id) === Number(allocation.vehicle_id));
  }, [allocation, vehicles]);

  const [isCustomDriver, setIsCustomDriver] = useState(isCustomDriverInit);
  const [isCustomVehicle, setIsCustomVehicle] = useState(isCustomVehicleInit);

  const [formData, setFormData] = useState({
    allocation_no: allocation?.allocation_no || `TRIP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    client_name: allocation?.client_name || '',
    driver_id: allocation?.driver_id || (drivers[0]?.id || ''),
    driver_name: allocation?.driver_name || (drivers[0]?.name || ''),
    driver_phone: allocation?.driver_phone || (drivers[0]?.phone || ''),
    vehicle_id: allocation?.vehicle_id || (vehicles[0]?.id || ''),
    vehicle_name: allocation?.vehicle_name || (vehicles[0]?.name || ''),
    vehicle_reg_no: allocation?.vehicle_reg_no || (vehicles[0]?.reg_no || ''),
    purpose: allocation?.purpose || '',
    pickup_location: allocation?.pickup_location || 'Inter Ext Central Workshop, Aluva',
    drop_location: allocation?.drop_location || '',
    trip_date: allocation?.trip_date || new Date().toISOString().split('T')[0],
    start_time: allocation?.start_time || '10:00 AM',
    expected_return: allocation?.expected_return || '05:00 PM',
    status: allocation?.status || 'scheduled',
    notes: allocation?.notes || ''
  });

  const handleDriverChange = (driverId) => {
    const d = drivers.find(dr => Number(dr.id) === Number(driverId));
    setFormData(prev => ({
      ...prev,
      driver_id: driverId,
      driver_name: d ? d.name : prev.driver_name,
      driver_phone: d ? d.phone : prev.driver_phone
    }));
  };

  const handleVehicleChange = (vehicleId) => {
    const v = vehicles.find(vh => Number(vh.id) === Number(vehicleId));
    setFormData(prev => ({
      ...prev,
      vehicle_id: vehicleId,
      vehicle_name: v ? v.name : prev.vehicle_name,
      vehicle_reg_no: v ? v.reg_no : prev.vehicle_reg_no
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/allocations/${allocation.id}` : '/api/sourcing/allocations';
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        onSave();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return typeof document !== 'undefined' ? createPortal(
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <Navigation className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Trip Allocation' : 'New Driver & Trip Allocation'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 overflow-y-auto pr-1 flex-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Client / Company Name / Location *</label>
              <input
                type="text"
                required
                placeholder="e.g. Malabar Gold / Kolancheri Site / Aluva"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Trip Date *</label>
              <input
                type="date"
                required
                value={formData.trip_date}
                onChange={(e) => setFormData({ ...formData, trip_date: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-400">
                  Select Driver
                  {isCustomDriver && (
                    <span className="ml-1.5 text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">
                      (Custom)
                    </span>
                  )}
                </label>
                {isCustomDriver && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomDriver(false);
                      if (drivers.length > 0) handleDriverChange(drivers[0].id);
                    }}
                    className="text-[10px] font-bold text-slate-400 hover:text-amber-500 flex items-center space-x-1 cursor-pointer transition select-none"
                    title="Choose from registered drivers"
                  >
                    <span>Choose from roster</span>
                    <RotateCcw className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>

              {isCustomDriver ? (
                <div className="space-y-1.5 mt-1">
                  <div className="relative">
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Custom driver name (e.g. Shaji - Agency)"
                      value={formData.driver_name}
                      onChange={(e) => setFormData({ ...formData, driver_name: e.target.value })}
                      className={`w-full px-3 py-2 pr-8 rounded-xl text-xs font-bold border transition ${
                        isLight ? 'bg-amber-50/50 border-amber-300 text-slate-900' : 'bg-amber-950/20 border-amber-500/50 text-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomDriver(false);
                        if (drivers.length > 0) handleDriverChange(drivers[0].id);
                      }}
                      className="absolute right-2 top-2 p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Cancel custom driver"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Driver phone number"
                    value={formData.driver_phone}
                    onChange={(e) => setFormData({ ...formData, driver_phone: e.target.value })}
                    className={`w-full px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
              ) : (
                <select
                  value={formData.driver_id}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomDriver(true);
                      setFormData(prev => ({ ...prev, driver_id: '', driver_name: prev.driver_name || '', driver_phone: prev.driver_phone || '' }));
                    } else {
                      setIsCustomDriver(false);
                      handleDriverChange(e.target.value);
                    }
                  }}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                >
                  {drivers.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.status})
                    </option>
                  ))}
                  <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">
                    + Other / Custom Driver...
                  </option>
                </select>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-400">
                  Select Vehicle
                  {isCustomVehicle && (
                    <span className="ml-1.5 text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">
                      (Custom)
                    </span>
                  )}
                </label>
                {isCustomVehicle && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomVehicle(false);
                      if (vehicles.length > 0) handleVehicleChange(vehicles[0].id);
                    }}
                    className="text-[10px] font-bold text-slate-400 hover:text-amber-500 flex items-center space-x-1 cursor-pointer transition select-none"
                    title="Choose from company fleet"
                  >
                    <span>Choose from fleet</span>
                    <RotateCcw className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>

              {isCustomVehicle ? (
                <div className="space-y-1.5 mt-1">
                  <div className="relative">
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Custom vehicle model (e.g. Hired Eicher 14ft)"
                      value={formData.vehicle_name}
                      onChange={(e) => setFormData({ ...formData, vehicle_name: e.target.value })}
                      className={`w-full px-3 py-2 pr-8 rounded-xl text-xs font-bold border transition ${
                        isLight ? 'bg-amber-50/50 border-amber-300 text-slate-900' : 'bg-amber-950/20 border-amber-500/50 text-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomVehicle(false);
                        if (vehicles.length > 0) handleVehicleChange(vehicles[0].id);
                      }}
                      className="absolute right-2 top-2 p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Cancel custom vehicle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Registration number (e.g. KL-07-XX-9999)"
                    value={formData.vehicle_reg_no}
                    onChange={(e) => setFormData({ ...formData, vehicle_reg_no: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}
                  />
                </div>
              ) : (
                <select
                  value={formData.vehicle_id}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomVehicle(true);
                      setFormData(prev => ({ ...prev, vehicle_id: '', vehicle_name: prev.vehicle_name || '', vehicle_reg_no: prev.vehicle_reg_no || '' }));
                    } else {
                      setIsCustomVehicle(false);
                      handleVehicleChange(e.target.value);
                    }
                  }}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                >
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.name} - {v.reg_no}
                    </option>
                  ))}
                  <option value="__custom__" className="text-amber-600 dark:text-amber-400 font-extrabold">
                    + Other / Custom Vehicle...
                  </option>
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Trip Purpose / Material Scope</label>
            <input
              type="text"
              required
              placeholder="e.g. Acrylic Sheets & ACP Pickup from Broadway Vendor"
              value={formData.purpose}
              onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Starting Point</label>
              <input
                type="text"
                placeholder="Starting point / From location"
                value={formData.pickup_location}
                onChange={(e) => setFormData({ ...formData, pickup_location: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Destination / Drop</label>
              <input
                type="text"
                placeholder="To site or workshop"
                value={formData.drop_location}
                onChange={(e) => setFormData({ ...formData, drop_location: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Start Time</label>
              <input
                type="text"
                placeholder="e.g. 10:00 AM"
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Expected Return</label>
              <input
                type="text"
                placeholder="e.g. 05:00 PM"
                value={formData.expected_return}
                onChange={(e) => setFormData({ ...formData, expected_return: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <CustomSelect
              label="Trip Status"
              value={formData.status}
              onChange={(val) => setFormData({ ...formData, status: val })}
              options={[
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'on_trip', label: 'On Trip (Active)' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' }
              ]}
              customPlaceholder="e.g. Delayed, Rescheduled..."
              isLight={isLight}
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Notes / Special Instructions</label>
            <textarea
              rows={2}
              placeholder="e.g. Carry delivery challan copy and check for fragile goods."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-extrabold cursor-pointer shadow-md"
            >
              {isEditing ? 'Save Changes' : 'Confirm Allocation'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  ) : null;
}

function DriverModal({ driver, onClose, onSave, isLight }) {
  const isEditing = Boolean(driver);

  const initialValidities = useMemo(() => {
    if (driver?.license_validities) {
      try {
        const arr = typeof driver.license_validities === 'string' ? JSON.parse(driver.license_validities) : driver.license_validities;
        if (Array.isArray(arr) && arr.length > 0) {
          return arr.map(v => {
            const rawCat = v.category || v.mode || 'Transport (TR)';
            const standardCategories = ['Transport (TR)', 'Non-Transport (NT)', 'Hazardous (HazMat)', 'Hill Driving', 'PSV Badge'];
            let matchedCat = standardCategories.find(c => c.toLowerCase() === rawCat.toLowerCase());
            if (!matchedCat) {
              if (/^tr$/i.test(rawCat) || (/transport/i.test(rawCat) && !/non/i.test(rawCat))) matchedCat = 'Transport (TR)';
              else if (/^nt$/i.test(rawCat) || /non-?transport/i.test(rawCat)) matchedCat = 'Non-Transport (NT)';
              else if (/haz/i.test(rawCat)) matchedCat = 'Hazardous (HazMat)';
              else if (/psv/i.test(rawCat)) matchedCat = 'PSV Badge';
              else if (/hill/i.test(rawCat)) matchedCat = 'Hill Driving';
            }
            return {
              category: matchedCat || rawCat,
              expiry_date: v.expiry_date || '',
              _custom: !matchedCat
            };
          });
        }
      } catch {
        // ignore
      }
    }
    if (driver?.license_expiry) {
      return [{ category: 'Transport (TR)', expiry_date: driver.license_expiry, _custom: false }];
    }
    return [
      { category: 'Transport (TR)', expiry_date: '', _custom: false },
      { category: 'Non-Transport (NT)', expiry_date: '', _custom: false }
    ];
  }, [driver]);

  const [formData, setFormData] = useState({
    name: driver?.name || '',
    phone: driver?.phone || '',
    license_no: driver?.license_no || '',
    license_expiry: driver?.license_expiry || '',
    license_validities: initialValidities,
    status: driver?.status || 'available',
    emergency_contact: driver?.emergency_contact ? driver.emergency_contact.replace(/\s*\([^)]*\)/, '').trim() : '',
    emergency_contact_relation: driver?.emergency_contact_relation || (driver?.emergency_contact?.match(/\(([^)]+)\)/)?.[1] || ''),
    blood_group: driver?.blood_group || 'O+ve',
    notes: driver?.notes || ''
  });

  const addValidity = () => {
    setFormData(prev => ({
      ...prev,
      license_validities: [
        ...prev.license_validities,
        { category: 'Non-Transport (NT)', expiry_date: '', _custom: false }
      ]
    }));
  };

  const removeValidity = (index) => {
    setFormData(prev => ({
      ...prev,
      license_validities: prev.license_validities.filter((_, i) => i !== index)
    }));
  };

  const updateValidity = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.license_validities];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, license_validities: updated };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/drivers/${driver.id}` : '/api/sourcing/drivers';
    const method = isEditing ? 'PUT' : 'POST';

    const sanitizedValidities = formData.license_validities
      .filter(v => (v.category && v.category.trim()) || v.expiry_date)
      .map(v => ({
        category: (v.category || 'Transport (TR)').trim(),
        expiry_date: v.expiry_date || ''
      }));

    const primaryTR = sanitizedValidities.find(v => /TR|TRANSPORT/i.test(v.category) && !/NON/i.test(v.category) && v.expiry_date);
    const primaryDate = primaryTR ? primaryTR.expiry_date : (sanitizedValidities.find(v => v.expiry_date)?.expiry_date || formData.license_expiry);

    const payload = {
      ...formData,
      license_expiry: primaryDate || formData.license_expiry,
      license_validities: sanitizedValidities
    };

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        onSave();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return typeof document !== 'undefined' ? createPortal(
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border shadow-2xl p-6 ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Driver Details' : 'Register New Company Driver'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-xs font-bold text-slate-400">Driver Full Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Suresh Kumar"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Phone Number</label>
              <input
                type="text"
                required
                placeholder="e.g. 9847112244"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <CustomSelect
              label="Availability Status"
              value={formData.status}
              onChange={(val) => setFormData({ ...formData, status: val })}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'on_trip', label: 'On Trip' },
                { value: 'off_duty', label: 'Off Duty' },
                { value: 'on_leave', label: 'On Leave' }
              ]}
              customPlaceholder="e.g. Half Day, Night Shift, Backup..."
              isLight={isLight}
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">License Number</label>
            <input
              type="text"
              placeholder="e.g. KL-07-2015-0045120"
              value={formData.license_no}
              onChange={(e) => setFormData({ ...formData, license_no: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          {/* Multiple Valid Till Dates by License Category (Transport TR, Non-Transport NT, etc.) */}
          <div className={`p-3 rounded-2xl border space-y-2.5 ${
            isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#1c2128] border-[#30363d]'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" />
                  <span>License Validity Details</span>
                </label>
                <p className="text-[10px] text-slate-400">Validity dates by category (Transport, Non-Transport, etc.)</p>
              </div>
              <button
                type="button"
                onClick={addValidity}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1 transition cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Category</span>
              </button>
            </div>

            <div className="space-y-2">
              {formData.license_validities.map((item, idx) => {
                const isCustom = item._custom;
                return (
                  <div 
                    key={idx} 
                    className={`p-2.5 rounded-xl border flex items-start space-x-2 ${
                      isLight ? 'bg-white border-slate-200/90 shadow-2xs' : 'bg-[#161b22] border-[#30363d]'
                    }`}
                  >
                    <div className="w-1/2">
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">License Category</label>
                      <select
                        value={isCustom ? '__custom__' : item.category}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            updateValidity(idx, '_custom', true);
                            updateValidity(idx, 'category', '');
                          } else {
                            updateValidity(idx, '_custom', false);
                            updateValidity(idx, 'category', val);
                          }
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                          isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                        }`}
                      >
                        <option value="Transport (TR)">Transport (TR)</option>
                        <option value="Non-Transport (NT)">Non-Transport (NT)</option>
                        <option value="Hazardous (HazMat)">Hazardous (HazMat)</option>
                        <option value="Hill Driving">Hill Driving</option>
                        <option value="PSV Badge">PSV Badge (Public Service)</option>
                        <option value="__custom__">+ Custom Category...</option>
                      </select>

                      {isCustom && (
                        <input
                          type="text"
                          placeholder="e.g. Heavy Goods, Defense, Tractor..."
                          value={item.category}
                          onChange={(e) => updateValidity(idx, 'category', e.target.value)}
                          className={`w-full mt-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                          }`}
                          autoFocus
                        />
                      )}
                    </div>

                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">Valid Till Date</label>
                      <input
                        type="date"
                        value={item.expiry_date}
                        onChange={(e) => updateValidity(idx, 'expiry_date', e.target.value)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                          isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-white'
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeValidity(idx)}
                      className="p-1.5 mt-5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      title="Remove validity date"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              {formData.license_validities.length === 0 && (
                <div className="text-center py-2.5 text-xs text-slate-400">
                  <p className="italic">No validity details specified.</p>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      license_validities: [
                        { category: 'Transport (TR)', expiry_date: '', _custom: false },
                        { category: 'Non-Transport (NT)', expiry_date: '', _custom: false }
                      ]
                    }))}
                    className="mt-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    + Add Standard Transport (TR) & Non-Transport (NT)
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Emergency Phone</label>
              <input
                type="text"
                placeholder="e.g. 9847990011"
                value={formData.emergency_contact}
                onChange={(e) => setFormData({ ...formData, emergency_contact: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <CustomSelect
              label="Emergency Relation"
              value={formData.emergency_contact_relation}
              onChange={(val) => setFormData({ ...formData, emergency_contact_relation: val })}
              options={[
                'Father',
                'Mother',
                'Spouse',
                'Wife',
                'Husband',
                'Brother',
                'Sister',
                'Son',
                'Daughter',
                'Friend',
                'Relative',
                'Guardian'
              ]}
              placeholder="Select relation..."
              customPlaceholder="e.g. Uncle, Neighbour..."
              isLight={isLight}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <CustomSelect
              label="Blood Group"
              value={formData.blood_group}
              onChange={(val) => setFormData({ ...formData, blood_group: val })}
              options={['O+ve', 'O-ve', 'A+ve', 'A-ve', 'B+ve', 'B-ve', 'AB+ve', 'AB-ve', 'Unknown / Not Tested']}
              customPlaceholder="e.g. Bombay Blood Group..."
              isLight={isLight}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Notes / Remarks</label>
            <textarea
              rows={2}
              placeholder="e.g. Heavy vehicle endorsement, night shift availability."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-extrabold cursor-pointer shadow-md"
            >
              {isEditing ? 'Save Changes' : 'Register Driver'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  ) : null;
}

function VehicleModal({ vehicle, drivers, onClose, onSave, isLight }) {
  const isEditing = Boolean(vehicle);
  const [formData, setFormData] = useState({
    name: vehicle?.name || '',
    reg_no: vehicle?.reg_no || '',
    type: vehicle?.type || 'Pickup Truck',
    fuel_type: vehicle?.fuel_type || 'Diesel',
    status: vehicle?.status || 'available',
    service_status: vehicle?.service_status || 'Good Condition',
    current_odometer: vehicle?.current_odometer || 0,
    insurance_expiry: vehicle?.insurance_expiry || '',
    fitness_expiry: vehicle?.fitness_expiry || '',
    pollution_expiry: vehicle?.pollution_expiry || '',
    notes: vehicle?.notes || ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/vehicles/${vehicle.id}` : '/api/sourcing/vehicles';
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        onSave();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return typeof document !== 'undefined' ? createPortal(
    <div 
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 ${
          isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <Truck className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Vehicle Details' : 'Add Vehicle to Fleet'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Vehicle Name / Model</label>
              <input
                type="text"
                required
                placeholder="e.g. Tata Ace Gold"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                placeholder="e.g. KL-07-CD-4521"
                value={formData.reg_no}
                onChange={(e) => setFormData({ ...formData, reg_no: e.target.value.toUpperCase() })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <CustomSelect
              label="Vehicle Type"
              value={formData.type}
              onChange={(val) => setFormData({ ...formData, type: val })}
              options={['Pickup Truck', 'Van / Lorry', 'Delivery Auto', 'Two Wheeler', 'Executive Car']}
              customPlaceholder="e.g. Flatbed, Tractor, E-Rickshaw..."
              isLight={isLight}
              required
            />
            <CustomSelect
              label="Fuel Type"
              value={formData.fuel_type}
              onChange={(val) => setFormData({ ...formData, fuel_type: val })}
              options={['Diesel', 'Petrol', 'CNG', 'Electric']}
              customPlaceholder="e.g. Hybrid, Bio-Diesel, LPG..."
              isLight={isLight}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <CustomSelect
              label="Fleet Status"
              value={formData.status}
              onChange={(val) => setFormData({ ...formData, status: val })}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'on_trip', label: 'On Trip' },
                { value: 'maintenance', label: 'Maintenance' },
                { value: 'inactive', label: 'Inactive' }
              ]}
              customPlaceholder="e.g. Standby, In Yard, Under Inspection..."
              isLight={isLight}
              required
            />
            <CustomSelect
              label="Service Health"
              value={formData.service_status}
              onChange={(val) => setFormData({ ...formData, service_status: val })}
              options={['Good Condition', 'Service Due', 'Under Repair']}
              customPlaceholder="e.g. Oil Change Needed, Inspection Passed..."
              isLight={isLight}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Insurance Expiry</label>
              <input
                type="date"
                value={formData.insurance_expiry}
                onChange={(e) => setFormData({ ...formData, insurance_expiry: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Fitness Expiry</label>
              <input
                type="date"
                value={formData.fitness_expiry}
                onChange={(e) => setFormData({ ...formData, fitness_expiry: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Notes / Accessories</label>
            <textarea
              rows={2}
              placeholder="e.g. Tarpaulin cover, tie-down straps in cargo bed."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl btn-premium-primary text-white text-xs font-extrabold cursor-pointer shadow-md"
            >
              {isEditing ? 'Save Changes' : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  ) : null;
}


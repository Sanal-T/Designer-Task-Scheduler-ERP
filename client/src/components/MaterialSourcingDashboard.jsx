import React, { useState, useEffect, useMemo, useCallback } from 'react';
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

export default function MaterialSourcingDashboard({
  currentUser,
  theme = 'light',
  initialTab = 'allocations'
}) {
  const isLight = theme === 'light';

  // Navigation tab state
  const [activeTab, setActiveTab] = useState(initialTab); // 'allocations' | 'drivers' | 'vehicles' | 'pos' | 'purchases'

  // Data collections
  const [stats, setStats] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals state
  const [driverModal, setDriverModal] = useState({ isOpen: false, driver: null });
  const [vehicleModal, setVehicleModal] = useState({ isOpen: false, vehicle: null });
  const [allocationModal, setAllocationModal] = useState({ isOpen: false, allocation: null });
  const [poModal, setPoModal] = useState({ isOpen: false, po: null });
  const [purchaseModal, setPurchaseModal] = useState({ isOpen: false, purchase: null });
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Fetch all Sourcing Data
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [resStats, resDrivers, resVehicles, resAllocs, resPos, resPurchases] = await Promise.all([
        fetch('/api/sourcing/stats').then(r => r.json()),
        fetch('/api/sourcing/drivers').then(r => r.json()),
        fetch('/api/sourcing/vehicles').then(r => r.json()),
        fetch('/api/sourcing/allocations').then(r => r.json()),
        fetch('/api/sourcing/purchase-orders').then(r => r.json()),
        fetch('/api/sourcing/purchases').then(r => r.json())
      ]);

      setStats(resStats);
      setDrivers(resDrivers || []);
      setVehicles(resVehicles || []);
      setAllocations(resAllocs || []);
      setPurchaseOrders(resPos || []);
      setPurchases(resPurchases || []);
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

  const filteredPOs = useMemo(() => {
    let list = [...purchaseOrders];
    if (statusFilter !== 'all') {
      list = list.filter(p => p.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        (p.po_no || '').toLowerCase().includes(q) ||
        (p.vendor_name || '').toLowerCase().includes(q) ||
        (p.items_summary || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [purchaseOrders, statusFilter, searchQuery]);

  const filteredPurchases = useMemo(() => {
    let list = [...purchases];
    if (statusFilter !== 'all') {
      list = list.filter(p => p.payment_status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        (p.purchase_no || '').toLowerCase().includes(q) ||
        (p.vendor_name || '').toLowerCase().includes(q) ||
        (p.invoice_no || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [purchases, statusFilter, searchQuery]);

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

  // Quick PO Status Handler
  const handleUpdatePoStatus = async (poId, newStatus) => {
    try {
      const res = await fetch(`/api/sourcing/purchase-orders/${poId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchAllData();
      }
    } catch (e) {
      console.error('Error updating PO status:', e);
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
      const headers = ['Allocation No', 'Trip Date', 'Status', 'Driver Name', 'Driver Phone', 'Vehicle', 'Reg No', 'Purpose', 'Pickup Location', 'Drop Location', 'Start Time', 'Expected Return'];
      const rows = filteredAllocations.map(a => [
        a.allocation_no, a.trip_date, a.status.toUpperCase(), a.driver_name, a.driver_phone, a.vehicle_name, a.vehicle_reg_no, a.purpose, a.pickup_location, a.drop_location, a.start_time, a.expected_return
      ]);
      exportAoaToExcel([headers, ...rows], `Driver_Allocations_${today}`);
    } else if (activeTab === 'drivers') {
      const headers = ['Name', 'Phone', 'Status', 'License No', 'License Expiry', 'Blood Group', 'Emergency Contact', 'Experience', 'Notes'];
      const rows = filteredDrivers.map(d => [
        d.name, d.phone, d.status.toUpperCase(), d.license_no, d.license_expiry, d.blood_group, d.emergency_contact, `${d.experience_years} Years`, d.notes
      ]);
      exportAoaToExcel([headers, ...rows], `Company_Drivers_Roster_${today}`);
    } else if (activeTab === 'vehicles') {
      const headers = ['Vehicle Name', 'Reg No', 'Type', 'Fuel', 'Status', 'Service Health', 'Odometer (km)', 'Insurance Expiry', 'Fitness Expiry', 'Pollution Expiry'];
      const rows = filteredVehicles.map(v => [
        v.name, v.reg_no, v.type, v.fuel_type, v.status.toUpperCase(), v.service_status, v.current_odometer, v.insurance_expiry, v.fitness_expiry, v.pollution_expiry
      ]);
      exportAoaToExcel([headers, ...rows], `Company_Vehicles_Fleet_${today}`);
    } else if (activeTab === 'pos') {
      const headers = ['PO Number', 'Order Date', 'Vendor', 'Phone', 'Category', 'Items Summary', 'Estimated Amount', 'Expected Delivery', 'Status', 'Payment Terms'];
      const rows = filteredPOs.map(p => [
        p.po_no, p.order_date, p.vendor_name, p.vendor_phone, p.category, p.items_summary, p.estimated_amount, p.expected_delivery, p.status.toUpperCase(), p.payment_terms
      ]);
      exportAoaToExcel([headers, ...rows], `Purchase_Orders_${today}`);
    } else {
      const headers = ['Purchase No', 'Invoice No', 'Bill Date', 'Vendor', 'Category', 'Description', 'Amount', 'Paid Amount', 'Status', 'Payment Mode'];
      const rows = filteredPurchases.map(p => [
        p.purchase_no, p.invoice_no, p.bill_date, p.vendor_name, p.category, p.description, p.amount, p.paid_amount, p.payment_status.toUpperCase(), p.payment_mode
      ]);
      exportAoaToExcel([headers, ...rows], `Material_Purchases_${today}`);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-6 animate-fade-slide">
      {/* Header Banner */}
      <div className={`p-4 sm:p-5 lg:p-6 rounded-2xl sm:rounded-3xl border shadow-lg relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/30 to-amber-100/20 text-slate-900 border-amber-200/80 shadow-amber-500/5'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2.5">
              <div className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${
                isLight ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              }`}>
                <Truck className="w-4 h-4" />
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                isLight ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
              }`}>
                Material Sourcing & Fleet Management
              </span>
              <span className="text-xs text-slate-400 font-semibold">• Live Inter-Department Hub</span>
            </div>
            <h2 className="text-lg sm:text-xl lg:text-2xl font-heading font-black tracking-tight">
              Material Sourcing, Purchase Orders & Fleet Logistics
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
              Managed by <span className="font-extrabold text-amber-600 dark:text-amber-400">Ajeesh Vijayan (Material Sourcing Manager)</span>. Real-time tracking of purchase orders, company drivers, vehicle fleet health, and dispatch allocations synchronized with Management, Director, and Developer consoles.
            </p>
          </div>

          {/* Action Buttons Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAllocationModal({ isOpen: true, allocation: null })}
              className="ios-btn-spring px-3.5 py-2 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow-md shadow-amber-500/25 flex items-center space-x-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>+ Allocate Trip</span>
            </button>

            <button
              type="button"
              onClick={() => setPoModal({ isOpen: true, po: null })}
              className={`ios-btn-spring px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-amber-500" />
              <span>+ Create PO</span>
            </button>

            <button
              type="button"
              onClick={() => setPurchaseModal({ isOpen: true, purchase: null })}
              className={`ios-btn-spring px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-emerald-500" />
              <span>+ Purchase</span>
            </button>

            <button
              type="button"
              onClick={() => setDriverModal({ isOpen: true, driver: null })}
              className={`ios-btn-spring px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-blue-500" />
              <span>+ Add Driver</span>
            </button>

            <button
              type="button"
              onClick={() => setVehicleModal({ isOpen: true, vehicle: null })}
              className={`ios-btn-spring px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5 text-purple-500" />
              <span>+ Add Vehicle</span>
            </button>

            <button
              type="button"
              onClick={fetchAllData}
              title="Refresh Sourcing Data"
              className={`p-2 rounded-xl border transition cursor-pointer ${
                isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-700' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
              }`}
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-500' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Ribbons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Metric 1: Driver Allocations & Trips */}
        <div
          onClick={() => { setActiveTab('allocations'); setStatusFilter('all'); }}
          className={`p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer ${
            activeTab === 'allocations'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Trip Allocations</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <Navigation className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {allocations.length}
          </div>
          <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 flex items-center justify-between">
            <span>{allocations.filter(a => a.status === 'on_trip').length} On Trip</span>
            <span className="text-slate-400 font-normal">{allocations.filter(a => a.status === 'scheduled').length} Scheduled</span>
          </div>
        </div>

        {/* Metric 2: Drivers Roster */}
        <div
          onClick={() => { setActiveTab('drivers'); setStatusFilter('all'); }}
          className={`p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer ${
            activeTab === 'drivers'
              ? 'ring-2 ring-blue-500/60 border-blue-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Drivers Roster</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600">
              <Users className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {drivers.length}
          </div>
          <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-1 flex items-center justify-between">
            <span>{drivers.filter(d => d.status === 'available').length} Available</span>
            <span className="text-slate-400 font-normal">{drivers.filter(d => d.status === 'on_trip').length} Active</span>
          </div>
        </div>

        {/* Metric 3: Fleet Vehicles */}
        <div
          onClick={() => { setActiveTab('vehicles'); setStatusFilter('all'); }}
          className={`p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer ${
            activeTab === 'vehicles'
              ? 'ring-2 ring-purple-500/60 border-purple-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Company Fleet</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600">
              <Truck className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {vehicles.length}
          </div>
          <div className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-1 flex items-center justify-between">
            <span>{vehicles.filter(v => v.status === 'available').length} Ready</span>
            <span className="text-slate-400 font-normal">{vehicles.filter(v => v.status === 'on_trip').length} On Road</span>
          </div>
        </div>

        {/* Metric 4: Purchase Orders */}
        <div
          onClick={() => { setActiveTab('pos'); setStatusFilter('all'); }}
          className={`p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer ${
            activeTab === 'pos'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Purchase Orders (PO)</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <FileText className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {purchaseOrders.length}
          </div>
          <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 truncate">
            {formatCurrency(purchaseOrders.reduce((sum, p) => sum + (Number(p.estimated_amount) || 0), 0))} Est.
          </div>
        </div>

        {/* Metric 5: Material Purchases */}
        <div
          onClick={() => { setActiveTab('purchases'); setStatusFilter('all'); }}
          className={`p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer col-span-2 sm:col-span-1 ${
            activeTab === 'purchases'
              ? 'ring-2 ring-emerald-500/60 border-emerald-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Material Purchases</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
              <Receipt className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {purchases.length}
          </div>
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 truncate">
            {formatCurrency(purchases.reduce((sum, p) => sum + (Number(p.amount) || 0), 0))} Invoiced
          </div>
        </div>
      </div>

      {/* Tabs and Controls Bar */}
      <div className={`p-4 rounded-[24px] border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
        isLight ? 'bg-white/90 border-slate-200 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]'
      }`}>
        {/* Segmented Tab Pill */}
        <div className={`segmented-pill-track p-1 rounded-2xl border flex items-center space-x-1 shrink-0 overflow-x-auto ${
          isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-[#21262d]/90 border-[#30363d]'
        }`}>
          <button
            type="button"
            onClick={() => { setActiveTab('allocations'); setStatusFilter('all'); setSearchQuery(''); }}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              activeTab === 'allocations' ? 'ios-tab-active' : 'ios-tab-inactive'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Driver Allocations ({allocations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('drivers'); setStatusFilter('all'); setSearchQuery(''); }}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              activeTab === 'drivers' ? 'ios-tab-active' : 'ios-tab-inactive'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Drivers Roster ({drivers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('vehicles'); setStatusFilter('all'); setSearchQuery(''); }}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              activeTab === 'vehicles' ? 'ios-tab-active' : 'ios-tab-inactive'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Vehicle Fleet ({vehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('pos'); setStatusFilter('all'); setSearchQuery(''); }}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              activeTab === 'pos' ? 'ios-tab-active' : 'ios-tab-inactive'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Purchase Orders ({purchaseOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('purchases'); setStatusFilter('all'); setSearchQuery(''); }}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              activeTab === 'purchases' ? 'ios-tab-active' : 'ios-tab-inactive'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Purchases ({purchases.length})</span>
          </button>
        </div>

        {/* Search, Filter & Export */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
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
            className={`ios-btn-spring px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-2xs ${
              isLight ? 'bg-white border-slate-300 hover:bg-slate-50 text-slate-700' : 'bg-white/10 border-white/20 hover:bg-white/20 text-white'
            }`}
            title="Export this section to Excel"
          >
            <Download className="w-3.5 h-3.5" />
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
                    className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between space-y-3.5 transition-all ios-card-interactive ${
                      isOnTrip
                        ? isLight ? 'bg-amber-50/50 border-amber-300 ring-1 ring-amber-400/30' : 'bg-[#1c1917] border-amber-700/60 ring-1 ring-amber-500/20'
                        : isCompleted
                        ? isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
                        : isLight ? 'bg-white/95 border-slate-200 hover:border-amber-300' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                    }`}
                  >
                    {/* Allocation Card Header */}
                    <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-black text-amber-600 dark:text-amber-400">
                            {a.allocation_no}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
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
                      <div className="flex items-center space-x-1">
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
                            message: `Are you sure you want to delete allocation "${a.allocation_no}"?`,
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

                    {/* Trip Purpose */}
                    <div>
                      <h4 className="text-sm font-heading font-extrabold text-slate-900 dark:text-white line-clamp-2">
                        {a.purpose}
                      </h4>
                      {a.notes && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 italic">
                          "{a.notes}"
                        </p>
                      )}
                    </div>

                    {/* Driver & Vehicle Pill Grid */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#21262d] border border-slate-200/60 dark:border-slate-800 text-xs">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center space-x-1">
                          <Users className="w-3 h-3 text-blue-500" />
                          <span>Driver</span>
                        </div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                          {a.driver_name}
                        </div>
                        {a.driver_phone && (
                          <a href={`tel:${a.driver_phone}`} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 mt-0.5">
                            <Phone className="w-2.5 h-2.5" />
                            <span>{a.driver_phone}</span>
                          </a>
                        )}
                      </div>

                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center space-x-1">
                          <Truck className="w-3 h-3 text-purple-500" />
                          <span>Vehicle</span>
                        </div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                          {a.vehicle_name}
                        </div>
                        <div className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                          {a.vehicle_reg_no}
                        </div>
                      </div>
                    </div>

                    {/* Route Details */}
                    {(a.pickup_location || a.drop_location) && (
                      <div className="text-xs space-y-1 p-2 rounded-xl bg-slate-50/50 dark:bg-[#161b22] border border-slate-100 dark:border-slate-800">
                        {a.pickup_location && (
                          <div className="flex items-center space-x-1.5 text-slate-600 dark:text-slate-300">
                            <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="text-[11px] truncate"><strong>From:</strong> {a.pickup_location}</span>
                          </div>
                        )}
                        {a.drop_location && (
                          <div className="flex items-center space-x-1.5 text-slate-600 dark:text-slate-300">
                            <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                            <span className="text-[11px] truncate"><strong>To:</strong> {a.drop_location}</span>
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

              return (
                <div
                  key={d.id}
                  className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between space-y-3.5 transition-all ios-card-interactive ${
                    isLight ? 'bg-white/95 border-slate-200 hover:border-blue-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-blue-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                        {d.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                          {d.name}
                        </h4>
                        <div className="text-[11px] text-slate-400">
                          {d.experience_years ? `${d.experience_years} yrs exp` : 'Staff Driver'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDriverModal({ isOpen: true, driver: d })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 cursor-pointer"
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

                    {d.license_expiry && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400">Valid Till:</span>
                        <span className="text-[11px] font-semibold text-slate-500">{formatDateDisplay(d.license_expiry)}</span>
                      </div>
                    )}

                    {d.blood_group && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400">Blood Group:</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 font-extrabold text-[10px]">{d.blood_group}</span>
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
                  className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between space-y-3.5 transition-all ios-card-interactive ${
                    isLight ? 'bg-white/95 border-slate-200 hover:border-purple-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-purple-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md shadow-purple-500/20">
                        <Truck className="w-5 h-5" />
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
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-purple-500 cursor-pointer"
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
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 4: PURCHASE ORDERS (PO)                                            */}
      {/* ========================================================================= */}
      {activeTab === 'pos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPOs.length === 0 ? (
            <div className="col-span-full p-10 text-center border border-dashed rounded-[24px] text-slate-400 text-xs font-semibold">
              No purchase orders found. Click "+ Create PO" above to generate a new material order.
            </div>
          ) : (
            filteredPOs.map((p) => {
              const isInTransit = p.status === 'in_transit';
              const isReceived = p.status === 'received';
              const isPlaced = p.status === 'placed';

              return (
                <div
                  key={p.id}
                  className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between space-y-3.5 transition-all ios-card-interactive ${
                    isLight ? 'bg-white/95 border-slate-200 hover:border-amber-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-black text-amber-600 dark:text-amber-400">
                          {p.po_no}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          isInTransit
                            ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse font-black'
                            : isReceived
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                            : isPlaced
                            ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                            : 'bg-slate-500/10 text-slate-500 border-slate-500/30'
                        }`}>
                          {p.status}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-400 mt-1 flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>Ordered: {formatDateDisplay(p.order_date)}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPoModal({ isOpen: true, po: p })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500 cursor-pointer"
                        title="Edit PO"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm({
                          title: 'Delete Purchase Order',
                          message: `Are you sure you want to delete Purchase Order "${p.po_no}"?`,
                          endpoint: '/api/sourcing/purchase-orders',
                          id: p.id
                        })}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Delete PO"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Vendor & Category */}
                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                        {p.vendor_name}
                      </h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                        {p.category}
                      </span>
                    </div>
                    {p.vendor_phone && (
                      <a href={`tel:${p.vendor_phone}`} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 mt-0.5">
                        <Phone className="w-2.5 h-2.5" />
                        <span>{p.vendor_phone}</span>
                      </a>
                    )}
                  </div>

                  {/* Items Summary */}
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#21262d] border border-slate-200/60 dark:border-slate-800 text-xs">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Materials / Scope:</span>
                    <p className="text-slate-800 dark:text-slate-200 line-clamp-3 leading-relaxed font-medium">
                      {p.items_summary}
                    </p>
                  </div>

                  {/* Pricing & Delivery */}
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-400">Est. Total:</span>
                      <span className="font-mono text-sm font-black text-amber-600 dark:text-amber-400">
                        {formatCurrency(p.estimated_amount)}
                      </span>
                    </div>
                    {p.expected_delivery && (
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-400">Expected Delivery:</span>
                        <span className="font-semibold text-slate-600 dark:text-slate-300">{formatDateDisplay(p.expected_delivery)}</span>
                      </div>
                    )}
                    {p.payment_terms && (
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-400">Terms:</span>
                        <span className="font-semibold text-slate-500">{p.payment_terms}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Actions */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 font-medium">
                      Created by {p.created_by_name || 'Ajeesh Vijayan'}
                    </span>

                    <div className="flex items-center space-x-1.5">
                      {p.status === 'placed' && (
                        <button
                          type="button"
                          onClick={() => handleUpdatePoStatus(p.id, 'in_transit')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] cursor-pointer"
                        >
                          Mark In-Transit
                        </button>
                      )}
                      {p.status === 'in_transit' && (
                        <button
                          type="button"
                          onClick={() => handleUpdatePoStatus(p.id, 'received')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer flex items-center space-x-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Mark Received</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 5: MATERIAL PURCHASES & INVOICES                                    */}
      {/* ========================================================================= */}
      {activeTab === 'purchases' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPurchases.length === 0 ? (
            <div className="col-span-full p-10 text-center border border-dashed rounded-[24px] text-slate-400 text-xs font-semibold">
              No material purchases recorded yet. Click "+ Purchase" above to add invoice details.
            </div>
          ) : (
            filteredPurchases.map((pur) => {
              const isPaid = pur.payment_status === 'paid';
              const isPartial = pur.payment_status === 'partial';

              return (
                <div
                  key={pur.id}
                  className={`rounded-[24px] border p-4 sm:p-5 flex flex-col justify-between space-y-3.5 transition-all ios-card-interactive ${
                    isLight ? 'bg-white/95 border-slate-200 hover:border-emerald-400' : 'bg-[#161b22]/95 border-[#30363d] hover:border-emerald-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b pb-3 border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                          {pur.purchase_no}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          isPaid
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                            : isPartial
                            ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                            : 'bg-rose-500/10 text-rose-600 border-rose-500/30 font-black'
                        }`}>
                          {pur.payment_status}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-400 mt-1 flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>Bill Date: {formatDateDisplay(pur.bill_date)}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPurchaseModal({ isOpen: true, purchase: pur })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-emerald-500 cursor-pointer"
                        title="Edit Purchase"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm({
                          title: 'Delete Purchase',
                          message: `Are you sure you want to delete purchase record "${pur.purchase_no}"?`,
                          endpoint: '/api/sourcing/purchases',
                          id: pur.id
                        })}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Delete Purchase"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Vendor & Category */}
                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white truncate">
                        {pur.vendor_name}
                      </h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                        {pur.category || 'Raw Materials'}
                      </span>
                    </div>
                    {pur.invoice_no && (
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        Invoice: {pur.invoice_no}
                      </div>
                    )}
                  </div>

                  {pur.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 italic">
                      "{pur.description}"
                    </p>
                  )}

                  {/* Financial Overview */}
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#21262d] border border-slate-200/60 dark:border-slate-800 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-400">Total Bill Amount:</span>
                      <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                        {formatCurrency(pur.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-400">Paid Amount:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(pur.paid_amount || 0)}
                      </span>
                    </div>
                    {pur.amount > (pur.paid_amount || 0) && (
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700">
                        <span className="font-bold text-rose-500">Balance Due:</span>
                        <span className="font-mono font-black text-rose-600 dark:text-rose-400">
                          {formatCurrency(pur.amount - (pur.paid_amount || 0))}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="text-[10px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span>Payment Mode: {pur.payment_mode || 'Bank Transfer'}</span>
                    <span>Added by: {pur.created_by_name || 'Ajeesh Vijayan'}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT DRIVER ALLOCATION                                     */}
      {/* ========================================================================= */}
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
      {/* MODAL 2: ADD / EDIT DRIVER                                                */}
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

      {/* ========================================================================= */}
      {/* MODAL 3: ADD / EDIT FLEET VEHICLE                                         */}
      {/* ========================================================================= */}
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

      {/* ========================================================================= */}
      {/* MODAL 4: ADD / EDIT PURCHASE ORDER                                        */}
      {/* ========================================================================= */}
      {poModal.isOpen && (
        <PoModal
          po={poModal.po}
          onClose={() => setPoModal({ isOpen: false, po: null })}
          onSave={() => {
            setPoModal({ isOpen: false, po: null });
            fetchAllData();
          }}
          isLight={isLight}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: ADD / EDIT MATERIAL PURCHASE                                     */}
      {/* ========================================================================= */}
      {purchaseModal.isOpen && (
        <PurchaseModal
          purchase={purchaseModal.purchase}
          onClose={() => setPurchaseModal({ isOpen: false, purchase: null })}
          onSave={() => {
            setPurchaseModal({ isOpen: false, purchase: null });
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
    </div>
  );
}

// ----------------------------------------------------
// SUB-MODALS (Allocation, Driver, Vehicle, PO, Purchase)
// ----------------------------------------------------

function AllocationModal({ allocation, drivers, vehicles, onClose, onSave, isLight }) {
  const isEditing = Boolean(allocation);
  const [formData, setFormData] = useState({
    allocation_no: allocation?.allocation_no || `TRIP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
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
              <label className="text-xs font-bold text-slate-400">Trip / Allocation No</label>
              <input
                type="text"
                required
                value={formData.allocation_no}
                onChange={(e) => setFormData({ ...formData, allocation_no: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Trip Date</label>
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
              <label className="text-xs font-bold text-slate-400">Select Driver</label>
              <select
                value={formData.driver_id}
                onChange={(e) => handleDriverChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                {drivers.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Select Vehicle</label>
              <select
                value={formData.vehicle_id}
                onChange={(e) => handleVehicleChange(e.target.value)}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} - {v.reg_no}
                  </option>
                ))}
              </select>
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
              <label className="text-xs font-bold text-slate-400">Pickup Location</label>
              <input
                type="text"
                placeholder="From location"
                value={formData.pickup_location}
                onChange={(e) => setFormData({ ...formData, pickup_location: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Drop Location</label>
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
            <div>
              <label className="text-xs font-bold text-slate-400">Trip Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="scheduled">Scheduled</option>
                <option value="on_trip">On Trip (Active)</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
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
    </div>
  );
}

function DriverModal({ driver, onClose, onSave, isLight }) {
  const isEditing = Boolean(driver);
  const [formData, setFormData] = useState({
    name: driver?.name || '',
    phone: driver?.phone || '',
    license_no: driver?.license_no || '',
    license_expiry: driver?.license_expiry || '',
    status: driver?.status || 'available',
    emergency_contact: driver?.emergency_contact || '',
    blood_group: driver?.blood_group || 'O+ve',
    experience_years: driver?.experience_years || 5,
    notes: driver?.notes || ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/drivers/${driver.id}` : '/api/sourcing/drivers';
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600">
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

        <form onSubmit={handleSubmit} className="space-y-3">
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
            <div>
              <label className="text-xs font-bold text-slate-400">Availability Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="available">Available</option>
                <option value="on_trip">On Trip</option>
                <option value="off_duty">Off Duty</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="text-xs font-bold text-slate-400">License Expiry Date</label>
              <input
                type="date"
                value={formData.license_expiry}
                onChange={(e) => setFormData({ ...formData, license_expiry: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Emergency Contact</label>
              <input
                type="text"
                placeholder="e.g. 9847990011 (Wife)"
                value={formData.emergency_contact}
                onChange={(e) => setFormData({ ...formData, emergency_contact: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Blood Group</label>
              <input
                type="text"
                placeholder="e.g. O+ve"
                value={formData.blood_group}
                onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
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
    </div>
  );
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600">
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
            <div>
              <label className="text-xs font-bold text-slate-400">Vehicle Type</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="Pickup Truck">Pickup Truck</option>
                <option value="Van / Lorry">Van / Lorry</option>
                <option value="Delivery Auto">Delivery Auto</option>
                <option value="Two Wheeler">Two Wheeler</option>
                <option value="Executive Car">Executive Car</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Fuel Type</label>
              <select
                value={formData.fuel_type}
                onChange={(e) => setFormData({ ...formData, fuel_type: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="Diesel">Diesel</option>
                <option value="Petrol">Petrol</option>
                <option value="CNG">CNG</option>
                <option value="Electric">Electric</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Fleet Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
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
              <select
                value={formData.service_status}
                onChange={(e) => setFormData({ ...formData, service_status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="Good Condition">Good Condition</option>
                <option value="Service Due">Service Due</option>
                <option value="Under Repair">Under Repair</option>
              </select>
            </div>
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
    </div>
  );
}

function PoModal({ po, onClose, onSave, isLight }) {
  const isEditing = Boolean(po);
  const [formData, setFormData] = useState({
    po_no: po?.po_no || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    vendor_name: po?.vendor_name || '',
    vendor_phone: po?.vendor_phone || '',
    vendor_address: po?.vendor_address || '',
    category: po?.category || 'Raw Materials',
    items_summary: po?.items_summary || '',
    estimated_amount: po?.estimated_amount || 0,
    order_date: po?.order_date || new Date().toISOString().split('T')[0],
    expected_delivery: po?.expected_delivery || '',
    status: po?.status || 'placed',
    payment_terms: po?.payment_terms || 'Credit 30 Days',
    notes: po?.notes || ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/purchase-orders/${po.id}` : '/api/sourcing/purchase-orders';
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Purchase Order' : 'Create New Purchase Order'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 overflow-y-auto pr-1 flex-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">PO Number</label>
              <input
                type="text"
                required
                value={formData.po_no}
                onChange={(e) => setFormData({ ...formData, po_no: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Order Date</label>
              <input
                type="date"
                required
                value={formData.order_date}
                onChange={(e) => setFormData({ ...formData, order_date: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Vendor / Supplier Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Polytech Acrylics"
                value={formData.vendor_name}
                onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Vendor Phone</label>
              <input
                type="text"
                placeholder="e.g. 9846221100"
                value={formData.vendor_phone}
                onChange={(e) => setFormData({ ...formData, vendor_phone: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Material Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="Raw Materials">Raw Materials</option>
                <option value="Acrylic & ACP Sheets">Acrylic & ACP Sheets</option>
                <option value="LED & Electricals">LED & Electricals</option>
                <option value="Hardware & Metal">Hardware & Metal</option>
                <option value="Paints & Vinyl">Paints & Vinyl</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Estimated Total (₹)</label>
              <input
                type="number"
                required
                placeholder="0"
                value={formData.estimated_amount}
                onChange={(e) => setFormData({ ...formData, estimated_amount: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Items / Quantities Summary</label>
            <textarea
              rows={3}
              required
              placeholder="e.g. Cast Acrylic 3mm White (25 sheets), 5mm Clear (10 sheets)"
              value={formData.items_summary}
              onChange={(e) => setFormData({ ...formData, items_summary: e.target.value })}
              className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Expected Delivery</label>
              <input
                type="date"
                value={formData.expected_delivery}
                onChange={(e) => setFormData({ ...formData, expected_delivery: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">PO Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="draft">Draft</option>
                <option value="placed">Placed</option>
                <option value="in_transit">In Transit</option>
                <option value="received">Received</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Payment Terms</label>
              <input
                type="text"
                placeholder="Credit 30 Days"
                value={formData.payment_terms}
                onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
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
              {isEditing ? 'Save Changes' : 'Create Purchase Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PurchaseModal({ purchase, onClose, onSave, isLight }) {
  const isEditing = Boolean(purchase);
  const [formData, setFormData] = useState({
    purchase_no: purchase?.purchase_no || `PUR-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    vendor_name: purchase?.vendor_name || '',
    vendor_phone: purchase?.vendor_phone || '',
    vendor_gst: purchase?.vendor_gst || '',
    category: purchase?.category || 'Raw Materials',
    description: purchase?.description || '',
    amount: purchase?.amount || 0,
    paid_amount: purchase?.paid_amount || 0,
    payment_status: purchase?.payment_status || 'pending',
    payment_mode: purchase?.payment_mode || 'Bank Transfer',
    bill_date: purchase?.bill_date || new Date().toISOString().split('T')[0],
    due_date: purchase?.due_date || '',
    invoice_no: purchase?.invoice_no || '',
    notes: purchase?.notes || ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const url = isEditing ? `/api/sourcing/purchases/${purchase.id}` : '/api/sourcing/purchases';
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}>
        <div className="flex items-center justify-between border-b pb-3 mb-4 border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
              <Receipt className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-base">
              {isEditing ? 'Edit Material Purchase' : 'Add Material Purchase Details'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 overflow-y-auto pr-1 flex-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Purchase / Bill No</label>
              <input
                type="text"
                required
                value={formData.purchase_no}
                onChange={(e) => setFormData({ ...formData, purchase_no: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Bill Date</label>
              <input
                type="date"
                required
                value={formData.bill_date}
                onChange={(e) => setFormData({ ...formData, bill_date: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Vendor / Supplier Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Apex Aluminium"
                value={formData.vendor_name}
                onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Vendor Invoice No</label>
              <input
                type="text"
                placeholder="e.g. INV-2026-904"
                value={formData.invoice_no}
                onChange={(e) => setFormData({ ...formData, invoice_no: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Total Amount (₹)</label>
              <input
                type="number"
                required
                placeholder="0"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Paid Amount (₹)</label>
              <input
                type="number"
                placeholder="0"
                value={formData.paid_amount}
                onChange={(e) => setFormData({ ...formData, paid_amount: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-400">Payment Status</label>
              <select
                value={formData.payment_status}
                onChange={(e) => setFormData({ ...formData, payment_status: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400">Payment Mode</label>
              <select
                value={formData.payment_mode}
                onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
                <option value="Credit">Credit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400">Material Description / Items</label>
            <textarea
              rows={2}
              placeholder="e.g. Aluminium box pipes, L-angles, self-tapping screws"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
              {isEditing ? 'Save Changes' : 'Add Purchase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

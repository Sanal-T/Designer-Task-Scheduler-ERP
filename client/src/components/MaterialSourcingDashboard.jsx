import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
  UserCheck,
  Box,
  Upload
} from 'lucide-react';
import { exportAoaToExcel } from '../utils/excelExport';
import ConfirmModal from './ConfirmModal';
import SpotlightCard from './ios/SpotlightCard';
import VehicleProfileModal from './VehicleProfileModal';
import WhatsAppDispatchModal from './WhatsAppDispatchModal';
import FleetComplianceWatchModal from './FleetComplianceWatchModal';
import DailyFuelRatesModal, { FUEL_PRIORITY } from './DailyFuelRatesModal';
import WorkReportModal from './WorkReportModal';
import SupervisorForwardModal from './SupervisorForwardModal';
import { useNavigate, useLocation } from 'react-router-dom';
import { recordSystemEdit } from '../utils/undoRedoHub';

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

export function clean3DModelUrl(url) {
  if (!url) return '';
  const str = String(url).trim();
  
  // Sketchfab URL resolver & local compressed 3D digital twin accelerator
  const match = str.match(/sketchfab\.com\/(?:3d-models\/[^\/]+-([a-f0-9]{32})|models\/([a-f0-9]{32}))/i);
  if (match) {
    const modelId = match[1] || match[2];
    // Map known fleet models directly to duplicated, low-end-PC optimized compressed GLBs
    if (modelId === 'c36bbd35b91f42d5b02d8e8b4e6d7966' || modelId === 'e8a1eed782024ab9936238885d48eb9e') {
      return '/uploads/mahindra_bolero_kl38f9716.glb';
    }
    if (modelId === '97e42c17df95452093aceb7c8680b8b8') {
      return '/uploads/force_traveller_kl03ac9836.glb';
    }
    if (modelId === 'e2427c68f2f14b1aa4abe104cfad6496') {
      return '/uploads/omni_kl05am9853.glb';
    }
    return `https://sketchfab.com/models/${modelId}/embed?autostart=1&transparent=1&ui_controls=0&ui_infos=0&ui_watermark=0&ui_hint=0&ui_theme=dark&ui_stop=0&ui_fade=0&ui_settings=0&ui_help=0&ui_vr=0&ui_fullscreen=0&ui_annotations=0&scrollwheel=0&animation_autoplay=0&ui_animations=0&ui_general_controls=0&dnt=1`;
  }

  // Tripo3D smart resolver (Tripo3D blocks direct iframes with X-Frame-Options: SAMEORIGIN; auto-map to verified 3D models)
  if (str.includes('tripo3d.ai')) {
    if (str.toLowerCase().includes('ashok') || str.toLowerCase().includes('dost') || str.includes('d4cc9ec4')) {
      return '/uploads/ashok_leyland_dost.glb';
    }
    if (str.toLowerCase().includes('ace') || str.toLowerCase().includes('tata')) {
      return '/uploads/tata_ace.glb';
    }
  }

  return str;
}

export function SketchfabModelViewer({ src, title, className, style }) {
  const iframeRef = useRef(null);
  const match = (src || '').match(/sketchfab\.com\/(?:3d-models\/[^\/]+-([a-f0-9]{32})|models\/([a-f0-9]{32}))/i);
  const modelId = match ? (match[1] || match[2]) : null;

  useEffect(() => {
    if (!modelId || !iframeRef.current) return;
    let isMounted = true;

    const initSketchfab = () => {
      if (!window.Sketchfab || !iframeRef.current || !isMounted) return;
      try {
        const client = new window.Sketchfab('1.12.1', iframeRef.current);
        client.init(modelId, {
          autostart: 1,
          transparent: 1,
          ui_controls: 0,
          ui_infos: 0,
          ui_watermark: 0,
          ui_hint: 0,
          ui_theme: 'dark',
          ui_stop: 0,
          ui_animations: 0,
          animation_autoplay: 0,
          scrollwheel: 0,
          success: (api) => {
            if (!isMounted) return;
            api.start();
            api.addEventListener('viewerready', () => {
              if (!isMounted) return;
              api.setBackground({ transparent: true });
            });
          },
          error: () => {}
        });
      } catch (e) {}
    };

    if (window.Sketchfab) {
      initSketchfab();
    } else {
      if (!document.getElementById('sketchfab-api-script')) {
        const script = document.createElement('script');
        script.id = 'sketchfab-api-script';
        script.src = 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';
        script.async = true;
        script.onload = () => { if (isMounted) initSketchfab(); };
        document.head.appendChild(script);
      } else {
        const existing = document.getElementById('sketchfab-api-script');
        existing.addEventListener('load', () => { if (isMounted) initSketchfab(); });
      }
    }

    return () => { isMounted = false; };
  }, [modelId]);

  return (
    <iframe
      ref={iframeRef}
      title={title}
      src={clean3DModelUrl(src)}
      className={className}
      style={{
        ...style
      }}
      allow="autoplay; fullscreen; xr-spatial-tracking"
      allowTransparency="true"
      allowFullScreen
    />
  );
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
  allEmployees = [],
  theme = 'light',
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenHistory,
  historyCount = 0,
  pushUndoAction
}) {
  const isLight = theme === 'light';
  const isAjeesh = Boolean(
    currentUser && (Number(currentUser.id) === 34 || (currentUser.name || '').trim().toLowerCase().includes('ajeesh'))
  );
  const isDirector = Boolean(
    currentUser && (
      currentUser.role === 'director' || 
      Number(currentUser.id) === 19 || 
      ['manoj p m', 'manoj', 'manoj pm'].includes((currentUser.name || '').trim().toLowerCase())
    )
  );
  const navigate = useNavigate();
  const location = useLocation();

  // Route URL to tab mapping
  const getTabFromPath = (pathname) => {
    const clean = (pathname || '').replace(/\/+$/, '').toLowerCase();
    if (clean.endsWith('/drivers')) return 'drivers';
    if (clean.endsWith('/vehicles')) return 'vehicles';
    if (clean.endsWith('/reports') || clean.endsWith('/work-reports')) return 'reports';
    return 'allocations'; // default
  };

  const getPathForTab = (tab) => {
    switch (tab) {
      case 'drivers': return '/sourcing/drivers';
      case 'vehicles': return '/sourcing/vehicles';
      case 'reports': return '/sourcing/reports';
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
  const [dailyRatesModalOpen, setDailyRatesModalOpen] = useState(false);
  const [fuelRates, setFuelRates] = useState([]);
  const [expanded3dVehicleId, setExpanded3dVehicleId] = useState(null);
  const [whatsAppModal, setWhatsAppModal] = useState({ isOpen: false, trip: null });

  // Work Reports State (Drivers, Sreeja & Purchase Sourcing Deliverables)
  const [workReports, setWorkReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportSubTab, setReportSubTab] = useState('team'); // 'team' (Drivers & Sreeja) | 'personal' (My Reports)
  const [isWorkReportModalOpen, setIsWorkReportModalOpen] = useState(false);
  const [forwardModal, setForwardModal] = useState({ isOpen: false, report: null });
  const [approvingReportId, setApprovingReportId] = useState(null);

  const fetchWorkReports = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      setLoadingReports(true);
      const res = await fetch(`/api/work-reports?userId=${currentUser.id}&includeReceived=true`);
      if (res.ok) {
        const data = await res.json();
        setWorkReports(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching work reports in sourcing:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [currentUser?.id]);

  const teamReports = useMemo(() => {
    return workReports.filter(r => Number(r.user_id) !== Number(currentUser?.id));
  }, [workReports, currentUser?.id]);

  const myReports = useMemo(() => {
    return workReports.filter(r => Number(r.user_id) === Number(currentUser?.id));
  }, [workReports, currentUser?.id]);

  // Handle Quick Supervisor Approval
  const handleApproveReport = async (reportId) => {
    try {
      setApprovingReportId(reportId);
      const res = await fetch(`/api/work-reports/${reportId}/supervisor-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supervisor_id: currentUser?.id,
          supervisor_name: currentUser?.name || 'Ajeesh Vijayan',
          supervisor_role: currentUser?.specialization || 'Purchase & Fleet Manager',
          review_notes: 'Reviewed and verified by Purchase & Fleet Manager.',
          review_decision: 'approved'
        })
      });
      if (res.ok) {
        await fetchWorkReports();
      }
    } catch (err) {
      console.error('Failed to approve work report:', err);
    } finally {
      setApprovingReportId(null);
    }
  };

  // Fetch all Sourcing Data
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [resStats, resDrivers, resVehicles, resAllocs, resReminders, resRates] = await Promise.all([
        fetch('/api/sourcing/stats').then(r => r.json()),
        fetch('/api/sourcing/drivers').then(r => r.json()),
        fetch('/api/sourcing/vehicles').then(r => r.json()),
        fetch('/api/sourcing/allocations').then(r => r.json()),
        fetch('/api/sourcing/vehicles/reminders').then(r => r.json()).catch(() => null),
        fetch('/api/sourcing/fuel-rates').then(r => r.json()).catch(() => [])
      ]);

      setStats(resStats);
      setDrivers(resDrivers || []);
      setVehicles(resVehicles || []);
      setAllocations(resAllocs || []);
      setReminders(resReminders);
      const sortedRates = (resRates || []).slice().sort((a, b) => {
        const indexA = FUEL_PRIORITY.indexOf(a.fuel_type);
        const indexB = FUEL_PRIORITY.indexOf(b.fuel_type);
        return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
      });
      setFuelRates(sortedRates);
    } catch (err) {
      console.error('Error fetching material sourcing data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
    fetchWorkReports();
  }, [fetchAllData, fetchWorkReports]);

  // Real-time updates sync via window/socket events
  useEffect(() => {
    const handleSourcingUpdate = () => {
      fetchAllData();
      fetchWorkReports();
    };
    window.addEventListener('sourcing_update', handleSourcingUpdate);
    window.addEventListener('sourcing_erp_refresh', handleSourcingUpdate);
    window.addEventListener('work_report_updated', handleSourcingUpdate);
    window.addEventListener('work_report_forwarded', handleSourcingUpdate);
    window.addEventListener('work_report_submitted', handleSourcingUpdate);
    return () => {
      window.removeEventListener('sourcing_update', handleSourcingUpdate);
      window.removeEventListener('sourcing_erp_refresh', handleSourcingUpdate);
      window.removeEventListener('work_report_updated', handleSourcingUpdate);
      window.removeEventListener('work_report_forwarded', handleSourcingUpdate);
      window.removeEventListener('work_report_submitted', handleSourcingUpdate);
    };
  }, [fetchAllData, fetchWorkReports]);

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

  // Quick Delete Handler with Universal System Undo & Redo Integration
  const handleDeleteItem = async () => {
    if (!deleteConfirm) return;
    const { endpoint, id, item, itemType } = deleteConfirm;
    try {
      const res = await fetch(`${endpoint}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setDeleteConfirm(null);
        fetchAllData();

        // Push delete action into Universal Undo / Redo Hub
        const itemName = item?.client_name || item?.purpose || item?.name || item?.reg_no || 'Item';
        const typeLabel = itemType === 'allocation' 
          ? 'Trip Allocation' 
          : itemType === 'driver' 
          ? 'Driver Profile' 
          : itemType === 'vehicle' 
          ? 'Vehicle' 
          : 'Item';

        recordSystemEdit({
          type: itemType === 'allocation' 
            ? 'SOURCING_DELETE_ALLOCATION' 
            : itemType === 'driver' 
            ? 'SOURCING_DELETE_DRIVER' 
            : 'SOURCING_DELETE_VEHICLE',
          label: `Deleted ${typeLabel}: ${itemName}`,
          undoLabel: `Restored ${typeLabel}: ${itemName}`,
          redoLabel: `Deleted ${typeLabel}: ${itemName}`,
          itemData: item,
          itemId: id,
          endpoint,
          undo: async () => {
            if (item) {
              const restoreRes = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item)
              });
              if (restoreRes.ok) {
                fetchAllData();
                window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
              }
            }
          },
          redo: async () => {
            const delRes = await fetch(`${endpoint}/${id}`, { method: 'DELETE' });
            if (delRes.ok) {
              fetchAllData();
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            }
          }
        });
      }
    } catch (e) {
      console.error('Error deleting item:', e);
    }
  };

  // Export current tab to Excel
  const handleExportTab = () => {
    const today = new Date().toISOString().split('T')[0];
    if (activeTab === 'allocations') {
      const headers = ['Client / Company / Location', 'Trip Date', 'Status', 'Driver Name', 'Driver Phone', 'Vehicle', 'Reg No', 'Purpose', 'Pickup Location', 'Drop Location', 'Start Time', 'Expected Return', 'Allocated By', 'Under Supervision Of / Requested By'];
      const rows = filteredAllocations.map(a => [
        a.client_name || a.drop_location || a.purpose, 
        a.trip_date, 
        a.status.toUpperCase(), 
        a.driver_name, 
        a.driver_phone, 
        a.vehicle_name, 
        a.vehicle_reg_no, 
        a.purpose, 
        a.pickup_location, 
        a.drop_location, 
        a.start_time, 
        a.expected_return,
        a.allocated_by_name || 'Ajeesh Vijayan',
        a.supervised_by_name || ''
      ]);
      exportAoaToExcel(`Driver_Allocations_${today}.xlsx`, 'Driver Allocations', [headers, ...rows]);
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
      exportAoaToExcel(`Company_Drivers_Roster_${today}.xlsx`, 'Drivers Roster', [headers, ...rows]);
    } else if (activeTab === 'vehicles') {
      const headers = [
        'Vehicle Name', 'Reg No', 'Type', 'Fuel', 'Status', 'Service Health', 'Odometer (km)',
        'Registration Validity (RC)', 'Road Tax Date', 'Permit Expiry', 'Insurance Expiry', 'Pollution Expiry', 'Fitness Expiry'
      ];
      const rows = filteredVehicles.map(v => [
        v.name, v.reg_no, v.type, v.fuel_type, v.status.toUpperCase(), v.service_status, v.current_odometer,
        v.rc_expiry || '', v.road_tax_expiry || '', v.permit_expiry || '', v.insurance_expiry || '', v.pollution_expiry || '', v.fitness_expiry || ''
      ]);
      exportAoaToExcel(`Company_Vehicles_Fleet_${today}.xlsx`, 'Vehicles Fleet', [headers, ...rows]);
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

            <button
              type="button"
              onClick={() => setDailyRatesModalOpen(true)}
              className={`ios-btn-spring px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                isLight ? 'border-amber-300 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 shadow-2xs' : 'border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
              }`}
              title="Daily market fuel prices (Petrol, Diesel, EV, etc.)"
            >
              <Fuel className="w-3.5 h-3.5 text-amber-500" />
              <span>Daily Fuel Rates</span>
            </button>

            {isAjeesh && !isDirector && (
              <button
                type="button"
                onClick={() => setIsWorkReportModalOpen(true)}
                className={`ios-btn-spring px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                  isLight ? 'border-amber-400 bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 font-black' : 'border-amber-500/40 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-black'
                }`}
                title="Give Daily Work Report to Project Heads & GM"
              >
                <FileText className="w-3.5 h-3.5 text-amber-500" />
                <span>+ Give Work Report</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sourcing Executive KPI Ribbon (ReactBits SpotlightCard & iOS Squircle) */}
      <div className="grid gap-3 sm:gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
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

        {/* 4. Work Reports */}
        <SpotlightCard
          isLight={isLight}
          spotlightColor="rgba(245, 158, 11, 0.15)"
          className={`ios-card-interactive p-4 rounded-[22px] border cursor-pointer ${
            activeTab === 'reports'
              ? 'ring-2 ring-amber-500/60 border-amber-500 shadow-md'
              : isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}
          onClick={() => { handleTabChange('reports'); }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Work Reports</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-xs">
              <FileText className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
            {teamReports.length}
          </div>
          <div className="mt-2 flex items-center">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 truncate">
              {teamReports.length} Team Reports • {myReports.length} Submitted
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

        <button
          type="button"
          onClick={() => handleTabChange('reports')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ios-btn-spring select-none ${
            activeTab === 'reports'
              ? isLight
                ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
              : isLight ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium' : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Work Reports</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 transition-all font-bold ${
            activeTab === 'reports'
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
              : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {workReports.length}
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
                            id: a.id,
                            item: a,
                            itemType: 'allocation'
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
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="text-slate-400 font-medium">
                          Allocated by <strong className="text-slate-700 dark:text-slate-300">{a.allocated_by_name || 'Ajeesh Vijayan'}</strong>
                        </span>
                        {a.supervised_by_name && (
                          <span className="px-2 py-0.5 rounded-md font-bold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 flex items-center gap-1">
                            <ShieldCheck className="w-2.5 h-2.5 text-amber-500" />
                            <span>Supervised by: {a.supervised_by_name}</span>
                          </span>
                        )}
                      </div>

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
                          id: d.id,
                          item: d,
                          itemType: 'driver'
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
          {/* Daily Fuel Rates Bar (Rates change daily) */}
          <div className={`p-3 sm:p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs overflow-x-auto no-scrollbar shadow-2xs ${
            isLight ? 'bg-amber-50/50 border-amber-200/80 text-slate-700' : 'bg-amber-950/20 border-amber-800/40 text-slate-300'
          }`}>
            <div className="flex items-center space-x-2 shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="font-extrabold uppercase tracking-wider text-[11px] text-amber-600 dark:text-amber-400">
                Daily Fuel Rates:
              </span>
            </div>
            <div className="flex items-center space-x-4 shrink-0 font-mono text-[11px] overflow-x-auto no-scrollbar">
              {(fuelRates || []).map(r => (
                <span key={r.fuel_type} className="inline-flex items-center space-x-1">
                  <strong className="font-semibold text-slate-500 dark:text-slate-400">{r.fuel_type}:</strong>
                  <span className="font-black text-slate-900 dark:text-white">₹{r.rate}/{r.unit}</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setDailyRatesModalOpen(true)}
              className="text-[11px] font-black text-amber-600 dark:text-amber-400 hover:underline shrink-0 cursor-pointer ml-auto flex items-center space-x-1"
            >
              <Edit2 className="w-3 h-3" />
              <span>Update Today's Rates</span>
            </button>
          </div>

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

          {/* Vehicle Cards Grid (Adaptive Responsive 3 to 4 cols without zoom cropping) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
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
                          <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 mt-0.5 block tracking-wider">
                            {v.reg_no}
                          </span>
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
                            id: v.id,
                            item: v,
                            itemType: 'vehicle'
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
      {/* SECTION 4: FLEET & PURCHASE WORK REPORTS                                 */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-4 animate-fade-slide">
          {/* Section Sub-header */}
          <div className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div>
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <FileText className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-sm sm:text-base text-slate-900 dark:text-white">
                    Fleet Drivers &amp; Sreeja Work Reports
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isDirector
                      ? "Oversee reports submitted by drivers, sourcing team & fleet staff."
                      : isAjeesh
                        ? "Oversee reports submitted by your drivers & Sreeja, review logged hours, or give your daily report to Project Heads & GM."
                        : "Oversee reports submitted by drivers and fleet staff."}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={fetchWorkReports}
                className={`p-2 px-3 rounded-xl border text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  isLight ? 'border-slate-200 hover:bg-slate-100 text-slate-700' : 'border-slate-700 hover:bg-slate-800 text-slate-300'
                }`}
                title="Refresh Work Reports"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              {isAjeesh && !isDirector && (
                <button
                  type="button"
                  onClick={() => setIsWorkReportModalOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-md flex items-center space-x-1.5 cursor-pointer active:scale-95"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>+ Give Work Report</span>
                </button>
              )}
            </div>
          </div>

          {/* Sub-Pills Selector */}
          {isAjeesh && !isDirector ? (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setReportSubTab('team')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer select-none flex items-center space-x-1.5 ${
                  reportSubTab === 'team'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-white/5 hover:bg-white/10 text-slate-400'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Team Reports (Drivers &amp; Sreeja)</span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black bg-black/15">
                  {teamReports.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setReportSubTab('personal')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer select-none flex items-center space-x-1.5 ${
                  reportSubTab === 'personal'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-white/5 hover:bg-white/10 text-slate-400'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>My Submitted Reports</span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black bg-black/15">
                  {myReports.length}
                </span>
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <div className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 ${
                isLight ? 'bg-amber-100/80 text-amber-950' : 'bg-amber-500/20 text-amber-300'
              }`}>
                <Users className="w-3.5 h-3.5" />
                <span>Team Reports (Drivers &amp; Sreeja)</span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black bg-black/15">
                  {teamReports.length}
                </span>
              </div>
            </div>
          )}

          {/* Report Cards Grid */}
          {(!isAjeesh || isDirector || reportSubTab === 'team') ? (
            teamReports.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center ${
                isLight ? 'bg-slate-50/70 border-slate-200 text-slate-400' : 'bg-[#161b22] border-[#30363d] text-slate-400'
              }`}>
                <FileText className="w-10 h-10 mx-auto mb-2.5 opacity-30" />
                <h4 className="font-heading font-black text-sm text-slate-700 dark:text-slate-300">
                  No Team Work Reports Yet
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  When Ashik, Mahin KJ, Stephin Pious, Rahul Das, or Sreeja submit daily work reports, they will be listed here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teamReports.map((rep) => {
                  let flowData = {};
                  try {
                    if (rep.reporting_flow_data) flowData = JSON.parse(rep.reporting_flow_data);
                  } catch (e) {}

                  const isForwarded = Boolean(
                    rep.is_forwarded_to_md || 
                    rep.current_reporting_stage === 'forwarded_to_md' ||
                    rep.current_reporting_stage === 'forwarded_to_gm' ||
                    flowData.last_forwarded_by
                  );

                  return (
                    <div
                      key={rep.id}
                      className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition shadow-sm hover:shadow-md flex flex-col justify-between ${
                        isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Card Header: Employee info & status */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-sm shrink-0">
                              {(rep.employee_name || 'U').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                                  {rep.employee_name}
                                </h4>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  {rep.employee_specialization || rep.department || 'Fleet Staff'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center space-x-2">
                                <span>{rep.target_date || 'Today'}</span>
                                <span>•</span>
                                <span>{rep.shift || 'Day Shift'}</span>
                                <span>•</span>
                                <span className="font-mono font-bold text-amber-600">{rep.hours_spent || 8} hrs</span>
                              </div>
                            </div>
                          </div>

                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isForwarded
                              ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                              : rep.status === 'completed_full' || rep.reviewed_at
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                          }`}>
                            {isForwarded ? 'Forwarded' : rep.reviewed_at ? 'Approved' : 'Awaiting Review'}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {rep.title}
                          </div>
                          {rep.report_summary && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium leading-relaxed">
                              {rep.report_summary}
                            </p>
                          )}
                          {rep.report_details && rep.report_details !== rep.report_summary && (
                            <div className="mt-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0d1117] border border-slate-200/80 dark:border-[#30363d] text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                              {rep.report_details}
                            </div>
                          )}
                        </div>

                        {/* Materials / Obstacles */}
                        {(rep.materials_used || rep.obstacles_remarks) && (
                          <div className="pt-2 border-t border-slate-100 dark:border-[#30363d] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                            {rep.materials_used && (
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Materials / Fuel:</span>
                                <p className="text-slate-700 dark:text-slate-300">{rep.materials_used}</p>
                              </div>
                            )}
                            {rep.obstacles_remarks && (
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Obstacles / Remarks:</span>
                                <p className="text-slate-700 dark:text-slate-300">{rep.obstacles_remarks}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Forwarding Status Note */}
                        {isForwarded && (
                          <div className="p-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center space-x-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                            <span>✓ Forwarded to {flowData.last_forwarded_by ? `${flowData.last_forwarded_by} (${flowData.history?.[flowData.history.length - 1]?.forwarded_to || 'Management'})` : (rep.current_reviewer_name || 'Higher Tier')}</span>
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d] flex items-center justify-between gap-2">
                        <div className="text-[10px] font-mono text-slate-400">
                          Report #{rep.id} • {new Date(rep.created_at || rep.report_submission_time || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>

                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setForwardModal({ isOpen: true, report: rep })}
                            className="px-2.5 py-1.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 font-bold text-xs hover:bg-indigo-100 transition flex items-center space-x-1 cursor-pointer"
                            title="Forward to Project Head / GM"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                            <span>Forward</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveReport(rep.id)}
                            disabled={approvingReportId === rep.id || rep.reviewed_at}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center space-x-1 cursor-pointer ${
                              rep.reviewed_at
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 cursor-default'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs active:scale-95'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{approvingReportId === rep.id ? 'Approving...' : rep.reviewed_at ? 'Approved' : 'Approve'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            myReports.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center ${
                isLight ? 'bg-slate-50/70 border-slate-200 text-slate-400' : 'bg-[#161b22] border-[#30363d] text-slate-400'
              }`}>
                <FileText className="w-10 h-10 mx-auto mb-2.5 opacity-30" />
                <h4 className="font-heading font-black text-sm text-slate-700 dark:text-slate-300">
                  No Personal Reports Submitted Yet
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Click the <strong>+ Give Work Report</strong> button above to submit your daily deliverables and work report directly to Pratheesh K S, Shinod N T, or Anish Kumar.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myReports.map((rep) => {
                  let recList = [];
                  try {
                    if (rep.selected_recipients) {
                      recList = typeof rep.selected_recipients === 'string' ? JSON.parse(rep.selected_recipients) : rep.selected_recipients;
                    }
                  } catch (e) {}

                  let flowData = {};
                  try {
                    if (rep.reporting_flow_data) flowData = JSON.parse(rep.reporting_flow_data);
                  } catch (e) {}

                  const isForwardedToMD = Boolean(
                    rep.is_forwarded_to_md || 
                    rep.current_reporting_stage === 'forwarded_to_md' ||
                    (flowData.history && flowData.history.some(h => h.action === 'forwarded_to_md' || h.forwarded_to?.includes('Manoj')))
                  );

                  return (
                    <div
                      key={rep.id}
                      className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition shadow-sm flex flex-col justify-between ${
                        isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-bold font-mono text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                              My Submitted Work Report
                            </span>
                            <h4 className="font-heading font-black text-sm sm:text-base text-slate-900 dark:text-white mt-0.5">
                              {rep.title}
                            </h4>
                          </div>

                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                            isForwardedToMD
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          }`}>
                            {isForwardedToMD ? 'Forwarded to MD' : 'Submitted'}
                          </span>
                        </div>

                        {/* Details */}
                        {rep.report_summary && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                            {rep.report_summary}
                          </p>
                        )}
                        {rep.report_details && rep.report_details !== rep.report_summary && (
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0d1117] border border-slate-200/80 dark:border-[#30363d] text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                            {rep.report_details}
                          </div>
                        )}

                        {/* Direct Recipients Pill Tag */}
                        {Array.isArray(recList) && recList.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 dark:border-[#30363d]">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                              Direct Recipients Sent To:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {recList.map((rec, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                                >
                                  {rec.name} ({rec.role || rec.badge || 'Executive'})
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Escalation to MD Indicator */}
                        {isForwardedToMD && (
                          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-300 flex items-center space-x-2">
                            <ShieldCheck className="w-4 h-4 shrink-0 text-amber-500" />
                            <span>
                              ✓ Successfully forwarded to <strong>Manoj P M (Managing Director)</strong> for executive review &amp; sign-off.
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-[#30363d] flex items-center justify-between text-[10px] text-slate-400">
                        <span>Date: {rep.target_date || 'Today'} • {rep.hours_spent || 8} hrs</span>
                        <span className="font-mono">#{rep.id}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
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
          fuelRates={fuelRates}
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

      {dailyRatesModalOpen && (
        <DailyFuelRatesModal
          isOpen={dailyRatesModalOpen}
          onClose={() => setDailyRatesModalOpen(false)}
          currentUser={currentUser}
          isLight={isLight}
          onRatesUpdated={(newRates) => {
            setFuelRates(newRates);
            fetchAllData();
          }}
        />
      )}

      {/* Work Report Submission Modal (strictly for Ajeesh Vijayan / Sourcing Manager, never for MD) */}
      {isWorkReportModalOpen && isAjeesh && !isDirector && (
        <WorkReportModal
          isOpen={isWorkReportModalOpen}
          mode="submit_report"
          currentUser={currentUser}
          allEmployees={allEmployees}
          onClose={() => setIsWorkReportModalOpen(false)}
          onSuccess={() => {
            fetchWorkReports();
            setIsWorkReportModalOpen(false);
          }}
          theme={theme}
        />
      )}

      {/* Supervisor Forwarding Modal */}
      {forwardModal.isOpen && forwardModal.report && (
        <SupervisorForwardModal
          isOpen={forwardModal.isOpen}
          report={forwardModal.report}
          currentUser={currentUser}
          onClose={() => setForwardModal({ isOpen: false, report: null })}
          onSuccess={() => {
            fetchWorkReports();
            setForwardModal({ isOpen: false, report: null });
          }}
          theme={theme}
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
    pickup_location: allocation?.pickup_location || 'Inter Ext Pvt. Ltd. Office, Thodupuzha',
    drop_location: allocation?.drop_location || '',
    trip_date: allocation?.trip_date || new Date().toISOString().split('T')[0],
    start_time: allocation?.start_time || '10:00 AM',
    expected_return: allocation?.expected_return || '05:00 PM',
    status: allocation?.status || 'scheduled',
    notes: allocation?.notes || '',
    supervised_by_name: allocation?.supervised_by_name || ''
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
        const savedData = await res.json();
        const clientName = formData.client_name || formData.purpose || 'Trip';
        if (!isEditing) {
          recordSystemEdit({
            type: 'SOURCING_CREATE_ALLOCATION',
            label: `Allocated Trip: ${clientName}`,
            undoLabel: `Undone Trip: ${clientName}`,
            redoLabel: `Allocated Trip: ${clientName}`,
            itemData: savedData,
            itemId: savedData.id,
            undo: async () => {
              await fetch(`/api/sourcing/allocations/${savedData.id}`, { method: 'DELETE' });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            },
            redo: async () => {
              await fetch('/api/sourcing/allocations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(savedData)
              });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            }
          });
        }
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
                placeholder="e.g. Malabar Gold / Kolancheri Site / Thodupuzha"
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
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-400 flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                <span>Under the Supervision of / Requested By</span>
              </label>
              {formData.supervised_by_name && (
                <button
                  type="button"
                  onClick={() => setFormData(p => ({ ...p, supervised_by_name: '' }))}
                  className="text-[10px] text-red-500 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              <input
                type="text"
                placeholder="e.g. Shinod N T / Pratheesh K S / Siju Thomas / Manoj P M"
                value={formData.supervised_by_name}
                onChange={(e) => setFormData({ ...formData, supervised_by_name: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    setFormData(prev => ({ ...prev, supervised_by_name: e.target.value }));
                  }
                }}
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                  isLight 
                    ? 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-300 text-amber-950' 
                    : 'bg-amber-950/20 hover:bg-amber-950/40 border-amber-800/40 text-amber-200'
                }`}
              >
                <option value="">👤 Select Supervising Head / Requester...</option>
                <optgroup label="🏢 Executive &amp; Department Project Heads">
                  <option value="Shinod N T (Signage Project Head)">Shinod N T (Signage Project Head)</option>
                  <option value="Pratheesh K S (Interior &amp; Exterior Head)">Pratheesh K S (Interior &amp; Exterior Head)</option>
                  <option value="Manoj P M (Managing Director)">Manoj P M (Managing Director)</option>
                  <option value="Anish Kumar (General Manager)">Anish Kumar (General Manager)</option>
                  <option value="Manu Mahesh (Sales &amp; Marketing Manager)">Manu Mahesh (Sales &amp; Marketing Manager)</option>
                  <option value="M S Arjun (AI Engineer &amp; Systems Architect)">M S Arjun (AI Engineer &amp; Systems Architect)</option>
                  <option value="Anusree Subramanian (Admin &amp; HR Manager)">Anusree Subramanian (Admin &amp; HR Manager)</option>
                  <option value="Rebeesh K S (Accounts &amp; Finance)">Rebeesh K S (Accounts &amp; Finance)</option>
                  <option value="Sajitha Manoj (Office Manager)">Sajitha Manoj (Office Manager)</option>
                </optgroup>
                <optgroup label="🔨 Site &amp; Fabrication Supervisors">
                  <option value="Siju Thomas (Interior Supervisor)">Siju Thomas (Interior Supervisor)</option>
                  <option value="Prasanth E M (Interior Site Supervisor)">Prasanth E M (Interior Site Supervisor)</option>
                  <option value="Vijesh A V (Exterior Site Supervisor)">Vijesh A V (Exterior Site Supervisor)</option>
                  <option value="Sunil Aliyar (Senior Fabricator &amp; Supervisor)">Sunil Aliyar (Senior Fabricator &amp; Supervisor)</option>
                  <option value="George Thomas (Design Head)">George Thomas (Design Head)</option>
                  <option value="Shahana Jabbar (Signage Design Head)">Shahana Jabbar (Signage Design Head)</option>
                  <option value="Akhil P Kumar (Vehicle Branding Head)">Akhil P Kumar (Vehicle Branding Head)</option>
                  <option value="Ratheesh P R (Signage Welders Lead)">Ratheesh P R (Signage Welders Lead)</option>
                  <option value="Joshy (Signage Technicians Lead)">Joshy (Signage Technicians Lead)</option>
                  <option value="Neethu Shaiju (Estimator &amp; Client Relations)">Neethu Shaiju (Estimator &amp; Client Relations)</option>
                </optgroup>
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
        const savedData = await res.json();
        const driverName = formData.name || 'Driver';
        if (!isEditing) {
          recordSystemEdit({
            type: 'SOURCING_CREATE_DRIVER',
            label: `Added Driver Profile: ${driverName}`,
            undoLabel: `Undone Driver Profile: ${driverName}`,
            redoLabel: `Added Driver Profile: ${driverName}`,
            itemData: savedData,
            itemId: savedData.id,
            undo: async () => {
              await fetch(`/api/sourcing/drivers/${savedData.id}`, { method: 'DELETE' });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            },
            redo: async () => {
              await fetch('/api/sourcing/drivers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(savedData)
              });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            }
          });
        }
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

function VehicleModal({ vehicle, drivers, fuelRates = [], onClose, onSave, isLight }) {
  const isEditing = Boolean(vehicle);
  const [formData, setFormData] = useState({
    name: vehicle?.name || '',
    reg_no: vehicle?.reg_no || '',
    type: vehicle?.type || 'Pickup Truck',
    fuel_type: vehicle?.fuel_type || 'Diesel',
    color: vehicle?.color || 'black',
    status: vehicle?.status || 'available',
    service_status: vehicle?.service_status || 'Good Condition',
    current_odometer: vehicle?.current_odometer || 0,
    rc_expiry: vehicle?.rc_expiry || '',
    rc_number: vehicle?.rc_number || '',
    permit_expiry: vehicle?.permit_expiry || '',
    permit_no: vehicle?.permit_no || '',
    road_tax_expiry: vehicle?.road_tax_expiry || '',
    road_tax_no: vehicle?.road_tax_no || '',
    insurance_expiry: vehicle?.insurance_expiry || '',
    fitness_expiry: vehicle?.fitness_expiry || '',
    pollution_expiry: vehicle?.pollution_expiry || '',
    notes: vehicle?.notes || '',
    model_3d_url: vehicle?.model_3d_url || ''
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
        const savedData = await res.json();
        const vehicleTitle = `${formData.name || 'Vehicle'} (${formData.reg_no || ''})`;
        if (!isEditing) {
          recordSystemEdit({
            type: 'SOURCING_CREATE_VEHICLE',
            label: `Added Vehicle: ${vehicleTitle}`,
            undoLabel: `Undone Vehicle: ${vehicleTitle}`,
            redoLabel: `Added Vehicle: ${vehicleTitle}`,
            itemData: savedData,
            itemId: savedData.id,
            undo: async () => {
              await fetch(`/api/sourcing/vehicles/${savedData.id}`, { method: 'DELETE' });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            },
            redo: async () => {
              await fetch('/api/sourcing/vehicles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(savedData)
              });
              window.dispatchEvent(new CustomEvent('sourcing_erp_refresh'));
            }
          });
        }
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
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto overscroll-contain rounded-3xl border shadow-2xl p-6 ${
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              options={Array.from(new Set([...FUEL_PRIORITY, ...(fuelRates || []).map(r => r.fuel_type)])).filter(Boolean)}
              customPlaceholder="e.g. Bio-Diesel, Hydrogen, Hybrid..."
              isLight={isLight}
              required
            />
            <CustomSelect
              label="Body Color"
              value={formData.color || 'black'}
              onChange={(val) => setFormData({ ...formData, color: val })}
              options={[
                { value: 'black', label: 'Black (Metallic / Glossy)' },
                { value: 'white', label: 'White' },
                { value: 'silver', label: 'Silver / Grey' },
                { value: 'red', label: 'Red' },
                { value: 'blue', label: 'Blue' }
              ]}
              customPlaceholder="e.g. Black, White, Red..."
              isLight={isLight}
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

          {/* Document Expiry & Compliance Grid (Matching Fleet Register) */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Compliance Expiry Schedule
            </h4>

            {/* Row 1: Registration Validity (Col B) & Tax Date (Col C) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-400">Registration Validity (RC)</label>
                <input
                  type="date"
                  value={formData.rc_expiry}
                  onChange={(e) => setFormData({ ...formData, rc_expiry: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400">Road Tax Validity (Tax Date)</label>
                <input
                  type="date"
                  value={formData.road_tax_expiry}
                  onChange={(e) => setFormData({ ...formData, road_tax_expiry: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>
            </div>

            {/* Row 2: Permit (Col D) & Insurance (Col E) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-400">Vehicle Permit Expiry</label>
                <input
                  type="date"
                  value={formData.permit_expiry}
                  onChange={(e) => setFormData({ ...formData, permit_expiry: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>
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
            </div>

            {/* Row 3: Pollution (Col F) & Fitness (FC) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-400">Pollution Expiry (PUCC)</label>
                <input
                  type="date"
                  value={formData.pollution_expiry}
                  onChange={(e) => setFormData({ ...formData, pollution_expiry: e.target.value })}
                  className={`w-full mt-1 px-3 py-2 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400">Fitness Expiry (FC)</label>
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


import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import { io } from 'socket.io-client';
import ConfirmModal from './ConfirmModal';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Filter,
  Plus,
  Search,
  Wrench,
  Calendar,
  Building2,
  Tag,
  Receipt,
  ShieldCheck,
  ExternalLink,
  Maximize2,
  Trash2,
  Edit3,
  RefreshCw,
  Check,
  X,
  Download,
  AlertTriangle,
  Layers,
  ChevronDown,
  UserCheck,
  Link as LinkIcon,
  HelpCircle,
  DollarSign,
  Table,
  LayoutGrid,
  Save,
  Phone,
  Sparkles,
  RotateCcw,
  RotateCw,
  Undo2,
  Redo2,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal
} from 'lucide-react';
import { recordSystemEdit, triggerSystemUndo, triggerSystemRedo } from '../utils/undoRedoHub';

const STANDARD_BILLING_TYPES = [
  'Free Under Warranty',
  'Billed / Chargeable',
  'Out of Warranty',
  'Under Assessment'
];

const STANDARD_CATEGORIES = ['Signage', 'Interior', 'Exterior'];

/**
 * Calculates how many days have elapsed from the date the complaint was registered.
 * The count STOPS when the status is changed into 'rectified' (measured up to rectified_date).
 * If still pending or delayed, the count continues up to today.
 */
export const getDelayedDays = (item) => {
  if (!item || !item.complaint_date) return 0;
  
  const [sy, sm, sd] = item.complaint_date.split('-').map(Number);
  if (!sy || !sm || !sd) return 0;
  const startUTC = Date.UTC(sy, sm - 1, sd);

  let endUTC;
  if (item.status === 'rectified') {
    if (item.rectified_date) {
      const [ry, rm, rd] = item.rectified_date.split('-').map(Number);
      if (ry && rm && rd) {
        endUTC = Date.UTC(ry, rm - 1, rd);
      }
    }
    if (!endUTC) {
      const now = new Date();
      endUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    }
  } else {
    const now = new Date();
    endUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const diffDays = Math.round((endUTC - startUTC) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
};

export default function ComplaintsRegister({
  currentUser,
  theme = 'dark',
  onOpenTaskModal,
  onUndo,
  onRedo,
  canUndo,
  canRedo
}) {
  const isLight = theme === 'light';

  // Role detection
  const userId = currentUser?.id;
  const userRole = (currentUser?.role || '').toLowerCase();
  const userName = currentUser?.name || '';
  const numId = Number(userId || 0);

  const isShinod = numId === 33 || userName.toLowerCase().includes('shinod');
  const isPratheesh = numId === 21 || userName.toLowerCase().includes('pratheesh');
  const isDirector = userRole === 'director' || numId === 19 || userName.toLowerCase().includes('manoj');
  const isAnish = numId === 25 || userName.toLowerCase().includes('anish');
  const isFrontOffice = numId === 16 || numId === 17 || userName.toLowerCase().includes('neethu') || userName.toLowerCase().includes('sreelakshmi');
  const isDeveloper = userRole === 'developer';

  // Available categories based on role
  const categoryTabs = useMemo(() => {
    if (isShinod) {
      return [{ id: 'Signage', label: 'Signage' }];
    }
    if (isPratheesh) {
      return [
        { id: 'all', label: 'All (Interior & Exterior)' },
        { id: 'Interior', label: 'Interior' },
        { id: 'Exterior', label: 'Exterior' }
      ];
    }
    return [
      { id: 'all', label: 'All Categories' },
      { id: 'Signage', label: 'Signage' },
      { id: 'Interior', label: 'Interior' },
      { id: 'Exterior', label: 'Exterior' },
      { id: 'Custom', label: 'Custom Dept' }
    ];
  }, [isShinod, isPratheesh]);

  // State
  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // In-cell saving indicators
  const [savingCellKey, setSavingCellKey] = useState(null);
  const [savedRowIds, setSavedRowIds] = useState({});

  // Filters
  const [selectedCategory, setSelectedCategory] = useState(isShinod ? 'Signage' : 'all');
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all', 'pending', 'delayed', 'rectified'
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Sorting
  const [sortField, setSortField] = useState('sl_no');
  const [sortAsc, setSortAsc] = useState(true); // default true: 1, 2, 3... or user toggle

  // Excel Column Filters State (per column)
  const [colFilters, setColFilters] = useState({
    sl_no: '',
    complaint_date: '',
    client: '',
    category: 'all',
    details: '',
    status: 'all', // 'all', 'pending', 'delayed', 'rectified'
    rectified_by: '',
    delayed_days: 'all', // 'all', 'critical', 'moderate', 'recent', 'active', 'stopped'
    billing: 'all', // 'all', 'Free Under Warranty', 'Billed / Chargeable', 'Under Assessment', 'Out of Warranty'
    connected_task: 'all' // 'all', 'connected', 'unconnected'
  });

  const [activeFilterMenu, setActiveFilterMenu] = useState(null);
  const [filterMenuPos, setFilterMenuPos] = useState({ top: 0, left: 0, width: 280 });

  const handleOpenFilterMenu = (e, colKey) => {
    e.stopPropagation();
    if (activeFilterMenu === colKey) {
      setActiveFilterMenu(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const popoverWidth = (colKey === 'client' || colKey === 'details') ? 320 : 280;

      // Smart alignment: align popover with button, or flip if overflowing right
      let left = rect.left;
      if (left + popoverWidth > window.innerWidth - 16) {
        left = Math.max(16, rect.right - popoverWidth);
      }
      if (left + popoverWidth > window.innerWidth - 16) {
        left = window.innerWidth - popoverWidth - 16;
      }
      if (left < 16) left = 16;

      // Position directly underneath the trigger button
      let top = rect.bottom + 6;
      const estimatedHeight = 360;
      if (top + estimatedHeight > window.innerHeight - 16 && rect.top > estimatedHeight + 16) {
        top = rect.top - estimatedHeight - 6;
      }

      setFilterMenuPos({
        top: Math.round(top),
        left: Math.round(left),
        width: popoverWidth
      });
      setActiveFilterMenu(colKey);
    }
  };

  // Close filter popover on outside click or scroll
  useEffect(() => {
    if (!activeFilterMenu) return;
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.excel-filter-popover') && !e.target.closest('.excel-filter-trigger')) {
        setActiveFilterMenu(null);
      }
    };
    const handleScroll = (e) => {
      // Don't close if scrolling inside the popover itself
      if (e.target && e.target.closest && e.target.closest('.excel-filter-popover')) return;
      setActiveFilterMenu(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [activeFilterMenu]);

  // Unique client list with occurrence counts for quick-select filtering
  const uniqueClients = useMemo(() => {
    const map = new Map();
    complaints.forEach(c => {
      if (c.client_name && c.client_name.trim()) {
        const name = c.client_name.trim();
        map.set(name, (map.get(name) || 0) + 1);
      }
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [complaints]);

  // Metric breakdown counts for filter menu options
  const filterCounts = useMemo(() => {
    const counts = {
      category: { Signage: 0, Interior: 0, Exterior: 0, Custom: 0 },
      status: { pending: 0, delayed: 0, rectified: 0 },
      delayed_days: { critical: 0, moderate: 0, recent: 0, active: 0, stopped: 0 },
      billing: {
        'Free Under Warranty': 0,
        'Billed / Chargeable': 0,
        'Under Assessment': 0,
        'Out of Warranty': 0
      },
      connected: { connected: 0, unconnected: 0 }
    };
    complaints.forEach(c => {
      if (['Signage', 'Interior', 'Exterior'].includes(c.category)) {
        counts.category[c.category] = (counts.category[c.category] || 0) + 1;
      } else {
        counts.category.Custom = (counts.category.Custom || 0) + 1;
      }
      const st = (c.status || 'pending').toLowerCase();
      if (counts.status[st] !== undefined) counts.status[st]++;

      // Calculate delayed days for breakdown
      const days = getDelayedDays(c);
      if (days >= 7) counts.delayed_days.critical++;
      else if (days >= 3) counts.delayed_days.moderate++;
      else counts.delayed_days.recent++;

      if (st === 'rectified') counts.delayed_days.stopped++;
      else counts.delayed_days.active++;

      const b = c.billing_warranty_type || 'Under Assessment';
      if (counts.billing[b] !== undefined) counts.billing[b]++;
      if (c.linked_task_id) counts.connected.connected++;
      else counts.connected.unconnected++;
    });
    return counts;
  }, [complaints]);

  const handleToggleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'sl_no' ? true : true);
    }
  };

  const handleSetColFilter = (colKey, val) => {
    setColFilters(prev => ({ ...prev, [colKey]: val }));
  };

  const clearColFilter = (colKey) => {
    setColFilters(prev => ({
      ...prev,
      [colKey]: ['category', 'status', 'delayed_days', 'billing', 'connected_task'].includes(colKey) ? 'all' : ''
    }));
  };

  const clearAllColFilters = () => {
    setColFilters({
      sl_no: '',
      complaint_date: '',
      client: '',
      category: 'all',
      details: '',
      status: 'all',
      rectified_by: '',
      delayed_days: 'all',
      billing: 'all',
      connected_task: 'all'
    });
  };

  const hasActiveColFilters = useMemo(() => {
    return Boolean(
      colFilters.sl_no.trim() ||
      colFilters.complaint_date.trim() ||
      colFilters.client.trim() ||
      colFilters.category !== 'all' ||
      colFilters.details.trim() ||
      colFilters.status !== 'all' ||
      colFilters.rectified_by.trim() ||
      colFilters.delayed_days !== 'all' ||
      colFilters.billing !== 'all' ||
      colFilters.connected_task !== 'all'
    );
  }, [colFilters]);

  const activeColFilterCount = useMemo(() => {
    let count = 0;
    if (colFilters.sl_no.trim()) count++;
    if (colFilters.complaint_date.trim()) count++;
    if (colFilters.client.trim()) count++;
    if (colFilters.category !== 'all') count++;
    if (colFilters.details.trim()) count++;
    if (colFilters.status !== 'all') count++;
    if (colFilters.rectified_by.trim()) count++;
    if (colFilters.delayed_days !== 'all') count++;
    if (colFilters.billing !== 'all') count++;
    if (colFilters.connected_task !== 'all') count++;
    return count;
  }, [colFilters]);

  const sortedComplaints = useMemo(() => {
    let list = [...complaints];

    // 1. Column Filter: SL.No
    if (colFilters.sl_no.trim()) {
      const q = colFilters.sl_no.trim().toLowerCase().replace('#', '');
      list = list.filter(c => (c.sl_no || '').toString().toLowerCase().includes(q));
    }

    // 2. Column Filter: Complaint Date
    if (colFilters.complaint_date.trim()) {
      const q = colFilters.complaint_date.trim().toLowerCase();
      list = list.filter(c => (c.complaint_date || '').toLowerCase().includes(q));
    }

    // 3. Column Filter: Client Name & Phone
    if (colFilters.client.trim()) {
      const q = colFilters.client.trim().toLowerCase();
      list = list.filter(c => 
        (c.client_name || '').toLowerCase().includes(q) ||
        (c.client_phone || '').toLowerCase().includes(q)
      );
    }

    // 4. Column Filter: Category
    if (colFilters.category !== 'all') {
      if (colFilters.category === 'Custom') {
        list = list.filter(c => !['Signage', 'Interior', 'Exterior'].includes(c.category));
      } else {
        list = list.filter(c => (c.category || '').toLowerCase() === colFilters.category.toLowerCase());
      }
    }

    // 5. Column Filter: Details & Resolution
    if (colFilters.details.trim()) {
      const q = colFilters.details.trim().toLowerCase();
      list = list.filter(c => 
        (c.complaint_details || '').toLowerCase().includes(q) ||
        (c.resolution_notes || '').toLowerCase().includes(q)
      );
    }

    // 6. Column Filter: Status & Rectified
    if (colFilters.status !== 'all') {
      list = list.filter(c => (c.status || '').toLowerCase() === colFilters.status.toLowerCase());
    }

    // 6b. Column Filter: Rectified By
    if (colFilters.rectified_by.trim()) {
      const q = colFilters.rectified_by.trim().toLowerCase();
      list = list.filter(c => (c.rectified_by || '').toLowerCase().includes(q));
    }

    // 7. Column Filter: Delayed Days (Calendar days since registration, stopped when Rectified)
    if (colFilters.delayed_days !== 'all') {
      if (colFilters.delayed_days === 'critical') {
        list = list.filter(c => getDelayedDays(c) >= 7);
      } else if (colFilters.delayed_days === 'moderate') {
        list = list.filter(c => {
          const d = getDelayedDays(c);
          return d >= 3 && d < 7;
        });
      } else if (colFilters.delayed_days === 'recent') {
        list = list.filter(c => getDelayedDays(c) < 3);
      } else if (colFilters.delayed_days === 'active') {
        list = list.filter(c => (c.status || '').toLowerCase() !== 'rectified');
      } else if (colFilters.delayed_days === 'stopped') {
        list = list.filter(c => (c.status || '').toLowerCase() === 'rectified');
      } else {
        const targetDays = Number(colFilters.delayed_days);
        if (!isNaN(targetDays)) {
          list = list.filter(c => getDelayedDays(c) === targetDays);
        }
      }
    }

    // 8. Column Filter: Billed / Warranty Details
    if (colFilters.billing !== 'all') {
      list = list.filter(c => (c.billing_warranty_type || '').toLowerCase() === colFilters.billing.toLowerCase());
    }

    // 9. Column Filter: Connected Task
    if (colFilters.connected_task !== 'all') {
      if (colFilters.connected_task === 'connected') {
        list = list.filter(c => Boolean(c.linked_task_id));
      } else if (colFilters.connected_task === 'unconnected') {
        list = list.filter(c => !c.linked_task_id);
      }
    }

    // Sorting
    list.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];
      if (sortField === 'delayed_days') {
        aVal = getDelayedDays(a);
        bVal = getDelayedDays(b);
      } else if (sortField === 'sl_no' || sortField === 'linked_task_id' || sortField === 'bill_amount') {
        aVal = Number(aVal || 0);
        bVal = Number(bVal || 0);
      } else {
        aVal = (aVal || '').toString().toLowerCase();
        bVal = (bVal || '').toString().toLowerCase();
      }
      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });

    return list;
  }, [complaints, colFilters, sortField, sortAsc]);

  // Modals state
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingComplaint, setEditingComplaint] = useState(null);
  const [isRectifyModalOpen, setIsRectifyModalOpen] = useState(false);
  const [rectifyingComplaint, setRectifyingComplaint] = useState(null);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [billingComplaint, setBillingComplaint] = useState(null);
  const [isConnectTaskModalOpen, setIsConnectTaskModalOpen] = useState(false);
  const [connectingComplaint, setConnectingComplaint] = useState(null);

  // Delete confirmation modal state
  const [complaintToDelete, setComplaintToDelete] = useState(null);

  // Backdrop click tracking (ensures both press and release occur on the backdrop outside the modal before closing)
  const modalBackdropMouseDownRef = useRef(false);

  const handleBackdropMouseDown = (e) => {
    if (e.target === e.currentTarget) {
      modalBackdropMouseDownRef.current = true;
    } else {
      modalBackdropMouseDownRef.current = false;
    }
  };

  const handleBackdropMouseUp = (e, closeFn) => {
    if (e.target === e.currentTarget && modalBackdropMouseDownRef.current) {
      closeFn();
    }
    modalBackdropMouseDownRef.current = false;
  };

  // Handle Escape key to close active modals or popovers
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isAddEditModalOpen) {
          setIsAddEditModalOpen(false);
        } else if (isRectifyModalOpen) {
          setIsRectifyModalOpen(false);
        } else if (isBillingModalOpen) {
          setIsBillingModalOpen(false);
        } else if (isConnectTaskModalOpen) {
          setIsConnectTaskModalOpen(false);
        } else if (complaintToDelete) {
          setComplaintToDelete(null);
        } else if (activeFilterMenu) {
          setActiveFilterMenu(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isAddEditModalOpen,
    isRectifyModalOpen,
    isBillingModalOpen,
    isConnectTaskModalOpen,
    complaintToDelete,
    activeFilterMenu
  ]);

  // Form State for Add / Edit
  const [formData, setFormData] = useState({
    complaint_date: new Date().toISOString().split('T')[0],
    client_name: '',
    client_phone: '',
    category: isShinod ? 'Signage' : (isPratheesh ? 'Interior' : 'Signage'),
    custom_category: '',
    complaint_details: '',
    delayed_date: '',
    rectified_date: '',
    billing_warranty_type: 'Under Assessment',
    custom_billing_type: '',
    bill_amount: 0,
    bill_reference: '',
    warranty_details: '',
    status: 'pending',
    linked_task_id: '',
    linked_task_title: '',
    assigned_to_name: isShinod ? 'Shinod N T' : (isPratheesh ? 'Pratheesh K S' : ''),
    custom_assigned_name: '',
    resolution_notes: '',
    priority: 'Medium'
  });

  // Task Search State for linking
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [availableTasks, setAvailableTasks] = useState([]);
  const [searchingTasks, setSearchingTasks] = useState(false);

  // Toast / Feedback
  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Reference to track cell currently being actively typed in / focused
  const cellInitialValuesRef = useRef({});
  const activeEditingRef = useRef(null);

  // Fetch complaints from API
  const fetchComplaints = useCallback(async (isSilent = false) => {
    // If this is a background / silent sync, DO NOT overwrite while the user is actively typing, clearing, or focused in an input!
    if (isSilent) {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        return;
      }
      if (activeEditingRef.current) {
        return;
      }
    }

    if (!isSilent) setLoading(true);
    try {
      const params = new URLSearchParams({
        userId: userId || '',
        userRole: userRole || '',
        userName: userName || '',
        category: selectedCategory,
        status: selectedStatus,
        search: searchQuery,
        fromDate,
        toDate
      });

      const [complaintsRes, summaryRes] = await Promise.all([
        fetch(`/api/complaints?${params.toString()}`),
        fetch(`/api/complaints/summary?userId=${userId || ''}&userRole=${userRole || ''}&userName=${encodeURIComponent(userName || '')}`)
      ]);

      if (complaintsRes.ok) {
        const data = await complaintsRes.json();
        // Double check user didn't start typing while fetch was in-flight
        const currentActive = document.activeElement;
        if (isSilent && currentActive && (currentActive.tagName === 'INPUT' || currentActive.tagName === 'TEXTAREA' || currentActive.tagName === 'SELECT')) {
          return;
        }
        setComplaints(data);
      }
      if (summaryRes.ok) {
        const sumData = await summaryRes.json();
        setSummary(sumData);
      }
    } catch (err) {
      console.error('Failed to fetch complaints:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, userRole, userName, selectedCategory, selectedStatus, searchQuery, fromDate, toDate]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  // Silently refresh summary KPI metrics
  const fetchSummaryOnly = useCallback(async () => {
    try {
      const res = await fetch(`/api/complaints/summary?userId=${userId || ''}&userRole=${userRole || ''}&userName=${encodeURIComponent(userName || '')}`);
      if (res.ok) {
        const sumData = await res.json();
        setSummary(sumData);
      }
    } catch (e) {}
  }, [userId, userRole, userName]);

  // Real-Time Live Collaboration: Socket.io instant push + calm 60s idle sync
  useEffect(() => {
    let socket = null;
    try {
      socket = io(window.location.origin);
      socket.on('complaints_updated', () => {
        fetchComplaints(true);
        fetchSummaryOnly();
      });
    } catch (e) {}

    // Calm 60-second background sync for idle sessions (does NOT interrupt typing)
    const interval = setInterval(() => {
      fetchComplaints(true);
      fetchSummaryOnly();
    }, 60000);

    const handleFocus = () => {
      const active = document.activeElement;
      if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA' && active.tagName !== 'SELECT')) {
        fetchComplaints(true);
        fetchSummaryOnly();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      if (socket) socket.disconnect();
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchComplaints, fetchSummaryOnly]);

  // Listen for global ERP refresh events (e.g. from System Undo / Redo)
  useEffect(() => {
    const handleRefreshEvent = () => {
      fetchComplaints(true);
      fetchSummaryOnly();
    };
    window.addEventListener('complaints_erp_refresh', handleRefreshEvent);
    return () => window.removeEventListener('complaints_erp_refresh', handleRefreshEvent);
  }, [fetchComplaints, fetchSummaryOnly]);

  // Local Undo/Redo state & dispatcher
  const [localCanUndo, setLocalCanUndo] = useState(false);
  const [localCanRedo, setLocalCanRedo] = useState(false);

  useEffect(() => {
    const handleSystemPush = () => {
      setLocalCanUndo(true);
      setLocalCanRedo(false);
    };
    window.addEventListener('system_push_undo', handleSystemPush);
    return () => window.removeEventListener('system_push_undo', handleSystemPush);
  }, []);

  const effectiveCanUndo = Boolean(canUndo || localCanUndo);
  const effectiveCanRedo = Boolean(canRedo || localCanRedo);

  const effectiveOnUndo = () => {
    if (typeof onUndo === 'function') {
      onUndo();
    } else {
      triggerSystemUndo();
    }
    setLocalCanUndo(false);
    setLocalCanRedo(true);
  };

  const effectiveOnRedo = () => {
    if (typeof onRedo === 'function') {
      onRedo();
    } else {
      triggerSystemRedo();
    }
    setLocalCanUndo(true);
    setLocalCanRedo(false);
  };

  // Dedicated keyboard shortcut listener in ComplaintsRegister for instant Ctrl+Z / Ctrl+Y
  useEffect(() => {
    const handleLocalKeyDown = (e) => {
      const isZ = e.key.toLowerCase() === 'z';
      const isY = e.key.toLowerCase() === 'y';
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      if (isCtrlOrCmd && isZ && !e.shiftKey) {
        if (effectiveCanUndo) {
          e.preventDefault();
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          effectiveOnUndo();
        }
      } else if (isCtrlOrCmd && (isY || (isZ && e.shiftKey))) {
        if (effectiveCanRedo) {
          e.preventDefault();
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          effectiveOnRedo();
        }
      }
    };

    window.addEventListener('keydown', handleLocalKeyDown);
    return () => window.removeEventListener('keydown', handleLocalKeyDown);
  }, [effectiveCanUndo, effectiveCanRedo, onUndo, onRedo]);

  const handleCellFocus = (complaintId, fieldName, currentValue) => {
    activeEditingRef.current = { complaintId, fieldName };
    cellInitialValuesRef.current[`${complaintId}_${fieldName}`] = currentValue;
  };

  // Excel Mode: Direct in-place cell update with live autosave & full Undo/Redo tracking
  const handleCellBlurOrChange = async (complaintId, fieldName, value, explicitPrevValue) => {
    activeEditingRef.current = null;
    const current = complaints.find(c => c.id === complaintId);
    if (!current) return;

    const cellKey = `${complaintId}_${fieldName}`;
    const initialVal = explicitPrevValue !== undefined 
      ? explicitPrevValue 
      : (cellInitialValuesRef.current[cellKey] !== undefined ? cellInitialValuesRef.current[cellKey] : current[fieldName]);

    // Clean focus ref
    delete cellInitialValuesRef.current[cellKey];

    // If no change occurred from initial focused value, do nothing
    if (initialVal === value || (initialVal === null && value === '') || (initialVal === '' && value === null)) {
      return;
    }

    const prevValue = initialVal;

    // Optimistically update local state immediately
    setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, [fieldName]: value } : c)));
    setSavingCellKey(cellKey);

    try {
      const res = await fetch(`/api/complaints/${complaintId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [fieldName]: value })
      });

      if (res.ok) {
        const updated = await res.json();
        setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, ...updated } : c)));
        setSavedRowIds(prev => ({ ...prev, [complaintId]: true, [cellKey]: true }));
        setTimeout(() => {
          setSavedRowIds(prev => {
            const next = { ...prev };
            delete next[complaintId];
            delete next[cellKey];
            return next;
          });
        }, 1800);
        fetchSummaryOnly();

        // Push Undo / Redo action to global system hub
        recordSystemEdit({
          type: 'COMPLAINT_CELL_EDIT',
          complaintId,
          fieldName,
          prevValue,
          newValue: value,
          label: `Edited ${fieldName.replace(/_/g, ' ')} for Complaint #${current.sl_no || complaintId}`,
          undoLabel: `Undone: reverted ${fieldName.replace(/_/g, ' ')} to "${prevValue ?? ''}"`,
          redoLabel: `Redone: restored ${fieldName.replace(/_/g, ' ')} to "${value ?? ''}"`,
          undo: async () => {
            await fetch(`/api/complaints/${complaintId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ [fieldName]: prevValue })
            });
            setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, [fieldName]: prevValue } : c)));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            await fetch(`/api/complaints/${complaintId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ [fieldName]: value })
            });
            setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, [fieldName]: value } : c)));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to save edit');
        fetchComplaints(true);
      }
    } catch (err) {
      console.error(err);
      showToast('Network error saving edit');
      fetchComplaints(true);
    } finally {
      setSavingCellKey(null);
    }
  };

  // Excel Mode: Multi-field update (e.g. status + rectified_date, or billing + amount) with Undo/Redo
  const handleMultiFieldUpdate = async (complaintId, fieldsObj) => {
    const current = complaints.find(c => c.id === complaintId);
    if (!current) return;

    const prevFieldsObj = {};
    Object.keys(fieldsObj).forEach(k => {
      prevFieldsObj[k] = current[k];
    });

    setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, ...fieldsObj } : c)));
    const rowKey = `${complaintId}_multi`;
    setSavingCellKey(rowKey);

    try {
      const res = await fetch(`/api/complaints/${complaintId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fieldsObj)
      });

      if (res.ok) {
        const updated = await res.json();
        setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, ...updated } : c)));
        setSavedRowIds(prev => ({ ...prev, [complaintId]: true }));
        setTimeout(() => {
          setSavedRowIds(prev => {
            const next = { ...prev };
            delete next[complaintId];
            return next;
          });
        }, 1800);
        fetchSummaryOnly();

        recordSystemEdit({
          type: 'COMPLAINT_MULTI_EDIT',
          complaintId,
          prevFieldsObj,
          newFieldsObj: fieldsObj,
          label: `Updated status for Complaint #${current.sl_no || complaintId}`,
          undoLabel: `Undone status update for Complaint #${current.sl_no || complaintId}`,
          redoLabel: `Redone status update for Complaint #${current.sl_no || complaintId}`,
          undo: async () => {
            await fetch(`/api/complaints/${complaintId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(prevFieldsObj)
            });
            setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, ...prevFieldsObj } : c)));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            await fetch(`/api/complaints/${complaintId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(fieldsObj)
            });
            setComplaints(prev => prev.map(c => (c.id === complaintId ? { ...c, ...fieldsObj } : c)));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      } else {
        fetchComplaints(true);
      }
    } catch (e) {
      fetchComplaints(true);
    } finally {
      setSavingCellKey(null);
    }
  };

  // Excel Mode: Fast 1-click Insert New Row directly in spreadsheet with Undo/Redo
  const handleQuickAddRow = async () => {
    try {
      const newPayload = {
        complaint_date: new Date().toISOString().split('T')[0],
        client_name: 'New Client',
        client_phone: '',
        category: selectedCategory !== 'all' ? selectedCategory : (isShinod ? 'Signage' : (isPratheesh ? 'Interior' : 'Signage')),
        complaint_details: '',
        delayed_date: null,
        rectified_date: null,
        billing_warranty_type: 'Under Assessment',
        bill_amount: 0,
        bill_reference: '',
        warranty_details: '',
        status: 'pending',
        priority: 'Medium',
        created_by_id: userId,
        created_by_name: userName || 'Front Office'
      };

      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPayload)
      });

      if (res.ok) {
        const created = await res.json();
        showToast(`✓ Row #${created.sl_no || ''} inserted into Excel sheet.`);
        fetchComplaints(true);

        recordSystemEdit({
          type: 'COMPLAINT_CREATE',
          complaintId: created.id,
          complaintData: newPayload,
          label: `Created Complaint #${created.sl_no || ''}`,
          undoLabel: `Undone: deleted Complaint #${created.sl_no || ''}`,
          redoLabel: `Redone: restored Complaint #${created.sl_no || ''}`,
          undo: async () => {
            await fetch(`/api/complaints/${created.id}`, { method: 'DELETE' });
            setComplaints(prev => prev.filter(c => c.id !== created.id));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            const reRes = await fetch('/api/complaints', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(newPayload)
            });
            if (reRes.ok) {
              fetchComplaints(true);
            }
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      } else {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.error ? `Failed: ${errJson.error}` : 'Failed to insert new row');
      }
    } catch (e) {
      showToast('Network error adding row');
    }
  };

  // Search tasks for linking
  const searchTasks = async (query = '') => {
    setSearchingTasks(true);
    try {
      const res = await fetch(`/api/complaints/tasks-search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setAvailableTasks(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSearchingTasks(false);
    }
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingComplaint(null);
    setFormData({
      complaint_date: new Date().toISOString().split('T')[0],
      client_name: '',
      client_phone: '',
      category: isShinod ? 'Signage' : (isPratheesh ? 'Interior' : 'Signage'),
      custom_category: '',
      complaint_details: '',
      delayed_date: '',
      rectified_date: '',
      billing_warranty_type: 'Under Assessment',
      custom_billing_type: '',
      bill_amount: 0,
      bill_reference: '',
      warranty_details: '',
      status: 'pending',
      linked_task_id: '',
      linked_task_title: '',
      assigned_to_name: isShinod ? 'Shinod N T' : (isPratheesh ? 'Pratheesh K S' : ''),
      custom_assigned_name: '',
      resolution_notes: '',
      priority: 'Medium'
    });
    setIsAddEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (c) => {
    setEditingComplaint(c);
    const isStdCat = STANDARD_CATEGORIES.includes(c.category);
    const isStdBill = STANDARD_BILLING_TYPES.includes(c.billing_warranty_type);
    const knownAssignees = ['Shinod N T', 'Pratheesh K S', 'Anish Kumar', 'Neethu Vijayan', 'Sreelakshmi R'];
    const isKnownAssignee = knownAssignees.includes(c.assigned_to_name);

    setFormData({
      complaint_date: c.complaint_date || '',
      client_name: c.client_name || '',
      client_phone: c.client_phone || '',
      category: isStdCat ? (c.category || 'Signage') : 'Custom',
      custom_category: (isStdCat || c.category === 'Custom') ? '' : (c.category || ''),
      complaint_details: c.complaint_details === 'Enter complaint details...' ? '' : (c.complaint_details || ''),
      delayed_date: c.delayed_date || '',
      rectified_date: c.rectified_date || '',
      billing_warranty_type: isStdBill ? (c.billing_warranty_type || 'Under Assessment') : 'Custom',
      custom_billing_type: isStdBill ? '' : (c.billing_warranty_type || ''),
      bill_amount: c.bill_amount || 0,
      bill_reference: c.bill_reference || '',
      warranty_details: c.warranty_details || '',
      status: c.status || 'pending',
      linked_task_id: c.linked_task_id || '',
      linked_task_title: c.linked_task_title || '',
      assigned_to_name: isKnownAssignee ? (c.assigned_to_name || '') : (c.assigned_to_name ? 'Other' : ''),
      custom_assigned_name: isKnownAssignee ? '' : (c.assigned_to_name || ''),
      resolution_notes: c.resolution_notes || '',
      priority: c.priority || 'Medium'
    });
    setIsAddEditModalOpen(true);
  };

  // Save Add/Edit
  const handleSaveComplaint = async (e) => {
    e.preventDefault();
    if (!formData.client_name.trim() || !formData.complaint_details.trim()) {
      showToast('Please provide client name and complaint details.');
      return;
    }

    try {
      const url = editingComplaint ? `/api/complaints/${editingComplaint.id}` : '/api/complaints';
      const method = editingComplaint ? 'PUT' : 'POST';

      const finalCategory = (formData.category === 'Custom' || !STANDARD_CATEGORIES.includes(formData.category))
        ? (formData.custom_category?.trim() || 'Custom Department')
        : formData.category;

      const finalAssignee = (formData.assigned_to_name === 'Other' || !['', 'Shinod N T', 'Pratheesh K S', 'Anish Kumar', 'Neethu Vijayan', 'Sreelakshmi R'].includes(formData.assigned_to_name))
        ? (formData.custom_assigned_name?.trim() || formData.assigned_to_name)
        : formData.assigned_to_name;

      const finalBillingType = formData.billing_warranty_type === 'Custom'
        ? (formData.custom_billing_type.trim() || 'Custom')
        : (formData.billing_warranty_type || 'Under Assessment');

      const payload = {
        ...formData,
        category: finalCategory,
        assigned_to_name: finalAssignee,
        billing_warranty_type: finalBillingType,
        created_by_id: userId,
        created_by_name: userName || 'Front Office'
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const savedData = await res.json();
        showToast(editingComplaint ? 'Complaint updated successfully!' : 'New complaint registered successfully!');
        setIsAddEditModalOpen(false);
        fetchComplaints(true);

        if (editingComplaint) {
          const oldComplaint = { ...editingComplaint };
          recordSystemEdit({
            type: 'COMPLAINT_MULTI_EDIT',
            complaintId: editingComplaint.id,
            prevFieldsObj: oldComplaint,
            newFieldsObj: payload,
            label: `Updated Complaint #${editingComplaint.sl_no}`,
            undoLabel: `Undone: reverted edits on Complaint #${editingComplaint.sl_no}`,
            redoLabel: `Redone: applied edits on Complaint #${editingComplaint.sl_no}`,
            undo: async () => {
              await fetch(`/api/complaints/${editingComplaint.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(oldComplaint)
              });
              fetchComplaints(true);
              window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
            },
            redo: async () => {
              await fetch(`/api/complaints/${editingComplaint.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              fetchComplaints(true);
              window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
            }
          });
        } else {
          recordSystemEdit({
            type: 'COMPLAINT_CREATE',
            complaintId: savedData.id,
            complaintData: payload,
            label: `Created Complaint #${savedData.sl_no || ''}`,
            undoLabel: `Undone: deleted Complaint #${savedData.sl_no || ''}`,
            redoLabel: `Redone: restored Complaint #${savedData.sl_no || ''}`,
            undo: async () => {
              await fetch(`/api/complaints/${savedData.id}`, { method: 'DELETE' });
              fetchComplaints(true);
              window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
            },
            redo: async () => {
              await fetch('/api/complaints', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              fetchComplaints(true);
              window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
            }
          });
        }
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to save complaint');
      }
    } catch (err) {
      console.error(err);
      showToast('Error saving complaint');
    }
  };

  // Quick Rectify Action
  const handleQuickRectify = async (e) => {
    e.preventDefault();
    if (!rectifyingComplaint) return;
    try {
      const res = await fetch(`/api/complaints/${rectifyingComplaint.id}/rectify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rectified_date: formData.rectified_date || new Date().toISOString().split('T')[0],
          resolution_notes: formData.resolution_notes,
          rectified_by: userName
        })
      });

      if (res.ok) {
        showToast(`Complaint #${rectifyingComplaint.sl_no} marked as Rectified & Resolved!`);
        setIsRectifyModalOpen(false);
        setRectifyingComplaint(null);
        fetchComplaints(true);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to mark as rectified');
    }
  };

  // Quick Billing / Warranty Update
  const handleQuickBillingUpdate = async (e) => {
    e.preventDefault();
    if (!billingComplaint) return;
    try {
      const finalBillingType = formData.billing_warranty_type === 'Custom'
        ? (formData.custom_billing_type.trim() || 'Custom')
        : (formData.billing_warranty_type || 'Under Assessment');

      const res = await fetch(`/api/complaints/${billingComplaint.id}/billing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billing_warranty_type: finalBillingType,
          bill_amount: formData.bill_amount,
          bill_reference: formData.bill_reference,
          warranty_details: formData.warranty_details
        })
      });

      if (res.ok) {
        showToast(`Billing/Warranty updated for Complaint #${billingComplaint.sl_no}`);
        setIsBillingModalOpen(false);
        setBillingComplaint(null);
        fetchComplaints(true);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to update billing details');
    }
  };

  // Connect Task Action with Undo/Redo
  const handleConnectTask = async (task) => {
    if (!connectingComplaint) return;
    const complaintToLink = connectingComplaint;
    const prevTaskId = complaintToLink.linked_task_id;
    const prevTaskTitle = complaintToLink.linked_task_title || complaintToLink.linked_task_name || '';

    try {
      const res = await fetch(`/api/complaints/${complaintToLink.id}/link-task`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linked_task_id: task.id,
          linked_task_title: task.title
        })
      });

      if (res.ok) {
        showToast(`Connected Task #${task.id} to Complaint #${complaintToLink.sl_no}`);
        setIsConnectTaskModalOpen(false);
        setConnectingComplaint(null);
        fetchComplaints(true);

        recordSystemEdit({
          type: 'COMPLAINT_LINK_TASK',
          complaintId: complaintToLink.id,
          prevTaskId,
          prevTaskTitle,
          newTaskId: task.id,
          newTaskTitle: task.title,
          label: `Connected Task #${task.id} to Complaint #${complaintToLink.sl_no}`,
          undoLabel: `Undone: disconnected Task #${task.id} from Complaint #${complaintToLink.sl_no}`,
          redoLabel: `Redone: reconnected Task #${task.id} to Complaint #${complaintToLink.sl_no}`,
          undo: async () => {
            await fetch(`/api/complaints/${complaintToLink.id}/link-task`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                linked_task_id: prevTaskId,
                linked_task_title: prevTaskTitle
              })
            });
            fetchComplaints(true);
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            await fetch(`/api/complaints/${complaintToLink.id}/link-task`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                linked_task_id: task.id,
                linked_task_title: task.title
              })
            });
            fetchComplaints(true);
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to connect task');
    }
  };

  // Unlink Task (Direct instant action, no browser popup dialogs) with Undo/Redo
  const handleUnlinkTask = async (complaint) => {
    const prevTaskId = complaint.linked_task_id;
    const prevTaskTitle = complaint.linked_task_title || complaint.linked_task_name || '';

    setComplaints(prev => prev.map(item => item.id === complaint.id ? { ...item, linked_task_id: null, linked_task_title: '' } : item));
    try {
      const res = await fetch(`/api/complaints/${complaint.id}/link-task`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linked_task_id: null,
          linked_task_title: ''
        })
      });

      if (res.ok) {
        showToast(`✓ Unlinked task from Complaint #${complaint.sl_no}`);
        fetchSummaryOnly();

        recordSystemEdit({
          type: 'COMPLAINT_LINK_TASK',
          complaintId: complaint.id,
          prevTaskId,
          prevTaskTitle,
          newTaskId: null,
          newTaskTitle: '',
          label: `Unlinked Task from Complaint #${complaint.sl_no}`,
          undoLabel: `Undone: restored Task #${prevTaskId} on Complaint #${complaint.sl_no}`,
          redoLabel: `Redone: unlinked Task from Complaint #${complaint.sl_no}`,
          undo: async () => {
            await fetch(`/api/complaints/${complaint.id}/link-task`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                linked_task_id: prevTaskId,
                linked_task_title: prevTaskTitle
              })
            });
            fetchComplaints(true);
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            await fetch(`/api/complaints/${complaint.id}/link-task`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                linked_task_id: null,
                linked_task_title: ''
              })
            });
            fetchComplaints(true);
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      } else {
        fetchComplaints(true);
      }
    } catch (e) {
      console.error(e);
      fetchComplaints(true);
    }
  };

  // Request Delete Confirmation Dialog
  const handleDeleteComplaint = (c) => {
    setComplaintToDelete(c);
  };

  // Execute Confirmed Deletion with Undo/Redo tracking
  const handleConfirmDelete = async () => {
    if (!complaintToDelete) return;
    const c = complaintToDelete;
    setComplaintToDelete(null);

    // Optimistically remove from local state immediately for snappy spreadsheet feel
    setComplaints(prev => prev.filter(item => item.id !== c.id));
    try {
      const res = await fetch(`/api/complaints/${c.id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast(`✓ Complaint #${c.sl_no} deleted successfully.`);
        fetchSummaryOnly();

        recordSystemEdit({
          type: 'COMPLAINT_DELETE',
          complaintData: c,
          label: `Deleted Complaint #${c.sl_no}`,
          undoLabel: `Restored Complaint #${c.sl_no} (${c.client_name})`,
          redoLabel: `Re-deleted Complaint #${c.sl_no}`,
          undo: async () => {
            const restoreRes = await fetch('/api/complaints', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(c)
            });
            if (restoreRes.ok) {
              fetchComplaints(true);
            }
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          },
          redo: async () => {
            await fetch(`/api/complaints/${c.id}`, { method: 'DELETE' });
            setComplaints(prev => prev.filter(item => item.id !== c.id));
            fetchSummaryOnly();
            window.dispatchEvent(new CustomEvent('complaints_erp_refresh'));
          }
        });
      } else {
        showToast('Failed to delete complaint');
        fetchComplaints(true);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to delete complaint');
      fetchComplaints(true);
    }
  };

  // --------------------------------------------------------------------------
  // EXCEL EXPORT ENGINE (XLSX)
  // --------------------------------------------------------------------------
  const generateExcelExport = (filterType = 'current') => {
    let itemsToExport = [...sortedComplaints];
    let sheetName = 'Complaints_Register';
    let filePrefix = 'Complaints_Register';

    const todayStr = new Date().toISOString().split('T')[0];

    if (filterType === 'pending') {
      itemsToExport = sortedComplaints.filter(c => c.status !== 'rectified');
      sheetName = 'Pending_Complaints';
      filePrefix = 'Pending_Complaints_Report';
    } else if (filterType === 'rectified') {
      itemsToExport = sortedComplaints.filter(c => c.status === 'rectified');
      sheetName = 'Rectified_Complaints';
      filePrefix = 'Rectified_Complaints_Report';
    } else if (filterType === 'category') {
      sheetName = `${selectedCategory}_Complaints`;
      filePrefix = `${selectedCategory}_Complaints_Report`;
    }

    if (itemsToExport.length === 0) {
      showToast(`No records found for ${filterType} export.`);
      return;
    }

    // Format rows cleanly for Excel presentation
    const excelRows = itemsToExport.map((item, idx) => ({
      'SL. No.': item.sl_no || idx + 1,
      'Date of Complaint': item.complaint_date || '',
      'Client Name': item.client_name || '',
      'Contact Phone': item.client_phone || 'N/A',
      'Category': item.category || '',
      'Complaint Details': item.complaint_details || '',
      'Status': item.status === 'rectified' ? 'Rectified' : (item.is_overdue ? 'Delayed / Overdue' : 'Pending'),
      'Rectified Date': item.rectified_date || 'Pending',
      'Rectified By': item.rectified_by || '',
      'Delayed Days': `${getDelayedDays(item)} Days`,
      'Billing / Warranty Type': item.billing_warranty_type || 'Under Assessment',
      'Bill Amount (₹)': item.bill_amount ? Number(item.bill_amount) : 0,
      'Bill / Invoice Ref': item.bill_reference || 'N/A',
      'Warranty Details': item.warranty_details || 'N/A',
      'Connected ERP Task': item.linked_task_id ? `#${item.linked_task_id}: ${item.linked_task_title || item.linked_task_name || ''}` : 'None',
      'Assigned To': item.assigned_to_name || 'Unassigned',
      'Resolution Notes': item.resolution_notes || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelRows);

    // Auto-fit column widths
    const colWidths = [
      { wch: 8 },  // SL. No.
      { wch: 16 }, // Date of Complaint
      { wch: 26 }, // Client Name
      { wch: 16 }, // Contact Phone
      { wch: 14 }, // Category
      { wch: 42 }, // Complaint Details
      { wch: 18 }, // Delayed Date
      { wch: 18 }, // Status
      { wch: 16 }, // Rectified Date
      { wch: 22 }, // Rectified By
      { wch: 14 }, // Delayed Days
      { wch: 22 }, // Billing / Warranty Type
      { wch: 16 }, // Bill Amount
      { wch: 18 }, // Bill Reference
      { wch: 28 }, // Warranty Details
      { wch: 30 }, // Connected ERP Task
      { wch: 20 }, // Assigned To
      { wch: 35 }  // Resolution Notes
    ];
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `${filePrefix}_${todayStr}.xlsx`);
    showToast(`Exported ${excelRows.length} records to ${filePrefix}_${todayStr}.xlsx`);
  };

  return (
    <div className={`w-full max-w-full overflow-x-hidden min-h-screen px-2.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-12 transition-colors animate-fade-slide ${
      isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#0d1117] text-[#e6edf3]'
    }`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 animate-bounce">
          <div className="px-4 py-2.5 rounded-2xl bg-amber-500 text-black font-black text-xs shadow-2xl flex items-center space-x-2">
            <Check className="w-4 h-4" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className={`p-3.5 sm:p-6 rounded-3xl mb-4 sm:mb-6 border transition-all ${
        isLight
          ? 'bg-white/80 border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)]'
          : 'bg-[#161b22]/90 border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black tracking-wider uppercase bg-amber-500/20 text-amber-500 border border-amber-500/30 flex items-center space-x-1">
                <Wrench className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span>Enterprise Service Quality</span>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold ${
                isShinod ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                isPratheesh ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}>
                {isShinod ? 'Signage Scoped View' : isPratheesh ? 'Interior & Exterior Scoped View' : 'Full Executive Access'}
              </span>
            </div>
            <h1 className="text-base sm:text-xl font-black tracking-tight flex items-center gap-2">
              <span>Complaints Register &amp; Resolution Tracking</span>
            </h1>
            <p className={`text-[10.5px] sm:text-xs mt-0.5 line-clamp-1 sm:line-clamp-none ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              Official register for complaint intake, tracking delayed target dates, recording rectified settlements, warranty/billing terms, and generating export audit reports.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => { setRefreshing(true); fetchComplaints(); }}
              disabled={refreshing}
              className={`p-1.5 sm:px-3 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition flex items-center space-x-1.5 border cursor-pointer ${
                isLight ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-white/[0.05] border-white/10 text-white hover:bg-white/10'
              }`}
              title="Refresh Register"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Export Dropdown / Buttons */}
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              <button
                onClick={() => generateExcelExport('pending')}
                className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-extrabold transition flex items-center space-x-1.5 border cursor-pointer ${
                  isLight
                    ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                }`}
                title="Export Pending List Report to Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Pending List (.xlsx)</span>
              </button>

              <button
                onClick={() => generateExcelExport('rectified')}
                className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-extrabold transition flex items-center space-x-1.5 border cursor-pointer ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                }`}
                title="Export Rectified List Report to Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Rectified List (.xlsx)</span>
              </button>

              <button
                onClick={() => generateExcelExport('current')}
                className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-extrabold transition flex items-center space-x-1.5 border cursor-pointer ${
                  isLight
                    ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100'
                    : 'bg-blue-500/10 text-blue-300 border-blue-500/30 hover:bg-blue-500/20'
                }`}
                title="Export Current Filtered View to Excel (.xlsx)"
              >
                <Download className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="hidden sm:inline">Export View</span>
              </button>
            </div>
          </div>
        </div>

        {/* KPI Summary Cards (Interactive Status Filters) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 mt-3 pt-3 border-t border-slate-200/50 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => setSelectedStatus('all')}
            className={`p-2 sm:p-2.5 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98] select-none ${
              selectedStatus === 'all'
                ? isLight
                  ? 'bg-slate-200/90 border-slate-400 ring-2 ring-slate-400 shadow-sm'
                  : 'bg-white/[0.08] border-white/30 ring-2 ring-white/30 shadow-md'
                : isLight
                  ? 'bg-slate-100/70 border-slate-200 hover:bg-slate-100'
                  : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.05]'
            }`}
            title="Click to view all complaints"
          >
            <div className="flex items-center justify-between">
              <div className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-[#8b949e] flex items-center space-x-1">
                <Layers className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Total In Register</span>
              </div>
              {selectedStatus === 'all' && (
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-white animate-pulse"></span>
              )}
            </div>
            <div className="text-base sm:text-lg font-black mt-0.5 text-slate-800 dark:text-white">
              {summary?.total || 0}
            </div>
            <div className="text-[9px] text-slate-400">Complaints Recorded</div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('pending')}
            className={`p-2 sm:p-2.5 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98] select-none ${
              selectedStatus === 'pending'
                ? isLight
                  ? 'bg-amber-100/90 border-amber-400 ring-2 ring-amber-500 shadow-md shadow-amber-500/10'
                  : 'bg-amber-500/15 border-amber-500/50 ring-2 ring-amber-500/50 shadow-md shadow-amber-500/20'
                : isLight
                  ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-50'
                  : 'bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10'
            }`}
            title="Click to filter pending resolution complaints"
          >
            <div className="flex items-center justify-between">
              <div className="text-[10px] sm:text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Pending Resolution</span>
              </div>
              {selectedStatus === 'pending' && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
              )}
            </div>
            <div className="text-base sm:text-lg font-black mt-0.5 text-amber-600 dark:text-amber-300">
              {summary?.pending || 0}
            </div>
            <div className="text-[9px] text-amber-500/80">Awaiting completion</div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('delayed')}
            className={`p-2 sm:p-2.5 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98] select-none ${
              selectedStatus === 'delayed'
                ? isLight
                  ? 'bg-rose-100/90 border-rose-400 ring-2 ring-rose-500 shadow-md shadow-rose-500/10'
                  : 'bg-rose-500/15 border-rose-500/50 ring-2 ring-rose-500/50 shadow-md shadow-rose-500/20'
                : isLight
                  ? 'bg-rose-50/70 border-rose-200 hover:bg-rose-50'
                  : 'bg-rose-500/5 border-rose-500/20 hover:bg-rose-500/10'
            }`}
            title="Click to filter delayed / overdue complaints"
          >
            <div className="flex items-center justify-between">
              <div className="text-[10px] sm:text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center space-x-1">
                <AlertTriangle className="w-3 h-3 text-rose-500 shrink-0" />
                <span>Delayed / Overdue</span>
              </div>
              {selectedStatus === 'delayed' && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              )}
            </div>
            <div className="text-base sm:text-lg font-black mt-0.5 text-rose-600 dark:text-rose-400">
              {summary?.delayed || 0}
            </div>
            <div className="text-[9px] text-rose-400/80">Target deadline breached</div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('rectified')}
            className={`p-2 sm:p-2.5 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98] select-none ${
              selectedStatus === 'rectified'
                ? isLight
                  ? 'bg-emerald-100/90 border-emerald-400 ring-2 ring-emerald-500 shadow-md shadow-emerald-500/10'
                  : 'bg-emerald-500/15 border-emerald-500/50 ring-2 ring-emerald-500/50 shadow-md shadow-emerald-500/20'
                : isLight
                  ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50'
                  : 'bg-emerald-500/5 border-emerald-500/20 hover:bg-emerald-500/10'
            }`}
            title="Click to filter rectified & settled complaints"
          >
            <div className="flex items-center justify-between">
              <div className="text-[10px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>Rectified &amp; Settled</span>
              </div>
              {selectedStatus === 'rectified' && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              )}
            </div>
            <div className="text-base sm:text-lg font-black mt-0.5 text-emerald-600 dark:text-emerald-300">
              {summary?.rectified || 0}
            </div>
            <div className="text-[9px] text-emerald-500/80">Successfully closed</div>
          </button>
        </div>
      </div>

      {/* Category Pills & Filters */}
      <div className={`p-3.5 sm:p-4 rounded-2xl mb-5 border transition-all ${
        isLight
          ? 'bg-white/90 border-slate-200/90 shadow-[0_1px_4px_rgba(0,0,0,0.04)]'
          : 'bg-[#161b22]/90 border-white/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.2)]'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          
          {/* Category Segmented Control */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1 mr-0.5">
              <Tag className="w-3.5 h-3.5 text-amber-500" />
              <span>Category:</span>
            </span>
            <div className={`inline-flex flex-wrap items-center p-1 rounded-2xl border transition-all ${
              isLight
                ? 'bg-slate-100/90 border-slate-200/80'
                : 'bg-white/[0.04] border-white/[0.08]'
            }`}>
              {categoryTabs.map(tab => {
                const isActive = selectedCategory === tab.id;
                const count = summary?.categoryCounts && tab.id !== 'all' ? summary.categoryCounts[tab.id] : null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer select-none ${
                      isActive
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-slate-900/5 font-black'
                          : 'bg-white/[0.14] text-white shadow-md ring-1 ring-white/15 font-black backdrop-blur-md'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-semibold'
                          : 'text-[#8b949e] hover:text-white hover:bg-white/[0.06] font-semibold'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {count !== null && count !== undefined && (
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold leading-none ${
                        isActive
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black'
                          : isLight
                            ? 'bg-slate-200/80 text-slate-600 font-semibold'
                            : 'bg-white/10 text-slate-300 font-semibold'
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Segmented Control */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-0.5">Status:</span>
            <div className={`inline-flex items-center p-1 rounded-2xl border transition-all ${
              isLight
                ? 'bg-slate-100/90 border-slate-200/80'
                : 'bg-white/[0.04] border-white/[0.08]'
            }`}>
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'delayed', label: 'Delayed' },
                { id: 'rectified', label: 'Rectified' }
              ].map(s => {
                const isActive = selectedStatus === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStatus(s.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none ${
                      isActive
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-slate-900/5 font-black'
                          : 'bg-white/[0.14] text-white shadow-md ring-1 ring-white/15 font-black backdrop-blur-md'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-semibold'
                          : 'text-[#8b949e] hover:text-white hover:bg-white/[0.06] font-semibold'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Date Filter & Search Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-200/60 dark:border-white/[0.06]">
          {/* Search Input (Fixed padding so text never overlaps magnifying glass) */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none z-10" />
            <input
              type="text"
              placeholder="Search client, details, voucher #, SL.No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.5rem' }}
              className={`w-full pr-8 py-2 rounded-xl text-xs font-medium border outline-none transition-all h-9 ${
                isLight
                  ? 'bg-slate-50 hover:bg-white focus:bg-white border-slate-300/80 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 text-slate-900 placeholder:text-slate-400 shadow-2xs'
                  : 'bg-white/[0.04] hover:bg-white/[0.06] focus:bg-[#0d1117] border-white/10 focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/15 text-white placeholder:text-slate-500'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white transition p-0.5 rounded cursor-pointer z-10"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Date Range Picker */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 text-xs w-full sm:w-auto">
            <span className="text-slate-400 font-bold hidden sm:inline text-[11px] uppercase tracking-wider">Date:</span>
            <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto flex-1">
              <input
                type="date"
                value={fromDate}
                onClick={(e) => { try { e.target.showPicker(); } catch (err) {} }}
                onChange={(e) => setFromDate(e.target.value)}
                className={`flex-1 sm:w-34 sm:flex-none min-w-0 px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold outline-none cursor-pointer transition h-9 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-white focus:bg-white border-slate-300/80 text-slate-800 focus:border-amber-500 shadow-2xs'
                    : 'bg-white/[0.04] hover:bg-white/[0.06] border-white/10 text-white focus:border-amber-500'
                }`}
                title="From Complaint Date (Click to pick)"
              />
              <span className="text-slate-400 font-bold text-xs shrink-0">to</span>
              <input
                type="date"
                value={toDate}
                onClick={(e) => { try { e.target.showPicker(); } catch (err) {} }}
                onChange={(e) => setToDate(e.target.value)}
                className={`flex-1 sm:w-34 sm:flex-none min-w-0 px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold outline-none cursor-pointer transition h-9 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-white focus:bg-white border-slate-300/80 text-slate-800 focus:border-amber-500 shadow-2xs'
                    : 'bg-white/[0.04] hover:bg-white/[0.06] border-white/10 text-white focus:border-amber-500'
                }`}
                title="To Complaint Date (Click to pick)"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => { setFromDate(''); setToDate(''); }}
                  className="px-2.5 py-1.5 h-9 rounded-xl text-[10.5px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 transition cursor-pointer shrink-0"
                  title="Reset date filters"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Complaints Table Container */}
      <div className={`rounded-3xl border overflow-hidden transition-all ${
        isLight
          ? 'bg-white border-slate-200/90 shadow-sm'
          : 'bg-[#161b22]/90 border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.4)]'
      }`}>
        {/* Excel Spreadsheet Mode Banner */}
        <div className={`px-4 py-2.5 border-b text-[11px] font-bold flex flex-wrap items-center justify-between gap-2 ${
          isLight ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800' : 'bg-emerald-950/20 border-emerald-500/20 text-emerald-400'
        }`}>
          <div className="flex items-center space-x-2 flex-wrap gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            <span>
              <strong>Excel Spreadsheet Mode Active:</strong> Click any cell to edit directly with live auto-save.
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300">
              Showing {sortedComplaints.length} of {complaints.length} rows
            </span>
          </div>
          <div className="flex items-center space-x-2 text-[10px]">
            {hasActiveColFilters && (
              <button
                type="button"
                onClick={clearAllColFilters}
                className="px-2.5 py-1 rounded-xl font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 transition flex items-center space-x-1 cursor-pointer"
                title="Clear all active column filters"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters ({activeColFilterCount})</span>
              </button>
            )}

            <span className="inline-flex items-center space-x-1 font-bold text-emerald-600 dark:text-emerald-400 ml-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Auto-saving live</span>
            </span>
          </div>
        </div>

        {/* Linear/Excel Active Filters Chip Bar */}
        {hasActiveColFilters && (
          <div className={`px-4 py-2 border-b flex flex-wrap items-center gap-1.5 text-xs transition-all ${
            isLight ? 'bg-amber-50/70 border-amber-200/80 text-slate-800' : 'bg-amber-500/10 border-amber-500/20 text-slate-200'
          }`}>
            <div className="flex items-center space-x-1.5 text-amber-600 dark:text-amber-400 font-black uppercase text-[10px] tracking-wider shrink-0 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Active Filters ({activeColFilterCount}):</span>
            </div>

            {colFilters.sl_no && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">SL#:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.sl_no}</span>
                <button type="button" onClick={() => clearColFilter('sl_no')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.complaint_date && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Date:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.complaint_date}</span>
                <button type="button" onClick={() => clearColFilter('complaint_date')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.client && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Client:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.client}</span>
                <button type="button" onClick={() => clearColFilter('client')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.category !== 'all' && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Category:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.category}</span>
                <button type="button" onClick={() => clearColFilter('category')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.details && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Details:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400 truncate max-w-[130px]">{colFilters.details}</span>
                <button type="button" onClick={() => clearColFilter('details')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.status !== 'all' && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Status:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400 uppercase">{colFilters.status}</span>
                <button type="button" onClick={() => clearColFilter('status')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.rectified_by.trim() && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Rectified By:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400 truncate max-w-[130px]">{colFilters.rectified_by}</span>
                <button type="button" onClick={() => clearColFilter('rectified_by')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.delayed_days !== 'all' && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Delayed Days:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                  {colFilters.delayed_days === 'critical' ? '⚠️ 7+ Days' :
                   colFilters.delayed_days === 'moderate' ? '⏳ 3–6 Days' :
                   colFilters.delayed_days === 'recent' ? '⚡ 0–2 Days' :
                   colFilters.delayed_days === 'active' ? '🔄 Counting' :
                   colFilters.delayed_days === 'stopped' ? '✓ Stopped' : `${colFilters.delayed_days} Days`}
                </span>
                <button type="button" onClick={() => clearColFilter('delayed_days')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.billing !== 'all' && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Billing:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.billing}</span>
                <button type="button" onClick={() => clearColFilter('billing')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {colFilters.connected_task !== 'all' && (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 shadow-2xs">
                <span className="text-slate-400">Task:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">{colFilters.connected_task === 'connected' ? 'Connected' : 'Unlinked'}</span>
                <button type="button" onClick={() => clearColFilter('connected_task')} className="hover:text-rose-500 cursor-pointer p-0.5 ml-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={clearAllColFilters}
              className="ml-auto text-[11px] font-black text-rose-500 hover:text-rose-600 hover:underline cursor-pointer flex items-center space-x-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear All</span>
            </button>
          </div>
        )}

        {/* Mobile / Narrow Screen Horizontal Scroll Helper */}
        <div className={`xl:hidden px-3.5 py-1.5 border-b text-[11px] font-bold flex items-center justify-between ${
          isLight ? 'bg-amber-50/80 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
        }`}>
          <div className="flex items-center space-x-1.5">
            <span className="text-xs">⇄</span>
            <span>Swipe horizontally to browse &amp; live-edit all columns</span>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 shrink-0">
            Spreadsheet
          </span>
        </div>

        <div className="overflow-x-auto scroll-smooth">
          <table className="w-full text-left border-collapse min-w-[1450px] table-fixed">
            <thead>
              {/* Single Clean Excel Header Row with AutoFilter Triggers */}
              <tr className={`border-b text-[11px] font-black uppercase tracking-wider select-none divide-x divide-slate-200 dark:divide-white/[0.06] ${
                isLight ? 'bg-slate-100/90 text-slate-700 border-slate-200' : 'bg-white/[0.04] text-[#8b949e] border-white/[0.08]'
              }`}>
                {/* 1. SL.No */}
                <th className={`py-2.5 px-2 w-14 min-w-[56px] text-center sticky left-0 z-20 ${
                  isLight ? 'bg-slate-100 shadow-[2px_0_6px_rgba(0,0,0,0.06)]' : 'bg-[#1c2128] shadow-[2px_0_8px_rgba(0,0,0,0.4)]'
                }`}>
                  <div className="flex items-center justify-center space-x-1">
                    <span
                      onClick={() => handleToggleSort('sl_no')}
                      className="cursor-pointer hover:text-amber-500 transition"
                      title="Sort by SL#"
                    >
                      SL {sortField === 'sl_no' && <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'sl_no')}
                      className={`excel-filter-trigger shrink-0 p-1 rounded-md border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.sl_no
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter SL#"
                    >
                      <Filter className={`w-2.5 h-2.5 ${colFilters.sl_no ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 2. Date */}
                <th className="py-2.5 px-2.5 w-32 min-w-[125px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('complaint_date')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Date"
                    >
                      <span>Date</span>
                      {sortField === 'complaint_date' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'complaint_date')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.complaint_date
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Date"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.complaint_date ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 3. Client Name & Contact */}
                <th className="py-2.5 px-2.5 w-48 min-w-[185px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('client_name')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Client Name"
                    >
                      <span>Client &amp; Contact</span>
                      {sortField === 'client_name' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'client')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.client
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Client"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.client ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 4. Category */}
                <th className="py-2.5 px-2.5 w-36 min-w-[140px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('category')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Category"
                    >
                      <span>Category</span>
                      {sortField === 'category' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'category')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.category !== 'all'
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Category"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.category !== 'all' ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 5. Complaint Details & Resolution */}
                <th className="py-2.5 px-2.5 w-[380px] min-w-[340px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('complaint_details')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Complaint Details"
                    >
                      <span>Complaint Details &amp; Resolution</span>
                      {sortField === 'complaint_details' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'details')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.details
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Details"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.details ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 6. Status & Rectified */}
                <th className="py-2.5 px-2.5 w-48 min-w-[185px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('status')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 whitespace-nowrap"
                      title="Sort by Status"
                    >
                      <span>Status &amp; Rectified</span>
                      {sortField === 'status' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'status')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.status !== 'all'
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Status"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.status !== 'all' ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 6b. Rectified By */}
                <th className="py-2.5 px-2.5 w-44 min-w-[165px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('rectified_by')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 whitespace-nowrap"
                      title="Sort by Rectified Person"
                    >
                      <span>Rectified By</span>
                      {sortField === 'rectified_by' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'rectified_by')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.rectified_by.trim()
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Rectified By"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.rectified_by.trim() ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 7. Delayed Days */}
                <th className="py-2.5 px-2.5 w-28 min-w-[110px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('delayed_days')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 whitespace-nowrap"
                      title="Sort by Delayed Days"
                    >
                      <span>Delayed Days</span>
                      {sortField === 'delayed_days' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'delayed_days')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.delayed_days !== 'all'
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Delayed Days"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.delayed_days !== 'all' ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 8. Billed / Warranty Details */}
                <th className="py-2.5 px-2.5 w-56 min-w-[215px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('billing_warranty_type')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Billing Type"
                    >
                      <span>Billed / Warranty</span>
                      {sortField === 'billing_warranty_type' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'billing')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.billing !== 'all'
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Billing"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.billing !== 'all' ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 9. Connected Task */}
                <th className="py-2.5 px-2.5 w-40 min-w-[155px]">
                  <div className="flex items-center justify-between space-x-1.5">
                    <span
                      onClick={() => handleToggleSort('linked_task_id')}
                      className="cursor-pointer hover:text-amber-500 transition flex items-center space-x-1 truncate"
                      title="Sort by Connected Task ID"
                    >
                      <span>Task Link</span>
                      {sortField === 'linked_task_id' && (
                        <span className="text-amber-500 font-extrabold">{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleOpenFilterMenu(e, 'connected_task')}
                      className={`excel-filter-trigger shrink-0 p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
                        colFilters.connected_task !== 'all'
                          ? 'bg-amber-500 text-black border-amber-600 shadow-xs ring-2 ring-amber-400/50'
                          : (isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200 shadow-2xs'
                              : 'bg-white/[0.06] hover:bg-white/15 text-slate-400 hover:text-white border-white/10')
                      }`}
                      title="Filter & sort Connected Task"
                    >
                      <Filter className={`w-3 h-3 ${colFilters.connected_task !== 'all' ? 'fill-black' : ''}`} />
                    </button>
                  </div>
                </th>

                {/* 10. Actions */}
                <th className="py-2.5 px-2.5 w-20 min-w-[76px] text-right">
                  <span>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-200/60 dark:divide-white/[0.05] text-xs`}>
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <div className="sticky left-0 max-w-[calc(100vw-3rem)] sm:max-w-none mx-auto">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-500" />
                      <p className="font-bold">Loading Complaints Register...</p>
                    </div>
                  </td>
                </tr>
              ) : sortedComplaints.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <div className="sticky left-0 max-w-[calc(100vw-3rem)] sm:max-w-none mx-auto">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-500 opacity-60" />
                      <p className="font-bold text-sm">No complaints found matching current criteria</p>
                      <p className="text-[11px] mt-1 text-slate-500">
                        Try adjusting your category, status, or search filters.
                      </p>
                      <div className="mt-3 flex items-center justify-center space-x-2">
                        <button
                          onClick={handleQuickAddRow}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500 text-black font-black text-xs inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Insert First Row (Excel)</span>
                        </button>
                        <button
                          onClick={handleOpenAddModal}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-black font-black text-xs inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Log New Complaint</span>
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedComplaints.map((item) => {
                  const isRectified = item.status === 'rectified';
                  const isOverdue = item.is_overdue;
                  const isRowSaving = savingCellKey && savingCellKey.startsWith(item.id.toString());
                  const isRowSaved = !!savedRowIds[item.id];

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors divide-x divide-slate-200/50 dark:divide-white/[0.04] ${
                        isLight ? 'hover:bg-amber-50/20 bg-white' : 'hover:bg-white/[0.03] bg-[#161b22]'
                      } ${isOverdue ? (isLight ? 'bg-rose-50/30' : 'bg-rose-950/15') : ''} ${
                        isRowSaved ? (isLight ? 'bg-emerald-50/40' : 'bg-emerald-950/20') : ''
                      }`}
                    >
                      {/* 1. SL.No + Autosave status indicator (Sticky on Mobile/Scroll) */}
                      <td className={`py-2.5 px-2 text-center align-top whitespace-nowrap sticky left-0 z-10 transition-colors shadow-[2px_0_6px_rgba(0,0,0,0.06)] ${
                        isLight
                          ? (isRowSaved ? 'bg-emerald-50' : (isOverdue ? 'bg-rose-50' : 'bg-white'))
                          : (isRowSaved ? 'bg-[#152721]' : (isOverdue ? 'bg-[#2b181b]' : 'bg-[#161b22]'))
                      }`}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="inline-flex items-center justify-center space-x-1 px-2 py-0.5 rounded-md font-mono text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.06] hover:border-amber-500/40 hover:text-amber-500 dark:hover:text-amber-400 transition cursor-pointer mt-0.5"
                          title="Click to edit full complaint details"
                        >
                          <span>#{item.sl_no}</span>
                          {isRowSaving ? (
                            <RefreshCw className="w-3 h-3 text-amber-500 animate-spin shrink-0" title="Saving changes..." />
                          ) : isRowSaved ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 font-black animate-pulse" title="Saved to database" />
                          ) : null}
                        </button>
                      </td>

                      {/* 2. Date of Complaint */}
                      <td className="py-2.5 px-2.5 align-top">
                        <input
                          type="date"
                          value={item.complaint_date || ''}
                          onClick={(e) => { try { e.target.showPicker(); } catch (err) {} }}
                          onFocus={() => handleCellFocus(item.id, 'complaint_date', item.complaint_date)}
                          onChange={(e) => handleCellBlurOrChange(item.id, 'complaint_date', e.target.value, item.complaint_date)}
                          className={`w-full text-xs font-semibold px-2 py-1 rounded-lg border outline-none transition cursor-pointer ${
                            isLight
                              ? 'bg-transparent hover:bg-slate-50 focus:bg-white border-transparent hover:border-slate-300 focus:border-amber-400 text-slate-800 focus:text-slate-900 focus:shadow-xs'
                              : 'bg-transparent hover:bg-white/[0.04] focus:bg-[#0d1117] border-transparent hover:border-white/10 focus:border-amber-500/60 text-slate-200 focus:text-white'
                          }`}
                          title="Complaint Date (Click to change)"
                        />
                      </td>

                      {/* 3. Client Name & Phone */}
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="space-y-1">
                          <input
                            type="text"
                            placeholder="Client Name..."
                            value={item.client_name || ''}
                            onFocus={() => handleCellFocus(item.id, 'client_name', item.client_name)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, client_name: val } : c));
                            }}
                            onBlur={(e) => handleCellBlurOrChange(item.id, 'client_name', e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                            className={`w-full text-xs font-extrabold px-2 py-1 rounded-lg border outline-none transition ${
                              isLight
                                ? 'bg-transparent hover:bg-slate-50 focus:bg-white border-transparent hover:border-slate-300 focus:border-amber-400 text-slate-900 focus:shadow-xs'
                                : 'bg-transparent hover:bg-white/[0.04] focus:bg-[#0d1117] border-transparent hover:border-white/10 focus:border-amber-500/60 text-white'
                            }`}
                            title="Client Name (Click to edit)"
                          />
                          <div className="flex items-center space-x-1.5 px-1">
                            <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              placeholder="Phone #..."
                              value={item.client_phone || ''}
                              onFocus={() => handleCellFocus(item.id, 'client_phone', item.client_phone)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, client_phone: val } : c));
                              }}
                              onBlur={(e) => handleCellBlurOrChange(item.id, 'client_phone', e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                              className={`w-full text-[11px] font-medium px-1.5 py-0.5 rounded border outline-none transition font-mono ${
                                isLight
                                  ? 'bg-transparent hover:bg-slate-50 focus:bg-white border-transparent hover:border-slate-200 focus:border-amber-400 text-slate-600 focus:text-slate-900'
                                  : 'bg-transparent hover:bg-white/[0.04] focus:bg-[#0d1117] border-transparent hover:border-white/10 focus:border-amber-500/60 text-slate-400 focus:text-white'
                              }`}
                              title="Phone number"
                            />
                          </div>
                        </div>
                      </td>

                      {/* 4. Category Dropdown & Custom Dept Input */}
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="space-y-1">
                          <select
                            value={STANDARD_CATEGORIES.includes(item.category) ? item.category : 'Custom'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'Custom') {
                                const customVal = STANDARD_CATEGORIES.includes(item.category) ? 'Custom' : item.category;
                                handleCellBlurOrChange(item.id, 'category', customVal, item.category);
                              } else {
                                handleCellBlurOrChange(item.id, 'category', val, item.category);
                              }
                            }}
                            className={`w-full text-[11px] font-black uppercase tracking-wider px-2 py-1 rounded-lg border outline-none cursor-pointer transition ${
                              item.category === 'Signage'
                                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30 hover:border-blue-500/60'
                                : item.category === 'Interior'
                                  ? 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30 hover:border-purple-500/60'
                                  : item.category === 'Exterior'
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30 hover:border-amber-500/60'
                                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 hover:border-emerald-500/60'
                            }`}
                            title="Change Category"
                          >
                            <option value="Signage" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Signage</option>
                            <option value="Interior" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Interior</option>
                            <option value="Exterior" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Exterior</option>
                            <option value="Custom" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Custom Dept...</option>
                          </select>

                          {(!STANDARD_CATEGORIES.includes(item.category) || item.category === 'Custom') && (
                            <input
                              type="text"
                              placeholder="Dept name..."
                              value={item.category === 'Custom' ? '' : (item.category || '')}
                              onFocus={() => handleCellFocus(item.id, 'category', item.category)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, category: val || 'Custom' } : c));
                              }}
                              onBlur={(e) => {
                                const val = e.target.value.trim() || 'Custom';
                                handleCellBlurOrChange(item.id, 'category', val, item.category);
                              }}
                              onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                              className={`w-full text-[10.5px] font-bold px-2 py-1 rounded-lg border outline-none transition ${
                                isLight
                                  ? 'bg-emerald-50/90 text-emerald-900 border-emerald-300 focus:border-emerald-500'
                                  : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 focus:border-emerald-500'
                              }`}
                              title="Type custom department name"
                            />
                          )}
                        </div>
                      </td>

                      {/* 5. Complaint Details & Resolution (Auto-expands downwards with text wrapping) */}
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between space-x-1">
                            <textarea
                              rows={Math.max(1, Math.min(8, Math.ceil(((item.complaint_details === 'Enter complaint details...' ? '' : (item.complaint_details || '')).length) / 45) || 1))}
                              placeholder="Enter complaint details..."
                              value={item.complaint_details === 'Enter complaint details...' ? '' : (item.complaint_details || '')}
                              onFocus={() => handleCellFocus(item.id, 'complaint_details', item.complaint_details)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, complaint_details: val } : c));
                              }}
                              onBlur={(e) => handleCellBlurOrChange(item.id, 'complaint_details', e.target.value)}
                              className={`w-full text-xs font-medium px-2 py-1 rounded-lg border outline-none transition resize-none leading-relaxed whitespace-pre-wrap ${
                                isLight
                                  ? 'bg-transparent hover:bg-slate-50 focus:bg-white border-transparent hover:border-slate-300 focus:border-amber-400 text-slate-800 focus:text-slate-900 focus:shadow-xs'
                                  : 'bg-transparent hover:bg-white/[0.04] focus:bg-[#0d1117] border-transparent hover:border-white/10 focus:border-amber-500/60 text-slate-200 focus:text-white'
                              }`}
                              title="Complaint Details (Full view, wraps and expands downwards)"
                            />
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1 rounded-md text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition cursor-pointer shrink-0 opacity-70 hover:opacity-100 mt-0.5"
                              title="Open full detailed complaint editor"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Resolution Note field - full multi-line visibility */}
                          <div className={`flex items-start space-x-1.5 px-2 py-1 rounded-lg border transition ${
                            item.resolution_notes
                              ? (isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200 focus-within:border-emerald-500' : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 focus-within:border-emerald-500')
                              : (isLight ? 'bg-transparent hover:bg-slate-50 focus-within:bg-white border-transparent hover:border-slate-200 focus-within:border-amber-400 text-slate-500' : 'bg-transparent hover:bg-white/[0.04] focus-within:bg-[#0d1117] border-transparent hover:border-white/10 focus-within:border-amber-500/50 text-slate-400')
                          }`}>
                            <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${item.resolution_notes ? 'text-emerald-500' : 'text-slate-400'}`} />
                            <textarea
                              rows={Math.max(1, Math.min(6, Math.ceil((item.resolution_notes || '').length / 42) || 1))}
                              placeholder="+ Add resolution note..."
                              value={item.resolution_notes || ''}
                              onFocus={() => handleCellFocus(item.id, 'resolution_notes', item.resolution_notes)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, resolution_notes: val } : c));
                              }}
                              onBlur={(e) => handleCellBlurOrChange(item.id, 'resolution_notes', e.target.value)}
                              className="w-full text-[11px] font-semibold bg-transparent border-none outline-none resize-none leading-relaxed whitespace-pre-wrap p-0"
                              title="Resolution Note (Full view, wraps and expands downwards)"
                            />
                          </div>
                        </div>
                      </td>

                      {/* 6. Status & Rectified (Swapped into Column 6) */}
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="space-y-1">
                          <select
                            value={item.status || 'pending'}
                            onChange={(e) => {
                              const newStatus = e.target.value;
                              const rectifiedDate = newStatus === 'rectified'
                                ? (item.rectified_date || new Date().toISOString().split('T')[0])
                                : null;
                              handleMultiFieldUpdate(item.id, { status: newStatus, rectified_date: rectifiedDate });
                            }}
                            className={`w-full text-[11px] font-black uppercase tracking-wider px-2 py-1 rounded-lg border outline-none cursor-pointer transition ${
                              item.status === 'rectified'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 hover:border-emerald-500/60'
                                : item.status === 'delayed'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:border-rose-500/60'
                                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30 hover:border-amber-500/60'
                            }`}
                            title="Status"
                          >
                            <option value="pending" className={isLight ? 'bg-white text-amber-700' : 'bg-[#1c2128] text-amber-400'}>⏳ Pending</option>
                            <option value="delayed" className={isLight ? 'bg-white text-rose-700' : 'bg-[#1c2128] text-rose-400'}>⚠️ Delayed</option>
                            <option value="rectified" className={isLight ? 'bg-white text-emerald-700' : 'bg-[#1c2128] text-emerald-400'}>✓ Rectified</option>
                          </select>
                          {isRectified && (
                            <div className="px-0.5">
                              <input
                                type="date"
                                value={item.rectified_date || ''}
                                onClick={(e) => { try { e.target.showPicker(); } catch (err) {} }}
                                onFocus={() => handleCellFocus(item.id, 'rectified_date', item.rectified_date)}
                                onChange={(e) => handleCellBlurOrChange(item.id, 'rectified_date', e.target.value, item.rectified_date)}
                                className={`w-full text-[11px] font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                                  isLight
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 focus:border-emerald-500'
                                    : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 focus:border-emerald-400'
                                }`}
                                title="Rectified Date (Click to adjust)"
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 6b. Rectified By */}
                      <td className="py-2.5 px-2.5 align-top">
                        <input
                          type="text"
                          defaultValue={item.rectified_by || ''}
                          key={`rectby-${item.id}-${item.rectified_by}`}
                          placeholder="Rectified person..."
                          onFocus={() => handleCellFocus(item.id, 'rectified_by', item.rectified_by)}
                          onBlur={(e) => handleCellBlurOrChange(item.id, 'rectified_by', e.target.value, item.rectified_by)}
                          onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                          className={`w-full text-xs font-bold px-2 py-1 rounded-lg border outline-none transition ${
                            isLight
                              ? 'bg-transparent border-transparent hover:border-slate-300 focus:bg-white focus:border-amber-500 text-slate-800 placeholder:text-slate-400'
                              : 'bg-transparent border-transparent hover:border-white/15 focus:bg-[#0d1117] focus:border-amber-500 text-slate-200 placeholder:text-slate-600'
                          }`}
                          title="Enter name of person who rectified"
                        />
                      </td>

                      {/* 7. Delayed Days (Swapped into Column 7, replaces Delayed Date) */}
                      <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                        <div className="flex items-center pt-0.5">
                          {(() => {
                            const days = getDelayedDays(item);
                            const isStopped = item.status === 'rectified';
                            return (
                              <div
                                className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border transition ${
                                  isStopped
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 shadow-2xs'
                                    : days >= 7
                                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 shadow-2xs'
                                      : days >= 3
                                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                        : (isLight
                                            ? 'bg-slate-50 text-slate-700 border-slate-200'
                                            : 'bg-white/[0.04] text-slate-300 border-white/10')
                                }`}
                                title={
                                  isStopped
                                    ? `Registered: ${item.complaint_date} • Rectified: ${item.rectified_date || 'N/A'} (Count stopped at ${days} days)`
                                    : `Registered: ${item.complaint_date} • ${days} days elapsed since registration`
                                }
                              >
                                {isStopped ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                ) : days >= 7 ? (
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                ) : (
                                  <Clock className={`w-3.5 h-3.5 shrink-0 ${days >= 3 ? 'text-amber-500' : 'text-slate-400'}`} />
                                )}
                                <span className="font-extrabold text-xs">
                                  {days} {days === 1 ? 'Day' : 'Days'}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      </td>

                      {/* 8. Billed / Warranty Details */}
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="space-y-1">
                          <select
                            value={item.billing_warranty_type || 'Under Assessment'}
                            onChange={(e) => handleCellBlurOrChange(item.id, 'billing_warranty_type', e.target.value, item.billing_warranty_type)}
                            className={`w-full text-[11px] font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer transition ${
                              item.billing_warranty_type === 'Free Under Warranty'
                                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/30'
                                : item.billing_warranty_type === 'Billed / Chargeable'
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                  : 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30'
                            }`}
                            title="Billing / Warranty Type"
                          >
                            <option value="Free Under Warranty" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Free Under Warranty</option>
                            <option value="Billed / Chargeable" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Billed / Chargeable</option>
                            <option value="Out of Warranty" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Out of Warranty</option>
                            <option value="Under Assessment" className={isLight ? 'bg-white text-slate-900' : 'bg-[#1c2128] text-white'}>Under Assessment</option>
                          </select>

                          {item.billing_warranty_type === 'Billed / Chargeable' && (
                            <div className="flex items-center space-x-1.5 px-0.5">
                              <span className="text-[11px] font-black text-amber-500 shrink-0">₹</span>
                              <input
                                type="number"
                                placeholder="Amount"
                                value={item.bill_amount ?? 0}
                                onFocus={() => handleCellFocus(item.id, 'bill_amount', item.bill_amount)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, bill_amount: val } : c));
                                }}
                                onBlur={(e) => handleCellBlurOrChange(item.id, 'bill_amount', parseFloat(e.target.value) || 0)}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                                className={`w-20 text-xs font-black px-2 py-1 rounded-lg border outline-none ${
                                  isLight
                                    ? 'bg-amber-50 border-amber-300 text-amber-800 focus:border-amber-500'
                                    : 'bg-amber-500/10 border-amber-500/30 text-amber-400 focus:border-amber-400'
                                }`}
                                title="Billed Amount (₹)"
                              />
                              <input
                                type="text"
                                placeholder="INV-..."
                                value={item.bill_reference || ''}
                                onFocus={() => handleCellFocus(item.id, 'bill_reference', item.bill_reference)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, bill_reference: val } : c));
                                }}
                                onBlur={(e) => handleCellBlurOrChange(item.id, 'bill_reference', e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                                className={`flex-1 min-w-[90px] text-xs px-2 py-1 rounded-lg border outline-none font-medium ${
                                  isLight
                                    ? 'bg-white border-slate-300 text-slate-800 focus:border-amber-400'
                                    : 'bg-[#0d1117] border-white/20 text-slate-200 focus:border-amber-400'
                                }`}
                                title="Invoice / Reference #"
                              />
                            </div>
                          )}

                          {/* Warranty / terms details text */}
                          <div className="px-0.5">
                            <input
                              type="text"
                              placeholder="+ Add warranty notes..."
                              value={item.warranty_details || ''}
                              onFocus={() => handleCellFocus(item.id, 'warranty_details', item.warranty_details)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setComplaints(prev => prev.map(c => c.id === item.id ? { ...c, warranty_details: val } : c));
                              }}
                              onBlur={(e) => handleCellBlurOrChange(item.id, 'warranty_details', e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                              className={`w-full text-[10.5px] px-2 py-1 rounded-lg border outline-none transition ${
                                isLight
                                  ? 'bg-transparent hover:bg-slate-50 focus:bg-white border-transparent hover:border-slate-200 focus:border-amber-400 text-slate-600 focus:text-slate-900'
                                  : 'bg-transparent hover:bg-white/[0.04] focus:bg-[#0d1117] border-transparent hover:border-white/10 focus:border-amber-500/60 text-slate-400 focus:text-white'
                              }`}
                              title="Warranty / Assessment Notes"
                            />
                          </div>
                        </div>
                      </td>

                      {/* 9. Connected Task */}
                      <td className="py-2.5 px-2.5 align-top">
                        {item.linked_task_id ? (
                          <div className={`p-1.5 rounded-xl border text-[10.5px] ${
                            isLight ? 'bg-slate-100/80 border-slate-200' : 'bg-white/[0.04] border-white/10'
                          }`}>
                            <div className="flex items-center justify-between font-bold text-amber-500">
                              <span className="flex items-center space-x-1 truncate">
                                <LinkIcon className="w-2.5 h-2.5 shrink-0" />
                                <span>Task #{item.linked_task_id}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUnlinkTask(item)}
                                className="text-slate-400 hover:text-rose-500 ml-1 transition cursor-pointer shrink-0"
                                title="Unlink task"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <div className={`truncate max-w-[130px] font-bold mt-0.5 ${
                              isLight ? 'text-slate-900' : 'text-slate-200'
                            }`} title={item.linked_task_title || item.linked_task_name || ''}>
                              {item.linked_task_title || item.linked_task_name || 'ERP Work Order'}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConnectingComplaint(item);
                              searchTasks('');
                              setIsConnectTaskModalOpen(true);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold border flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                              isLight
                                ? 'bg-amber-50/80 hover:bg-amber-100/80 text-amber-800 border-amber-300'
                                : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30'
                            }`}
                            title="Connect to existing ERP Task"
                          >
                            <Plus className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>Connect Work</span>
                          </button>
                        )}
                      </td>

                      {/* 10. Actions (Enlarge Full View & Delete) */}
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap align-top">
                        <div className="flex items-center justify-end space-x-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition cursor-pointer"
                            title="Open full detailed complaint editor"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                          {(isDirector || isAnish || isDeveloper) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComplaint(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                              title="Delete complaint entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
                )}

                {/* Excel Bottom "Insert New Row" row */}
                {sortedComplaints.length > 0 && (
                  <tr className={`border-t-2 border-dashed transition-colors ${
                    isLight
                      ? 'border-emerald-300 bg-emerald-50/20 hover:bg-emerald-50/60'
                      : 'border-emerald-500/30 bg-emerald-950/10 hover:bg-emerald-950/20'
                  }`}>
                    <td colSpan={11} className="p-2">
                      <div className="sticky left-2 max-w-[calc(100vw-2.5rem)] sm:max-w-none">
                        <button
                          type="button"
                          onClick={handleQuickAddRow}
                          className={`w-full py-2.5 px-4 rounded-xl border border-dashed transition flex items-center justify-center space-x-2 text-xs font-black cursor-pointer active:scale-[0.99] ${
                            isLight
                              ? 'border-emerald-400 bg-white text-emerald-800 hover:bg-emerald-100 hover:border-emerald-500 shadow-sm'
                              : 'border-emerald-500/40 bg-[#161b22] text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400'
                          }`}
                          title="Insert a new row at the bottom of the table (like in Excel)"
                        >
                          <Plus className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Click to Insert New Row</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>

        {/* Footer info bar */}
        <div className={`p-3 border-t text-[11px] flex flex-col sm:flex-row items-center justify-between text-slate-400 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
        }`}>
          <div>
            Showing <strong className="text-amber-500">{complaints.length}</strong> complaints in register
            {selectedCategory !== 'all' && <span> • Category: <strong className="text-white">{selectedCategory}</strong></span>}
            {selectedStatus !== 'all' && <span> • Status: <strong className="text-white">{selectedStatus}</strong></span>}
          </div>
          <div className="flex items-center space-x-3 mt-2 sm:mt-0 font-medium">
            <span>Inter Ext Workflow ERP • Complaints Register Module</span>
          </div>
        </div>
      </div>

      {/* Floating Modern Excel AutoFilter Popover (Rendered in Body Portal for True Viewport Fixed Alignment) */}
      {activeFilterMenu && typeof document !== 'undefined' && createPortal(
        <div
          className={`excel-filter-popover fixed z-[9999] rounded-2xl p-3 shadow-2xl border backdrop-blur-xl transition-all duration-150 animate-in fade-in zoom-in-95 ${
            isLight
              ? 'bg-white/95 border-slate-200 text-slate-800 shadow-[0_16px_48px_rgba(0,0,0,0.16)]'
              : 'bg-[#161b22]/95 border-white/10 text-white shadow-[0_20px_50px_rgba(0,0,0,0.6)]'
          }`}
          style={{
            top: `${filterMenuPos.top}px`,
            left: `${filterMenuPos.left}px`,
            width: `${filterMenuPos.width}px`
          }}
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/70 dark:border-white/10">
            <div className="flex items-center space-x-1.5">
              <Filter className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-white">
                {activeFilterMenu === 'sl_no' && 'SL # Filter & Sort'}
                {activeFilterMenu === 'complaint_date' && 'Date Filter & Sort'}
                {activeFilterMenu === 'client' && 'Client Filter & Sort'}
                {activeFilterMenu === 'category' && 'Category Filter & Sort'}
                {activeFilterMenu === 'details' && 'Details Filter & Sort'}
                {activeFilterMenu === 'status' && 'Status Filter & Sort'}
                {activeFilterMenu === 'rectified_by' && 'Rectified By Filter & Sort'}
                {activeFilterMenu === 'delayed_days' && 'Delayed Days Filter & Sort'}
                {activeFilterMenu === 'billing' && 'Billing Filter & Sort'}
                {activeFilterMenu === 'connected_task' && 'Task Filter & Sort'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveFilterMenu(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Sort Section */}
          <div className="space-y-1 mb-2.5">
            <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Sort
            </div>
            <button
              type="button"
              onClick={() => {
                const fieldMap = {
                  sl_no: 'sl_no',
                  complaint_date: 'complaint_date',
                  client: 'client_name',
                  category: 'category',
                  details: 'complaint_details',
                  status: 'status',
                  rectified_by: 'rectified_by',
                  delayed_days: 'delayed_days',
                  billing: 'billing_warranty_type',
                  connected_task: 'linked_task_id'
                };
                setSortField(fieldMap[activeFilterMenu] || activeFilterMenu);
                setSortAsc(true);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                sortAsc && ((activeFilterMenu === 'sl_no' && sortField === 'sl_no') ||
                            (activeFilterMenu === 'complaint_date' && sortField === 'complaint_date') ||
                            (activeFilterMenu === 'client' && sortField === 'client_name') ||
                            (activeFilterMenu === 'category' && sortField === 'category') ||
                            (activeFilterMenu === 'details' && sortField === 'complaint_details') ||
                            (activeFilterMenu === 'status' && sortField === 'status') ||
                            (activeFilterMenu === 'rectified_by' && sortField === 'rectified_by') ||
                            (activeFilterMenu === 'delayed_days' && sortField === 'delayed_days') ||
                            (activeFilterMenu === 'billing' && sortField === 'billing_warranty_type') ||
                            (activeFilterMenu === 'connected_task' && sortField === 'linked_task_id'))
                  ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                  : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
              }`}
            >
              <div className="flex items-center space-x-2">
                <ArrowUp className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {activeFilterMenu === 'sl_no' || activeFilterMenu === 'connected_task'
                    ? 'Sort 1 → 9 (Ascending)'
                    : activeFilterMenu === 'delayed_days'
                      ? 'Sort Fewest → Most Days'
                      : activeFilterMenu === 'complaint_date'
                        ? 'Sort Oldest → Newest'
                        : 'Sort A → Z (Ascending)'}
                </span>
              </div>
              {sortAsc && ((activeFilterMenu === 'sl_no' && sortField === 'sl_no') ||
                           (activeFilterMenu === 'complaint_date' && sortField === 'complaint_date') ||
                           (activeFilterMenu === 'client' && sortField === 'client_name') ||
                           (activeFilterMenu === 'category' && sortField === 'category') ||
                           (activeFilterMenu === 'details' && sortField === 'complaint_details') ||
                           (activeFilterMenu === 'status' && sortField === 'status') ||
                           (activeFilterMenu === 'delayed_days' && sortField === 'delayed_days') ||
                           (activeFilterMenu === 'billing' && sortField === 'billing_warranty_type') ||
                           (activeFilterMenu === 'connected_task' && sortField === 'linked_task_id')) && (
                <Check className="w-3.5 h-3.5 text-amber-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const fieldMap = {
                  sl_no: 'sl_no',
                  complaint_date: 'complaint_date',
                  client: 'client_name',
                  category: 'category',
                  details: 'complaint_details',
                  status: 'status',
                  rectified_by: 'rectified_by',
                  delayed_days: 'delayed_days',
                  billing: 'billing_warranty_type',
                  connected_task: 'linked_task_id'
                };
                setSortField(fieldMap[activeFilterMenu] || activeFilterMenu);
                setSortAsc(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                !sortAsc && ((activeFilterMenu === 'sl_no' && sortField === 'sl_no') ||
                             (activeFilterMenu === 'complaint_date' && sortField === 'complaint_date') ||
                             (activeFilterMenu === 'client' && sortField === 'client_name') ||
                             (activeFilterMenu === 'category' && sortField === 'category') ||
                             (activeFilterMenu === 'details' && sortField === 'complaint_details') ||
                             (activeFilterMenu === 'status' && sortField === 'status') ||
                             (activeFilterMenu === 'rectified_by' && sortField === 'rectified_by') ||
                             (activeFilterMenu === 'delayed_days' && sortField === 'delayed_days') ||
                             (activeFilterMenu === 'billing' && sortField === 'billing_warranty_type') ||
                             (activeFilterMenu === 'connected_task' && sortField === 'linked_task_id'))
                  ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                  : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
              }`}
            >
              <div className="flex items-center space-x-2">
                <ArrowDown className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {activeFilterMenu === 'sl_no' || activeFilterMenu === 'connected_task'
                    ? 'Sort 9 → 1 (Descending)'
                    : activeFilterMenu === 'delayed_days'
                      ? 'Sort Most → Fewest Days'
                      : activeFilterMenu === 'complaint_date'
                        ? 'Sort Newest → Oldest'
                        : 'Sort Z → A (Descending)'}
                </span>
              </div>
              {!sortAsc && ((activeFilterMenu === 'sl_no' && sortField === 'sl_no') ||
                            (activeFilterMenu === 'complaint_date' && sortField === 'complaint_date') ||
                            (activeFilterMenu === 'client' && sortField === 'client_name') ||
                            (activeFilterMenu === 'category' && sortField === 'category') ||
                            (activeFilterMenu === 'details' && sortField === 'complaint_details') ||
                            (activeFilterMenu === 'status' && sortField === 'status') ||
                            (activeFilterMenu === 'rectified_by' && sortField === 'rectified_by') ||
                            (activeFilterMenu === 'delayed_days' && sortField === 'delayed_days') ||
                            (activeFilterMenu === 'billing' && sortField === 'billing_warranty_type') ||
                            (activeFilterMenu === 'connected_task' && sortField === 'linked_task_id')) && (
                <Check className="w-3.5 h-3.5 text-amber-500" />
              )}
            </button>
          </div>

          {/* Filter Values Section */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
            <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Filter By Value
            </div>

            {/* 1. SL.No */}
            {activeFilterMenu === 'sl_no' && (
              <input
                type="text"
                autoFocus
                placeholder="Type SL # (e.g. 1 or #1)..."
                value={colFilters.sl_no}
                onChange={(e) => handleSetColFilter('sl_no', e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none transition ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-black/30 border-white/15 text-white focus:border-amber-500'
                }`}
              />
            )}

            {/* 2. Date */}
            {activeFilterMenu === 'complaint_date' && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  autoFocus
                  placeholder="Type date (e.g. 2026-11 or 01)..."
                  value={colFilters.complaint_date}
                  onChange={(e) => handleSetColFilter('complaint_date', e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-black/30 border-white/15 text-white focus:border-amber-500'
                  }`}
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetColFilter('complaint_date', new Date().toISOString().split('T')[0])}
                    className="flex-1 text-[10px] font-bold py-1 px-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25 transition cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetColFilter('complaint_date', new Date().toISOString().slice(0, 7))}
                    className="flex-1 text-[10px] font-bold py-1 px-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25 transition cursor-pointer"
                  >
                    This Month
                  </button>
                </div>
              </div>
            )}

            {/* 3. Client */}
            {activeFilterMenu === 'client' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search client name or phone..."
                    value={colFilters.client}
                    onChange={(e) => handleSetColFilter('client', e.target.value)}
                    style={{ paddingLeft: '2rem' }}
                    className={`w-full pr-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none transition ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-black/30 border-white/15 text-white focus:border-amber-500'
                    }`}
                  />
                </div>
                {uniqueClients.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    <button
                      type="button"
                      onClick={() => handleSetColFilter('client', '')}
                      className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-bold flex items-center justify-between cursor-pointer transition ${
                        !colFilters.client
                          ? (isLight ? 'bg-amber-100 text-amber-900 font-black' : 'bg-amber-500/20 text-amber-300 font-black')
                          : (isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/5 text-slate-400')
                      }`}
                    >
                      <span>(All Clients)</span>
                      {!colFilters.client && <Check className="w-3 h-3 text-amber-500" />}
                    </button>
                    {uniqueClients.map(c => {
                      const isSelected = colFilters.client.toLowerCase() === c.name.toLowerCase();
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => handleSetColFilter('client', c.name)}
                          className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center justify-between cursor-pointer transition ${
                            isSelected
                              ? (isLight ? 'bg-amber-100 text-amber-900 font-black' : 'bg-amber-500/20 text-amber-300 font-black')
                              : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
                          }`}
                        >
                          <span className="truncate pr-1">{c.name}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400 shrink-0">
                            {c.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. Category */}
            {activeFilterMenu === 'category' && (
              <div className="space-y-1">
                {[
                  { id: 'all', label: 'All Categories', count: complaints.length },
                  { id: 'Signage', label: 'Signage', count: filterCounts.category.Signage },
                  { id: 'Interior', label: 'Interior', count: filterCounts.category.Interior },
                  { id: 'Exterior', label: 'Exterior', count: filterCounts.category.Exterior },
                  { id: 'Custom', label: 'Custom Dept', count: filterCounts.category.Custom }
                ].map(cat => {
                  const isSelected = colFilters.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSetColFilter('category', cat.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        isSelected
                          ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                          : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 5. Details */}
            {activeFilterMenu === 'details' && (
              <input
                type="text"
                autoFocus
                placeholder="Search in complaint details & res notes..."
                value={colFilters.details}
                onChange={(e) => handleSetColFilter('details', e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none transition ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-black/30 border-white/15 text-white focus:border-amber-500'
                }`}
              />
            )}

            {/* 6. Status & Rectified */}
            {activeFilterMenu === 'status' && (
              <div className="space-y-1">
                {[
                  { id: 'all', label: 'All Statuses', count: complaints.length },
                  { id: 'pending', label: '⏳ Pending', count: filterCounts.status.pending },
                  { id: 'delayed', label: '⚠️ Delayed', count: filterCounts.status.delayed },
                  { id: 'rectified', label: '✓ Rectified & Settled', count: filterCounts.status.rectified }
                ].map(st => {
                  const isSelected = colFilters.status === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleSetColFilter('status', st.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        isSelected
                          ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                          : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
                      }`}
                    >
                      <span>{st.label}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                        {st.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 6b. Rectified By */}
            {activeFilterMenu === 'rectified_by' && (
              <input
                type="text"
                autoFocus
                placeholder="Filter by rectified person..."
                value={colFilters.rectified_by}
                onChange={(e) => handleSetColFilter('rectified_by', e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none transition ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500' : 'bg-black/30 border-white/15 text-white focus:border-amber-500'
                }`}
              />
            )}

            {/* 7. Delayed Days */}
            {activeFilterMenu === 'delayed_days' && (
              <div className="space-y-1">
                {[
                  { id: 'all', label: 'All Days', count: complaints.length },
                  { id: 'critical', label: '⚠️ 7+ Days Elapsed (Critical)', count: filterCounts.delayed_days.critical, highlight: true },
                  { id: 'moderate', label: '⏳ 3 to 6 Days Elapsed', count: filterCounts.delayed_days.moderate },
                  { id: 'recent', label: '⚡ 0 to 2 Days Elapsed', count: filterCounts.delayed_days.recent },
                  { id: 'active', label: '🔄 Counting (Active Complaints)', count: filterCounts.delayed_days.active },
                  { id: 'stopped', label: '✓ Stopped (Rectified)', count: filterCounts.delayed_days.stopped }
                ].map(opt => {
                  const isSelected = colFilters.delayed_days === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSetColFilter('delayed_days', opt.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        isSelected
                          ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                          : (opt.highlight
                              ? (isLight ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20')
                              : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300'))
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.count !== undefined && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 font-bold">
                          {opt.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 8. Billing */}
            {activeFilterMenu === 'billing' && (
              <div className="space-y-1">
                {[
                  { id: 'all', label: 'All Billing Types', count: complaints.length },
                  { id: 'Free Under Warranty', label: 'Free Under Warranty', count: filterCounts.billing['Free Under Warranty'] },
                  { id: 'Billed / Chargeable', label: 'Billed / Chargeable', count: filterCounts.billing['Billed / Chargeable'] },
                  { id: 'Under Assessment', label: 'Under Assessment', count: filterCounts.billing['Under Assessment'] },
                  { id: 'Out of Warranty', label: 'Out of Warranty', count: filterCounts.billing['Out of Warranty'] }
                ].map(b => {
                  const isSelected = colFilters.billing === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleSetColFilter('billing', b.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        isSelected
                          ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                          : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
                      }`}
                    >
                      <span>{b.label}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                        {b.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 9. Connected Task */}
            {activeFilterMenu === 'connected_task' && (
              <div className="space-y-1">
                {[
                  { id: 'all', label: 'All Complaints', count: complaints.length },
                  { id: 'connected', label: '🔗 Connected to Work Task', count: filterCounts.connected.connected },
                  { id: 'unconnected', label: 'Unlinked Tasks', count: filterCounts.connected.unconnected }
                ].map(t => {
                  const isSelected = colFilters.connected_task === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSetColFilter('connected_task', t.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        isSelected
                          ? (isLight ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30')
                          : (isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/5 text-slate-300')
                      }`}
                    >
                      <span>{t.label}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Popover Footer */}
          <div className="pt-2.5 mt-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                clearColFilter(activeFilterMenu);
              }}
              className="text-[11px] font-bold text-rose-500 hover:text-rose-600 hover:underline cursor-pointer"
            >
              Clear Filter
            </button>
            <button
              type="button"
              onClick={() => setActiveFilterMenu(null)}
              className="px-3.5 py-1 rounded-xl bg-amber-500 text-black font-black text-xs hover:bg-amber-400 transition cursor-pointer shadow-xs"
            >
              Done
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT COMPLAINT MODAL                                      */}
      {/* ========================================================================= */}
      {isAddEditModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={handleBackdropMouseDown}
          onMouseUp={(e) => handleBackdropMouseUp(e, () => setIsAddEditModalOpen(false))}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150 ${
              isLight ? 'bg-white border-slate-300 text-slate-900 shadow-[0_25px_60px_rgba(0,0,0,0.25)]' : 'bg-[#161b22] border-white/10 text-white shadow-[0_25px_60px_rgba(0,0,0,0.85)]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-white/10 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-2xl bg-amber-500/20 text-amber-500">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">
                    {editingComplaint ? `Edit Complaint #${editingComplaint.sl_no}` : 'Log New Client Complaint'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Enter the client details, complaint category, delayed targets, and billing/warranty structure.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddEditModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveComplaint} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 custom-scrollbar">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Date */}
                  <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Date of Complaint *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.complaint_date}
                    onChange={(e) => setFormData({ ...formData, complaint_date: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border outline-none transition ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                    }`}
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  {isShinod ? (
                    <input
                      type="text"
                      disabled
                      value="Signage"
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                        isLight ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-white/[0.04] border-white/10 text-white'
                      }`}
                    />
                  ) : isPratheesh ? (
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                      }`}
                    >
                      <option value="Interior">Interior</option>
                      <option value="Exterior">Exterior</option>
                    </select>
                  ) : (
                    <div>
                      <select
                        value={['Signage', 'Interior', 'Exterior'].includes(formData.category) ? formData.category : 'Custom'}
                        onChange={(e) => {
                          if (e.target.value === 'Custom') {
                            setFormData({ ...formData, category: 'Custom', custom_category: '' });
                          } else {
                            setFormData({ ...formData, category: e.target.value, custom_category: '' });
                          }
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                          isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                        }`}
                      >
                        <option value="Signage">Signage</option>
                        <option value="Interior">Interior</option>
                        <option value="Exterior">Exterior</option>
                        <option value="Custom">Custom Department...</option>
                      </select>
                      {(formData.category === 'Custom' || (!['Signage', 'Interior', 'Exterior'].includes(formData.category))) && (
                        <input
                          type="text"
                          placeholder="Specify custom department (e.g. Fabrication, Civil)..."
                          value={formData.custom_category === 'Custom' ? '' : (formData.custom_category || '')}
                          onChange={(e) => setFormData({ ...formData, custom_category: e.target.value })}
                          className={`w-full mt-2 px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                            isLight ? 'bg-white border-amber-400 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-amber-500/50 text-white focus:border-amber-400'
                          }`}
                          autoFocus
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Client Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter client or firm name"
                    value={formData.client_name}
                    onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Client Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98471 22334"
                    value={formData.client_phone}
                    onChange={(e) => setFormData({ ...formData, client_phone: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              {/* Complaint Details */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Complaint Details *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the complaint, defect, issue location, or client feedback in detail..."
                  value={formData.complaint_details === 'Enter complaint details...' ? '' : (formData.complaint_details || '')}
                  onChange={(e) => setFormData({ ...formData, complaint_details: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none resize-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                  }`}
                />
              </div>

              {/* Delayed Date & Rectified Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Delayed Date <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={formData.delayed_date}
                    onChange={(e) => setFormData({ ...formData, delayed_date: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                    Rectified Date <span className="text-[10px] font-normal text-slate-400">(Optional - if resolved)</span>
                  </label>
                  <input
                    type="date"
                    value={formData.rectified_date}
                    onChange={(e) => setFormData({ ...formData, rectified_date: e.target.value, status: e.target.value ? 'rectified' : 'pending' })}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              {/* Billing / Warranty Section */}
              <div className={`p-4 rounded-2xl border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
              }`}>
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-500 mb-2 flex items-center space-x-1">
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Billed / Warranty Classification</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Billing / Warranty Type
                    </label>
                    <select
                      value={STANDARD_BILLING_TYPES.includes(formData.billing_warranty_type) ? formData.billing_warranty_type : 'Custom'}
                      onChange={(e) => setFormData({ ...formData, billing_warranty_type: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                      }`}
                    >
                      <option value="Under Assessment">Under Assessment</option>
                      <option value="Free Under Warranty">Free Under Warranty</option>
                      <option value="Billed / Chargeable">Billed / Chargeable</option>
                      <option value="Out of Warranty">Out of Warranty</option>
                      <option value="Custom">Custom</option>
                    </select>
                    {formData.billing_warranty_type === 'Custom' && (
                      <input
                        type="text"
                        placeholder="Enter custom type..."
                        value={formData.custom_billing_type}
                        onChange={(e) => setFormData({ ...formData, custom_billing_type: e.target.value })}
                        className={`w-full mt-2 px-2.5 py-1.5 rounded-xl text-xs font-medium border outline-none transition ${
                          isLight ? 'bg-white border-amber-400 focus:border-amber-500 text-slate-900 shadow-sm' : 'bg-[#1c2128] border-amber-500/50 focus:border-amber-400 text-white'
                        }`}
                        autoFocus
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Bill Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formData.bill_amount}
                      onChange={(e) => setFormData({ ...formData, bill_amount: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-medium border outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Bill / Invoice Ref #
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. INV-2026-99"
                      value={formData.bill_reference}
                      onChange={(e) => setFormData({ ...formData, bill_reference: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-medium border outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="mt-2.5">
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Warranty Terms / Validity Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Valid till Oct 2027 under standard manufacturing warranty"
                    value={formData.warranty_details}
                    onChange={(e) => setFormData({ ...formData, warranty_details: e.target.value })}
                    className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-medium border outline-none ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              {/* Assigned Lead / Technician */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Lead / Technician
                </label>
                <select
                  value={['Shinod N T', 'Pratheesh K S', 'Anish Kumar', 'Neethu Vijayan', 'Sreelakshmi R'].includes(formData.assigned_to_name) ? formData.assigned_to_name : (formData.assigned_to_name ? 'Other' : '')}
                  onChange={(e) => {
                    if (e.target.value === 'Other') {
                      setFormData({ ...formData, assigned_to_name: 'Other', custom_assigned_name: '' });
                    } else {
                      setFormData({ ...formData, assigned_to_name: e.target.value, custom_assigned_name: '' });
                    }
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                  }`}
                >
                  <option value="">Select Assigned Lead / Manager</option>
                  <option value="Shinod N T">Shinod N T (Project Head - Signage)</option>
                  <option value="Pratheesh K S">Pratheesh K S (Project Head - Interior &amp; Exterior)</option>
                  <option value="Anish Kumar">Anish Kumar (General Manager)</option>
                  <option value="Neethu Vijayan">Neethu Vijayan (Front Office Manager)</option>
                  <option value="Sreelakshmi R">Sreelakshmi R (Front Office Manager)</option>
                  <option value="Other">Other / Custom Technician...</option>
                </select>
                {(formData.assigned_to_name === 'Other' || (!['', 'Shinod N T', 'Pratheesh K S', 'Anish Kumar', 'Neethu Vijayan', 'Sreelakshmi R'].includes(formData.assigned_to_name))) && (
                  <input
                    type="text"
                    placeholder="Type technician or lead name..."
                    value={formData.custom_assigned_name || (['Shinod N T', 'Pratheesh K S', 'Anish Kumar', 'Neethu Vijayan', 'Sreelakshmi R', 'Other'].includes(formData.assigned_to_name) ? '' : formData.assigned_to_name)}
                    onChange={(e) => setFormData({ ...formData, custom_assigned_name: e.target.value })}
                    className={`w-full mt-2 px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-amber-400 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-amber-500/50 text-white focus:border-amber-400'
                    }`}
                    autoFocus
                  />
                )}
              </div>

              {/* Resolution Notes (Optional) */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Resolution / Rectification Notes <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Technician dispatched, power supply replaced, checked and approved by client."
                  value={formData.resolution_notes}
                  onChange={(e) => setFormData({ ...formData, resolution_notes: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                  }`}
                />
              </div>

              </div>

              {/* Action Buttons (Sticky Footer) */}
              <div className="flex items-center justify-end space-x-2.5 px-6 py-3.5 border-t border-slate-200 dark:border-white/10 shrink-0 bg-slate-50/70 dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer"
                >
                  {editingComplaint ? 'Update Complaint' : 'Register Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: QUICK RECTIFY MODAL                                             */}
      {/* ========================================================================= */}
      {isRectifyModalOpen && rectifyingComplaint && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={handleBackdropMouseDown}
          onMouseUp={(e) => handleBackdropMouseUp(e, () => setIsRectifyModalOpen(false))}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl p-6 border shadow-2xl animate-in zoom-in-95 duration-150 overflow-y-auto my-auto ${
              isLight ? 'bg-white border-slate-300 text-slate-900 shadow-[0_25px_60px_rgba(0,0,0,0.25)]' : 'bg-[#161b22] border-white/10 text-white shadow-[0_25px_60px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-2 rounded-2xl bg-emerald-500/20 text-emerald-500">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black">Mark Complaint #{rectifyingComplaint.sl_no} Rectified</h3>
                <p className="text-[11px] text-slate-400">{rectifyingComplaint.client_name} • {rectifyingComplaint.category}</p>
              </div>
            </div>

            <form onSubmit={handleQuickRectify} className="space-y-3 mt-4">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Rectified Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.rectified_date}
                  onChange={(e) => setFormData({ ...formData, rectified_date: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border outline-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-emerald-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-emerald-500'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Resolution Notes / Work Done *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Detail the rectification carried out, parts replaced, technician sign-off, etc."
                  value={formData.resolution_notes}
                  onChange={(e) => setFormData({ ...formData, resolution_notes: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none resize-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-emerald-500'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsRectifyModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs shadow-lg shadow-emerald-500/20"
                >
                  Confirm Rectified
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: QUICK BILLING / WARRANTY UPDATE                                  */}
      {/* ========================================================================= */}
      {isBillingModalOpen && billingComplaint && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={handleBackdropMouseDown}
          onMouseUp={(e) => handleBackdropMouseUp(e, () => setIsBillingModalOpen(false))}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl p-6 border shadow-2xl animate-in zoom-in-95 duration-150 overflow-y-auto my-auto ${
              isLight ? 'bg-white border-slate-300 text-slate-900 shadow-[0_25px_60px_rgba(0,0,0,0.25)]' : 'bg-[#161b22] border-white/10 text-white shadow-[0_25px_60px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-2 rounded-2xl bg-amber-500/20 text-amber-500">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black">Update Billing &amp; Warranty</h3>
                <p className="text-[11px] text-slate-400">Complaint #{billingComplaint.sl_no} • {billingComplaint.client_name}</p>
              </div>
            </div>

            <form onSubmit={handleQuickBillingUpdate} className="space-y-3 mt-4">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Billing / Warranty Type
                </label>
                <select
                  value={STANDARD_BILLING_TYPES.includes(formData.billing_warranty_type) ? formData.billing_warranty_type : 'Custom'}
                  onChange={(e) => setFormData({ ...formData, billing_warranty_type: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                  }`}
                >
                  <option value="Under Assessment">Under Assessment</option>
                  <option value="Free Under Warranty">Free Under Warranty</option>
                  <option value="Billed / Chargeable">Billed / Chargeable</option>
                  <option value="Out of Warranty">Out of Warranty</option>
                  <option value="Custom">Custom</option>
                </select>
                {formData.billing_warranty_type === 'Custom' && (
                  <input
                    type="text"
                    placeholder="Enter custom billing / warranty type..."
                    value={formData.custom_billing_type}
                    onChange={(e) => setFormData({ ...formData, custom_billing_type: e.target.value })}
                    className={`w-full mt-2 px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                      isLight ? 'bg-white border-amber-400 focus:border-amber-500 text-slate-900 shadow-sm' : 'bg-[#1c2128] border-amber-500/50 focus:border-amber-400 text-white'
                    }`}
                    autoFocus
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Bill Amount (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  value={formData.bill_amount}
                  onChange={(e) => setFormData({ ...formData, bill_amount: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white focus:border-amber-500'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Invoice / Bill Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. INV-2026-88"
                  value={formData.bill_reference}
                  onChange={(e) => setFormData({ ...formData, bill_reference: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Warranty Details / Remarks
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1 year coverage on parts"
                  value={formData.warranty_details}
                  onChange={(e) => setFormData({ ...formData, warranty_details: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border outline-none transition ${
                    isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 shadow-sm' : 'bg-[#1c2128] border-white/10 text-white placeholder:text-slate-500 focus:border-amber-500'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsBillingModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs shadow-lg shadow-amber-500/20"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: CONNECT EXISTING ERP TASK                                       */}
      {/* ========================================================================= */}
      {isConnectTaskModalOpen && connectingComplaint && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={handleBackdropMouseDown}
          onMouseUp={(e) => handleBackdropMouseUp(e, () => setIsConnectTaskModalOpen(false))}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl p-5 sm:p-6 border shadow-2xl animate-in zoom-in-95 duration-150 overflow-hidden my-auto ${
              isLight ? 'bg-white border-slate-300 text-slate-900 shadow-[0_25px_60px_rgba(0,0,0,0.25)]' : 'bg-[#161b22] border-white/10 text-white shadow-[0_25px_60px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-white/10 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-500 shrink-0">
                  <LinkIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black leading-tight text-slate-900 dark:text-white">Connect ERP Task</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">For Complaint #{connectingComplaint.sl_no} ({connectingComplaint.client_name})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConnectTaskModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="shrink-0 mb-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search existing tasks by client or title..."
                  value={taskSearchQuery}
                  onChange={(e) => {
                    setTaskSearchQuery(e.target.value);
                    searchTasks(e.target.value);
                  }}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs font-semibold border outline-none transition ${
                    isLight 
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white' 
                      : 'bg-white/[0.04] border-white/10 text-white focus:border-amber-500 focus:bg-[#0d1117]'
                  }`}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 space-y-2 pr-1.5">
              {searchingTasks ? (
                <div className="py-8 text-center text-xs text-slate-400">Searching ERP tasks...</div>
              ) : availableTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No matching tasks found</div>
              ) : (
                availableTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => handleConnectTask(t)}
                    className={`p-3 rounded-2xl border cursor-pointer transition flex items-center justify-between gap-3 ${
                      isLight
                        ? 'bg-slate-50/80 border-slate-200 hover:border-amber-500 hover:bg-amber-50/60 shadow-xs'
                        : 'bg-white/[0.03] border-white/10 hover:border-amber-500/50 hover:bg-amber-500/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className={`text-xs font-black flex items-center space-x-1.5 ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}>
                        <span className="text-amber-500 font-extrabold shrink-0">#{t.id}</span>
                        <span className="truncate">{t.title}</span>
                      </div>
                      <div className={`text-[11px] mt-1 font-medium flex items-center space-x-2 ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        <span>Date: <strong className="font-semibold">{t.task_date || 'N/A'}</strong></span>
                        <span>•</span>
                        <span className="truncate">Assigned: <strong className="font-semibold">{t.assigned_to || 'N/A'}</strong></span>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0 border ${
                      t.status === 'completed'
                        ? (isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30')
                        : (isLight ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-amber-500/20 text-amber-400 border-amber-500/30')
                    }`}>
                      {t.status}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10 mt-3 text-xs shrink-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any task to link it with Complaint #{connectingComplaint.sl_no}
              </span>
              <button
                type="button"
                onClick={() => setIsConnectTaskModalOpen(false)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer text-xs ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                    : 'bg-white/[0.06] hover:bg-white/15 border-white/10 text-white'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                                 */}
      {/* ========================================================================= */}
      {complaintToDelete && (
        <ConfirmModal
          isOpen={Boolean(complaintToDelete)}
          title="Delete Complaint Entry?"
          message={`Are you sure you want to delete Complaint #${complaintToDelete.sl_no} for "${complaintToDelete.client_name || 'Client'}"? This record will be permanently deleted from the register.`}
          subMessage="Tip: You can quickly undo this action using Ctrl+Z if deleted by accident."
          confirmText="Yes, Delete Complaint"
          cancelText="Cancel"
          isDanger={true}
          theme={theme}
          onConfirm={handleConfirmDelete}
          onClose={() => setComplaintToDelete(null)}
        />
      )}
    </div>
  );
}

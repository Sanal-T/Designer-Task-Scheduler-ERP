import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { io } from 'socket.io-client';
import ConfirmModal from './ConfirmModal';
import workflowOptions from '../workflowStatuses.json';
import DropdownListEditorModal from './DropdownListEditorModal';
import GoogleSheetDropdownCell from './GoogleSheetDropdownCell';
import ColumnFilterPopover from './ColumnFilterPopover';
import { useEscapeKey } from '../utils/escapeStack';
import { formatDateDDMMYYYY, formatDurationExact, getEffectiveRunningDelta } from '../utils/timeUtils';
import {
  Inbox,
  Filter,
  Plus,
  Search,
  Calendar,
  Building2,
  FileSpreadsheet,
  Phone,
  MessageCircle,
  ExternalLink,
  Maximize2,
  Trash2,
  Edit3,
  RefreshCw,
  Check,
  X,
  Download,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
  Briefcase,
  DollarSign,
  Send,
  MapPin,
  Clock,
  ArrowRight,
  UserCheck,
  Wrench,
  CheckCircle2,
  AlertCircle,
  Truck,
  RotateCcw,
  SlidersHorizontal,
  Printer,
  FileText,
  ArrowUp,
  ArrowDown
} from 'lucide-react';

const STATUS_CONFIG = Object.fromEntries(workflowOptions.map(option => [option.value, option]));
const workflowHistory = value => {
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value || '[]'); } catch { return []; }
};
const isDroppedStatus = status => ['dropped', 'drop works', 'quote - dropped'].includes(String(status || '').trim().toLowerCase());
const getEnquiryTaskSeconds = (item, nowMs = Date.now()) => {
  if (!item?.linked_task_id) return 0;
  const base = Number(item.task_total_active_seconds || 0);
  if (item.task_timer_status === 'running' && item.task_active_started_at) {
    return base + getEffectiveRunningDelta(item.task_active_started_at, nowMs);
  }
  return base;
};
const mergeEnquiryRow = (existing, incoming) => {
  if (!existing || !incoming) return incoming;
  if ('task_total_active_seconds' in incoming) return incoming;
  if (Number(existing.linked_task_id || 0) !== Number(incoming.linked_task_id || 0)) return incoming;
  return {
    ...incoming,
    task_status: existing.task_status,
    task_timer_status: existing.task_timer_status,
    task_total_active_seconds: existing.task_total_active_seconds,
    task_first_started_at: existing.task_first_started_at,
    task_completed_at: existing.task_completed_at,
    task_active_started_at: existing.task_active_started_at
  };
};
const feedbackEligible = status => ['completed', 'feedback - pending', 'feedback - completed'].includes(String(status || '').trim().toLowerCase());
const workflowGroups = {
  "pending_details": [
    "Enquiry",
    "Proposal",
    "Reccee",
    "Details Pending"
  ],
  "in_design": [
    "Design - In Progress",
    "Design - Approval Pending",
    "Design Pending",
    "Designing"
  ],
  "pending_quote": [
    "Estimation - Pending",
    "Estimation - Completed",
    "Quotation - Pending",
    "Quotation - Completed",
    "Quotation - Send",
    "Quote - Approval Pending",
    "Quote Pending",
    "Quote Approval Pending"
  ],
  "on_hold": [
    "Quote - Hold",
    "Production - Hold",
    "Billing - Hold",
    "Hold"
  ],
  "work_confirmed": [
    "Quote - Confirmed",
    "Work Confirmed",
    "Under Production",
    "Under Installation",
    "Completed",
    "Production - Details Sent to Production",
    "Production - Work in Progress",
    "Production - Hold",
    "Production - Completed",
    "Installation - Pending",
    "Installation - Progress",
    "Installation - Completed",
    "Billing - Completed",
    "Billing - Send to Client",
    "Billing - Hold",
    "Payment - Advance Received",
    "Payment - Full Amount Received",
    "Payment - Closed",
    "Feedback - Pending",
    "Feedback - Completed"
  ],
  "completed": [
    "Feedback - Completed",
    "Completed"
  ]
};
const matchesWorkflowGroup = (status, group) => workflowGroups[group]?.includes(String(status || '').trim());

const STANDARD_REFERENCES = [
  'Manoj PM',
  'James (Jimmy)',
  'Marketing',
  'Direct Enquiry',
  'Interext - Existing Client',
  'Social Media (Instagram/WhatsApp)',
  'Walk-in Client',
  'Sibi',
  'Leads'
];

const SORTABLE_FIELDS = [
  { key: 'sl_no', label: 'SL #' },
  { key: 'start_date', label: 'Start Date' },
  { key: 'department', label: 'Division' },
  { key: 'project_name', label: 'Project Name' },
  { key: 'client_name', label: 'Client Name' },
  { key: 'priority', label: 'Priority' },
  { key: 'reference', label: 'Lead Reference' },
  { key: 'designer_name', label: 'Assigned Designer' },
  { key: 'task_time', label: 'Task Time' },
  { key: 'design_approval', label: 'Design Approval' },
  { key: 'quotation', label: 'Quotation' },
  { key: 'status', label: 'Workflow Status' },
  { key: 'job_card_no', label: 'Job Card (JC)' },
  { key: 'remarks', label: 'Remarks' }
];

export default function EnquiryRegister({ currentUser, theme = 'dark' }) {
  const isLight = theme === 'light';
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedEnquiryId = searchParams.get('enquiry');
  const handledEnquiryLink = useRef(null);

  // Role resolution
  const userId = currentUser?.id;
  const userRole = (currentUser?.role || '').toLowerCase();
  const userName = currentUser?.name || '';
  const numId = Number(userId || 0);

  const isShinod = numId === 33 || userName.toLowerCase().includes('shinod');
  const isPratheesh = numId === 21 || userName.toLowerCase().includes('pratheesh');
  const isDirector = userRole === 'director' || numId === 19 || userName.toLowerCase().includes('manoj');
  const isDeveloper = userRole === 'developer';

  // Division tabs
  const divisionTabs = useMemo(() => {
    if (isShinod) {
      return [{ id: 'Signage', label: 'Signage Division' }];
    }
    if (isPratheesh) {
      return [
        { id: 'all', label: 'All (Interior & Exterior)' },
        { id: 'Interior', label: 'Interior Division' },
        { id: 'Exterior', label: 'Exterior Division' }
      ];
    }
    return [
      { id: 'all', label: 'All Divisions' },
      { id: 'Signage', label: 'Signage Division' },
      { id: 'Interior', label: 'Interior Division' },
      { id: 'Exterior', label: 'Exterior Division' }
    ];
  }, [isShinod, isPratheesh]);

  // State
  const [enquiries, setEnquiries] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDivision, setSelectedDivision] = useState(isShinod ? 'Signage' : (isPratheesh && !linkedEnquiryId ? 'Interior' : 'all'));
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Customizable Dropdown Lists State (Seed-backed with live sync)
  const [dropdownOptions, setDropdownOptions] = useState({
    department: [],
    priority: [],
    reference: [],
    status: []
  });
  const [editorCategory, setEditorCategory] = useState(null);

  // Responsive Device View Mode: 'table' (Spreadsheet) or 'cards' (Touch-friendly Mobile/Tablet Cards)
  const [viewMode, setViewMode] = useState('table');
  const [activeKpiFilter, setActiveKpiFilter] = useState('all');

  // Excel & Google Sheets Column-level Filters & Sort state
  const [columnFilters, setColumnFilters] = useState({}); // { [colKey]: Set<string> | null }
  const [columnSort, setColumnSort] = useState(null); // { column: string, direction: 'asc' | 'desc' } | null
  const [openFilterCol, setOpenFilterCol] = useState(null); // { key, title, rect, dataType }

  // Horizontal Table Scroll Helper
  const tableScrollRef = useRef(null);

  const scrollTableBy = useCallback((pixels) => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollBy({ left: pixels, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('cards');
    }
  }, []);

  // Delete Confirm Modal State (In-System Modal instead of browser window.confirm!)
  const [enquiryToDelete, setEnquiryToDelete] = useState(null);

  // In-System Toast Notification State (No Browser alert()!)
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Instant Custom Floating Tooltip State (Shows what icons do on mouse hover)
  const [activeTooltip, setActiveTooltip] = useState(null);

  const handleShowTooltip = useCallback((e, config) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isTopOverflow = rect.top < 85;
    setActiveTooltip({
      ...config,
      x: rect.left + rect.width / 2,
      y: isTopOverflow ? rect.bottom + 8 : rect.top - 8,
      isTopOverflow
    });
  }, []);

  const handleHideTooltip = useCallback(() => {
    setActiveTooltip(null);
  }, []);

  // Clear tooltip when scrolling or switching tabs
  useEffect(() => {
    const handleScroll = () => setActiveTooltip(null);
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  // Modals state
  const [previewId, setPreviewId] = useState(null);
  const preview = previewId == null ? null : enquiries.find(item => item.id === previewId);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [activeEnquiry, setActiveEnquiry] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Workflow Action Modals
  const [assignTaskModalItem, setAssignTaskModalItem] = useState(null);
  const [quoteModalItem, setQuoteModalItem] = useState(null);
  const [jobCardModalItem, setJobCardModalItem] = useState(null);
  const [siteVisitModalItem, setSiteVisitModalItem] = useState(null);
  const [whatsAppDraft, setWhatsAppDraft] = useState(null);
  function openFeedback(enquiry) {
    setPreviewId(null);
    setWhatsAppDraft({ enquiry, feedback: true });
  }

  // Users roster for assignment dropdowns
  const [availableUsers, setAvailableUsers] = useState([]);

  // Fetch Users for Designer / Supervisor dropdowns
  useEffect(() => {
    fetch('/api/users')
      .then(r => r.json())
      .then(data => {
        const list = Array.isArray(data) ? data : (data?.users || []);
        setAvailableUsers(list);
      })
      .catch(err => console.warn('Could not fetch user roster:', err));
  }, []);

  // Filtered designers
  const availableDesigners = useMemo(() => {
    return availableUsers.filter(u => {
      const role = (u.role || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      return role === 'designer' || spec.includes('designer') || dept.includes('design') || ['Shahana', 'Akhil', 'Sona', 'Gokul', 'George', 'Deepthy', 'Niranjan', 'Sineesh'].some(n => u.name.includes(n));
    });
  }, [availableUsers]);

  // Filtered site supervisors
  const availableSupervisors = useMemo(() => {
    return availableUsers.filter(u => {
      const spec = (u.specialization || '').toLowerCase();
      const role = (u.role || '').toLowerCase();
      return spec.includes('supervisor') || spec.includes('site') || spec.includes('engineer') || role === 'management' || ['Prasath', 'Siju', 'Vijesh', 'Pratheesh', 'Shinodh'].some(n => u.name.includes(n));
    });
  }, [availableUsers]);

  // Load Enquiries & Stats
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedDivision !== 'all') params.append('department', selectedDivision);
      if (selectedStatus !== 'All') params.append('status', selectedStatus);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (fromDate) params.append('from_date', fromDate);
      if (toDate) params.append('to_date', toDate);

      const headers = {
        'x-user-id': String(userId || ''),
        'x-user-role': String(userRole || ''),
        'x-user-name': String(userName || '')
      };

      const [enqRes, statsRes, dropRes] = await Promise.all([
        fetch(`/api/enquiries?${params.toString()}`, { headers }),
        fetch('/api/enquiries/stats', { headers }),
        fetch('/api/enquiries/dropdown-options')
      ]);

      if (enqRes.ok) {
        const enqData = await enqRes.json();
        setEnquiries(enqData.enquiries || []);
      }
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
      if (dropRes.ok) {
        const dropData = await dropRes.json();
        if (dropData.options) {
          setDropdownOptions(dropData.options);
        }
      }
    } catch (e) {
      console.error('Error loading enquiries:', e);
    } finally {
      setLoading(false);
    }
  }, [selectedDivision, selectedStatus, searchQuery, fromDate, toDate, userId, userRole, userName]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!linkedEnquiryId) {
      handledEnquiryLink.current = null;
      return;
    }
    if (loading || handledEnquiryLink.current === linkedEnquiryId) return;
    handledEnquiryLink.current = linkedEnquiryId;
    const enquiry = enquiries.find((row) => String(row.id) === linkedEnquiryId);
    if (enquiry) {
      setActiveEnquiry(enquiry);
      setIsDetailModalOpen(true);
    } else {
      showToast('This enquiry is unavailable in your register.', 'info');
    }
    // Consume the link once so refreshing returns to the register.
    const remaining = new URLSearchParams(searchParams);
    remaining.delete('enquiry');
    setSearchParams(remaining, { replace: true });
  }, [enquiries, linkedEnquiryId, loading, searchParams, setSearchParams, showToast]);

  const hasRunningTask = useMemo(
    () => enquiries.some(e => e.linked_task_id && e.task_timer_status === 'running' && e.task_active_started_at),
    [enquiries]
  );

  useEffect(() => {
    if (!hasRunningTask) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasRunningTask]);

  // Socket.io Real-Time Listeners
  useEffect(() => {
    const socket = io();
    socket.on('enquiry_created', (newRow) => {
      setEnquiries(prev => [newRow, ...prev]);
      loadData();
    });
    socket.on('enquiry_updated', (updatedRow) => {
      setEnquiries(prev => prev.map(item => item.id === updatedRow.id ? mergeEnquiryRow(item, updatedRow) : item));
      if (activeEnquiry && activeEnquiry.id === updatedRow.id) {
        setActiveEnquiry(prev => mergeEnquiryRow(prev, updatedRow));
      }
    });
    socket.on('task_updated', (updatedTask) => {
      if (!updatedTask || !updatedTask.id) return;
      const openLog = Array.isArray(updatedTask.time_logs)
        ? [...updatedTask.time_logs].reverse().find(l => l && !l.end_time)
        : null;
      const taskPatch = {
        task_status: updatedTask.status,
        task_timer_status: updatedTask.timer_status,
        task_total_active_seconds: Number(updatedTask.total_active_seconds || 0),
        task_first_started_at: updatedTask.first_started_at || null,
        task_completed_at: updatedTask.completed_at || null,
        task_active_started_at: updatedTask.timer_status === 'running' ? (openLog?.start_time || null) : null
      };
      setEnquiries(prev => prev.map(item =>
        Number(item.linked_task_id) === Number(updatedTask.id)
          ? { ...item, ...taskPatch }
          : item
      ));
      setActiveEnquiry(prev =>
        prev && Number(prev.linked_task_id) === Number(updatedTask.id)
          ? { ...prev, ...taskPatch }
          : prev
      );
    });
    socket.on('enquiry_deleted', ({ id }) => {
      setEnquiries(prev => prev.filter(item => item.id !== id));
      loadData();
    });
    socket.on('enquiry_dropdowns_updated', () => {
      fetch('/api/enquiries/dropdown-options')
        .then(r => r.json())
        .then(d => {
          if (d.options) setDropdownOptions(d.options);
        })
        .catch(console.error);
    });

    return () => {
      socket.disconnect();
    };
  }, [activeEnquiry, loadData]);

  // Fast cell updates
  const saveUpdate = async (id, payload) => {
    // Optimistic UI update
    if (!isDroppedStatus(payload.status)) {
      setEnquiries(prev => prev.map(item => item.id === id ? { ...item, ...payload } : item));
    }

    try {
      const res = await fetch(`/api/enquiries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const updatedRow = await res.json();
        if (isDroppedStatus(payload.status) && updatedRow?.drop_reason !== payload.drop_reason) {
          loadData();
          return false;
        }
        if (updatedRow && updatedRow.id) {
          setEnquiries(prev => prev.map(item => item.id === id ? mergeEnquiryRow(item, updatedRow) : item));
        }
        showToast('Enquiry updated successfully', 'success');
        return true;
      } else {
        loadData();
        showToast('Failed to update enquiry on server', 'error');
      }
    } catch (e) {
      console.error('Cell update failed:', e);
      loadData();
      showToast('Network error while updating cell', 'error');
    }
    return false;
  };

  const handleCellUpdate = (id, field, value) => saveUpdate(id, { [field]: value });
  const { changeStatus, dropDialog } = useWorkflowStatus(isLight, (item, changes) => saveUpdate(item.id, changes));

  // Fast 1-click Excel Mode: Insert New Row directly in spreadsheet (No popup modal needed!)
  const handleQuickAddRow = async () => {
    try {
      const activeDept = selectedDivision !== 'all' ? selectedDivision : (isShinod ? 'Signage' : (isPratheesh ? 'Interior' : 'Signage'));
      const todayStr = new Date().toISOString().split('T')[0];
      const newPayload = {
        department: activeDept,
        priority: 'Normal',
        project_name: 'New Project',
        client_name: 'New Client',
        client_phone: '',
        site_location: '',
        reference: 'Direct Enquiry',
        designer_id: null,
        designer_name: null,
        start_date: todayStr,
        status: 'Enquiry',
        remarks: '',
        created_by_id: currentUser?.id,
        created_by_name: currentUser?.name || 'Front Office'
      };

      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPayload)
      });

      if (res.ok) {
        const created = await res.json();
        setEnquiries(prev => [created, ...prev]);
        showToast(`✓ Row #${created.sl_no} inserted. Click any cell to edit directly like Excel.`, 'success');
        loadData();
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to insert row', 'error');
      }
    } catch (e) {
      console.error('Error inserting row:', e);
      showToast('Network error inserting row', 'error');
    }
  };

  // Trigger in-system ConfirmModal for deletion
  const handleDeleteEnquiryClick = (item) => {
    setEnquiryToDelete(item);
  };

  // Perform confirmed deletion
  const handleConfirmDelete = async () => {
    if (!enquiryToDelete) return;
    const target = enquiryToDelete;
    setEnquiryToDelete(null);

    try {
      const res = await fetch(`/api/enquiries/${target.id}`, { method: 'DELETE' });
      if (res.ok) {
        setEnquiries(prev => prev.filter(item => item.id !== target.id));
        showToast(`Enquiry #${target.sl_no} for "${target.client_name}" deleted from register`, 'info');
      } else {
        showToast('Failed to delete enquiry from server', 'error');
      }
    } catch (e) {
      console.error('Failed to delete enquiry:', e);
      showToast('Network error deleting enquiry', 'error');
    }
  };

  // Value resolver for any column key
  const getRowValueForColumn = useCallback((item, colKey) => {
    switch (colKey) {
      case 'sl_no': return String(item.sl_no || '');
      case 'start_date': return String(item.start_date || '');
      case 'department': return String(item.department || '(Blank)');
      case 'project_name': return String(item.project_name || '(Blank)');
      case 'client_name': return String(item.client_name || '(Blank)');
      case 'priority': return String(item.priority || 'Normal');
      case 'reference': return String(item.reference || '(Blank)');
      case 'designer_name': return item.designer_name || (item.designer_id ? `Designer #${item.designer_id}` : '(Unassigned)');
      case 'task_time': return item.linked_task_id ? formatDurationExact(getEnquiryTaskSeconds(item)) : 'No Task';
      case 'design_approval': return item.design_approved_date ? String(item.design_approved_date) : 'Pending';
      case 'quotation': return item.quotation_number ? String(item.quotation_number) : (item.quotation_amount ? `₹${item.quotation_amount}` : 'Quote Pending');
      case 'status': return String(item.status || '(Blank)');
      case 'job_card_no': return String(item.job_card_no || 'JC Pending');
      case 'remarks': return String(item.remarks || '(No Remarks)');
      default: return String(item[colKey] || '');
    }
  }, []);

  // Compute unique values and row counts for any column (Google Sheets style)
  const getUniqueValuesForColumn = useCallback((colKey) => {
    const counts = new Map();
    enquiries.forEach(row => {
      const val = getRowValueForColumn(row, colKey);
      counts.set(val, (counts.get(val) || 0) + 1);
    });

    const optionsForCol = dropdownOptions[colKey] || [];
    const colorMap = new Map();
    optionsForCol.forEach(opt => {
      colorMap.set(opt.value.toLowerCase().trim(), { bg_color: opt.bg_color, color: opt.color });
    });

    const list = Array.from(counts.entries()).map(([value, count]) => {
      const colors = colorMap.get(value.toLowerCase().trim());
      return {
        value,
        label: value,
        count,
        bg_color: colors?.bg_color,
        color: colors?.color
      };
    });

    list.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    return list;
  }, [enquiries, dropdownOptions, getRowValueForColumn]);

  const activeColumnFilterCount = useMemo(() => {
    return Object.values(columnFilters).filter(v => v instanceof Set).length;
  }, [columnFilters]);

  const handleClearAllColumnFilters = useCallback(() => {
    setColumnFilters({});
    setColumnSort(null);
    showToast('Cleared all column filters & sorting', 'info');
  }, []);

  const handleOpenColumnFilter = useCallback((e, colKey, title, dataType = 'text') => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenFilterCol({
      key: colKey,
      title,
      rect,
      dataType
    });
  }, []);

  // Filtered & Sorted enquiries (Supporting KPI filter, Column filters, and Multi-column sorting)
  const displayedEnquiries = useMemo(() => {
    let list = enquiries;

    // 1. KPI Card filter
    if (activeKpiFilter && activeKpiFilter !== 'all') {
      const stMap = {
        pending_details: (st) => matchesWorkflowGroup(st, 'pending_details'),
        in_design: (st) => matchesWorkflowGroup(st, 'in_design'),
        pending_quote: (st) => matchesWorkflowGroup(st, 'pending_quote'),
        on_hold: (st) => matchesWorkflowGroup(st, 'on_hold'),
        work_confirmed: (st) => matchesWorkflowGroup(st, 'work_confirmed')
      };
      const fn = stMap[activeKpiFilter];
      if (fn) {
        list = list.filter(item => fn((item.status || '').trim()));
      }
    }

    // 2. Active Column Filters (Google Sheet / Excel style)
    const activeFiltersList = Object.entries(columnFilters).filter(([_, set]) => set instanceof Set);
    if (activeFiltersList.length > 0) {
      list = list.filter(item => {
        return activeFiltersList.every(([colKey, allowedSet]) => {
          const val = getRowValueForColumn(item, colKey);
          return allowedSet.has(val);
        });
      });
    }

    // 3. Column Sorting (A to Z / Z to A / 1 to 9 / 9 to 1 / Date)
    if (columnSort && columnSort.column && columnSort.direction) {
      const { column, direction } = columnSort;
      const factor = direction === 'asc' ? 1 : -1;

      list = [...list].sort((a, b) => {
        if (column === 'sl_no') {
          return (Number(a.sl_no || 0) - Number(b.sl_no || 0)) * factor;
        }
        if (column === 'start_date') {
          const dateA = a.start_date || '';
          const dateB = b.start_date || '';
          return dateA.localeCompare(dateB) * factor;
        }
        if (column === 'design_approval') {
          const dateA = a.design_approved_date || '';
          const dateB = b.design_approved_date || '';
          return dateA.localeCompare(dateB) * factor;
        }
        if (column === 'task_time') {
          return (getEnquiryTaskSeconds(a) - getEnquiryTaskSeconds(b)) * factor;
        }
        if (column === 'quotation') {
          const amtA = Number(a.quotation_amount || 0);
          const amtB = Number(b.quotation_amount || 0);
          if (amtA !== amtB) return (amtA - amtB) * factor;
        }
        const valA = getRowValueForColumn(a, column).toLowerCase();
        const valB = getRowValueForColumn(b, column).toLowerCase();
        return valA.localeCompare(valB, undefined, { numeric: true }) * factor;
      });
    }

    return list;
  }, [enquiries, activeKpiFilter, columnFilters, columnSort, getRowValueForColumn]);

  // Executive KPI summary cards config with active filter & 1-click Excel export capability
  const kpiCards = useMemo(() => [
    {
      key: 'all',
      title: 'Total Enquiries',
      count: stats?.total || enquiries.length || 0,
      subtitle: 'Across all divisions',
      icon: Inbox,
      colorScheme: {
        iconBg: 'bg-amber-500/10',
        iconBorder: 'border-amber-500/20',
        iconColor: 'text-amber-600 dark:text-amber-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'Total_Enquiries_Register',
      filterFn: () => true
    },
    {
      key: 'pending_details',
      title: 'Details Pending',
      count: stats?.pending_details || 0,
      subtitle: 'Requires scope qualification',
      icon: AlertCircle,
      colorScheme: {
        iconBg: 'bg-rose-500/10',
        iconBorder: 'border-rose-500/20',
        iconColor: 'text-rose-600 dark:text-rose-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'Details_Pending_Report',
      filterFn: (e) => matchesWorkflowGroup(e.status, 'pending_details')
    },
    {
      key: 'in_design',
      title: 'In Design Detailing',
      count: stats?.in_design || 0,
      subtitle: 'Active in Workstations',
      icon: Sparkles,
      colorScheme: {
        iconBg: 'bg-purple-500/10',
        iconBorder: 'border-purple-500/20',
        iconColor: 'text-purple-600 dark:text-purple-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'In_Design_Detailing_Report',
      filterFn: (e) => matchesWorkflowGroup(e.status, 'in_design')
    },
    {
      key: 'pending_quote',
      title: 'Pending Quotation',
      count: stats?.pending_quote || 0,
      subtitle: 'Estimator review & pricing',
      icon: DollarSign,
      colorScheme: {
        iconBg: 'bg-amber-500/10',
        iconBorder: 'border-amber-500/20',
        iconColor: 'text-amber-600 dark:text-amber-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'Pending_Quotations_Report',
      filterFn: (e) => matchesWorkflowGroup(e.status, 'pending_quote')
    },
    {
      key: 'on_hold',
      title: 'On Hold',
      count: stats?.on_hold || 0,
      subtitle: 'Client postponed or civil pending',
      icon: Clock,
      colorScheme: {
        iconBg: 'bg-slate-500/10',
        iconBorder: 'border-slate-500/20',
        iconColor: 'text-slate-600 dark:text-slate-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'On_Hold_Report',
      filterFn: (e) => matchesWorkflowGroup(e.status, 'on_hold')
    },
    {
      key: 'work_confirmed',
      title: 'Work Confirmed',
      count: stats?.work_confirmed || 0,
      subtitle: 'Job Card active in production',
      icon: CheckCircle2,
      colorScheme: {
        iconBg: 'bg-emerald-500/10',
        iconBorder: 'border-emerald-500/20',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        numberColor: isLight ? 'text-slate-900' : 'text-white'
      },
      exportFilename: 'Work_Confirmed_Production_Report',
      filterFn: (e) => matchesWorkflowGroup(e.status, 'work_confirmed')
    }
  ], [stats, enquiries.length, isLight]);

  // Click handler for KPI cards: toggles filter and resets status filter dropdown if needed
  const handleKpiCardClick = (cardKey) => {
    if (activeKpiFilter === cardKey) {
      setActiveKpiFilter('all');
    } else {
      setActiveKpiFilter(cardKey);
      if (selectedStatus !== 'All') {
        setSelectedStatus('All');
      }
    }
  };

  // 1-Click Excel Export for individual KPI cards
  const handleExportKpiReport = (card) => {
    const targetItems = enquiries.filter(card.filterFn);
    if (!targetItems || targetItems.length === 0) {
      showToast(`No records found for "${card.title}"`, 'info');
      return;
    }
    const exportData = targetItems.map(e => ({
      'SL #': e.sl_no,
      'Department / Division': e.department,
      'Start Date': formatDateDDMMYYYY(e.start_date) || '',
      'Project Name': e.project_name,
      'Client Name': e.client_name,
      'Client Contact': e.client_phone || 'N/A',
      'Site Location': e.site_location || 'N/A',
      'Priority': e.priority || 'Normal',
      'Reference / Source': e.reference || 'Direct Enquiry',
      'Assigned Designer': e.designer_name || 'Unassigned',
      'Task Time': e.linked_task_id ? formatDurationExact(getEnquiryTaskSeconds(e)) : '-',
      'Task Timer Status': e.linked_task_id ? (e.task_timer_status || 'idle') : '-',
      'Design Approved Date': formatDateDDMMYYYY(e.design_approved_date) || 'Pending',
      'Status': e.status,
      'Drop Reason': isDroppedStatus(e.status) ? (e.drop_reason || '') : '',
      'Quotation #': e.quotation_number || 'N/A',
      'Quote Amount (₹)': e.quotation_amount || 0,
      'Job Card #': e.job_card_no || 'N/A',
      'Remarks / Specifications': e.remarks || ''
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, card.title.substring(0, 31));
    const today = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `InterExt_${card.exportFilename}_${today}.xlsx`);
    showToast(`✓ Exported ${targetItems.length} records to ${card.exportFilename}_${today}.xlsx`, 'success');
  };

  // General Export to Excel (Respects current active view)
  const handleExportExcel = () => {
    const dataToExport = displayedEnquiries;
    if (!dataToExport || dataToExport.length === 0) {
      showToast('No enquiries to export', 'info');
      return;
    }
    const exportData = dataToExport.map(e => ({
      'SL #': e.sl_no,
      'Department / Division': e.department,
      'Start Date': formatDateDDMMYYYY(e.start_date) || '',
      'Project Name': e.project_name,
      'Client Name': e.client_name,
      'Client Contact': e.client_phone || 'N/A',
      'Site Location': e.site_location || 'N/A',
      'Priority': e.priority || 'Normal',
      'Reference / Source': e.reference || 'Direct Enquiry',
      'Assigned Designer': e.designer_name || 'Unassigned',
      'Task Time': e.linked_task_id ? formatDurationExact(getEnquiryTaskSeconds(e)) : '-',
      'Task Timer Status': e.linked_task_id ? (e.task_timer_status || 'idle') : '-',
      'Design Approved Date': formatDateDDMMYYYY(e.design_approved_date) || 'Pending',
      'Status': e.status,
      'Drop Reason': isDroppedStatus(e.status) ? (e.drop_reason || '') : '',
      'Quotation #': e.quotation_number || 'N/A',
      'Quote Amount (₹)': e.quotation_amount || 0,
      'Job Card #': e.job_card_no || 'N/A',
      'Remarks / Specifications': e.remarks || ''
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    const activeCard = kpiCards.find(c => c.key === activeKpiFilter);
    const sheetName = activeKpiFilter !== 'all' ? (activeCard?.title || 'Filtered').substring(0, 31) : 'Enquiries';
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const today = new Date().toISOString().split('T')[0];
    const statusSlug = selectedStatus !== 'All'
      ? `_${selectedStatus.replace(/[^a-zA-Z0-9_-]+/g, '-')}`
      : '';
    const prefix = activeKpiFilter !== 'all'
      ? `InterExt_${activeCard?.exportFilename || 'Filtered'}`
      : `InterExt_Enquiries_Register${statusSlug}`;
    XLSX.writeFile(wb, `${prefix}_${today}.xlsx`);
    showToast(`Exported ${exportData.length} enquiries to Excel (.xlsx)`, 'success');
  };

  const getReportFilterMetadata = () => {
    const activeTab = divisionTabs.find(t => t.id === selectedDivision);
    const activeCard = kpiCards.find(c => c.key === activeKpiFilter);
    const statusLabel = selectedStatus !== 'All'
      ? selectedStatus
      : (activeKpiFilter !== 'all' ? (activeCard?.title || 'Filtered') : 'All Statuses');
    const sortFieldLabel = columnSort?.column
      ? (SORTABLE_FIELDS.find(f => f.key === columnSort.column)?.label || columnSort.column)
      : '';

    return {
      divisionLabel: activeTab?.label || (selectedDivision === 'all' ? 'All Divisions' : selectedDivision),
      statusLabel,
      fromDate,
      toDate,
      searchQuery,
      columnFilterCount: activeColumnFilterCount,
      sortLabel: sortFieldLabel ? `${sortFieldLabel} (${columnSort.direction === 'asc' ? 'Asc' : 'Desc'})` : ''
    };
  };

  const handleExportPdf = async () => {
    if (!displayedEnquiries || displayedEnquiries.length === 0) {
      showToast('No filtered enquiries to export as PDF', 'info');
      return;
    }
    setExportingPdf(true);
    try {
      const { exportEnquiriesPdf } = await import('../utils/enquiryReportPdf');
      exportEnquiriesPdf(displayedEnquiries, getReportFilterMetadata());
      showToast(`Exported ${displayedEnquiries.length} filtered enquiries to PDF`, 'success');
    } catch (e) {
      console.error('PDF export error:', e);
      showToast('Failed to generate PDF report', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintReport = async () => {
    if (!displayedEnquiries || displayedEnquiries.length === 0) {
      showToast('No filtered enquiries to print', 'info');
      return;
    }
    try {
      const { printEnquiriesReport } = await import('../utils/enquiryReportPdf');
      printEnquiriesReport(displayedEnquiries, getReportFilterMetadata());
    } catch (e) {
      console.error('Print error:', e);
      showToast('Failed to prepare print preview', 'error');
    }
  };

  return (
    <div className={`flex-1 flex flex-col px-3 sm:px-6 pt-3.5 ${viewMode === 'table' ? 'pb-12' : 'pb-3.5'} space-y-3.5 transition-colors duration-200 relative w-full min-w-0 ${
      isLight ? 'bg-slate-50/70 text-slate-900' : 'bg-[#0d1117] text-[#e6edf3]'
    }`}>

      {/* ============================================================ */}
      {/* IN-SYSTEM TOAST NOTIFICATION BANNER (No native browser alert!) */}
      {/* ============================================================ */}
      {toast && (
        <div className="fixed top-20 right-6 z-[9999] max-w-md animate-fadeIn transition-all">
          <div className={`p-4 rounded-2xl border shadow-2xl flex items-start space-x-3 backdrop-blur-md ${
            toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-200 shadow-rose-950/50'
              : toast.type === 'info'
              ? 'bg-slate-900/95 border-slate-600/40 text-slate-200 shadow-black/50'
              : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200 shadow-emerald-950/50'
          }`}>
            <span className="p-1 rounded-lg shrink-0 mt-0.5">
              {toast.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-rose-400" />
              ) : toast.type === 'info' ? (
                <Inbox className="w-5 h-5 text-slate-400" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              )}
            </span>
            <div className="flex-1 pr-2">
              <div className="text-[10px] font-black uppercase tracking-wider opacity-75">
                {toast.type === 'error' ? 'System Warning' : toast.type === 'info' ? 'Update Notice' : 'Action Success'}
              </div>
              <div className="text-xs font-bold mt-0.5 leading-relaxed">
                {toast.message}
              </div>
            </div>
            <button
              onClick={() => setToast(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TIER 1: EXECUTIVE COMMAND HEADER (Spacious & Luxury Enterprise Banner) */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden shadow-sm shrink-0 ${
        isLight
          ? 'bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border-amber-200/80 shadow-slate-200/50'
          : 'bg-gradient-to-r from-amber-500/10 via-[#161b22] to-[#161b22] border-amber-500/20 shadow-black/40'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Left: Section Badge + Title + Subtitle */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center space-x-2">
              <div className={`p-2 rounded-xl border flex items-center justify-center ${
                isLight 
                  ? 'bg-amber-100 border-amber-200 text-amber-700 shadow-2xs' 
                  : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/30 text-amber-400'
              }`}>
                <Inbox className="w-4 h-4" />
              </div>
              <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-sm ${
                isLight
                  ? 'bg-amber-50/80 border-amber-200/80 text-amber-700 shadow-2xs'
                  : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}>
                <Sparkles className="w-3 h-3 mr-1 text-amber-500" />
                <span>Live ERP Pipeline</span>
              </div>
            </div>

            <h1 className={`text-base sm:text-lg lg:text-xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              Enquiries Register & Workflow Hub
            </h1>
            <p className={`text-[11px] sm:text-xs max-w-2xl lg:max-w-3xl font-normal leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              Central enquiry intake connecting client leads to Design, Quotation, Job Cards, Fleet Sourcing & Quality Resolution.
            </p>
          </div>

          {/* Right: Master Executive Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-auto">
            {/* Export Excel Button */}
            <button
              onClick={handleExportExcel}
              className={`px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer active:scale-95 ${
                isLight 
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs' 
                  : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="Export currently filtered enquiries to Excel"
            >
              <Download className="w-4 h-4 text-emerald-500" />
              <span>Export (.xlsx)</span>
            </button>

            {/* Export PDF Button */}
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className={`px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50 ${
                isLight 
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs' 
                  : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="Export currently filtered & sorted detailed list to PDF"
            >
              <FileText className="w-4 h-4 text-rose-500" />
              <span>{exportingPdf ? 'Exporting...' : 'Export PDF'}</span>
            </button>

            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrintReport}
              className={`px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer active:scale-95 ${
                isLight 
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs' 
                  : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="Print currently filtered & sorted detailed list"
            >
              <Printer className="w-4 h-4 text-amber-500" />
              <span>Print</span>
            </button>

            {/* Insert Row Button */}
            <button
              onClick={handleQuickAddRow}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/25 flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95"
              title="1-Click: Insert a new row directly into the Excel sheet"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Insert New Row</span>
            </button>
          </div>
        </div>
      </div>

      {/* TIER 2: EXECUTIVE KPI METRIC CARDS (Matching DirectorDashboard Luxury Polish) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 shrink-0">
        {kpiCards.map((card) => {
          const isActive = activeKpiFilter === card.key;
          const CardIcon = card.icon;

          return (
            <div
              key={card.key}
              onClick={() => handleKpiCardClick(card.key)}
              className={`p-3.5 rounded-[20px] border transition-all duration-200 cursor-pointer relative overflow-hidden group select-none flex flex-col justify-between ${
                isLight ? 'bg-white/95 border-slate-200 hover:border-slate-300 shadow-2xs' : 'bg-[#161b22]/90 border-white/[0.08] hover:border-white/20 shadow-2xs'
              } ${
                isActive
                  ? 'ring-1 ring-amber-500/50 border-amber-500/60 bg-amber-500/[0.03]'
                  : ''
              }`}
              title={`Click to filter table by ${card.title}`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[10px] font-extrabold uppercase tracking-wider truncate ${
                  isActive ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-slate-500 dark:text-[#8b949e]'
                }`}>
                  {card.title}
                </span>
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportKpiReport(card);
                    }}
                    className={`p-1 rounded-lg transition-all cursor-pointer opacity-0 group-hover:opacity-100 ${
                      isLight ? 'hover:bg-slate-100 text-slate-400 hover:text-emerald-600' : 'hover:bg-white/10 text-slate-400 hover:text-emerald-400'
                    }`}
                    title={`Export ${card.title} report (.xlsx)`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <div className={`w-7 h-7 rounded-xl ${card.colorScheme.iconBg} border ${card.colorScheme.iconBorder} ${card.colorScheme.iconColor} flex items-center justify-center group-hover:scale-110 transition-transform shrink-0`}>
                    <CardIcon className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              <div className={`text-2xl font-heading font-black font-mono tracking-tight ${card.colorScheme.numberColor}`}>
                {card.count}
              </div>

              <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                {isActive ? 'Filtered Active' : card.subtitle}
              </div>
            </div>
          );
        })}
      </div>

      {/* TIER 3: WORKSPACE TOOLBAR & DIVISION FILTERS (Spacious Luxury Segmented Track) */}
      <div className={`p-2 sm:p-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs ${
        isLight 
          ? 'bg-white/90 border-slate-200/90 shadow-slate-200/40' 
          : 'bg-[#161b22]/90 border-white/[0.08] shadow-black/30'
      }`}>
        {/* Left: Division Filter Segmented Tabs */}
        <div className="flex items-center p-1 rounded-xl border bg-slate-100 dark:bg-[#0d1117] border-slate-200 dark:border-white/10 text-xs">
          {divisionTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedDivision(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                selectedDivision === tab.id
                  ? isLight
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : isLight ? 'text-slate-600 hover:text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'Signage' && stats && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  selectedDivision === tab.id ? 'bg-black/20 text-slate-950' : 'bg-black/10 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                }`}>{stats.signage_count || 0}</span>
              )}
              {tab.id === 'Interior' && stats && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  selectedDivision === tab.id ? 'bg-black/20 text-slate-950' : 'bg-black/10 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                }`}>{stats.interior_count || 0}</span>
              )}
              {tab.id === 'Exterior' && stats && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  selectedDivision === tab.id ? 'bg-black/20 text-slate-950' : 'bg-black/10 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                }`}>{stats.exterior_count || 0}</span>
              )}
            </button>
          ))}
        </div>

        {/* Right: Active Column Filters + Status Dropdown + Search + View Toggle */}
        <div className="flex items-center space-x-2.5 flex-wrap gap-y-2">
          {/* Active Column Filters Indicator & Clear Button */}
          {(activeColumnFilterCount > 0 || columnSort) && (
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold animate-fadeIn">
              <Filter className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{activeColumnFilterCount} col filter{activeColumnFilterCount > 1 ? 's' : ''}</span>
              {columnSort && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono">
                  ({columnSort.direction === 'asc' ? '↑' : '↓'})
                </span>
              )}
              <button
                type="button"
                onClick={handleClearAllColumnFilters}
                className="ml-1 p-0.5 rounded hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:text-rose-500 transition cursor-pointer"
                title="Clear all column filters and sorting"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Status Dropdown with Icon */}
          <div className="flex items-center space-x-1.5 text-xs">
            <span className="text-slate-400 font-medium hidden sm:inline flex items-center space-x-1">
              <Filter className="w-3 h-3 text-slate-400" />
              <span>Status:</span>
            </span>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                if (activeKpiFilter !== 'all') setActiveKpiFilter('all');
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                isLight ? 'bg-white border-slate-300 text-slate-800 shadow-2xs' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
            >
              <option value="All">All Statuses</option>
              {[...new Set([...Object.keys(STATUS_CONFIG), ...enquiries.map(e => e.status).filter(Boolean)])].map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Date Range Filter (right beside Status) */}
          <div className={`flex items-center space-x-1.5 text-xs px-2.5 py-1 rounded-xl border ${
            isLight ? 'bg-white border-slate-300 text-slate-800 shadow-2xs' : 'bg-[#0d1117] border-white/10 text-white'
          }`}>
            <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="text-slate-400 font-medium hidden xl:inline">Date:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              title="From Start Date"
              aria-label="From Date"
              className={`bg-transparent text-xs font-bold focus:outline-hidden w-[114px] cursor-pointer ${
                isLight ? 'text-slate-800' : 'text-white [color-scheme:dark]'
              }`}
            />
            <span className="text-slate-400 font-bold">–</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              min={fromDate || undefined}
              title="To Start Date"
              aria-label="To Date"
              className={`bg-transparent text-xs font-bold focus:outline-hidden w-[114px] cursor-pointer ${
                isLight ? 'text-slate-800' : 'text-white [color-scheme:dark]'
              }`}
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                title="Clear date filter"
                className="p-0.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Sort By Any Field Selector */}
          <div className="flex items-center space-x-1 text-xs">
            <select
              value={columnSort?.column || ''}
              onChange={(e) => {
                const col = e.target.value;
                if (!col) setColumnSort(null);
                else setColumnSort({ column: col, direction: columnSort?.direction || 'asc' });
              }}
              title="Sort filtered list by any field"
              aria-label="Sort by"
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                isLight ? 'bg-white border-slate-300 text-slate-800 shadow-2xs' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
            >
              <option value="">Sort: Default</option>
              {SORTABLE_FIELDS.map(f => (
                <option key={f.key} value={f.key}>Sort: {f.label}</option>
              ))}
            </select>
            {columnSort?.column && (
              <button
                type="button"
                onClick={() => setColumnSort(prev => prev ? { ...prev, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : null)}
                title={`Toggle sort direction (${columnSort.direction === 'asc' ? 'Ascending' : 'Descending'})`}
                className={`p-1.5 rounded-xl border transition cursor-pointer ${
                  isLight ? 'bg-white border-slate-300 text-amber-600 hover:bg-slate-50' : 'bg-[#0d1117] border-white/10 text-amber-400 hover:bg-white/10'
                }`}
              >
                {columnSort.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search client, project, phone, site..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-9 pr-3 py-1.5 rounded-xl border text-xs font-medium w-48 sm:w-64 transition focus:outline-hidden focus:border-amber-500 ${
                isLight ? 'bg-white border-slate-300 text-slate-900 shadow-2xs' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
            />
          </div>

          {/* View Toggle */}
          <div className={`flex items-center p-1 rounded-xl border text-xs font-bold ${
            isLight ? 'bg-slate-100 border-slate-300' : 'bg-[#0d1117] border-white/10'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer flex items-center space-x-1 ${
                viewMode === 'table' ? 'bg-amber-500 text-slate-950 font-black shadow-2xs' : isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
              title="Spreadsheet Table View"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer flex items-center space-x-1 ${
                viewMode === 'cards' ? 'bg-amber-500 text-slate-950 font-black shadow-2xs' : isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
              title="Touch Cards Dossier View"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cards</span>
            </button>
          </div>
        </div>
      </div>

      {/* CONDITIONAL RENDER: SPREADSHEET TABLE VIEW vs MOBILE/TABLET CARD DOSSIER VIEW */}
      {viewMode === 'table' ? (
        <div className={`w-full rounded-xl border overflow-hidden flex flex-col transition shadow-xs ${
          isLight ? 'bg-white border-slate-300 shadow-slate-200/50' : 'bg-[#161b22]/90 border-white/[0.08] shadow-black/40'
        }`}>
            {/* TABLE SCROLL CONTAINER (Horizontal scroll only; vertical scroll handled by full dashboard page) */}
            <div 
              ref={tableScrollRef}
              className="w-full overflow-x-auto spreadsheet-scrollbar"
            >
              <table className="min-w-full text-left text-xs border-collapse" style={{ minWidth: '2650px' }}>
                <thead className={`sticky top-0 z-20 text-[11px] font-black uppercase tracking-wider border-b select-none ${
                  isLight ? 'bg-slate-100 text-slate-700 border-slate-300 shadow-2xs' : 'bg-[#0d1117] border-white/10 text-slate-300'
                }`}>
                  <tr>
                    {/* 1. SL # (Sticky Left) */}
                    <th className={`py-2 px-2.5 w-20 min-w-[76px] text-center sticky left-0 z-30 border-r ${
                      isLight ? 'bg-slate-200/90 text-slate-900 border-slate-300 shadow-[2px_0_4px_rgba(0,0,0,0.06)]' : 'bg-[#0d1117] text-white border-white/10 shadow-[2px_0_4px_rgba(0,0,0,0.3)]'
                    }`}>
                      <div className="flex items-center justify-between space-x-1">
                        <span>SL #</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'sl_no', 'SL #', 'number')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['sl_no'] || columnSort?.column === 'sl_no'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-300/60' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort SL #"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['sl_no'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 2. Start Date */}
                    <th className="py-2 px-3 w-40 min-w-[150px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Start Date</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'start_date', 'Start Date', 'date')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['start_date'] || columnSort?.column === 'start_date'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Start Date"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['start_date'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 3. Division */}
                    <th className="py-2 px-3 w-48 min-w-[180px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Division</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditorCategory('department')}
                            className="p-1 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-500 transition cursor-pointer"
                            title="Customize Division choices"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenColumnFilter(e, 'department', 'Division', 'text')}
                            className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                              columnFilters['department'] || columnSort?.column === 'department'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                                : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                            }`}
                            title="Filter / Sort Division"
                          >
                            <Filter className={`w-3 h-3 ${columnFilters['department'] ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </th>

                    {/* 4. Project Name & Site */}
                    <th className="py-2 px-3 w-[380px] min-w-[380px] border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Project Name &amp; Site Location</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'project_name', 'Project Name', 'text')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['project_name'] || columnSort?.column === 'project_name'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Project Name"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['project_name'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 5. Client & Contact */}
                    <th className="py-2 px-3 w-80 min-w-[320px] border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Client &amp; Contact Details</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'client_name', 'Client Name', 'text')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['client_name'] || columnSort?.column === 'client_name'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Client Name"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['client_name'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 6. Priority */}
                    <th className="py-2 px-2.5 w-36 min-w-[130px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Priority</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditorCategory('priority')}
                            className="p-1 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-500 transition cursor-pointer"
                            title="Customize Priority choices"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenColumnFilter(e, 'priority', 'Priority', 'text')}
                            className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                              columnFilters['priority'] || columnSort?.column === 'priority'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                                : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                            }`}
                            title="Filter / Sort Priority"
                          >
                            <Filter className={`w-3 h-3 ${columnFilters['priority'] ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </th>

                    {/* 7. Reference */}
                    <th className="py-2 px-3 w-60 min-w-[230px] border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Lead Reference</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditorCategory('reference')}
                            className="p-1 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-500 transition cursor-pointer"
                            title="Customize Lead Reference choices"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenColumnFilter(e, 'reference', 'Lead Reference', 'text')}
                            className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                              columnFilters['reference'] || columnSort?.column === 'reference'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                                : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                            }`}
                            title="Filter / Sort Lead Reference"
                          >
                            <Filter className={`w-3 h-3 ${columnFilters['reference'] ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </th>

                    {/* 8. Designer */}
                    <th className="py-2 px-3 w-56 min-w-[210px] border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Assigned Designer</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'designer_name', 'Assigned Designer', 'text')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['designer_name'] || columnSort?.column === 'designer_name'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Designer"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['designer_name'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 9. Design Approval */}
                    <th className="py-2 px-3 w-44 min-w-[160px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Design Approval</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'design_approval', 'Design Approval', 'date')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['design_approval'] || columnSort?.column === 'design_approval'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Design Approval"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['design_approval'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 10. Quotation */}
                    <th className="py-2 px-3 w-44 min-w-[160px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Quotation (QT)</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'quotation', 'Quotation', 'number')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['quotation'] || columnSort?.column === 'quotation'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Quotation"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['quotation'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 11. Status */}
                    <th className="py-2 px-3 w-64 min-w-[250px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Workflow Status</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditorCategory('status')}
                            className="p-1 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-500 transition cursor-pointer"
                            title="Customize Status choices"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenColumnFilter(e, 'status', 'Workflow Status', 'text')}
                            className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                              columnFilters['status'] || columnSort?.column === 'status'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                                : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                            }`}
                            title="Filter / Sort Workflow Status"
                          >
                            <Filter className={`w-3 h-3 ${columnFilters['status'] ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </th>

                    {/* 12. Job Card */}
                    <th className="py-2 px-3 w-40 min-w-[150px] text-center border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Job Card (JC)</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'job_card_no', 'Job Card', 'text')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['job_card_no'] || columnSort?.column === 'job_card_no'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Job Card"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['job_card_no'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 13. Remarks / Specifications */}
                    <th className="py-2 px-4 w-[420px] min-w-[420px] border-r border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center justify-between space-x-1">
                        <span>Remarks &amp; Client Specifications</span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenColumnFilter(e, 'remarks', 'Remarks', 'text')}
                          className={`p-1 rounded transition cursor-pointer flex items-center justify-center shrink-0 ${
                            columnFilters['remarks'] || columnSort?.column === 'remarks'
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                              : isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80' : 'text-slate-500 hover:text-white hover:bg-white/10'
                          }`}
                          title="Filter / Sort Remarks"
                        >
                          <Filter className={`w-3 h-3 ${columnFilters['remarks'] ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </th>

                    {/* 14. ERP Pipeline Actions (Pinned Sticky Right Always) */}
                    <th 
                      className={`py-2.5 px-3 w-52 min-w-[200px] text-center sticky right-0 z-30 border-l border-b select-none ${
                        isLight 
                          ? 'bg-slate-200 text-slate-900 border-slate-300 shadow-[-3px_0_6px_rgba(0,0,0,0.08)]' 
                          : 'bg-[#0d1117] text-white border-white/10 shadow-[-4px_0_8px_rgba(0,0,0,0.4)]'
                      }`}
                      onMouseEnter={(e) => handleShowTooltip(e, {
                        title: 'ERP Pipeline Actions',
                        desc: 'Assign Task (✨), Quotation ($), Job Card (✓), Site Visit (📅), Full Details (⤢), Delete (🗑)',
                        icon: Sparkles,
                        iconColor: 'text-amber-400'
                      })}
                      onMouseLeave={handleHideTooltip}
                    >
                      <div className="flex items-center justify-center space-x-1">
                        <span>ERP Actions</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${
                  isLight ? 'divide-slate-200 text-slate-800' : 'divide-white/[0.05] text-[#c9d1d9]'
                }`}>
                  {displayedEnquiries.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="py-12 text-center text-slate-400">
                        {loading ? (
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                            <span>Loading enquiries register...</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <Inbox className="w-8 h-8 opacity-40 text-slate-400" />
                            <span className="font-bold text-sm">
                              {activeKpiFilter !== 'all' 
                                ? `No enquiries in "${kpiCards.find(c => c.key === activeKpiFilter)?.title || activeKpiFilter}"` 
                                : 'No enquiries found matching filters'}
                            </span>
                            <p className="text-xs text-slate-500">
                              {activeKpiFilter !== 'all' 
                                ? 'Click the button below to reset filter and show all enquiries'
                                : 'Try adjusting your division, status, or search query'}
                            </p>
                            {activeKpiFilter !== 'all' && (
                              <button
                                type="button"
                                onClick={() => setActiveKpiFilter('all')}
                                className="mt-2 px-3 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-bold transition cursor-pointer"
                              >
                                Clear Filter &amp; Show All
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    displayedEnquiries.map((item, idx) => {
                      const rowBg = idx % 2 === 0 
                        ? (isLight ? 'bg-white' : 'bg-[#0e131b]') 
                        : (isLight ? 'bg-slate-50' : 'bg-[#141a24]');

                      return (
                        <tr 
                          key={item.id} 
                          className={`transition hover:bg-amber-500/[0.04] group ${rowBg}`}
                        >
                          {/* 1. SL # (Sticky Left) */}
                          <td className={`py-1.5 px-3 w-16 min-w-[64px] text-center sticky left-0 z-10 border-r border-b border-slate-200 dark:border-white/[0.06] select-none ${rowBg} shadow-[2px_0_4px_rgba(0,0,0,0.06)]`}>
                            <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.04] px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/[0.06]">
                              #{item.sl_no}
                            </span>
                          </td>

                          {/* 2. Start Date */}
                          <td className="py-1 px-2 w-36 min-w-[140px] font-mono text-xs whitespace-nowrap border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            <input
                              type="date"
                              defaultValue={item.start_date || ''}
                              onChange={(e) => handleCellUpdate(item.id, 'start_date', e.target.value)}
                              className={`w-32 bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:bg-amber-500/[0.05] focus:ring-1 focus:ring-amber-500 rounded px-1.5 py-1 text-xs font-mono transition cursor-pointer border-0 outline-hidden ${
                                isLight ? 'text-slate-800' : 'text-slate-200'
                              }`}
                            />
                          </td>

                          {/* 3. Department / Division */}
                          <td className="py-1 px-2 w-44 min-w-[170px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            <GoogleSheetDropdownCell
                              category="department"
                              value={item.department}
                              options={dropdownOptions.department}
                              onChange={(val) => handleCellUpdate(item.id, 'department', val)}
                              onOpenEditor={(cat) => setEditorCategory(cat)}
                              isLight={isLight}
                            />
                          </td>

                          {/* 4. Project Name & Site Location */}
                          <td className="py-1 px-3 w-[380px] min-w-[380px] border-r border-b border-slate-200 dark:border-white/[0.06]">
                            <input
                              type="text"
                              defaultValue={item.project_name || ''}
                              placeholder="Enter project name..."
                              onBlur={(e) => {
                                if (e.target.value.trim() && e.target.value !== item.project_name) {
                                  handleCellUpdate(item.id, 'project_name', e.target.value.trim());
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.target.blur();
                              }}
                              className={`w-full font-bold text-xs bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:bg-amber-500/[0.05] focus:ring-1 focus:ring-amber-500 px-1.5 py-0.5 rounded transition outline-hidden ${
                                isLight ? 'text-slate-900 placeholder-slate-400' : 'text-white placeholder-slate-600'
                              }`}
                            />
                            <div className="flex items-center space-x-1.5 mt-0.5 px-1">
                              <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                              <input
                                type="text"
                                defaultValue={item.site_location || ''}
                                placeholder="Site / Location..."
                                onBlur={(e) => {
                                  if (e.target.value !== item.site_location) {
                                    handleCellUpdate(item.id, 'site_location', e.target.value.trim());
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.target.blur();
                                }}
                                className={`w-full text-[11px] bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:ring-1 focus:ring-amber-500 px-1 py-0.2 rounded transition outline-hidden ${
                                  isLight ? 'text-slate-900 placeholder-slate-400' : 'text-white placeholder-slate-400'
                                }`}
                              />
                            </div>
                          </td>

                          {/* 5. Client & Contact */}
                          <td className="py-1 px-3 w-80 min-w-[320px] border-r border-b border-slate-200 dark:border-white/[0.06]">
                            <input
                              type="text"
                              defaultValue={item.client_name || ''}
                              placeholder="Client name..."
                              onBlur={(e) => {
                                if (e.target.value.trim() && e.target.value !== item.client_name) {
                                  handleCellUpdate(item.id, 'client_name', e.target.value.trim());
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.target.blur();
                              }}
                              className={`w-full font-bold text-xs bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:bg-amber-500/[0.05] focus:ring-1 focus:ring-amber-500 px-1.5 py-0.5 rounded transition outline-hidden ${
                                isLight ? 'text-slate-900 placeholder-slate-400' : 'text-white placeholder-slate-600'
                              }`}
                            />
                            <div className="flex items-center space-x-1.5 mt-0.5 px-1">
                              <Phone className={`w-3 h-3 shrink-0 ${isLight ? 'text-slate-700' : 'text-slate-200'}`} />
                              <input
                                type="text"
                                defaultValue={item.client_phone || ''}
                                placeholder="Phone #..."
                                onBlur={(e) => {
                                  if (e.target.value !== item.client_phone) {
                                    handleCellUpdate(item.id, 'client_phone', e.target.value.trim());
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.target.blur();
                                }}
                                className={`w-32 text-xs font-mono bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:ring-1 focus:ring-amber-500 px-1 py-0.2 rounded transition outline-hidden ${
                                  isLight ? 'text-slate-900 placeholder-slate-400' : 'text-white placeholder-slate-400'
                                }`}
                              />
                              {item.client_phone && (
                                <button
                                  onClick={() => setWhatsAppDraft({ enquiry: item })}
                                  onMouseEnter={(e) => handleShowTooltip(e, {
                                    title: 'Quick WhatsApp',
                                    desc: `Send template WhatsApp message to ${item.client_name}`,
                                    icon: MessageCircle,
                                    iconColor: 'text-emerald-400'
                                  })}
                                  onMouseLeave={handleHideTooltip}
                                  className="p-1 rounded text-emerald-500 hover:bg-emerald-500/20 hover:scale-110 active:scale-95 transition cursor-pointer shrink-0"
                                  aria-label="Send WhatsApp Message"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>

                          {/* 6. Priority */}
                          <td className="py-1 px-2 w-32 min-w-[120px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            <GoogleSheetDropdownCell
                              category="priority"
                              value={item.priority || 'Normal'}
                              options={dropdownOptions.priority}
                              onChange={(val) => handleCellUpdate(item.id, 'priority', val)}
                              onOpenEditor={(cat) => setEditorCategory(cat)}
                              isLight={isLight}
                            />
                          </td>

                          {/* 7. Reference / Lead Source */}
                          <td className="py-1 px-2 w-56 min-w-[220px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            <GoogleSheetDropdownCell
                              category="reference"
                              value={item.reference || 'Direct Enquiry'}
                              options={dropdownOptions.reference}
                              onChange={(val) => handleCellUpdate(item.id, 'reference', val)}
                              onOpenEditor={(cat) => setEditorCategory(cat)}
                              isLight={isLight}
                            />
                          </td>

                          {/* 8. Designer */}
                          <td className="py-1 px-2 w-52 min-w-[200px] border-r border-b border-slate-200 dark:border-white/[0.06]">
                            <select
                              value={item.designer_id || ''}
                              onChange={(e) => {
                                const dId = e.target.value;
                                const d = availableDesigners.find(x => String(x.id) === String(dId));
                                saveUpdate(item.id, { designer_id: dId || null, designer_name: d?.name || null });
                              }}
                              className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition outline-hidden border ${
                                item.designer_id
                                  ? 'text-purple-400 border-purple-500/30 bg-purple-500/10'
                                  : isLight ? 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-400' : 'bg-white/[0.03] border-white/10 text-slate-400 hover:border-white/20'
                              }`}
                            >
                              <option value="" className="bg-slate-900 text-white font-medium">+ Assign Designer</option>
                              {availableDesigners.map(d => (
                                <option key={d.id} value={d.id} className="bg-slate-900 text-white font-medium">{d.name}</option>
                              ))}
                            </select>
                            {item.linked_task_id && (
                              <TaskTimeBadge item={item} nowMs={nowMs} isLight={isLight} />
                            )}
                          </td>

                          {/* 9. Design Approval */}
                          <td className="py-1.5 px-2 w-40 min-w-[150px] border-r border-b border-slate-200 dark:border-white/[0.06] text-xs font-mono text-center">
                            {item.design_approved_date ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold text-xs">
                                <Check className="w-3 h-3 stroke-[2.5]" />
                                <span>{item.design_approved_date}</span>
                              </span>
                            ) : item.design_assigned_date ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30 font-bold text-xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                                <span>In Progress</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500 text-xs font-medium">
                                Pending
                              </span>
                            )}
                          </td>

                          {/* 10. Quotation */}
                          <td className="py-1 px-2 w-40 min-w-[150px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            {item.quotation_number ? (
                              <div
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: `Quotation #${item.quotation_number}`,
                                  desc: `Commercial estimate: ₹${(item.quotation_amount || 0).toLocaleString()}`,
                                  icon: DollarSign,
                                  iconColor: 'text-amber-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/25 cursor-default inline-block"
                              >
                                <div className="font-mono font-bold text-xs text-amber-500">{item.quotation_number}</div>
                                {item.quotation_amount > 0 && (
                                  <div className="text-[10px] text-slate-400 font-mono">₹{Number(item.quotation_amount).toLocaleString()}</div>
                                )}
                              </div>
                            ) : (
                              <button
                                onClick={() => setQuoteModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Generate Quotation',
                                  desc: '1-Click: Create commercial estimate & draft in Accounts',
                                  icon: DollarSign,
                                  iconColor: 'text-amber-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="w-full px-2 py-1 rounded border border-dashed border-amber-500/30 text-amber-500 hover:bg-amber-500/10 text-xs font-bold transition cursor-pointer flex items-center justify-center space-x-1"
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Quote</span>
                              </button>
                            )}
                          </td>

                          {/* 11. Status Dropdown */}
                          <td className="py-1.5 px-2 w-60 min-w-[240px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center align-top">
                            <div className="flex flex-col items-center gap-1.5">
                              <GoogleSheetDropdownCell
                                category="status"
                                value={item.status}
                                options={workflowOptions}
                                onChange={(val) => changeStatus(item, val)}
                                onOpenEditor={(cat) => setEditorCategory(cat)}
                                isLight={isLight}
                              />
                              {!STATUS_CONFIG[item.status] && <span className="text-xs text-amber-600">Migration review required</span>}
                              <FeedbackButton item={item} onOpen={openFeedback} isLight={isLight} />
                              {isDroppedStatus(item.status) && (
                                <DropReasonField
                                  value={item.drop_reason}
                                  onSave={(val) => handleCellUpdate(item.id, 'drop_reason', val)}
                                  isLight={isLight}
                                />
                              )}
                            </div>
                          </td>

                          {/* 12. Job Card No */}
                          <td className="py-1 px-2 w-36 min-w-[140px] border-r border-b border-slate-200 dark:border-white/[0.06] text-center">
                            {item.job_card_no ? (
                              <span 
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: `Job Card #${item.job_card_no}`,
                                  desc: `Work confirmed! Job Card issued; production starts after details are sent.`,
                                  icon: CheckCircle2,
                                  iconColor: 'text-emerald-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono font-black text-xs cursor-default shadow-xs"
                              >
                                <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />
                                <span>{item.job_card_no}</span>
                              </span>
                            ) : (
                              <button
                                onClick={() => setJobCardModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Issue Job Card',
                                  desc: '1-Click: Confirm project, record 50-60% advance & issue Job Card (JC)',
                                  icon: CheckCircle2,
                                  iconColor: 'text-emerald-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="px-2 py-1 rounded text-xs font-bold text-emerald-400 hover:bg-emerald-500/10 border border-dashed border-emerald-500/40 transition cursor-pointer flex items-center justify-center space-x-1 mx-auto"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>JC</span>
                              </button>
                            )}
                          </td>

                          {/* 13. Remarks Preview & Direct Inline Input */}
                          <td className="py-1 px-3 w-[420px] min-w-[420px] border-r border-b border-slate-200 dark:border-white/[0.06]">
                            <RemarksField item={item} isLight={isLight} onUpdate={handleCellUpdate} onOpen={setPreviewId} />
                          </td>

                          {/* 14. Pipeline Actions (Pinned Sticky Right Always) */}
                          <td className={`py-1 px-2 w-52 min-w-[200px] text-center sticky right-0 z-10 border-l border-b select-none ${rowBg} ${
                            isLight 
                              ? 'border-slate-200 group-hover:bg-[#fef9ee] shadow-[-3px_0_6px_rgba(0,0,0,0.06)]' 
                              : 'border-white/[0.08] group-hover:bg-[#1a202c] shadow-[-4px_0_8px_rgba(0,0,0,0.35)]'
                          }`}>
                            <div className="flex items-center justify-center space-x-1">
                              {/* 1. Assign Task Button */}
                              <button
                                onClick={() => setAssignTaskModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Assign Design Task',
                                  desc: 'Assign the task to the designer’s workstation',
                                  icon: Sparkles,
                                  iconColor: 'text-purple-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-300 hover:bg-purple-500/10 active:scale-95 transition cursor-pointer"
                                aria-label="Assign Design Task"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </button>

                              {/* 2. Quotation Button */}
                              <button
                                onClick={() => setQuoteModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Create Quotation',
                                  desc: 'Generate commercial estimate and draft quote in Accounts',
                                  icon: DollarSign,
                                  iconColor: 'text-amber-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-500/10 active:scale-95 transition cursor-pointer"
                                aria-label="Create Quotation"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                              </button>

                              {/* 3. Job Card Confirmation Button */}
                              <button
                                onClick={() => setJobCardModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Confirm Work & Job Card',
                                  desc: 'Issue official Job Card (JC) & record 50-60% execution advance',
                                  icon: CheckCircle2,
                                  iconColor: 'text-emerald-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300 hover:bg-emerald-500/10 active:scale-95 transition cursor-pointer"
                                aria-label="Confirm Work & Job Card"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. Schedule Site Visit */}
                              <button
                                onClick={() => setSiteVisitModalItem(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Schedule Site Visit',
                                  desc: 'Book site measurement / inspection in Company Calendar',
                                  icon: Calendar,
                                  iconColor: 'text-blue-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-500/10 active:scale-95 transition cursor-pointer"
                                aria-label="Schedule Site Visit"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                              </button>

                              {/* 5. Edit / Detail Modal */}
                              <button
                                onClick={() => {
                                  setActiveEnquiry(item);
                                  setIsDetailModalOpen(true);
                                }}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Enlarge Full Details',
                                  desc: 'Open full enquiry dossier, client notes & timeline',
                                  icon: Maximize2,
                                  iconColor: 'text-sky-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 active:scale-95 transition cursor-pointer"
                                aria-label="Enlarge Full Details"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </button>

                              {/* 6. Delete (Opens in-system ConfirmModal) */}
                              <button
                                onClick={() => handleDeleteEnquiryClick(item)}
                                onMouseEnter={(e) => handleShowTooltip(e, {
                                  title: 'Delete Enquiry',
                                  desc: 'Permanently remove this enquiry from the register',
                                  icon: Trash2,
                                  iconColor: 'text-rose-400'
                                })}
                                onMouseLeave={handleHideTooltip}
                                className="p-1 rounded text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition cursor-pointer"
                                aria-label="Delete Enquiry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <FloatingTableScrollbar
              tableRef={tableScrollRef}
              onScrollBy={scrollTableBy}
              isLight={isLight}
              watchKey={displayedEnquiries.length}
            />
          </div>
        ) : (
          /* ============================================================ */
          /* MOBILE & TABLET RESPONSIVE CARD DOSSIER VIEW */
          /* ============================================================ */
          <div className="space-y-3.5">
            {displayedEnquiries.length === 0 ? (
              <div className={`p-10 rounded-2xl border text-center ${
                isLight ? 'bg-white border-slate-200 text-slate-400' : 'bg-[#161b22] border-white/10 text-slate-400'
              }`}>
                <Inbox className="w-10 h-10 opacity-40 mx-auto mb-2 text-slate-400" />
                <span className="font-bold text-sm block">
                  {activeKpiFilter !== 'all' 
                    ? `No enquiries in "${kpiCards.find(c => c.key === activeKpiFilter)?.title || activeKpiFilter}"` 
                    : 'No enquiries found'}
                </span>
                <p className="text-xs text-slate-500 mt-1">
                  {activeKpiFilter !== 'all' 
                    ? 'Reset filter to see all enquiries' 
                    : 'Try adjusting your filters or tap insert below'}
                </p>
                {activeKpiFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setActiveKpiFilter('all')}
                    className="mt-3 px-4 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-bold transition cursor-pointer"
                  >
                    Clear Filter &amp; Show All
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {displayedEnquiries.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all shadow-xs hover:shadow-md space-y-3 ${
                      isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-white/10 hover:border-white/20'
                    }`}
                  >
                    {/* Top Header: SL #, Date, Division, Priority, Status */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-white/[0.08]">
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        <span className="font-mono text-xs font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                          #{item.sl_no}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {item.start_date}
                        </span>
                        <GoogleSheetDropdownCell
                          category="department"
                          value={item.department}
                          options={dropdownOptions.department}
                          onChange={(val) => handleCellUpdate(item.id, 'department', val)}
                          onOpenEditor={(cat) => setEditorCategory(cat)}
                          isLight={isLight}
                        />
                        <GoogleSheetDropdownCell
                          category="priority"
                          value={item.priority || 'Normal'}
                          options={dropdownOptions.priority}
                          onChange={(val) => handleCellUpdate(item.id, 'priority', val)}
                          onOpenEditor={(cat) => setEditorCategory(cat)}
                          isLight={isLight}
                        />
                      </div>

                      <GoogleSheetDropdownCell
                        category="status"
                        value={item.status}
                        options={workflowOptions}
                        onChange={(val) => changeStatus(item, val)}
                        onOpenEditor={(cat) => setEditorCategory(cat)}
                        isLight={isLight}
                      />
                    </div>

                    {!STATUS_CONFIG[item.status] && <span className="text-xs text-amber-600">Migration review required</span>}
                              <FeedbackButton item={item} onOpen={openFeedback} isLight={isLight} />
                    {isDroppedStatus(item.status) && (
                      <DropReasonField
                        value={item.drop_reason}
                        onSave={(val) => handleCellUpdate(item.id, 'drop_reason', val)}
                        isLight={isLight}
                        fullWidth
                      />
                    )}

                    {/* Project Name & Location */}
                    <div className="space-y-1">
                      <input
                        type="text"
                        defaultValue={item.project_name || ''}
                        placeholder="Project title..."
                        onBlur={(e) => {
                          if (e.target.value.trim() && e.target.value !== item.project_name) {
                            handleCellUpdate(item.id, 'project_name', e.target.value.trim());
                          }
                        }}
                        className={`w-full font-bold text-sm bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:ring-1 focus:ring-amber-500 rounded px-1.5 py-0.5 outline-hidden transition ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}
                      />
                      <div className="flex items-center space-x-1.5 px-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <input
                          type="text"
                          defaultValue={item.site_location || ''}
                          placeholder="Site location..."
                          onBlur={(e) => {
                            if (e.target.value !== item.site_location) {
                              handleCellUpdate(item.id, 'site_location', e.target.value.trim());
                            }
                          }}
                          className={`w-full text-xs bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.04] focus:ring-1 focus:ring-amber-500 rounded px-1 py-0.5 outline-hidden transition ${
                            isLight ? 'text-slate-900 placeholder-slate-400' : 'text-white placeholder-slate-400'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Client & Phone with direct touch Call / WhatsApp */}
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.06]'
                    }`}>
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-xs truncate text-slate-900 dark:text-slate-100">
                          {item.client_name}
                        </div>
                        <div className={`font-mono text-[11px] flex items-center space-x-1 mt-0.5 ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}>
                          <Phone className={`w-2.5 h-2.5 ${isLight ? 'text-slate-700' : 'text-slate-200'}`} />
                          <span>{item.client_phone || 'No phone'}</span>
                        </div>
                      </div>
                      {item.client_phone && (
                        <div className="flex items-center space-x-1.5 shrink-0">
                          <a
                            href={`tel:${item.client_phone}`}
                            className="p-1.5 rounded-lg bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 active:scale-95 transition"
                            title="Call Phone Directly"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={() => setWhatsAppDraft({ enquiry: item })}
                            className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 active:scale-95 transition cursor-pointer"
                            title="Send WhatsApp Message"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Meta Grid: Reference, Designer, Quotation, Job Card */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-0.5">
                      <div>
                        <span className="text-[10px] text-slate-500 font-bold block mb-1 uppercase">Lead Source:</span>
                        <GoogleSheetDropdownCell
                          category="reference"
                          value={item.reference || 'Direct Enquiry'}
                          options={dropdownOptions.reference}
                          onChange={(val) => handleCellUpdate(item.id, 'reference', val)}
                          onOpenEditor={(cat) => setEditorCategory(cat)}
                          isLight={isLight}
                        />
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 font-bold block mb-1 uppercase">Designer:</span>
                        <select
                          value={item.designer_id || ''}
                          onChange={(e) => {
                            const dId = e.target.value;
                            const d = availableDesigners.find(x => String(x.id) === String(dId));
                            saveUpdate(item.id, { designer_id: dId || null, designer_name: d?.name || null });
                          }}
                          className={`w-full px-2 py-1 rounded-lg text-xs font-bold transition outline-hidden border ${
                            item.designer_id
                              ? 'text-purple-400 border-purple-500/30 bg-purple-500/10'
                              : 'bg-white/[0.03] border-white/10 text-slate-400'
                          }`}
                        >
                          <option value="" className="bg-slate-900 text-white">+ Designer</option>
                          {availableDesigners.map(d => (
                            <option key={d.id} value={d.id} className="bg-slate-900 text-white">{d.name}</option>
                          ))}
                        </select>
                        {item.linked_task_id && (
                          <TaskTimeBadge item={item} nowMs={nowMs} isLight={isLight} />
                        )}
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 font-bold block mb-1 uppercase">Quotation:</span>
                        {item.quotation_number ? (
                          <div className="font-mono text-xs font-bold text-amber-500">
                            {item.quotation_number} {item.quotation_amount > 0 && `(₹${Number(item.quotation_amount).toLocaleString()})`}
                          </div>
                        ) : (
                          <button
                            onClick={() => setQuoteModalItem(item)}
                            className="px-2 py-0.5 rounded text-[10px] font-bold border border-dashed border-amber-500/40 text-amber-500 hover:bg-amber-500/10"
                          >
                            + Create Quote
                          </button>
                        )}
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-500 font-bold block mb-1 uppercase">Job Card:</span>
                        {item.job_card_no ? (
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            {item.job_card_no}
                          </span>
                        ) : (
                          <button
                            onClick={() => setJobCardModalItem(item)}
                            className="px-2 py-0.5 rounded text-[10px] font-bold border border-dashed border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                          >
                            + Issue Job Card
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Remarks Input */}
                    <div className="pt-1">
                      <RemarksField item={item} isLight={isLight} onUpdate={handleCellUpdate} onOpen={setPreviewId} />
                    </div>

                    {/* Card Footer: 1-Tap Pipeline Actions */}
                    <div className="pt-2.5 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pipeline Actions</span>
                      <div className="flex items-center space-x-1.5">
                        <button
                          onClick={() => setAssignTaskModalItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-300 hover:bg-purple-500/10 active:scale-95 transition"
                          title="Assign Design Task"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setQuoteModalItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-500/10 active:scale-95 transition"
                          title="Generate Quotation"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setJobCardModalItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300 hover:bg-emerald-500/10 active:scale-95 transition"
                          title="Confirm Work & Job Card"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSiteVisitModalItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-500/10 active:scale-95 transition"
                          title="Schedule Site Visit"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setActiveEnquiry(item);
                            setIsDetailModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 active:scale-95 transition"
                          title="Open Full Dossier"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteEnquiryClick(item)}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition"
                          title="Delete Enquiry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Mobile Bottom Insert Button */}
            <button
              type="button"
              onClick={handleQuickAddRow}
              className={`w-full py-3 px-4 rounded-2xl border transition flex items-center justify-center space-x-2 text-xs font-black cursor-pointer active:scale-[0.99] ${
                isLight
                  ? 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800 shadow-sm'
                  : 'border-white/10 bg-[#161b22] hover:bg-white/10 text-white'
              }`}
            >
              <Plus className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Insert New Enquiry</span>
            </button>
          </div>
        )}

      {/* ============================================================ */}
      {/* INSTANT FLOATING ACTION TOOLTIP (Reveals icon function on mouse hover) */}
      {/* ============================================================ */}
      {activeTooltip && (
        <div
          className="fixed z-[99999] pointer-events-none transition-all duration-150 animate-in fade-in zoom-in-95"
          style={{
            left: `${Math.max(120, Math.min(window.innerWidth - 120, activeTooltip.x))}px`,
            top: `${activeTooltip.y}px`,
            transform: activeTooltip.isTopOverflow ? 'translateX(-50%)' : 'translate(-50%, -100%)'
          }}
        >
          <div className={`px-3 py-2 rounded-xl shadow-2xl border text-left whitespace-nowrap backdrop-blur-md relative ${
            isLight 
              ? 'bg-slate-900/95 text-white border-slate-700 shadow-slate-900/40' 
              : 'bg-[#1c2128]/95 text-slate-100 border-[#444c56] shadow-black/80'
          }`}>
            <div className="flex items-center space-x-2 font-bold text-xs">
              {activeTooltip.icon && (
                <activeTooltip.icon className={`w-3.5 h-3.5 shrink-0 ${activeTooltip.iconColor || 'text-amber-400'}`} />
              )}
              <span className="text-white tracking-wide">{activeTooltip.title}</span>
            </div>
            {activeTooltip.desc && (
              <div className="text-[11px] font-normal text-slate-300 mt-1 max-w-[220px] whitespace-normal leading-snug">
                {activeTooltip.desc}
              </div>
            )}
            {/* Tooltip Arrow Pointer */}
            <div 
              className={`absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 ${
                isLight ? 'bg-slate-900 border-slate-700' : 'bg-[#1c2128] border-[#444c56]'
              } ${
                activeTooltip.isTopOverflow 
                  ? '-top-1.5 border-t border-l' 
                  : '-bottom-1.5 border-b border-r'
              }`} 
            />
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* EXCEL & GOOGLE SHEETS COLUMN FILTER & SORT POPOVER */}
      {/* ============================================================ */}
      {openFilterCol && (
        <ColumnFilterPopover
          isOpen={Boolean(openFilterCol)}
          columnKey={openFilterCol.key}
          columnTitle={openFilterCol.title}
          triggerRect={openFilterCol.rect}
          dataType={openFilterCol.dataType || 'text'}
          onClose={() => setOpenFilterCol(null)}
          uniqueValues={getUniqueValuesForColumn(openFilterCol.key)}
          selectedValues={columnFilters[openFilterCol.key] || null}
          onApplyFilter={(selectedSet) => {
            setColumnFilters(prev => ({
              ...prev,
              [openFilterCol.key]: selectedSet
            }));
          }}
          currentSort={columnSort}
          onApplySort={(direction) => {
            if (!direction) {
              setColumnSort(null);
            } else {
              setColumnSort({ column: openFilterCol.key, direction });
            }
          }}
          isLight={isLight}
        />
      )}

      {dropDialog}

      {/* ============================================================ */}
      {/* IN-SYSTEM CONFIRM DELETE MODAL (No native browser window.confirm!) */}
      {/* ============================================================ */}
      {enquiryToDelete && (
        <ConfirmModal
          isOpen={Boolean(enquiryToDelete)}
          title="Delete Enquiry Record?"
          message={`Are you sure you want to delete Enquiry #${enquiryToDelete.sl_no} for "${enquiryToDelete.client_name || 'Client'}" (${enquiryToDelete.project_name || 'Project'})?`}
          subMessage="This record will be permanently deleted from the register."
          confirmText="Yes, Delete Enquiry"
          cancelText="Cancel"
          isDanger={true}
          onConfirm={handleConfirmDelete}
          onClose={() => setEnquiryToDelete(null)}
          theme={theme}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 2: FULL ENQUIRY DETAIL / EDIT MODAL */}
      {/* ============================================================ */}
      {preview && (
        <EnquiryPreview item={preview} isLight={isLight} onFeedback={openFeedback} onClose={() => setPreviewId(null)} />
      )}

      {isDetailModalOpen && activeEnquiry && (
        <EnquiryDetailModal
          enquiry={activeEnquiry}
          onClose={() => setIsDetailModalOpen(false)}
          onSave={(updatedData) => {
            setEnquiries(prev => prev.map(item => item.id === activeEnquiry.id ? { ...item, ...updatedData } : item));
            setIsDetailModalOpen(false);
            loadData();
          }}
          dropdownOptions={dropdownOptions}
          availableDesigners={availableDesigners}
          availableSupervisors={availableSupervisors}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 3: ASSIGN DESIGN TASK MODAL (DISPATCH TO WORKSTATION) */}
      {/* ============================================================ */}
      {assignTaskModalItem && (
        <AssignDesignTaskModal
          enquiry={assignTaskModalItem}
          availableDesigners={availableDesigners}
          onClose={() => setAssignTaskModalItem(null)}
          onSuccess={() => {
            setAssignTaskModalItem(null);
            loadData();
          }}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 4: GENERATE QUOTATION MODAL */}
      {/* ============================================================ */}
      {quoteModalItem && (
        <GenerateQuotationModal
          enquiry={quoteModalItem}
          onClose={() => setQuoteModalItem(null)}
          onSuccess={() => {
            setQuoteModalItem(null);
            loadData();
          }}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 5: CONFIRM WORK & ISSUE JOB CARD MODAL */}
      {/* ============================================================ */}
      {jobCardModalItem && (
        <ConfirmJobCardModal
          enquiry={jobCardModalItem}
          onClose={() => setJobCardModalItem(null)}
          onSuccess={() => {
            setJobCardModalItem(null);
            loadData();
          }}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 6: SCHEDULE SITE VISIT MODAL */}
      {/* ============================================================ */}
      {siteVisitModalItem && (
        <ScheduleSiteVisitModal
          enquiry={siteVisitModalItem}
          availableSupervisors={availableSupervisors}
          onClose={() => setSiteVisitModalItem(null)}
          onSuccess={() => {
            setSiteVisitModalItem(null);
            loadData();
          }}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 7: WHATSAPP QUICK DISPATCH MODAL */}
      {/* ============================================================ */}
      {whatsAppDraft && (
        <WhatsAppQuickModal
          enquiry={whatsAppDraft.enquiry}
          feedback={whatsAppDraft.feedback}
          onSavePhone={phone => handleCellUpdate(whatsAppDraft.enquiry.id, 'client_phone', phone)}
          userId={userId}
          onClose={() => setWhatsAppDraft(null)}
          showToast={showToast}
          isLight={isLight}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 8: CUSTOMIZE DROPDOWN LIST OPTIONS (Google Sheets Style Edit) */}
      {/* ============================================================ */}
      {editorCategory && (
        <DropdownListEditorModal
          isOpen={Boolean(editorCategory)}
          category={editorCategory}
          categoryLabel={
            editorCategory === 'department' ? 'Division / Department' :
            editorCategory === 'priority' ? 'Priority Level' :
            editorCategory === 'reference' ? 'Lead Reference / Source' :
            'Enquiry Status'
          }
          options={dropdownOptions[editorCategory] || []}
          onClose={() => setEditorCategory(null)}
          onOptionsChange={(cat, newOpts) => {
            setDropdownOptions(prev => ({ ...prev, [cat]: newOpts }));
          }}
          showToast={showToast}
          isLight={isLight}
        />
      )}

    </div>
  );
}



// ==============================================================
// SUB-MODAL COMPONENTS (Clean, well-spaced, keyboard & outside dismiss)


// ==============================================================

function useWorkflowStatus(isLight, onChange) {
  const [pending, setPending] = useState(null);

  const changeStatus = (item, status) => {
    if (isDroppedStatus(status)) {
      setPending({ item, status });
    } else {
      onChange(item, { status, drop_reason: null });
    }
  };

  const dropDialog = pending && (
    <DropReasonDialog
      item={pending.item}
      isLight={isLight}
      onClose={() => setPending(null)}
      onConfirm={(reason) => onChange(pending.item, { status: pending.status, drop_reason: reason })}
    />
  );
  return { changeStatus, dropDialog };
}

function RemarksField({ item, isLight, onUpdate, onOpen }) {
  return (
    <div className="flex items-center gap-2">
      <textarea
        key={item.remarks}
        rows={1}
        aria-label="Remarks and client specifications"
        defaultValue={item.remarks || ''}
        placeholder="Remarks & client specifications..."
        onBlur={e => {
          const value = e.target.value;
          if (value !== e.target.defaultValue) onUpdate(item.id, 'remarks', value.trim());
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        className={`min-w-0 flex-1 resize-none overflow-hidden focus:overflow-auto rounded bg-transparent px-2 py-1 text-sm leading-5 focus:ring-1 focus:ring-amber-500 ${
          isLight ? 'text-slate-900 placeholder-slate-500' : 'text-slate-100 placeholder-slate-400'
        }`}
      />
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Open enquiry #${item.sl_no || item.id}`}
        onClick={() => onOpen(item.id)}
        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-bold ${
          isLight ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100' : 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
        }`}
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Open
      </button>
    </div>
  );
}

function FeedbackButton({ item, onOpen, isLight }) {
  if (!feedbackEligible(item.status)) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      title="Review the feedback link and confirm sending via WhatsApp"
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-bold ${
        isLight ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
      }`}
    >
      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Send Feedback Link
    </button>
  );
}

function EnquiryPreview({ item, isLight, onClose, onFeedback }) {
  const dialogRef = useRef(null);
  useEscapeKey(onClose);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const money = value => value == null || value === '' ? null : '₹' + Number(value).toLocaleString('en-IN');
  const sections = {
    'Client & project': {
      Client: item.client_name, Phone: item.client_phone,
      Site: item.site_location, Division: item.department,
      Reference: item.reference, 'Start date': item.start_date,
    },
    'Workflow': {
      Status: item.status, Priority: item.priority,
      Designer: item.designer_name, 'Design assigned': item.design_assigned_date, 'Design approved': item.design_approved_date,
      'Site supervisor': item.site_supervisor_name, 'Site visit': item.site_visit_date,
      'Drop reason': item.drop_reason,
    },
    'Quotation & job card': {
      'Quote requested': Number(item.is_quote_requested) ? 'Yes' : 'No',
      'Quotation number': item.quotation_number, 'Quote completed': item.quote_done_date,
      'Quotation amount': money(item.quotation_amount), 'Job card number': item.job_card_no, 'Job card date': item.job_card_date,
      'Design advance status': item.design_advance_status, 'Design advance': money(item.design_advance_amount),
      'Final balance': money(item.final_balance_amount), 'Execution advance status': item.execution_advance_status,
      'Execution advance': money(item.execution_advance_amount),
    },
    'Linked records & history': {
      Task: item.linked_task_title, 'Task ID': item.linked_task_id, 'Quotation ID': item.linked_quotation_id,
      'Confirmed work ID': item.linked_work_confirmed_id, 'Enquiry ID': item.id, 'Created by': item.created_by_name,
      Created: item.created_at, Updated: item.updated_at,
      'Designer ID': item.designer_id, 'Supervisor ID': item.site_supervisor_id, 'Creator ID': item.created_by_id,
    },
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="enquiry-preview-title"
      onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className={`m-auto w-[94vw] max-w-3xl rounded-2xl border p-0 shadow-2xl backdrop:bg-black/70 ${
        isLight ? 'bg-white text-slate-900 border-slate-200' : 'bg-[#161b22] text-slate-100 border-slate-700'
      }`}
    >
      <div className="flex max-h-[88dvh] flex-col [overflow-wrap:anywhere] whitespace-normal">
        <header className="flex items-center justify-between gap-3 border-b border-slate-500/25 px-5 py-3">
          <h2 id="enquiry-preview-title" className="text-lg font-bold">Enquiry #{item.sl_no || item.id} · {item.project_name}</h2>
          <button type="button" aria-label="Close enquiry" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-500/20">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="space-y-5 overflow-y-auto overscroll-contain p-5">
          <FeedbackButton item={item} onOpen={onFeedback} isLight={isLight} />
          <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <h3 className="font-bold">Remarks &amp; client specifications</h3>
            <p className="mt-2 whitespace-pre-wrap text-base leading-7">{item.remarks || 'No remarks recorded.'}</p>
          </section>
          {Object.entries(sections).map(([title, fields]) => (
            <section key={title}>
              <h3 className="mb-3 border-b border-slate-500/25 pb-2 font-bold">{title}</h3>
              <dl className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {Object.entries(fields).map(([label, value]) => (
                  <div key={label} className={label === 'Drop reason' ? 'col-span-full' : ''}>
                    <dt className={isLight ? 'text-xs text-slate-600' : 'text-xs text-slate-400'}>{label}</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-sm font-medium">{value === '' ? '—' : value ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}

function DropReasonDialog({ item, isLight, onClose, onConfirm }) {
  const dialogRef = useRef(null);
  const [reason, setReason] = useState(item.drop_reason || '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const cancel = () => {
    if (!saving) onClose();
  };
  useEscapeKey(cancel);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!reason.trim() || saving) return;
    setSaving(true);
    setFailed(false);
    const saved = await onConfirm(reason.trim());
    if (saved === false) {
      setFailed(true);
      setSaving(false);
    } else {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="drop-reason-title"
      onCancel={(e) => { e.preventDefault(); cancel(); }}
      onClick={(e) => { if (e.target === e.currentTarget) cancel(); }}
      className={`m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-0 shadow-2xl backdrop:bg-black/70 ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
      }`}
    >
      <form onSubmit={submit} className="p-5 space-y-4">
        <div>
          <h3 id="drop-reason-title" className="text-lg font-extrabold">Why Dropped?</h3>
          <p className={`mt-1 text-sm break-words ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            {item.sl_no && `#${item.sl_no} · `}{item.project_name || item.client_name || 'New enquiry'}
          </p>
        </div>
        <input
          aria-label="Drop reason"
          placeholder="Enter the reason for dropping this enquiry"
          required
          readOnly={saving}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 ${
            isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/15'
          }`}
        />
        {failed && <p role="alert" className="text-sm text-red-500">The server didn’t confirm the reason. Please try again.</p>}
        <div className="flex justify-end gap-2 text-sm font-bold">
          <button type="button" disabled={saving} onClick={cancel} className="rounded-xl px-4 py-2 hover:bg-slate-500/10">
            Cancel
          </button>
          <button type="submit" disabled={saving || !reason.trim()} className="rounded-xl px-4 py-2 bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50">
            {saving ? 'Saving…' : 'Confirm reason'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function DropReasonField({ value, onSave, isLight = false, fullWidth = false }) {
  const [text, setText] = useState(value || '');

  useEffect(() => {
    setText(value || '');
  }, [value]);

  const commitSave = (event) => {
    const trimmed = event.target.value.trim();
    const current = (value || '').trim();
    if (trimmed !== current) {
      onSave(trimmed || null);
    }
  };

  return (
    <div className={`${fullWidth ? 'w-full' : 'w-full min-w-[210px]'} flex flex-col gap-0.5 text-left`}>
      <label className="text-[10px] font-bold uppercase tracking-wider text-purple-500 dark:text-purple-300 px-0.5">
        Why Dropped?
      </label>
      <input
        type="text"
        value={text}
        placeholder="Enter reason why dropped..."
        onChange={(e) => setText(e.target.value)}
        onBlur={commitSave}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
          } else if (e.key === 'Escape') {
            e.target.value = value || '';
            setText(value || '');
            e.target.blur();
          }
        }}
        className={`w-full text-xs px-2 py-1 rounded-lg border transition outline-hidden ${
          isLight
            ? 'bg-purple-50 border-purple-300 text-slate-900 placeholder-purple-400 focus:border-purple-600 focus:ring-1 focus:ring-purple-500'
            : 'bg-purple-950/30 border-purple-500/40 text-purple-100 placeholder-purple-300/50 focus:border-purple-400 focus:ring-1 focus:ring-purple-400'
        }`}
      />
    </div>
  );
}

// Universal custom hook for all Enquiry modals to handle Escape key & backdrop click/release dismiss
function useModalDismiss(onClose) {
  const mouseDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.code === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const handleBackdropMouseDown = useCallback((e) => {
    mouseDownOnBackdropRef.current = (e.target === e.currentTarget);
  }, []);

  const handleBackdropMouseUp = useCallback((e) => {
    if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
      onClose();
    }
    mouseDownOnBackdropRef.current = false;
  }, [onClose]);

  const stopCardPropagation = useCallback((e) => {
    e.stopPropagation();
    mouseDownOnBackdropRef.current = false;
  }, []);

  return {
    handleBackdropMouseDown,
    handleBackdropMouseUp,
    stopCardPropagation
  };
}

function CreateEnquiryModal({ onClose, onSuccess, availableDesigners, currentUser, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [formData, setFormData] = useState({
    department: 'Signage',
    project_name: '',
    client_name: '',
    client_phone: '',
    client_email: '',
    site_location: '',
    reference: 'Direct Enquiry',
    designer_id: '',
    designer_name: '',
    start_date: new Date().toISOString().split('T')[0],
    target_date: '',
    status: 'Enquiry',
    drop_reason: '',
    remarks: ''
  });

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { changeStatus, dropDialog } = useWorkflowStatus(isLight, (_, changes) =>
    setFormData(prev => ({ ...prev, ...changes }))
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.project_name.trim() || !formData.client_name.trim()) {
      setFormError('Please enter Project Name and Client Name');
      showToast('Please enter Project Name and Client Name', 'error');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          created_by_id: currentUser?.id,
          created_by_name: currentUser?.name
        })
      });
      if (res.ok) {
        showToast('Enquiry registered successfully!', 'success');
        onSuccess();
      } else {
        const err = await res.json();
        const msg = err.error || 'Failed to save enquiry';
        setFormError(msg);
        showToast(msg, 'error');
      }
    } catch (e) {
      console.error(e);
      setFormError('Network error while saving enquiry');
      showToast('Network error while saving enquiry', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fadeIn cursor-default ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500">
              <Plus className="w-4 h-4" />
            </span>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
              Register New Customer Enquiry
            </h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {dropDialog}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Division *</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                <option value="Signage">Signage Division</option>
                <option value="Interior">Interior Division</option>
                <option value="Exterior">Exterior Division</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Start Date *</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Project Name / Requirement Title *</label>
            <input
              type="text"
              placeholder="e.g. Total Square LED Signage Board & ACP Cladding"
              value={formData.project_name}
              onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold transition focus:outline-hidden focus:border-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Client Name *</label>
              <input
                type="text"
                placeholder="e.g. Dr Joseph K / Sabeer"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold transition focus:outline-hidden focus:border-amber-500 ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Client Phone / WhatsApp</label>
              <input
                type="text"
                placeholder="e.g. +91 98471 23456"
                value={formData.client_phone}
                onChange={(e) => setFormData({ ...formData, client_phone: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold transition focus:outline-hidden focus:border-amber-500 ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Site Location / City</label>
              <input
                type="text"
                placeholder="e.g. Thodupuzha / Calicut / Ernakulam"
                value={formData.site_location}
                onChange={(e) => setFormData({ ...formData, site_location: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold transition focus:outline-hidden focus:border-amber-500 ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Lead Reference / Source</label>
              <select
                value={formData.reference}
                onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                {STANDARD_REFERENCES.map(ref => (
                  <option key={ref} value={ref}>{ref}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Assigned Designer (Optional)</label>
              <select
                value={formData.designer_id}
                onChange={(e) => {
                  const dId = e.target.value;
                  const found = availableDesigners.find(u => String(u.id) === String(dId));
                  setFormData({
                    ...formData,
                    designer_id: dId || null,
                    designer_name: found ? found.name : ''
                  });
                }}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                <option value="">Unassigned</option>
                {availableDesigners.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.specialization || 'Designer'})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Initial Status</label>
              <select
                value={formData.status}
                onChange={(e) => changeStatus(formData, e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition focus:outline-hidden ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                {formData.status && !STATUS_CONFIG[formData.status] && <option value={formData.status} disabled>{formData.status} (review required)</option>}
                {Object.keys(STATUS_CONFIG).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {isDroppedStatus(formData.status) && (
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30">
              <label className="block text-[11px] font-black uppercase text-purple-400 mb-1">Why Dropped? *</label>
              <input
                type="text"
                placeholder="Enter reason why this enquiry is dropped..."
                value={formData.drop_reason || ''}
                onChange={(e) => setFormData({ ...formData, drop_reason: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-medium transition focus:outline-hidden focus:border-purple-400 ${
                  isLight ? 'bg-white border-purple-300 text-slate-900' : 'bg-[#0d1117] border-purple-500/30 text-white'
                }`}
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Remarks &amp; Specifications</label>
            <textarea
              rows={3}
              placeholder="Enter client specifications, technical constraints, material requirements, or hold reasons..."
              value={formData.remarks}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              className={`w-full p-3 rounded-xl border text-xs font-medium transition focus:outline-hidden focus:border-amber-500 ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs transition shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Registering...' : 'Register Enquiry'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function EnquiryDetailModal({ enquiry, onClose, onSave, dropdownOptions = {}, availableDesigners, availableSupervisors, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [formData, setFormData] = useState({ ...enquiry });
  const [saving, setSaving] = useState(false);
  const { changeStatus, dropDialog } = useWorkflowStatus(isLight, (_, changes) =>
    setFormData(prev => ({ ...prev, ...changes }))
  );

  const handleSave = async () => {
    const changes = Object.fromEntries(Object.entries(formData).filter(([key, value]) => value !== enquiry[key]));
    if (!Object.keys(changes).length) return onClose();
    setSaving(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiry.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes)
      });
      if (res.ok) {
        const updatedRow = await res.json();
        showToast('Enquiry updated successfully!', 'success');
        onSave(updatedRow || formData);
      } else {
        showToast('Failed to update enquiry on server', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Error saving enquiry: ' + (e.message || 'Network error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fadeIn cursor-default ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2.5">
            <span className="p-2 rounded-xl bg-amber-500/15 text-amber-500 font-mono font-black text-sm">
              #{enquiry.sl_no}
            </span>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                {enquiry.project_name}
              </h3>
              <p className="text-[11px] text-slate-400">
                Client: {enquiry.client_name} • Division: {enquiry.department}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {dropDialog}
          {/* Workflow Milestones Status Bar */}
          {workflowHistory(enquiry.workflow_history).length > 0 && <details className="p-3 rounded-xl border border-slate-500/20 text-xs">
            <summary className="font-bold cursor-pointer">Workflow history</summary>
            <ul className="mt-2 space-y-2">{workflowHistory(enquiry.workflow_history).map((event, index) => (
              <li key={index}>{event.from_status ? event.from_status + ' → ' : ''}{event.to_status}
                <span className="ml-2 text-slate-400">{event.created_at ? new Date(event.created_at).toLocaleString() : 'Date unavailable'}</span>
              </li>
            ))}</ul>
          </details>}
          <div className="p-3 rounded-xl bg-slate-500/10 border border-slate-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-400">Status:</span>
              <select
                value={formData.status}
                onChange={(e) => changeStatus(formData, e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400 font-black border border-amber-500/30"
              >
                {formData.status && !STATUS_CONFIG[formData.status] && <option value={formData.status} disabled>{formData.status} (review required)</option>}
                {Object.keys(STATUS_CONFIG).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-1.5">
              <span className="text-slate-400">Priority:</span>
              <select
                value={formData.priority || 'Normal'}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-slate-200 font-bold border border-white/20"
              >
                {(dropdownOptions.priority?.length > 0 ? dropdownOptions.priority.map(p => p.value) : ['High', 'Normal', 'Low']).map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-400">Job Card #:</span>
              <input
                type="text"
                placeholder="e.g. JC-4263"
                value={formData.job_card_no || ''}
                onChange={(e) => setFormData({ ...formData, job_card_no: e.target.value })}
                className="px-2 py-1 rounded bg-[#0d1117] border border-emerald-500/30 text-emerald-400 font-mono font-bold text-xs w-28"
              />
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-400">Quotation #:</span>
              <input
                type="text"
                placeholder="e.g. QT-2026-089"
                value={formData.quotation_number || ''}
                onChange={(e) => setFormData({ ...formData, quotation_number: e.target.value })}
                className="px-2 py-1 rounded bg-[#0d1117] border border-amber-500/30 text-amber-400 font-mono font-bold text-xs w-28"
              />
            </div>
          </div>

          {isDroppedStatus(formData.status) && (
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30">
              <label className="block text-[11px] font-black uppercase text-purple-400 mb-1">
                Why Dropped?
              </label>
              <input
                type="text"
                placeholder="Enter reason why this enquiry was dropped..."
                value={formData.drop_reason || ''}
                onChange={(e) => setFormData({ ...formData, drop_reason: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-medium focus:outline-hidden focus:border-purple-400 ${
                  isLight ? 'bg-white border-purple-300 text-slate-900' : 'bg-[#0d1117] border-purple-500/30 text-white'
                }`}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Client Name</label>
              <input
                type="text"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Client Phone</label>
              <input
                type="text"
                value={formData.client_phone || ''}
                onChange={(e) => setFormData({ ...formData, client_phone: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Site Location</label>
              <input
                type="text"
                value={formData.site_location || ''}
                onChange={(e) => setFormData({ ...formData, site_location: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Lead Reference / Source</label>
              <select
                value={formData.reference || 'Direct Enquiry'}
                onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                {(dropdownOptions.reference?.length > 0 ? dropdownOptions.reference.map(r => r.value) : STANDARD_REFERENCES).map(ref => (
                  <option key={ref} value={ref}>{ref}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Assigned Designer</label>
              <select
                value={formData.designer_id || ''}
                onChange={(e) => {
                  const dId = e.target.value;
                  const found = availableDesigners.find(u => String(u.id) === String(dId));
                  setFormData({
                    ...formData,
                    designer_id: dId || null,
                    designer_name: found ? found.name : ''
                  });
                }}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              >
                <option value="">Unassigned</option>
                {availableDesigners.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Design Assigned Date</label>
              <input
                type="date"
                value={formData.design_assigned_date || ''}
                onChange={(e) => setFormData({ ...formData, design_assigned_date: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Design Approved Date</label>
              <input
                type="date"
                value={formData.design_approved_date || ''}
                onChange={(e) => setFormData({ ...formData, design_approved_date: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${
                  isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
                }`}
              />
            </div>
          </div>

          {formData.linked_task_id && (
            <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              isLight ? 'bg-purple-50 border-purple-200 text-slate-800' : 'bg-purple-500/10 border-purple-500/25 text-slate-200'
            }`}>
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-purple-400 shrink-0" />
                <div>
                  <span className="font-bold">Linked Design Task #{formData.linked_task_id}</span>
                  <span className="ml-2 text-[11px] uppercase font-bold text-slate-400">
                    {formData.task_status || 'pending'} • {formData.task_timer_status || 'idle'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs">
                {formData.task_first_started_at && (
                  <span className="text-[11px] text-slate-400">
                    Started: {formatDateDDMMYYYY(formData.task_first_started_at)}
                  </span>
                )}
                {formData.task_completed_at && (
                  <span className="text-[11px] text-emerald-400">
                    Done: {formatDateDDMMYYYY(formData.task_completed_at)}
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded-lg font-black ${
                  formData.task_timer_status === 'running'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : isLight ? 'bg-white text-purple-700 border border-purple-200' : 'bg-black/30 text-purple-300 border border-purple-500/30'
                }`}>
                  {formatDurationExact(getEnquiryTaskSeconds(formData))}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Remarks &amp; Detailed Interaction Notes</label>
            <textarea
              rows={4}
              value={formData.remarks || ''}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              className={`w-full p-3 rounded-xl border text-xs font-medium ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
            <button onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs transition shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}



// ==============================================================
// ERP PIPELINE ACTION MODALS (Deep Interconnections)


// ==============================================================

function AssignDesignTaskModal({ enquiry, availableDesigners, onClose, onSuccess, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [designerId, setDesignerId] = useState(enquiry.designer_id || '');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [priority, setPriority] = useState('medium');
  const [instructions, setInstructions] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!designerId) {
      setErrorMsg('Please select a designer to assign task');
      showToast('Please select a designer', 'error');
      return;
    }
    setErrorMsg('');
    const designer = availableDesigners.find(d => String(d.id) === String(designerId));
    setSubmitting(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiry.id}/assign-design-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          designer_id: designerId,
          designer_name: designer?.name,
          deadline_at: deadlineAt || null,
          priority,
          description: instructions
        })
      });
      if (res.ok) {
        showToast(`Design Task assigned to ${designer?.name}'s Workstation!`, 'success');
        onSuccess();
      } else {
        const err = await res.json();
        const msg = err.error || 'Failed to assign task';
        setErrorMsg(msg);
        showToast(msg, 'error');
      }
    } catch (e) {
      console.error(e);
      setErrorMsg('Network error assigning task');
      showToast('Network error assigning task', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 cursor-default ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`} 
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Assign Task to Designer Workstation</h3>
              <p className="text-[11px] text-slate-400">Enquiry #{enquiry.sl_no} • {enquiry.project_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        {errorMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="py-4 space-y-3.5">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Assign Designer *</label>
            <select
              value={designerId}
              onChange={e => setDesignerId(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              required
            >
              <option value="">Select Designer...</option>
              {availableDesigners.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.specialization || 'Designer'})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Priority</label>
              <select
                value={priority}
                onChange={e => setPriority(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High / Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Target Deadline</label>
              <input
                type="date"
                value={deadlineAt}
                onChange={e => setDeadlineAt(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Design Brief &amp; Instructions</label>
            <textarea
              rows={3}
              placeholder="Provide concept details, brand references, site dimensions, or specific material requirements..."
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              className={`w-full p-2.5 rounded-xl border text-xs ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white">Cancel</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black text-xs shadow-md active:scale-95 cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{submitting ? 'Assigning...' : 'Assign to Workstation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function GenerateQuotationModal({ enquiry, onClose, onSuccess, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [amount, setAmount] = useState(enquiry.quotation_amount || '');
  const [scope, setScope] = useState(enquiry.remarks || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiry.id}/create-quotation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quotation_amount: Number(amount) || 0,
          scope_of_work: scope
        })
      });
      if (res.ok) {
        showToast('Commercial quotation generated and linked in Accounts!', 'success');
        onSuccess();
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to create quotation', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Network error creating quotation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 cursor-default ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Generate Commercial Quotation</h3>
              <p className="text-[11px] text-slate-400">Client: {enquiry.client_name} • {enquiry.project_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3.5">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Estimated Quotation Amount (₹) *</label>
            <input
              type="number"
              placeholder="e.g. 145000"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-sm font-mono font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Scope of Work &amp; BOQ Summary</label>
            <textarea
              rows={3}
              value={scope}
              onChange={e => setScope(e.target.value)}
              className={`w-full p-2.5 rounded-xl border text-xs ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white">Cancel</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Generating...' : 'Generate Quote (QT)'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function ConfirmJobCardModal({ enquiry, onClose, onSuccess, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [jobCardNo, setJobCardNo] = useState(enquiry.job_card_no || `JC-${new Date().getFullYear()}-${String(enquiry.sl_no).padStart(3, '0')}`);
  const [quoteAmt, setQuoteAmt] = useState(enquiry.quotation_amount || 0);
  const [advanceAmt, setAdvanceAmt] = useState(Math.round((enquiry.quotation_amount || 0) * 0.5));
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiry.id}/confirm-job-card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_card_no: jobCardNo,
          quotation_amount: Number(quoteAmt) || 0,
          advance_received: Number(advanceAmt) || 0
        })
      });
      if (res.ok) {
        showToast(`Work confirmed! Job Card ${jobCardNo} issued and linked to Accounts.`, 'success');
        onSuccess();
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to confirm job card', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Network error confirming job card', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 cursor-default ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Confirm Work &amp; Issue Job Card (JC)</h3>
              <p className="text-[11px] text-slate-400">Initiates Production, Purchase &amp; Accounts Ledger</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3.5">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Job Card Number *</label>
            <input
              type="text"
              value={jobCardNo}
              onChange={e => setJobCardNo(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-sm font-mono font-black text-emerald-400 ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10'}`}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Total Project Amount (₹)</label>
              <input
                type="number"
                value={quoteAmt}
                onChange={e => setQuoteAmt(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Execution Advance Received (50-60%)</label>
              <input
                type="number"
                value={advanceAmt}
                onChange={e => setAdvanceAmt(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold text-emerald-400 ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10'}`}
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-400 space-y-1">
            <div className="font-bold flex items-center space-x-1">
              <Check className="w-3.5 h-3.5" />
              <span>Payment Milestone 2 (50-60% Execution Advance)</span>
            </div>
            <p className="text-slate-400 text-[10px]">
              Secures material procurement (Handover to Purchase Manager Ajeesh Vijayan) and authorizes fabrication.
            </p>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white">Cancel</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Confirming...' : 'Confirm Work & Issue JC'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function ScheduleSiteVisitModal({ enquiry, availableSupervisors, onClose, onSuccess, showToast, isLight }) {
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00 AM');
  const [supervisorId, setSupervisorId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!date) {
      showToast('Please select visit date', 'error');
      return;
    }
    const sup = availableSupervisors.find(s => String(s.id) === String(supervisorId));
    setSubmitting(true);
    try {
      const res = await fetch(`/api/enquiries/${enquiry.id}/schedule-site-visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visit_date: date,
          visit_time: time,
          supervisor_id: supervisorId || null,
          supervisor_name: sup?.name || null,
          notes
        })
      });
      if (res.ok) {
        showToast('Site visit scheduled and synchronized with Company Calendar!', 'success');
        onSuccess();
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to schedule visit', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Network error scheduling visit', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 cursor-default ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Schedule Site Visit &amp; Measurement</h3>
              <p className="text-[11px] text-slate-400">Location: {enquiry.site_location || 'N/A'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Visit Date *</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Time</label>
              <input
                type="text"
                placeholder="10:00 AM"
                value={time}
                onChange={e => setTime(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Assigned Site Supervisor / Engineer</label>
            <select
              value={supervisorId}
              onChange={e => setSupervisorId(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
            >
              <option value="">Select Supervisor...</option>
              {availableSupervisors.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.specialization || 'Supervisor'})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Inspection Notes / Tools Required</label>
            <textarea
              rows={3}
              placeholder="Laser measurement meter, ladder, scaffold check, electrical supply inspection..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className={`w-full p-2.5 rounded-xl border text-xs ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white">Cancel</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-black text-xs shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Scheduling...' : 'Post to Company Calendar'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

async function sendEnquiryWhatsApp(enquiry, userId, gateway, message, feedback = false, photo) {
  try {
    const response = await fetch(`/api/enquiries/${enquiry.id}/send-whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': String(userId) },
      body: JSON.stringify({ message: message.trim(), phone: enquiry.client_phone, sender: gateway.user?.jid, feedback, photo })
    });
    const result = await response.json();
    if (!response.ok || !result.success) return result.error || 'WhatsApp could not confirm sending.';
  } catch {
    return 'Send status unknown. Check the chat before retrying.';
  }
}

function whatsappNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const phone = /^0?\d{10}$/.test(digits) ? '91' + digits.slice(-10) : digits;
  return /^[+\d ()-]+$/.test(value || '') && /^[1-9]\d{9,14}$/.test(phone) ? phone : '';
}

function WhatsAppQuickModal({ enquiry, feedback = false, userId, onClose, onSavePhone, showToast, isLight }) {
  const [gateway, setGateway] = useState(null);
  const [pairing, setPairing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [workPhoto, setWorkPhoto] = useState('');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [photoSharingAvailable, setPhotoSharingAvailable] = useState(false);
  const gatewayPath = '/api/accounts/calendar/whatsapp/gateway-';

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const response = await fetch(gatewayPath + 'status', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error();
        const status = await response.json();
        if (controller.signal.aborted) return;
        setGateway(status);
        setOffline(false);
        if (status.connected) setPairing(false);
      } catch {
        if (!controller.signal.aborted) setOffline(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, pairing ? 2000 : 5000);
      }
    }
    refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [pairing]);
  const { handleBackdropMouseDown, handleBackdropMouseUp, stopCardPropagation } = useModalDismiss(onClose);
  const [template, setTemplate] = useState(feedback ? 'feedback' : 'welcome');
  const isFeedback = template === 'feedback';
  useEffect(() => {
    if (!isFeedback) return;
    const controller = new AbortController();
    fetch('/api/enquiries/feedback-photo-status', { signal: controller.signal, cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(status => { if (!controller.signal.aborted) setPhotoSharingAvailable(status?.available === true); })
      .catch(() => { if (!controller.signal.aborted) setPhotoSharingAvailable(false); });
    return () => controller.abort();
  }, [isFeedback]);
  const [savedPhone, setSavedPhone] = useState(enquiry.client_phone || '');
  const [draftPhone, setDraftPhone] = useState(savedPhone);
  const [savingPhone, setSavingPhone] = useState(false);
  const phone = whatsappNumber(savedPhone);

  async function savePhone() {
    const value = draftPhone.trim();
    if (savingPhone || !whatsappNumber(value)) return;
    setSavingPhone(true);
    setError('');
    if (await onSavePhone(value)) setSavedPhone(value);
    else setError('Could not save the phone number. Please try again.');
    setSavingPhone(false);
  }

  const feedbackUrl = new URL('https://avora-feedback.interext-avora.workers.dev/');
  const feedbackFields = new URLSearchParams();
  const clientName = enquiry.client_name?.trim();
  if (clientName) feedbackFields.set('name', clientName.slice(0, 150));
  const division = enquiry.department?.trim();
  if (division) feedbackFields.set('division', division);
  feedbackUrl.hash = feedbackFields.toString();

  const messages = {
    feedback: feedbackUrl.href,
    welcome: `Hello ${enquiry.client_name}, thank you for contacting Inter Ext Pvt. Ltd. We have registered your enquiry for "${enquiry.project_name}" (#${enquiry.sl_no}). Our technical team is reviewing your requirements.`,
    quote: `Dear ${enquiry.client_name}, your quotation for "${enquiry.project_name}" (${enquiry.quotation_number || 'Quotation'}) has been prepared by our estimation team. Please review the details at your convenience.`,
    site_visit: `Hello ${enquiry.client_name}, our site engineer is scheduled to conduct the on-site inspection and measurement for "${enquiry.project_name}". Please let us know if the site is accessible.`,
    job_card: `Dear ${enquiry.client_name}, thank you for confirming the project. Job Card ${enquiry.job_card_no || ''} has been issued and fabrication is initiated under Inter Ext Quality Assurance.`
  };

  const [message, setMessage] = useState(messages[template]);
  const canSend = gateway?.connected && !offline && phone && message.trim() && !sending && !preparingPhoto;

  async function selectWorkPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setPreparingPhoto(true);
    let bitmap;
    try {
      if (file.size > 20 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Choose a JPG, PNG or WebP image up to 20 MB.');
      }
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d', { alpha: false });
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let preview = canvas.toDataURL('image/jpeg', 0.8);
      if (preview.length > 860000) preview = canvas.toDataURL('image/jpeg', 0.6);
      if (preview.length > 860000 || !preview.startsWith('data:image/jpeg;base64,')) {
        throw new Error('This photo is too large to share. Choose a smaller image.');
      }
      setWorkPhoto(preview);
    } catch (error) {
      setWorkPhoto('');
      setError(error.message || 'Could not open this photo.');
    } finally {
      bitmap?.close();
      setPreparingPhoto(false);
    }
  }

  async function connect() {
    setError('');
    setPairing(true);
    if (gateway?.qr || gateway?.isConnecting) return;
    try {
      const response = await fetch(gatewayPath + 'link', { method: 'POST' });
      if (!response.ok) throw new Error();
    } catch {
      setError('Could not start pairing. Try connecting again.');
      setPairing(false);
    }
  }

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError('');
    try {
      const photo = isFeedback && workPhoto ? workPhoto.split(',')[1] : undefined;
      const error = await sendEnquiryWhatsApp({ ...enquiry, client_phone: savedPhone }, userId, gateway, message, isFeedback, photo);
      if (error) return setError(error);
      showToast('WhatsApp message sent to +' + phone, 'success');
      onClose();
    } finally {
      setSending(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs cursor-pointer"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
    >
      <div 
        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border shadow-2xl p-5 cursor-default ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}
        onClick={stopCardPropagation}
        onMouseDown={stopCardPropagation}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center space-x-2">
            <MessageCircle className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{isFeedback ? 'Send feedback link via WhatsApp?' : 'Quick WhatsApp Message'}</h3>
              <p className="mt-1 break-words text-xs">#{enquiry.sl_no || enquiry.id} · {enquiry.project_name}</p>
              <p className="mt-1 text-xs font-semibold">{enquiry.client_name}{phone && ' · +' + phone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="py-4 space-y-3.5">
          {!phone && (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
              <label htmlFor="whatsapp-recipient" className="font-bold">Client WhatsApp number</label>
              <p>Save one valid number for this enquiry. Saving won’t send a message.</p>
              <div className="flex gap-2">
                <input id="whatsapp-recipient" type="tel" value={draftPhone} disabled={savingPhone}
                  onChange={e => setDraftPhone(e.target.value)} placeholder="10 digits or +country code"
                  className="min-w-0 flex-1 rounded-lg border border-slate-500/40 bg-transparent p-2 text-sm" />
                <button type="button" disabled={savingPhone || !whatsappNumber(draftPhone.trim())} onClick={savePhone}
                  className="rounded-lg bg-amber-400 px-3 font-bold text-slate-950 disabled:opacity-50">
                  {savingPhone ? 'Saving…' : 'Save number'}
                </button>
              </div>
            </div>
          )}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
            {offline ? <p role="alert">Gateway unavailable. Reconnecting…</p>
              : !gateway ? <p>Checking WhatsApp…</p>
              : gateway.connected ? <p className="font-semibold">Sending from {gateway.user?.name} (+{gateway.user?.phone})</p>
              : pairing ? (
                <div className="space-y-2 text-center">
                  <p>On the company phone, open WhatsApp, select Linked devices, then Link a device.</p>
                  {gateway.qr ? <img className="mx-auto w-56 max-w-full rounded-lg" alt="Scan to connect WhatsApp" src={gateway.qr} />
                    : <p role="status">Waiting for a fresh QR code…</p>}
                  <button onClick={() => setPairing(false)} className="underline">Hide QR code</button>
                </div>
              ) : (
                <button onClick={connect} className="w-full rounded-lg bg-emerald-600 p-2 font-bold text-white">Connect WhatsApp via QR</button>
              )}
          </div>
          {!feedback && (
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Message Template</label>
                <select
                  value={template}
                  disabled={sending}
                  onChange={e => { setTemplate(e.target.value); setMessage(messages[e.target.value]); setError(''); }}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0d1117] border-white/10 text-white'}`}
                >
                  <option value="welcome">1. Lead Intake &amp; Welcome Acknowledgment</option>
                  <option value="site_visit">2. Site Visit &amp; Measurement Notice</option>
                  <option value="quote">3. Commercial Quotation Submission</option>
                  <option value="job_card">4. Work Confirmed &amp; Job Card Initiated</option>
                  {feedbackEligible(enquiry.status) && <option value="feedback">5. Send Feedback Link</option>}
                </select>
              </div>
          )}
          {isFeedback ? (
            <>
              <p className="rounded-xl border border-slate-500/30 p-3 text-sm break-all">{message}</p>
              <div className="space-y-2 rounded-xl border border-slate-500/30 p-3 text-sm">
                <label htmlFor="feedback-work-photo" className="block font-semibold">Work photo (optional)</label>
                <input id="feedback-work-photo" type="file" accept="image/jpeg,image/png,image/webp"
                  disabled={!photoSharingAvailable || sending || preparingPhoto} onChange={selectWorkPhoto} className="block w-full text-xs" />
                {!photoSharingAvailable && <p className="text-xs text-slate-500">Photo sharing is currently unavailable.</p>}
                {preparingPhoto && <p role="status">Preparing preview…</p>}
                {workPhoto && (
                  <>
                    <img src={workPhoto} alt="Work photo preview" className="max-h-48 rounded-lg object-contain" />
                    <button type="button" disabled={sending || preparingPhoto} onClick={() => setWorkPhoto('')} className="text-xs underline">
                      Remove photo
                    </button>
                    <p className="text-xs text-slate-500">Anyone with the link can see the photo for 90 days.</p>
                  </>
                )}
              </div>
            </>
          ) : (
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1">Message</label>
                <textarea aria-label="WhatsApp message" rows={5} maxLength={4096} disabled={sending}
                  value={message} onChange={e => setMessage(e.target.value)}
                  className={`w-full rounded-xl border p-3 text-sm ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#0d1117] border-white/10 text-white'}`} />
              </div>
          )}
          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white">Cancel</button>
            <button
              onClick={send}
              disabled={!canSend}
              className="disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs shadow-md active:scale-95 cursor-pointer flex items-center space-x-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending…' : isFeedback ? 'Send Link' : 'Send WhatsApp'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function FloatingTableScrollbar({ tableRef, onScrollBy, isLight, watchKey }) {
  const barRef = useRef(null);
  const syncSourceRef = useRef(null);
  const syncTimerRef = useRef(null);
  const [metrics, setMetrics] = useState({
    visible: false,
    left: 0,
    width: 0,
    maxScroll: 0,
    barClientWidth: 0
  });

  const markSyncSource = useCallback((source) => {
    syncSourceRef.current = source;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      syncSourceRef.current = null;
    }, 180);
  }, []);

  const syncBarFromTable = useCallback(() => {
    const tableEl = tableRef.current;
    const barEl = barRef.current;
    if (!tableEl || !barEl) return;
    const tableMax = tableEl.scrollWidth - tableEl.clientWidth;
    const barMax = barEl.scrollWidth - barEl.clientWidth;
    if (tableMax <= 0 || barMax <= 0) {
      barEl.scrollLeft = 0;
      return;
    }
    const targetLeft = (tableEl.scrollLeft / tableMax) * barMax;
    if (Math.abs(barEl.scrollLeft - targetLeft) > 0.5) {
      barEl.scrollLeft = targetLeft;
    }
  }, [tableRef]);

  const measure = useCallback(() => {
    const tableEl = tableRef.current;
    if (!tableEl) return;
    const rect = tableEl.getBoundingClientRect();
    const maxScroll = Math.max(0, tableEl.scrollWidth - tableEl.clientWidth);
    const hasOverflow = maxScroll > 2;
    const tableInView = rect.top < window.innerHeight - 24;
    const nativeBarBelowFold = rect.bottom > window.innerHeight + 4;
    const visible = hasOverflow && tableInView && nativeBarBelowFold;
    const barClientWidth = barRef.current?.clientWidth || Math.max(120, rect.width - 84);

    setMetrics((prev) => {
      if (
        prev.visible === visible &&
        Math.abs(prev.left - rect.left) < 1 &&
        Math.abs(prev.width - rect.width) < 1 &&
        Math.abs(prev.maxScroll - maxScroll) < 1 &&
        Math.abs(prev.barClientWidth - barClientWidth) < 1
      ) {
        return prev;
      }
      return { visible, left: rect.left, width: rect.width, maxScroll, barClientWidth };
    });

    if (syncSourceRef.current !== 'bar') {
      syncBarFromTable();
    }
  }, [tableRef, syncBarFromTable]);

  useEffect(() => {
    measure();
    const tableEl = tableRef.current;
    if (!tableEl) return;

    const handleTableScroll = () => {
      if (syncSourceRef.current === 'bar') return;
      markSyncSource('table');
      syncBarFromTable();
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) {
      ro.observe(tableEl);
      const innerTable = tableEl.querySelector('table');
      if (innerTable) ro.observe(innerTable);
    }

    tableEl.addEventListener('scroll', handleTableScroll, { passive: true });
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      if (ro) ro.disconnect();
      tableEl.removeEventListener('scroll', handleTableScroll);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [tableRef, measure, watchKey, markSyncSource, syncBarFromTable]);

  // Sync position immediately when bar becomes visible
  useEffect(() => {
    if (metrics.visible) {
      syncBarFromTable();
    }
  }, [metrics.visible, metrics.maxScroll, metrics.barClientWidth, syncBarFromTable]);

  const handleBarScroll = () => {
    const barEl = barRef.current;
    const tableEl = tableRef.current;
    if (!barEl || !tableEl || syncSourceRef.current === 'table') return;
    const barMax = barEl.scrollWidth - barEl.clientWidth;
    const tableMax = tableEl.scrollWidth - tableEl.clientWidth;
    if (barMax <= 0 || tableMax <= 0) return;

    markSyncSource('bar');
    const targetLeft = (barEl.scrollLeft / barMax) * tableMax;
    if (Math.abs(tableEl.scrollLeft - targetLeft) > 0.5) {
      tableEl.scrollLeft = targetLeft;
    }
  };

  const handleArrowClick = (delta) => {
    const tableEl = tableRef.current;
    if (!tableEl) return;
    // Block bar->table echo while smooth scroll animation runs
    markSyncSource('table');
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      syncSourceRef.current = null;
    }, 500);
    if (typeof onScrollBy === 'function') {
      onScrollBy(delta);
    } else {
      tableEl.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  if (!metrics.visible) return null;

  const spacerWidth = Math.max(metrics.barClientWidth, metrics.barClientWidth + metrics.maxScroll);

  return createPortal(
    <div
      style={{ left: `${metrics.left}px`, width: `${metrics.width}px` }}
      className={`fixed bottom-0 z-40 px-2 py-1.5 border-t border-x rounded-t-xl shadow-[0_-4px_16px_rgba(0,0,0,0.28)] backdrop-blur-md flex items-center gap-2 ${
        isLight
          ? 'bg-white/95 border-slate-300 text-slate-700'
          : 'bg-[#161b22]/95 border-white/15 text-slate-200'
      }`}
    >
      <button
        type="button"
        onClick={() => handleArrowClick(-420)}
        title="Scroll left"
        aria-label="Scroll table left"
        className={`p-1.5 rounded-lg border shrink-0 transition cursor-pointer active:scale-95 ${
          isLight
            ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700'
            : 'border-white/15 bg-white/5 hover:bg-white/15 text-slate-200'
        }`}
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <div
        ref={barRef}
        onScroll={handleBarScroll}
        className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden spreadsheet-scrollbar"
      >
        <div style={{ width: `${spacerWidth}px`, height: '1px' }} />
      </div>
      <button
        type="button"
        onClick={() => handleArrowClick(420)}
        title="Scroll right"
        aria-label="Scroll table right"
        className={`p-1.5 rounded-lg border shrink-0 transition cursor-pointer active:scale-95 ${
          isLight
            ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700'
            : 'border-white/15 bg-white/5 hover:bg-white/15 text-slate-200'
        }`}
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>,
    document.body
  );
}

function TaskTimeBadge({ item, nowMs, isLight }) {
  const isRunning = item.task_timer_status === 'running' && Boolean(item.task_active_started_at);
  const seconds = getEnquiryTaskSeconds(item, nowMs);
  const label = isRunning || seconds > 0 ? formatDurationExact(seconds) : 'Not started';

  return (
    <div
      className={`mt-1 inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border w-full justify-center ${
        isRunning
          ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
          : seconds > 0
          ? isLight
            ? 'bg-purple-50 text-purple-700 border-purple-200'
            : 'bg-purple-500/10 text-purple-300 border-purple-500/25'
          : isLight
          ? 'bg-slate-100 text-slate-500 border-slate-200'
          : 'bg-white/[0.04] text-slate-400 border-white/10'
      }`}
      title={`Task #${item.linked_task_id} (${item.task_status || 'pending'} • ${item.task_timer_status || 'idle'})`}
    >
      {isRunning ? (
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
      ) : (
        <Clock className="w-2.5 h-2.5 shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </div>
  );
}

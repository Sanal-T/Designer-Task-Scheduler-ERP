import React, { useState, useMemo, useEffect } from 'react';
import ProjectDashboard from './ProjectDashboard';
import { projectAdmin } from '../utils/projectWork';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Briefcase,
  Users,
  User,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Calendar,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Sparkles,
  TrendingUp,
  RotateCcw,
  Eye,
  Edit3,
  Trash2,
  Mail,
  Phone,
  Download,
  Layers,
  ArrowRight,
  ShieldCheck,
  Building2,
  Check,
  X,
  Target,
  FileCheck2,
  FileText,
  Award,
  CircleDot,
  UserPlus,
  Edit2,
  ExternalLink,
  ArrowUpDown,
  Truck
} from 'lucide-react';
import { 
  getTaskDeadlineInfo, 
  formatIndianTime, 
  formatDeadlineTime,
  formatIndianReportDate 
} from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';
import { useScrollLock } from '../utils/scrollLock';
import TaskDetailsModal from './TaskDetailsModal';
import DesignersRosterView from './DesignersRosterView';
import ConfirmModal from './ConfirmModal';
import ExecutiveLeadershipReports from './ExecutiveLeadershipReports';
import ExecutiveReportReviewModal from './ExecutiveReportReviewModal';
import CompanyWideReportingCenter from './CompanyWideReportingCenter';

function getLocalDateString(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayDateString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateString(d);
}



export default function ManagementDashboard({
  currentUser,
  allEmployees = [],
  designers = [],
  managers = [],
  director = null,
  tasks = [],
  taskTransfers = [],
  onOpenTaskModal,
  onDeleteTask,
  onUpdateTaskStatus,
  onReopenTask,
  onOpenAddDesignerModal,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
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
  const [showProjects, setShowProjects] = useState(false);
  const todayStr = getLocalDateString();
  const yesterdayStr = getYesterdayDateString();

  const isDirector = currentUser?.role === 'director';
  const isDeveloper = currentUser?.role === 'developer';
  const isMD = isDirector || (!currentUser?.name?.toLowerCase().includes('sajitha') && currentUser?.name?.toLowerCase().includes('manoj'));
  const canAssignTasks = isDirector || isDeveloper || currentUser?.role === 'management' || currentUser?.role === 'manager';

  const navigate = useNavigate();
  const location = useLocation();

  // Route URL to viewMode mapping (Reporting System is default & first)
  const getViewModeFromPath = (pathname) => {
    const clean = (pathname || '').replace(/\/+$/, '').toLowerCase();
    if (clean.endsWith('/designers') || clean.endsWith('/roster')) return 'designers';
    if (clean.endsWith('/pipeline')) return 'tasks-pipeline';
    if (clean.endsWith('/ledger')) return 'ledger-table';
    if (clean.endsWith('/cards') || clean.endsWith('/executives')) return 'executive-grid';
    if (clean.endsWith('/reports') || clean.endsWith('/executive-reports')) return 'executive-reports';
    return 'executive-reports'; // default is now first tab: Reporting System
  };

  const getPathForViewMode = (mode) => {
    switch (mode) {
      case 'designers': return '/management/designers';
      case 'tasks-pipeline': return '/management/pipeline';
      case 'ledger-table': return '/management/ledger';
      case 'executive-grid': return '/management/executives';
      case 'executive-reports':
      default: return '/management/reports';
    }
  };

  const viewMode = getViewModeFromPath(location.pathname);

  // Normalize /management to /management/reports
  useEffect(() => {
    const clean = (location.pathname || '').replace(/\/+$/, '');
    if (clean === '/management' || clean === '/management/designers') {
      navigate('/management/reports', { replace: true });
    }
  }, [location.pathname, navigate]);

  const handleViewModeChange = (newMode) => {
    navigate(getPathForViewMode(newMode), { preventScrollReset: true });
  };
  // Tier-1 Executive Leadership Direct Reports State
  const [executiveLeadershipData, setExecutiveLeadershipData] = useState(null);
  const [loadingExecutiveReports, setLoadingExecutiveReports] = useState(false);
  const [activeMDReviewReport, setActiveMDReviewReport] = useState(null);

  const fetchExecutiveReports = async () => {
    try {
      setLoadingExecutiveReports(true);
      const res = await fetch('/api/work-reports/executive-leadership');
      if (res.ok) {
        const data = await res.json();
        setExecutiveLeadershipData(data);
      }
    } catch (e) {
      console.error('Failed to load executive leadership reports:', e);
    } finally {
      setLoadingExecutiveReports(false);
    }
  };

  useEffect(() => {
    fetchExecutiveReports();
    const handleFocus = () => fetchExecutiveReports();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'inprogress' | 'completed' | 'issues'
  const [priorityFilter, setPriorityFilter] = useState('all'); // 'all' | 'high' | 'medium' | 'low'
  const [selectedManagerId, setSelectedManagerId] = useState('all'); // 'all' or specific manager id
  const [dateScope, setDateScope] = useState('all'); // 'all' | 'today' | 'yesterday' | 'custom'
  const [customStartDate, setCustomStartDate] = useState(todayStr);
  const [customEndDate, setCustomEndDate] = useState(todayStr);

  // Modals state
  const [selectedDetailsTask, setSelectedDetailsTask] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [reopenTaskItem, setReopenTaskItem] = useState(null);
  const [reopenReasonText, setReopenReasonText] = useState('Executive Management directive continuation / revision');
  const [holdTaskItem, setHoldTaskItem] = useState(null);
  const [holdReasonText, setHoldReasonText] = useState('');
  
  // Directive Inspection Pop-up Modal State
  const [directiveModal, setDirectiveModal] = useState({
    isOpen: false,
    manager: null, // null = all executives / org-wide, or specific executive manager object
    statusFilter: 'all', // 'all' | 'pending' | 'inprogress' | 'completed' | 'issues'
    priorityFilter: 'all', // 'all' | 'high' | 'medium' | 'low'
    searchQuery: '',
    sortBy: 'deadline' // 'deadline' | 'priority' | 'newest' | 'oldest'
  });

  // Lock background scrolling while directiveModal is open
  useScrollLock(directiveModal.isOpen);

  // 1. Executive Management & Managerial Staff (including Front Office & HR Managers)
  const executiveManagers = useMemo(() => {
    return (managers || []).filter(m => {
      if (!m) return false;
      const role = (m.role || '').toLowerCase();
      const spec = (m.specialization || '').toLowerCase();
      return role === 'management' || role === 'manager' || spec.includes('manager') || spec.includes('front office') || spec.includes('hr');
    }).sort((a, b) => {
      const order = [
        'general manager',
        'marketing manager',
        'project manager',
        'material cost manager',
        'material sourcing manager',
        'sourcing',
        'hr',
        'front office manager 1',
        'front office manager 2',
        'front office'
      ];
      const aSpec = (a.specialization || '').toLowerCase();
      const bSpec = (b.specialization || '').toLowerCase();
      const aIdx = order.findIndex(o => aSpec.includes(o));
      const bIdx = order.findIndex(o => bSpec.includes(o));
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [managers]);

  const executiveManagerIds = useMemo(() => {
    return new Set(executiveManagers.map(m => Number(m.id)));
  }, [executiveManagers]);

  // 2. All Directives assigned strictly to Executive Management employees
  const allManagementTasks = useMemo(() => {
    return (tasks || []).filter(t => executiveManagerIds.has(Number(t.user_id)));
  }, [tasks, executiveManagerIds]);

  // Helper to normalize executive status
  const getExecutiveStatus = (t) => {
    if (t.status === 'completed') return 'completed';
    if (t.status === 'incomplete' || (t.reason && String(t.reason).trim() !== '')) return 'issues';
    if (t.timer_status === 'running' || t.status === 'in_progress' || (t.total_active_seconds && t.total_active_seconds > 0)) {
      return 'inprogress';
    }
    return 'pending';
  };

  // 3. Filtered Directives
  const filteredTasks = useMemo(() => {
    let list = allManagementTasks;

    // Filter by Manager
    if (selectedManagerId !== 'all') {
      list = list.filter(t => Number(t.user_id) === Number(selectedManagerId));
    }

    // Filter by Date Scope
    if (dateScope === 'today') {
      list = list.filter(t => t.task_date === todayStr);
    } else if (dateScope === 'yesterday') {
      list = list.filter(t => t.task_date === yesterdayStr);
    } else if (dateScope === 'custom') {
      if (customStartDate && customEndDate) {
        list = list.filter(t => t.task_date >= customStartDate && t.task_date <= customEndDate);
      }
    }

    // Filter by Status
    if (statusFilter !== 'all') {
      list = list.filter(t => getExecutiveStatus(t) === statusFilter);
    }

    // Filter by Priority
    if (priorityFilter !== 'all') {
      list = list.filter(t => (t.priority || 'medium').toLowerCase() === priorityFilter.toLowerCase());
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => {
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const managerObj = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
        const managerNameMatch = managerObj ? (managerObj.name || '').toLowerCase().includes(q) : false;
        const managerSpecMatch = managerObj ? (managerObj.specialization || '').toLowerCase().includes(q) : false;
        const assignerMatch = (t.assigned_by_name || '').toLowerCase().includes(q);
        return titleMatch || descMatch || managerNameMatch || managerSpecMatch || assignerMatch;
      });
    }

    return list;
  }, [
    allManagementTasks,
    selectedManagerId,
    dateScope,
    customStartDate,
    customEndDate,
    statusFilter,
    priorityFilter,
    searchQuery,
    todayStr,
    yesterdayStr,
    executiveManagers
  ]);

  // Executive KPI Metrics
  const metrics = useMemo(() => {
    const totalStaff = executiveManagers.length;
    const totalTasks = allManagementTasks.length;
    const pendingTasks = allManagementTasks.filter(t => getExecutiveStatus(t) === 'pending').length;
    const inProgressTasks = allManagementTasks.filter(t => getExecutiveStatus(t) === 'inprogress').length;
    const completedTasks = allManagementTasks.filter(t => getExecutiveStatus(t) === 'completed').length;
    const issuesTasks = allManagementTasks.filter(t => getExecutiveStatus(t) === 'issues').length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return {
      totalStaff,
      totalTasks,
      pendingTasks,
      inProgressTasks,
      completedTasks,
      issuesTasks,
      completionRate
    };
  }, [executiveManagers, allManagementTasks]);

  // Handle Quick Status Change
  const handleSetStatus = (task, targetStatus) => {
    if (!onUpdateTaskStatus) return;
    if (targetStatus === 'completed') {
      onUpdateTaskStatus(task.id, 'completed', '');
    } else if (targetStatus === 'pending') {
      onUpdateTaskStatus(task.id, 'pending', '');
    } else if (targetStatus === 'issues') {
      setHoldTaskItem(task);
      setHoldReasonText(task.reason || 'Requires management clarification');
    }
  };

  // Handle Reopening Completed Task
  const handleConfirmReopen = async (e) => {
    e.preventDefault();
    if (!reopenTaskItem) return;
    if (onReopenTask) {
      await onReopenTask(reopenTaskItem.id, reopenReasonText.trim());
    }
    setReopenTaskItem(null);
  };

  // Export Executive Directives to Excel
  const handleExportData = () => {
    const headers = [
      'Directive ID',
      'Assigned Executive',
      'Designation / Role',
      'Directive Title',
      'Directives & Scope',
      'Priority',
      'Target Date',
      'Deadline',
      'Directive Status',
      'Assigned By'
    ];

    const rows = filteredTasks.map(t => {
      const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
      const statusLabel = getExecutiveStatus(t).toUpperCase();
      return [
        t.id,
        mgr?.name || t.user_name || 'Management Executive',
        mgr?.specialization || 'Management Staff',
        t.title,
        t.description || '',
        (t.priority || 'medium').toUpperCase(),
        t.task_date || '',
        t.deadline_at ? formatDeadlineTime(t.deadline_at, true) : 'None',
        statusLabel,
        t.assigned_by_name || 'Managing Director'
      ];
    });

    exportAoaToExcel([headers, ...rows], `Executive_Directives_Report_${todayStr}`);
  };

  // Directive Inspection Pop-up Handlers & Dynamic Filter Logic
  const openDirectiveModal = (manager = null, initialStatus = 'all') => {
    setDirectiveModal({
      isOpen: true,
      manager: manager,
      statusFilter: initialStatus,
      priorityFilter: 'all',
      searchQuery: '',
      sortBy: 'deadline'
    });
  };

  const closeDirectiveModal = () => {
    setDirectiveModal(prev => ({ ...prev, isOpen: false }));
  };

  useEffect(() => {
    if (!directiveModal.isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDirectiveModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [directiveModal.isOpen]);

  const modalBaseTasks = useMemo(() => {
    if (!directiveModal.isOpen) return [];
    if (directiveModal.manager) {
      return allManagementTasks.filter(t => Number(t.user_id) === Number(directiveModal.manager.id));
    }
    return allManagementTasks;
  }, [directiveModal.isOpen, directiveModal.manager, allManagementTasks]);

  const modalCounts = useMemo(() => {
    const all = modalBaseTasks.length;
    const pending = modalBaseTasks.filter(t => getExecutiveStatus(t) === 'pending').length;
    const inprogress = modalBaseTasks.filter(t => getExecutiveStatus(t) === 'inprogress').length;
    const completed = modalBaseTasks.filter(t => getExecutiveStatus(t) === 'completed').length;
    const issues = modalBaseTasks.filter(t => getExecutiveStatus(t) === 'issues').length;
    return { all, pending, inprogress, completed, issues };
  }, [modalBaseTasks]);

  const modalFilteredTasks = useMemo(() => {
    let list = [...modalBaseTasks];

    // Status filter
    if (directiveModal.statusFilter !== 'all') {
      list = list.filter(t => getExecutiveStatus(t) === directiveModal.statusFilter);
    }

    // Priority filter
    if (directiveModal.priorityFilter !== 'all') {
      list = list.filter(t => (t.priority || 'medium').toLowerCase() === directiveModal.priorityFilter);
    }

    // Search query
    if (directiveModal.searchQuery.trim()) {
      const q = directiveModal.searchQuery.trim().toLowerCase();
      list = list.filter(t => {
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const noteMatch = (t.reason || '').toLowerCase().includes(q);
        const assignerMatch = (t.assigned_by_name || '').toLowerCase().includes(q);
        const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
        const mgrNameMatch = mgr ? (mgr.name || '').toLowerCase().includes(q) : false;
        const mgrSpecMatch = mgr ? (mgr.specialization || '').toLowerCase().includes(q) : false;
        return titleMatch || descMatch || noteMatch || assignerMatch || mgrNameMatch || mgrSpecMatch;
      });
    }

    // Sorting
    list.sort((a, b) => {
      if (directiveModal.sortBy === 'priority') {
        const pMap = { high: 3, medium: 2, low: 1 };
        const pA = pMap[(a.priority || 'medium').toLowerCase()] || 2;
        const pB = pMap[(b.priority || 'medium').toLowerCase()] || 2;
        if (pA !== pB) return pB - pA;
      } else if (directiveModal.sortBy === 'newest') {
        return (b.id || 0) - (a.id || 0);
      } else if (directiveModal.sortBy === 'oldest') {
        return (a.id || 0) - (b.id || 0);
      } else {
        // default: deadline
        const dA = a.deadline_at ? new Date(a.deadline_at).getTime() : 9999999999999;
        const dB = b.deadline_at ? new Date(b.deadline_at).getTime() : 9999999999999;
        if (dA !== dB) return dA - dB;
      }
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [modalBaseTasks, directiveModal.statusFilter, directiveModal.priorityFilter, directiveModal.searchQuery, directiveModal.sortBy, executiveManagers]);

  const exportDirectiveModalExcel = () => {
    const mgrTitle = directiveModal.manager ? directiveModal.manager.name : 'All_Executives';
    const statusTitle = directiveModal.statusFilter.toUpperCase();
    const headers = [
      'Directive ID',
      'Assigned Executive',
      'Designation / Role',
      'Directive Title',
      'Directives & Scope',
      'Priority',
      'Target Date',
      'Deadline',
      'Directive Status',
      'Assigned By'
    ];

    const rows = modalFilteredTasks.map(t => {
      const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
      const statusLabel = getExecutiveStatus(t).toUpperCase();
      return [
        t.id,
        mgr?.name || t.user_name || 'Management Executive',
        mgr?.specialization || 'Management Staff',
        t.title,
        t.description || '',
        (t.priority || 'medium').toUpperCase(),
        t.task_date || '',
        t.deadline_at ? formatDeadlineTime(t.deadline_at, true) : 'None',
        statusLabel,
        t.assigned_by_name || 'Managing Director'
      ];
    });

    const safeTitle = `${mgrTitle}_Directives_${statusTitle}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    exportAoaToExcel([headers, ...rows], `${safeTitle}_${todayStr}`);
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6 animate-fade-slide">

      {/* Top Banner: Executive C-Suite Portal Header */}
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
                    isLight
                      ? 'bg-amber-50 text-amber-600 border-amber-200/80 shadow-2xs'
                      : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/30 text-amber-400'
                  }`}>
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-sm ${
                    isLight
                      ? 'bg-amber-50/80 border-amber-200/80 text-amber-700 shadow-2xs'
                      : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                  }`}>
                    <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
                    <span>Executive Management Section</span>
                  </div>
                </div>

                <h1 className={`text-base sm:text-lg lg:text-xl font-heading font-black tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  Executive & Operations Management
                </h1>
                <p className={`text-[11px] sm:text-xs max-w-2xl lg:max-w-3xl font-normal leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}>
                  Managing Director executive portal for assigning high-priority operational directives, strategic deliverables, project milestones, and commercial costing across executive managers.
                </p>
              </div>

              {/* Action Buttons: Add Profile, Assign Directive & Export */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-auto">
                {projectAdmin(currentUser) && <>
                  <button type="button" onClick={() => setShowProjects(true)}
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600">Project reports</button>
                  {showProjects && <ProjectDashboard theme={theme} onClose={() => setShowProjects(false)}
                    tasks={tasks.filter(t => designers.some(d => Number(d.id) === Number(t.user_id)))} />}
                </>}
                {onOpenAddDesignerModal && (isDirector || isDeveloper || currentUser?.role === 'manager' || currentUser?.role === 'management') && (
                  <button
                    type="button"
                    onClick={onOpenAddDesignerModal}
                    className={`ios-btn-spring px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer shadow-2xs ${
                      isLight
                        ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs'
                        : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
                    }`}
                    title="Add new executive management profile"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Profile</span>
                  </button>
                )}

                {canAssignTasks && onOpenTaskModal && (
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal(null, null, 'management')}
                    className="ios-btn-spring px-3.5 sm:px-4 py-1.5 sm:py-2 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow-md shadow-amber-500/25 flex items-center justify-center space-x-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Assign Executive Directive</span>
                  </button>
                )}
              </div>
            </div>
          </div>

      {/* C-Suite KPI Metric Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* 1. Core Executives */}
        <div className={`p-4 rounded-[22px] border transition-all ios-card-interactive ${
          isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Executives</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Users className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{metrics.totalStaff}</div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-bold mt-1">Management Staff</div>
        </div>

        {/* 2. Total Directives */}
        <button
          type="button"
          onClick={() => openDirectiveModal(null, 'all')}
          className={`text-left p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer group focus:outline-none focus:ring-2 focus:ring-blue-400/50 ${
            isLight ? 'bg-white border-slate-200 shadow-sm hover:border-blue-400/80 hover:shadow-md' : 'bg-[#161b22] border-[#30363d] hover:border-blue-500/50 hover:shadow-lg'
          }`}
          title="Click to view all organization directives in pop-up screen"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 flex items-center space-x-1">
              <span>Total Directives</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-colors">
              <Layers className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{metrics.totalTasks}</div>
          <div className="text-[11px] text-slate-400 font-semibold mt-1">Allocated Goals • Click to inspect</div>
        </button>

        {/* 3. Pending Directives */}
        <button
          type="button"
          onClick={() => openDirectiveModal(null, 'pending')}
          className={`text-left p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-400/50 ${
            isLight ? 'bg-white border-slate-200 shadow-sm hover:border-amber-400/80 hover:shadow-md' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/50 hover:shadow-lg'
          }`}
          title="Click to view all pending organization directives in pop-up screen"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center space-x-1">
              <span>Pending</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
              <Clock className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-amber-600 dark:text-amber-400">{metrics.pendingTasks}</div>
          <div className="text-[11px] text-slate-400 font-semibold mt-1">Awaiting Action • Click to inspect</div>
        </button>

        {/* 4. Active In-Progress */}
        <button
          type="button"
          onClick={() => openDirectiveModal(null, 'inprogress')}
          className={`text-left p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer group focus:outline-none focus:ring-2 focus:ring-indigo-400/50 ${
            isLight ? 'bg-white border-slate-200 shadow-sm hover:border-indigo-400/80 hover:shadow-md' : 'bg-[#161b22] border-[#30363d] hover:border-indigo-500/50 hover:shadow-lg'
          }`}
          title="Click to view all in-progress directives in pop-up screen"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center space-x-1">
              <span>In Progress</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <CircleDot className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-indigo-600 dark:text-indigo-400">{metrics.inProgressTasks}</div>
          <div className="text-[11px] text-slate-400 font-semibold mt-1">Under Execution • Click to inspect</div>
        </button>

        {/* 5. Delivered & Completed */}
        <button
          type="button"
          onClick={() => openDirectiveModal(null, 'completed')}
          className={`text-left p-4 rounded-[22px] border transition-all ios-card-interactive cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-400/50 ${
            isLight ? 'bg-white border-slate-200 shadow-sm hover:border-emerald-400/80 hover:shadow-md' : 'bg-[#161b22] border-[#30363d] hover:border-emerald-500/50 hover:shadow-lg'
          }`}
          title="Click to view all delivered/completed directives in pop-up screen"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
              <span>Delivered</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-emerald-600 dark:text-emerald-400">{metrics.completedTasks}</div>
          <div className="text-[11px] text-slate-400 font-semibold mt-1">Completed Deliverables • Click to inspect</div>
        </button>

        {/* 6. Execution Rate */}
        <div className={`p-4 rounded-[22px] border transition-all ios-card-interactive ${
          isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">Completion</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-black font-mono tracking-tight text-purple-600 dark:text-purple-400">{metrics.completionRate}%</div>
          <div className="text-[11px] text-slate-400 font-semibold mt-1">Delivery Rate</div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className={`p-4 sm:p-5 rounded-[24px] border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ios-card ${
        isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90'
      }`}>
        {(viewMode === 'tasks-pipeline' || viewMode === 'ledger-table') ? (
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search directives, goals, managers..."
                className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ios-input ${
                  isLight 
                    ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500 focus:bg-white' 
                    : 'bg-[#21262d] border-[#30363d] text-white focus:border-amber-500'
                }`}
              />
              {searchQuery && (
                <button 
                  type="button" 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter by Executive Manager */}
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold text-slate-400">Executive:</span>
              <select
                value={selectedManagerId}
                onChange={(e) => setSelectedManagerId(e.target.value)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              >
                <option value="all">All Management Executives ({executiveManagers.length})</option>
                {executiveManagers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.specialization || 'Manager'})
                  </option>
                ))}
              </select>
            </div>

            {/* Date Scope Filter */}
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold text-slate-400">Timeline:</span>
              <select
                value={dateScope}
                onChange={(e) => setDateScope(e.target.value)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              >
                <option value="all">All Time</option>
                <option value="today">Today ({todayStr})</option>
                <option value="yesterday">Yesterday ({yesterdayStr})</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </div>

            {/* Custom Date Inputs if custom scope selected */}
            {dateScope === 'custom' && (
              <div className="flex items-center space-x-2">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                  }`}
                />
                <span className="text-xs text-slate-400 font-bold">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold border ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                  }`}
                />
              </div>
            )}

            {/* Status Filter */}
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold text-slate-400">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              >
                <option value="all">All Directives</option>
                <option value="pending">Pending Execution</option>
                <option value="inprogress">Active In Progress</option>
                <option value="completed">Delivered & Completed</option>
                <option value="issues">Issues / Obstacles</option>
              </select>
            </div>
          </div>
        ) : viewMode === 'executive-grid' ? (
          <div className="flex items-center space-x-2.5 py-1">
            <span className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-black text-xs">
              <Users className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
              Executive Management Profiles
            </span>
            <span className="hidden sm:inline text-slate-400 text-xs font-medium">
              Organizational hierarchy, executive roles & direct assignments
            </span>
          </div>
        ) : (
          <div className="flex items-center space-x-2.5 py-1">
            <span className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-black text-xs">
              <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
              Executive Leadership Reporting System
            </span>
            <span className="hidden sm:inline text-slate-400 text-xs font-medium">
              Daily deliverables, logged hours & subordinate escalations
            </span>
          </div>
        )}

        {/* View Mode Switcher (Reporting System is First) */}
        <div className={`segmented-pill-track p-1 rounded-2xl border flex items-center space-x-1 shrink-0 overflow-x-auto w-full lg:w-auto scrollbar-none ${
          isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-[#21262d]/90 border-[#30363d]'
        }`}>
          {/* 1. Reporting System (FIRST TAB) */}
          <button
            type="button"
            onClick={() => handleViewModeChange('executive-reports')}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none flex items-center space-x-1.5 ${
              viewMode === 'executive-reports'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Reporting System</span>
          </button>

          {/* 2. Executive Cards */}
          <button
            type="button"
            onClick={() => handleViewModeChange('executive-grid')}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none ${
              viewMode === 'executive-grid'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            Executive Cards
          </button>

          {/* 3. Directives Pipeline */}
          <button
            type="button"
            onClick={() => handleViewModeChange('tasks-pipeline')}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none ${
              viewMode === 'tasks-pipeline'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            Directives Pipeline
          </button>

          {/* 4. Ledger View */}
          <button
            type="button"
            onClick={() => handleViewModeChange('ledger-table')}
            className={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer select-none ${
              viewMode === 'ledger-table'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            Ledger View
          </button>
        </div>
      </div>

      {/* VIEW: Reporting System (Primary Tab) */}
      {viewMode === 'executive-reports' && (
        <CompanyWideReportingCenter
          allEmployees={allEmployees.length > 0 ? allEmployees : [...managers, ...designers]}
          currentUser={currentUser}
          theme={theme}
        />
      )}

      {/* VIEW: DESIGNERS ROSTER (For General Manager & Executive Management) */}
      {viewMode === 'designers' && (
        <DesignersRosterView
          designers={designers}
          tasks={tasks}
          currentUser={currentUser}
          onOpenTaskModal={onOpenTaskModal}
          onDeleteTask={onDeleteTask}
          onOpenEditDesignerModal={onOpenEditDesignerModal}
          onSelectTask={(task) => setSelectedDetailsTask(task)}
          theme={theme}
        />
      )}

      {/* VIEW 1: Executive Profile Cards Grid */}
      {viewMode === 'executive-grid' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {executiveManagers.length === 0 ? (
            <div className="col-span-full p-8 text-center border border-dashed rounded-[24px] text-slate-400 font-semibold text-xs">
              No Executive & Operations Management staff registered yet.
            </div>
          ) : (
            executiveManagers.map((mgr) => {
              const managerTasks = filteredTasks.filter(t => Number(t.user_id) === Number(mgr.id));
              const allMgrTasks = allManagementTasks.filter(t => Number(t.user_id) === Number(mgr.id));
              const completedCount = allMgrTasks.filter(t => getExecutiveStatus(t) === 'completed').length;
              const pendingCount = allMgrTasks.filter(t => getExecutiveStatus(t) === 'pending').length;
              const inProgressCount = allMgrTasks.filter(t => getExecutiveStatus(t) === 'inprogress').length;
              const compRate = allMgrTasks.length > 0 ? Math.round((completedCount / allMgrTasks.length) * 100) : 0;

              return (
                <div
                  key={mgr.id}
                  className={`rounded-[24px] border shadow-sm p-4 sm:p-5 space-y-3.5 transition-all flex flex-col justify-between ios-card-interactive ${
                    isLight 
                      ? 'bg-white/95 border-slate-200/90 hover:border-amber-400/80 shadow-slate-200/50' 
                      : 'bg-[#161b22]/95 border-[#30363d] hover:border-amber-500/50 shadow-black/40'
                  }`}
                >
                  {/* Executive Header & Profile Strip */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <h3 className="font-heading font-black text-base text-slate-900 dark:text-white truncate">
                        {mgr.name}
                      </h3>
                      <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 truncate">
                        {mgr.specialization || 'Executive Management'}
                      </p>
                      {mgr.email && (
                        <div className="text-[10px] text-slate-400 flex items-center space-x-1.5 pt-0.5 truncate">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{mgr.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Dedicated Actions: Edit Profile & Assign Directive */}
                    <div className="flex items-center space-x-1.5 shrink-0">
                      {onOpenEditManagerModal && (isDirector || isDeveloper || currentUser?.role === 'manager' || currentUser?.role === 'management') && (
                        <button
                          type="button"
                          onClick={() => onOpenEditManagerModal(mgr)}
                          className={`ios-btn-spring p-2 rounded-xl border text-xs font-bold transition flex items-center justify-center cursor-pointer shadow-xs ${
                            isLight
                              ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                          }`}
                          title={`Edit profile for ${mgr.name}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canAssignTasks && onOpenTaskModal && (
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal(mgr.id, null, 'management')}
                          className="ios-btn-spring px-3 py-1.5 bg-gradient-to-r from-amber-500/15 to-orange-500/15 hover:from-amber-500 hover:to-orange-500 text-amber-700 hover:text-slate-950 dark:text-amber-300 dark:hover:text-slate-950 border border-amber-500/30 font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer shadow-xs"
                          title={`Assign executive directive directly to ${mgr.name}`}
                        >
                          <Plus className="w-3 h-3 stroke-[3]" />
                          <span>Assign Directive</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Executive Metric Cards Strip - Interactive Directives Drilldown */}
                  <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-50/90 dark:bg-[#21262d]/70 border border-slate-200/70 dark:border-[#30363d]/70 text-center">
                    {/* TOTAL */}
                    <button
                      type="button"
                      onClick={() => openDirectiveModal(mgr, 'all')}
                      className="ios-btn-spring group p-1.5 rounded-xl border border-transparent hover:border-slate-300 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-[#161b22] transition-all cursor-pointer text-center flex flex-col items-center justify-center focus:outline-none focus:ring-1.5 focus:ring-slate-400/50 shadow-none hover:shadow-xs"
                      title={`Click to view all (${allMgrTasks.length}) directives for ${mgr.name}`}
                    >
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                        Total
                      </div>
                      <div className="text-sm sm:text-base font-heading font-black text-slate-800 dark:text-slate-100 group-hover:scale-110 transition-transform mt-0.5">
                        {allMgrTasks.length}
                      </div>
                    </button>

                    {/* PENDING */}
                    <button
                      type="button"
                      onClick={() => openDirectiveModal(mgr, 'pending')}
                      className="ios-btn-spring group p-1.5 rounded-xl border border-transparent hover:border-amber-300/80 dark:hover:border-amber-500/50 hover:bg-amber-50/80 dark:hover:bg-amber-500/10 transition-all cursor-pointer text-center flex flex-col items-center justify-center focus:outline-none focus:ring-1.5 focus:ring-amber-400/50 shadow-none hover:shadow-xs"
                      title={`Click to view ${pendingCount} pending directives for ${mgr.name}`}
                    >
                      <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider group-hover:underline transition-colors">
                        Pending
                      </div>
                      <div className="text-sm sm:text-base font-heading font-black text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform mt-0.5">
                        {pendingCount}
                      </div>
                    </button>

                    {/* IN-PROG */}
                    <button
                      type="button"
                      onClick={() => openDirectiveModal(mgr, 'inprogress')}
                      className="ios-btn-spring group p-1.5 rounded-xl border border-transparent hover:border-indigo-300/80 dark:hover:border-indigo-500/50 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/10 transition-all cursor-pointer text-center flex flex-col items-center justify-center focus:outline-none focus:ring-1.5 focus:ring-indigo-400/50 shadow-none hover:shadow-xs"
                      title={`Click to view ${inProgressCount} in-progress directives for ${mgr.name}`}
                    >
                      <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider group-hover:underline transition-colors">
                        In-Prog
                      </div>
                      <div className="text-sm sm:text-base font-heading font-black text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform mt-0.5">
                        {inProgressCount}
                      </div>
                    </button>

                    {/* DONE */}
                    <button
                      type="button"
                      onClick={() => openDirectiveModal(mgr, 'completed')}
                      className="ios-btn-spring group p-1.5 rounded-xl border border-transparent hover:border-emerald-300/80 dark:hover:border-emerald-500/50 hover:bg-emerald-50/80 dark:hover:bg-emerald-500/10 transition-all cursor-pointer text-center flex flex-col items-center justify-center focus:outline-none focus:ring-1.5 focus:ring-emerald-400/50 shadow-none hover:shadow-xs"
                      title={`Click to view ${completedCount} completed directives for ${mgr.name}`}
                    >
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider group-hover:underline transition-colors">
                        Done
                      </div>
                      <div className="text-sm sm:text-base font-heading font-black text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform mt-0.5">
                        {completedCount}
                      </div>
                    </button>
                  </div>

                  {/* Directives List */}
                  <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center space-x-1.5">
                        <Layers className="w-3.5 h-3.5 text-amber-500" />
                        <span>Directives ({managerTasks.length})</span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        Efficiency: <span className="text-emerald-600 dark:text-emerald-400 font-black">{compRate}%</span>
                      </span>
                    </div>

                    {managerTasks.length === 0 ? (
                      <div className="py-4 px-3 text-center border border-dashed rounded-2xl border-slate-200 dark:border-slate-800 text-xs text-slate-400 font-medium space-y-1">
                        <p>No directives matching your current filter.</p>
                        {canAssignTasks && onOpenTaskModal && (
                          <button
                            type="button"
                            onClick={() => onOpenTaskModal(mgr.id, null, 'management')}
                            className="text-amber-600 dark:text-amber-400 font-bold hover:underline inline-flex items-center space-x-1 text-xs ios-btn-spring"
                          >
                            <Plus className="w-3 h-3 stroke-[3]" />
                            <span>Assign Directive Now</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {managerTasks.map((task) => {
                          const deadlineInfo = getTaskDeadlineInfo(task);
                          const currentStatus = getExecutiveStatus(task);
                          const isCompleted = currentStatus === 'completed';
                          const isIssues = currentStatus === 'issues';

                          return (
                            <div
                              key={task.id}
                              className={`p-4 rounded-[20px] border transition-all ios-card-interactive ${
                                isCompleted
                                  ? isLight 
                                    ? 'bg-slate-50/80 border-slate-200 text-slate-500 opacity-80' 
                                    : 'bg-[#1c2128]/50 border-slate-800 text-slate-400 opacity-80'
                                  : isIssues
                                    ? isLight
                                      ? 'bg-rose-50/70 border-rose-300'
                                      : 'bg-rose-950/25 border-rose-800/60'
                                    : isLight 
                                      ? 'bg-white border-slate-200 hover:border-amber-400 shadow-xs' 
                                      : 'bg-[#21262d]/90 border-[#30363d] hover:border-amber-500/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1.5 flex-1 min-w-0">
                                  {/* Title & Priority Badge */}
                                  <div className="flex items-center space-x-2 flex-wrap gap-1">
                                    <h4 className={`text-xs sm:text-sm font-extrabold truncate ${
                                      isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                                    }`}>
                                      {task.title}
                                    </h4>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                      task.priority === 'high' 
                                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30' 
                                        : task.priority === 'low'
                                          ? 'bg-slate-500/10 text-slate-500'
                                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                    }`}>
                                      {task.priority || 'medium'}
                                    </span>
                                    {task.is_midday === 1 && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-600 text-white shadow-xs">
                                        Executive Urgent
                                      </span>
                                    )}
                                  </div>

                                  {/* Strategic Description / Deliverables */}
                                  {task.description && (
                                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                      {task.description}
                                    </p>
                                  )}

                                  {/* Issue note if held */}
                                  {task.reason && isIssues && (
                                    <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center space-x-1.5">
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Obstacle: {task.reason}</span>
                                    </div>
                                  )}

                                  {/* Meta Details Strip (Target Date, Deadline Countdown, Assigner) */}
                                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] sm:text-[11px] text-slate-400 font-semibold">
                                    <span className="flex items-center space-x-1">
                                      <Calendar className="w-3 h-3 text-slate-400" />
                                      <span>Date: {task.task_date || todayStr}</span>
                                    </span>

                                    {deadlineInfo && (
                                      <span className={`flex items-center space-x-1 font-bold ${
                                        deadlineInfo.isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                                      }`}>
                                        <Clock className="w-3 h-3" />
                                        <span>{deadlineInfo.countdownText}</span>
                                      </span>
                                    )}

                                    {task.assigned_by_name && (
                                      <span className="text-amber-600 dark:text-amber-400 font-bold">
                                        Assigned by: {task.assigned_by_name}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Executive Action Suite */}
                                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                                  {/* Quick Status Selector Pill */}
                                  <select
                                    value={currentStatus}
                                    onChange={(e) => handleSetStatus(task, e.target.value)}
                                    className={`text-[10px] sm:text-[11px] font-black uppercase py-1 px-2.5 rounded-xl border focus:outline-none transition cursor-pointer ${
                                      isCompleted
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                        : isIssues
                                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                          : currentStatus === 'inprogress'
                                            ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                    }`}
                                    title="Update directive execution status"
                                  >
                                    <option value="pending">Pending</option>
                                    <option value="inprogress">In Progress</option>
                                    <option value="completed">Completed</option>
                                    <option value="issues">Issues / Hold</option>
                                  </select>

                                  <div className="flex items-center space-x-1">
                                    {/* View Full Details */}
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDetailsTask(task)}
                                      className={`ios-btn-spring p-2 rounded-xl border transition cursor-pointer ${
                                        isLight 
                                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' 
                                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                                      }`}
                                      title="Inspect Full Directive Details"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>

                                    {/* Edit Directive */}
                                    {canAssignTasks && onOpenTaskModal && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenTaskModal(mgr.id, task, 'management')}
                                        className={`ios-btn-spring p-2 rounded-xl border transition cursor-pointer ${
                                          isLight 
                                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' 
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                                        }`}
                                        title="Edit Directive Details"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    )}

                                    {/* Delete Directive */}
                                    {canAssignTasks && onDeleteTask && (
                                      <button
                                        type="button"
                                        onClick={() => setTaskToDelete(task)}
                                        className="ios-btn-spring p-2 rounded-xl border border-transparent hover:border-rose-500/30 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                        title="Delete Directive"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Sourcing Hub Quick Launch for Material Sourcing Manager */}
                    {(mgr.specialization?.toLowerCase().includes('sourcing') || mgr.name?.toLowerCase().includes('ajeesh')) && (
                      <button
                        type="button"
                        onClick={() => navigate('/sourcing/allocations')}
                        className="w-full mt-3 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs flex items-center justify-center space-x-2 shadow-sm cursor-pointer transition active:scale-95"
                      >
                        <Truck className="w-4 h-4" />
                        <span>Open Material Sourcing & Fleet Hub &rarr;</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
        </div>
      )}

      {/* VIEW 2: Kanban Pipeline View */}
      {viewMode === 'tasks-pipeline' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {/* Column 1: Pending Execution */}
          <div className={`p-4 sm:p-5 rounded-[26px] border flex flex-col space-y-3.5 ios-card ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4 stroke-[2.5]" /> Pending ({filteredTasks.filter(t => getExecutiveStatus(t) === 'pending').length})
              </span>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
              {filteredTasks.filter(t => getExecutiveStatus(t) === 'pending').map(t => {
                const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
                return (
                  <div key={t.id} className={`p-3.5 rounded-[20px] border transition-all ios-card-interactive ${
                    isLight ? 'bg-slate-50/90 border-slate-200 hover:border-amber-400' : 'bg-[#21262d] border-[#30363d] hover:border-amber-500/40'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-amber-600 dark:text-amber-400 font-black uppercase mb-1">
                      <span>{mgr?.name || 'Executive'}</span>
                      <span className="font-mono text-slate-400">#{t.id}</span>
                    </div>
                    <h4 className="text-xs font-bold mb-1">{t.title}</h4>
                    {t.description && <p className="text-[11px] text-slate-400 line-clamp-2 mb-2 leading-relaxed">{t.description}</p>}
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                      <span>{t.task_date}</span>
                      <button type="button" onClick={() => setSelectedDetailsTask(t)} className="text-amber-600 dark:text-amber-400 font-bold hover:underline cursor-pointer ios-btn-spring">
                        Details &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: In Progress */}
          <div className={`p-4 sm:p-5 rounded-[26px] border flex flex-col space-y-3.5 ios-card ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <CircleDot className="w-4 h-4 stroke-[2.5]" /> In Progress ({filteredTasks.filter(t => getExecutiveStatus(t) === 'inprogress').length})
              </span>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
              {filteredTasks.filter(t => getExecutiveStatus(t) === 'inprogress').map(t => {
                const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
                return (
                  <div key={t.id} className={`p-3.5 rounded-[20px] border transition-all ios-card-interactive ${
                    isLight ? 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-400' : 'bg-indigo-950/20 border-indigo-800/60'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-indigo-600 dark:text-indigo-400 font-black uppercase mb-1">
                      <span>{mgr?.name || 'Executive'}</span>
                      <span className="font-mono text-slate-400">#{t.id}</span>
                    </div>
                    <h4 className="text-xs font-bold mb-1">{t.title}</h4>
                    {t.description && <p className="text-[11px] text-slate-400 line-clamp-2 mb-2 leading-relaxed">{t.description}</p>}
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                      <span>Under Execution</span>
                      <button type="button" onClick={() => setSelectedDetailsTask(t)} className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer ios-btn-spring">
                        Details &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 3: Issues / Blockers */}
          <div className={`p-4 sm:p-5 rounded-[26px] border flex flex-col space-y-3.5 ios-card ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 stroke-[2.5]" /> Issues & Hold ({filteredTasks.filter(t => getExecutiveStatus(t) === 'issues').length})
              </span>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
              {filteredTasks.filter(t => getExecutiveStatus(t) === 'issues').map(t => {
                const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
                return (
                  <div key={t.id} className={`p-3.5 rounded-[20px] border transition-all ios-card-interactive ${
                    isLight ? 'bg-rose-50/70 border-rose-300' : 'bg-rose-950/20 border-rose-800/60'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-rose-600 dark:text-rose-400 font-black uppercase mb-1">
                      <span>{mgr?.name || 'Executive'}</span>
                      <span className="font-mono text-slate-400">#{t.id}</span>
                    </div>
                    <h4 className="text-xs font-bold mb-1">{t.title}</h4>
                    {t.reason && <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mb-2">Obstacle: {t.reason}</p>}
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                      <span>{t.task_date}</span>
                      <button type="button" onClick={() => setSelectedDetailsTask(t)} className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer ios-btn-spring">
                        Details &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 4: Completed & Delivered */}
          <div className={`p-4 sm:p-5 rounded-[26px] border flex flex-col space-y-3.5 ios-card ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" /> Delivered ({filteredTasks.filter(t => getExecutiveStatus(t) === 'completed').length})
              </span>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
              {filteredTasks.filter(t => getExecutiveStatus(t) === 'completed').map(t => {
                const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
                return (
                  <div key={t.id} className={`p-3.5 rounded-[20px] border transition-all opacity-85 ios-card-interactive ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-emerald-600 dark:text-emerald-400 font-black uppercase mb-1">
                      <span>{mgr?.name || 'Executive'}</span>
                      <span className="font-mono text-slate-400">#{t.id}</span>
                    </div>
                    <h4 className="text-xs font-bold line-through text-slate-400 mb-1">{t.title}</h4>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                      <span>{t.task_date}</span>
                      <button type="button" onClick={() => setSelectedDetailsTask(t)} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer">
                        Details &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}


      {/* VIEW 3: Executive Ledger Table */}
      {viewMode === 'ledger-table' && (
        <div className={`rounded-[26px] border overflow-hidden shadow-sm ios-card ${
          isLight ? 'bg-white/95 border-slate-200/90' : 'bg-[#161b22]/95 border-[#30363d]'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className={`border-b font-black uppercase text-[11px] tracking-wider ${
                  isLight ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-[#21262d] text-slate-400 border-[#30363d]'
                }`}>
                  <th className="py-4 px-4 font-mono">ID</th>
                  <th className="py-4 px-4">Executive Manager</th>
                  <th className="py-4 px-4">Directive / Goal</th>
                  <th className="py-4 px-4">Priority</th>
                  <th className="py-4 px-4">Date</th>
                  <th className="py-4 px-4">Deadline</th>
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#30363d]">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400 font-medium">
                      No management directives found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((t) => {
                    const mgr = executiveManagers.find(m => Number(m.id) === Number(t.user_id));
                    const deadlineInfo = getTaskDeadlineInfo(t);
                    const currentStatus = getExecutiveStatus(t);
                    const isCompleted = currentStatus === 'completed';

                    return (
                      <tr key={t.id} className={`hover:bg-amber-500/5 transition ${
                        isCompleted ? 'opacity-70' : ''
                      }`}>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-400">#{t.id}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{mgr?.name || t.user_name || 'Manager'}</div>
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">{mgr?.specialization || 'Management'}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className={`font-bold text-sm ${isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>{t.title}</div>
                          {t.description && <div className="text-[11px] text-slate-400 truncate max-w-sm mt-0.5">{t.description}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            t.priority === 'high' 
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' 
                              : t.priority === 'low'
                                ? 'bg-slate-500/10 text-slate-500'
                                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          }`}>
                            {t.priority || 'medium'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-500">{t.task_date || todayStr}</td>
                        <td className="py-3.5 px-4">
                          {deadlineInfo ? (
                            <span className={`font-bold text-[11px] ${deadlineInfo.isOverdue ? 'text-rose-600' : 'text-amber-600'}`}>
                              {deadlineInfo.countdownText}
                            </span>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isCompleted 
                              ? 'bg-emerald-500/10 text-emerald-600' 
                              : currentStatus === 'inprogress' 
                                ? 'bg-indigo-500/10 text-indigo-600'
                                : currentStatus === 'issues'
                                  ? 'bg-rose-500/10 text-rose-600'
                                  : 'bg-amber-500/10 text-amber-600'
                          }`}>
                            {isCompleted ? 'Completed' : currentStatus === 'inprogress' ? 'In Progress' : currentStatus === 'issues' ? 'Issues' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              type="button"
                              onClick={() => setSelectedDetailsTask(t)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:text-amber-500 cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canAssignTasks && onOpenTaskModal && (
                              <button
                                type="button"
                                onClick={() => onOpenTaskModal(t.user_id, t, 'management')}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:text-amber-500 cursor-pointer"
                                title="Edit Directive"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canAssignTasks && onDeleteTask && (
                              <button
                                type="button"
                                onClick={() => setTaskToDelete(t)}
                                className="p-1.5 rounded-lg border border-transparent hover:border-rose-500/30 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete Directive"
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
              </tbody>
            </table>
          </div>
        </div>
      )}


      {/* Managing Director Executive Report Review Modal */}
      {activeMDReviewReport && (
        <ExecutiveReportReviewModal
          isOpen={Boolean(activeMDReviewReport)}
          report={activeMDReviewReport}
          currentUser={currentUser}
          theme={theme}
          onClose={() => setActiveMDReviewReport(null)}
          onSuccess={() => {
            fetchExecutiveReports();
          }}
        />
      )}

      {/* Executive Directives Drilldown / Inspection Modal */}
      {directiveModal.isOpen && typeof document !== 'undefined' && createPortal(
        <div 
          onClick={closeDirectiveModal}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 md:p-6 modal-backdrop-overlay animate-backdrop-fade overscroll-contain modal-scroll-lock"
        >
          <div 
            className={`w-full max-w-5xl h-auto max-h-[85vh] sm:max-h-[88vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 my-auto ${
              isLight 
                ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20' 
                : 'bg-[#161b22] border-[#30363d] text-white shadow-black/80'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={`px-5 py-4 sm:px-6 sm:py-5 border-b flex flex-row items-center justify-between gap-3 shrink-0 ${
              isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#1c2128]/80 border-[#30363d]'
            }`}>
              <div className="flex items-center space-x-3.5 min-w-0 flex-1">
                <div className={`h-11 w-11 sm:h-12 sm:w-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner ${
                  directiveModal.manager
                    ? isLight
                      ? 'bg-amber-100/80 border-amber-300 text-amber-800'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : isLight
                      ? 'bg-blue-100/80 border-blue-300 text-blue-800'
                      : 'bg-blue-500/20 border-blue-400/40 text-blue-300'
                }`}>
                  {directiveModal.manager ? (
                    <span className="font-heading font-black text-sm sm:text-base">
                      {directiveModal.manager.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </span>
                  ) : (
                    <Layers className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
                  )}
                </div>

                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center space-x-2 flex-wrap gap-1">
                    <h2 className="text-base sm:text-lg font-heading font-black truncate">
                      {directiveModal.manager ? directiveModal.manager.name : 'Organization Executive Directives'}
                    </h2>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-400/30 text-amber-300'
                    }`}>
                      {directiveModal.manager ? (directiveModal.manager.specialization || 'Management Staff') : 'Executive Directory'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                    {directiveModal.manager?.email && <span>{directiveModal.manager.email} • </span>}
                    <span>{modalFilteredTasks.length} Directives shown</span>
                  </p>
                </div>
              </div>

              {/* Action buttons (Export, Assign Directive, Close) */}
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={exportDirectiveModalExcel}
                  className={`h-9 px-3 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 cursor-pointer active:scale-95 ${
                    isLight 
                      ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs' 
                      : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-200'
                  }`}
                  title="Export this list of directives to Excel"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Excel Export</span>
                  <span className="sm:hidden">Export</span>
                </button>

                {canAssignTasks && onOpenTaskModal && (
                  <button
                    type="button"
                    onClick={() => {
                      const mgrId = directiveModal.manager ? directiveModal.manager.id : null;
                      closeDirectiveModal();
                      onOpenTaskModal(mgrId, null, 'management');
                    }}
                    className="h-9 px-3.5 btn-premium-primary text-white font-extrabold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer shadow-sm ios-btn-spring select-none"
                    title="Assign a new directive"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Assign Directive</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={closeDirectiveModal}
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center transition cursor-pointer active:scale-95 ${
                    isLight 
                      ? 'hover:bg-slate-200 border-slate-200 text-slate-600' 
                      : 'hover:bg-[#30363d] border-[#30363d] text-slate-400 hover:text-white'
                  }`}
                  title="Close pop-up (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Navigation Bar & Switcher Tabs */}
            <div className={`px-5 py-3.5 sm:px-6 border-b space-y-2.5 shrink-0 ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              {/* Status Switcher Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setDirectiveModal(prev => ({ ...prev, statusFilter: 'all' }))}
                  className={`h-8 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 active:scale-95 ${
                    directiveModal.statusFilter === 'all'
                      ? isLight ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm'
                      : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>All Directives</span>
                  <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    directiveModal.statusFilter === 'all'
                      ? isLight ? 'bg-white/20 text-white' : 'bg-slate-900/20 text-slate-900'
                      : isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-700 text-slate-300'
                  }`}>
                    {modalCounts.all}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDirectiveModal(prev => ({ ...prev, statusFilter: 'pending' }))}
                  className={`h-8 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 active:scale-95 ${
                    directiveModal.statusFilter === 'pending'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : isLight ? 'bg-amber-50 hover:bg-amber-100/80 text-amber-700 border border-amber-200' : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Pending</span>
                  <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    directiveModal.statusFilter === 'pending' ? 'bg-slate-950/20 text-slate-950 font-black' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}>
                    {modalCounts.pending}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDirectiveModal(prev => ({ ...prev, statusFilter: 'inprogress' }))}
                  className={`h-8 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 active:scale-95 ${
                    directiveModal.statusFilter === 'inprogress'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : isLight ? 'bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200' : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                  }`}
                >
                  <CircleDot className="w-3.5 h-3.5" />
                  <span>In Progress</span>
                  <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    directiveModal.statusFilter === 'inprogress' ? 'bg-white/20 text-white font-black' : 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                  }`}>
                    {modalCounts.inprogress}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDirectiveModal(prev => ({ ...prev, statusFilter: 'completed' }))}
                  className={`h-8 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 active:scale-95 ${
                    directiveModal.statusFilter === 'completed'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : isLight ? 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border border-emerald-200' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Delivered / Done</span>
                  <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    directiveModal.statusFilter === 'completed' ? 'bg-white/20 text-white font-black' : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  }`}>
                    {modalCounts.completed}
                  </span>
                </button>

                {modalCounts.issues > 0 && (
                  <button
                    type="button"
                    onClick={() => setDirectiveModal(prev => ({ ...prev, statusFilter: 'issues' }))}
                    className={`h-8 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 active:scale-95 ${
                      directiveModal.statusFilter === 'issues'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : isLight ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200' : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Issues / Held</span>
                    <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-rose-500/20">
                      {modalCounts.issues}
                    </span>
                  </button>
                )}
              </div>

              {/* Search, Priority & Sort Filters Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
                {/* Search Bar */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={directiveModal.searchQuery}
                    onChange={(e) => setDirectiveModal(prev => ({ ...prev, searchQuery: e.target.value }))}
                    placeholder="Search directives, deliverables, notes..."
                    className={`w-full h-8 pl-8 pr-8 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                      isLight 
                        ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500 focus:bg-white' 
                        : 'bg-[#21262d] border-[#30363d] text-white focus:border-amber-500'
                    }`}
                  />
                  {directiveModal.searchQuery && (
                    <button
                      type="button"
                      onClick={() => setDirectiveModal(prev => ({ ...prev, searchQuery: '' }))}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Priority & Sort Filters */}
                <div className="flex items-center space-x-2 shrink-0">
                  {/* Priority Selector */}
                  <div className="flex items-center space-x-1.5 text-xs">
                    <span className="text-[11px] font-bold text-slate-400">Priority:</span>
                    <select
                      value={directiveModal.priorityFilter}
                      onChange={(e) => setDirectiveModal(prev => ({ ...prev, priorityFilter: e.target.value }))}
                      className={`h-8 px-2.5 rounded-xl text-xs font-bold border focus:outline-none cursor-pointer ${
                        isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                      }`}
                    >
                      <option value="all">All Priorities</option>
                      <option value="high">High Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="low">Low Priority</option>
                    </select>
                  </div>

                  {/* Sort By */}
                  <div className="flex items-center space-x-1.5 text-xs">
                    <span className="text-[11px] font-bold text-slate-400">Sort:</span>
                    <select
                      value={directiveModal.sortBy}
                      onChange={(e) => setDirectiveModal(prev => ({ ...prev, sortBy: e.target.value }))}
                      className={`h-8 px-2.5 rounded-xl text-xs font-bold border focus:outline-none cursor-pointer ${
                        isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                      }`}
                    >
                      <option value="deadline">Deadline (Earliest)</option>
                      <option value="priority">Priority (Highest)</option>
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Directives Cards List (Scrollable with min-h-0) */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-3.5">
              {modalFilteredTasks.length === 0 ? (
                <div className="py-8 sm:py-10 px-4 text-center space-y-3 border border-dashed rounded-2xl border-slate-200 dark:border-slate-800 my-auto">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                    <Layers className="w-5 h-5 stroke-[2]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                      No directives found matching this criteria
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      {directiveModal.statusFilter !== 'all' 
                        ? `There are currently 0 directives in "${directiveModal.statusFilter.toUpperCase()}" status.`
                        : 'No directives have been allocated yet under this selection.'}
                    </p>
                  </div>
                  {canAssignTasks && onOpenTaskModal && (
                    <button
                      type="button"
                      onClick={() => {
                        const mgrId = directiveModal.manager ? directiveModal.manager.id : null;
                        closeDirectiveModal();
                        onOpenTaskModal(mgrId, null, 'management');
                      }}
                      className="px-4 py-2 btn-premium-primary text-white font-extrabold text-xs rounded-xl transition inline-flex items-center space-x-1.5 cursor-pointer shadow-sm ios-btn-spring select-none mt-1"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Assign Directive Now</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {modalFilteredTasks.map((task) => {
                    const deadlineInfo = getTaskDeadlineInfo(task);
                    const currentStatus = getExecutiveStatus(task);
                    const isCompleted = currentStatus === 'completed';
                    const isIssues = currentStatus === 'issues';
                    const mgr = executiveManagers.find(m => Number(m.id) === Number(task.user_id));

                    return (
                      <div
                        key={task.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                          isCompleted
                            ? isLight 
                              ? 'bg-slate-50/80 border-slate-200 text-slate-500 opacity-90' 
                              : 'bg-[#1c2128]/50 border-slate-800 text-slate-400 opacity-90'
                            : isIssues
                              ? isLight
                                ? 'bg-rose-50/70 border-rose-300 shadow-xs'
                                : 'bg-rose-950/25 border-rose-800/60 shadow-xs'
                              : isLight 
                                ? 'bg-white border-slate-200 hover:border-amber-400/80 shadow-xs hover:shadow-md' 
                                : 'bg-[#21262d]/90 border-[#30363d] hover:border-amber-500/50 hover:shadow-lg'
                        }`}
                      >
                        {/* Task Top Bar: Title, Priority, Status Dropdown */}
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center space-x-2 flex-wrap gap-1">
                                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                  #{task.id}
                                </span>
                                <h4 className={`text-sm font-extrabold truncate ${
                                  isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                                }`}>
                                  {task.title}
                                </h4>
                              </div>

                              {/* Executive Assigned pill (shown if opened org-wide or has manager) */}
                              {mgr && !directiveModal.manager && (
                                <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                                  <User className="w-3 h-3 text-amber-500 shrink-0" />
                                  <span>{mgr.name} ({mgr.specialization || 'Executive'})</span>
                                </div>
                              )}
                            </div>

                            {/* Priority Badge */}
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider shrink-0 ${
                              task.priority === 'high' 
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30' 
                                : task.priority === 'low'
                                  ? 'bg-slate-500/10 text-slate-500'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                            }`}>
                              {task.priority || 'medium'}
                            </span>
                          </div>

                          {/* Task Scope / Deliverables */}
                          {task.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                              {task.description}
                            </p>
                          )}

                          {/* Held Obstacle notice */}
                          {task.reason && isIssues && (
                            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center space-x-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>Obstacle: {task.reason}</span>
                            </div>
                          )}
                        </div>

                        {/* Metadata Strip & Actions */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-semibold">
                            <span className="flex items-center space-x-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              <span>{task.task_date || todayStr}</span>
                            </span>

                            {deadlineInfo && (
                              <span className={`flex items-center space-x-1 font-bold ${
                                deadlineInfo.isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                              }`}>
                                <Clock className="w-3 h-3" />
                                <span>{deadlineInfo.countdownText}</span>
                              </span>
                            )}

                            {task.assigned_by_name && (
                              <span className="text-slate-500 dark:text-slate-400 font-medium truncate max-w-[150px]">
                                By: {task.assigned_by_name}
                              </span>
                            )}
                          </div>

                          {/* Interactive Status Selector & Action Toolbar */}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            {/* Inline Status Dropdown */}
                            <select
                              value={currentStatus}
                              onChange={(e) => handleSetStatus(task, e.target.value)}
                              className={`text-xs font-black uppercase py-1 px-2.5 rounded-xl border focus:outline-none transition cursor-pointer ${
                                isCompleted
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : isIssues
                                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                    : currentStatus === 'inprogress'
                                      ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                              }`}
                              title="Update directive execution status"
                            >
                              <option value="pending">Pending</option>
                              <option value="inprogress">In Progress</option>
                              <option value="completed">Completed</option>
                              <option value="issues">Issues / Hold</option>
                            </select>

                            {/* Toolbar Buttons */}
                            <div className="flex items-center space-x-1">
                              <button
                                type="button"
                                onClick={() => setSelectedDetailsTask(task)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:text-amber-500 cursor-pointer transition active:scale-95"
                                title="View Directive Details & History"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {canAssignTasks && onOpenTaskModal && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTaskModal(task.user_id, task, 'management')}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:text-amber-500 cursor-pointer transition active:scale-95"
                                  title="Edit Directive"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canAssignTasks && onDeleteTask && (
                                <button
                                  type="button"
                                  onClick={() => setTaskToDelete(task)}
                                  className="p-1.5 rounded-lg border border-transparent hover:border-rose-500/30 text-slate-400 hover:text-rose-600 cursor-pointer transition active:scale-95"
                                  title="Delete Directive"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className={`px-5 py-3.5 sm:px-6 border-t flex items-center justify-between gap-4 shrink-0 text-xs font-semibold ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#1c2128]/80 border-[#30363d] text-slate-400'
            }`}>
              <div className="flex items-center space-x-2">
                <span>Showing <strong className="text-slate-900 dark:text-white font-mono">{modalFilteredTasks.length}</strong> directives</span>
                {modalCounts.all > 0 && (
                  <span className="hidden sm:inline text-slate-400">
                    • Efficiency: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{Math.round((modalCounts.completed / modalCounts.all) * 100)}%</strong>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={closeDirectiveModal}
                className={`px-4 py-1.5 rounded-xl font-bold border transition cursor-pointer active:scale-95 ${
                  isLight ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs' : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-white'
                }`}
              >
                Close Window
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Task Details Modal */}
      {selectedDetailsTask && (
        <TaskDetailsModal
          task={selectedDetailsTask}
          currentUser={currentUser}
          onClose={() => setSelectedDetailsTask(null)}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onReopenTask={onReopenTask}
          onEditTask={onOpenTaskModal ? ((task) => onOpenTaskModal(task.user_id, task, 'management')) : null}
          onDeleteTask={onDeleteTask}
          theme={theme}
        />
      )}

      {/* Confirm Directive Deletion Modal */}
      {taskToDelete && (
        <ConfirmModal
          isOpen={true}
          title="Delete Executive Directive"
          message={`Are you sure you want to permanently delete directive "${taskToDelete.title}"?`}
          confirmLabel="Delete Directive"
          confirmVariant="danger"
          onConfirm={() => {
            if (onDeleteTask) onDeleteTask(taskToDelete.id);
            setTaskToDelete(null);
          }}
          onClose={() => setTaskToDelete(null)}
          theme={theme}
        />
      )}

      {/* Hold / Obstacle Directive Modal */}
      {holdTaskItem && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onClick={() => setHoldTaskItem(null)}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl relative overflow-hidden transition-all ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-300/50' : 'bg-[#161b22] border-white/15 text-white shadow-black/80'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/25">
                  <AlertCircle className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Hold Directive / Report Obstacle
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Provide reason or required management clarification
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHoldTaskItem(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 mb-3.5 text-xs">
              <div className="font-bold text-slate-800 dark:text-slate-200">{`#${holdTaskItem.id} ${holdTaskItem.title}`}</div>
              {holdTaskItem.user_name && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Assigned: {holdTaskItem.user_name}</div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (onUpdateTaskStatus && holdTaskItem) {
                  onUpdateTaskStatus(holdTaskItem.id, 'incomplete', holdReasonText.trim() || 'Executive hold');
                }
                setHoldTaskItem(null);
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Obstacle / Reason for Hold *
                </label>
                <textarea
                  rows="3"
                  required
                  autoFocus
                  placeholder="Specify reason for holding directive, required approvals or clarification..."
                  value={holdReasonText}
                  onChange={(e) => setHoldReasonText(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-black/30 border-white/10 text-white'
                  }`}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setHoldTaskItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/10 font-bold hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-black bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-500/25 transition cursor-pointer"
                >
                  Confirm Hold
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Users, Plus, Calendar, CheckCircle2, Clock, AlertTriangle, 
  Trash2, UserPlus, Flame, Search, Layers, TrendingUp,
  LayoutGrid, Kanban, ShieldCheck, Edit3, Settings, Mail, Coffee, Play, Pause, Square, History, FileText, Download, Share2, Eye, Palette, Ruler, XCircle, Briefcase, FileSpreadsheet, ChevronDown, ChevronUp, Bell,
  ChevronLeft, ChevronRight, Zap, RotateCcw
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import TaskDetailsModal from './TaskDetailsModal';
import StaffTimeAnalytics from './StaffTimeAnalytics';
import WorkTransferDetailsModal from './WorkTransferDetailsModal';
import DesignTimeTrackerDailyReportModal from './DesignTimeTrackerDailyReportModal';
import { getTaskDeadlineInfo, getEffectiveDeadline, getPersonDeduplicatedActiveSeconds, getUserAssociatedTasks, isBreakTask, isBreakActivity } from '../utils/timeUtils';
import { isSeniorDesigner } from './DesignerPopup';

export default function ManagerDashboard({ 
  currentUser = null,
  designers = [], 
  managers = [],
  tasks = [], 
  taskTransfers = [], 
  onOpenTaskModal, 
  onOpenAddDesignerModal, 
  onOpenEditDesignerModal, 
  onOpenEditManagerModal,
  onDeleteTask, 
  selectedDate, 
  setSelectedDate, 
  theme, 
  onUpdateTaskStatus, 
  onReopenTask,
  onRespondTransfer, 
  onUndo, 
  onRedo, 
  canUndo, 
  canRedo, 
  onOpenHistory, 
  historyCount = 0, 
  onExportCsv 
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const isShyamMurali = (currentUser?.name || '').trim().toLowerCase() === 'shyam murali';
  const rawViewMode = searchParams.get('tab');
  const viewMode = isShyamMurali ? 'pipeline' : (rawViewMode || 'roster');

  // Details Modal State
  const [selectedDetailsTask, setSelectedDetailsTask] = useState(null);
  const [selectedDetailsTransfer, setSelectedDetailsTransfer] = useState(null);

  const setViewMode = (modeName) => {
    if (isShyamMurali) {
      setSearchParams({ tab: 'pipeline' }, { replace: true });
      return;
    }
    setSearchParams({ tab: modeName }, { replace: true });
  };

  useEffect(() => {
    if (isShyamMurali && searchParams.get('tab') !== 'pipeline') {
      setSearchParams({ tab: 'pipeline' }, { replace: true });
    }
  }, [isShyamMurali, searchParams]);

  const [selectedDeptFilter, setSelectedDeptFilter] = useState(isShyamMurali ? 'interior' : 'all'); // 'all' | 'signage' | 'interior'
  const [selectedDesignerFilter, setSelectedDesignerFilter] = useState('all');
  const [selectedManagerFilter, setSelectedManagerFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');
  const [selectedDeadlineFilter, setSelectedDeadlineFilter] = useState('all'); // 'all' | 'urgent' | 'overdue' | 'approaching'
  const [isAlertBannerCollapsed, setIsAlertBannerCollapsed] = useState(false);
  const [overdueCarouselIndex, setOverdueCarouselIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState('next'); // 'next' | 'prev'
  const [isOverdueCarouselPaused, setIsOverdueCarouselPaused] = useState(false);
  const [isOverdueAuditModalOpen, setIsOverdueAuditModalOpen] = useState(false);
  const [overdueModalSearchTerm, setOverdueModalSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [isTimeTrackerModalOpen, setIsTimeTrackerModalOpen] = useState(false);
  const [timeTrackerInitialDesignerId, setTimeTrackerInitialDesignerId] = useState('all');
  const [timeTrackerInitialDateScope, setTimeTrackerInitialDateScope] = useState('today');
  const [tick, setTick] = useState(0);

  // Helper: Categorize user into department
  const getDesignerDepartment = (user) => {
    if (!user) return 'signage';
    if (user.department) {
      const d = user.department.toLowerCase();
      if (d.includes('interior') || d.includes('exterior')) return 'interior';
      if (d.includes('signage') || d.includes('graphic')) return 'signage';
    }
    const spec = (user.specialization || '').toLowerCase();
    if (spec.includes('management') || spec.includes('manager') || spec.includes('operations') || spec.includes('project') || spec.includes('executive') || spec.includes('lead')) {
      return 'management';
    }
    if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect')) {
      return 'interior';
    }
    return 'signage';
  };

  // Session Logs Modal State
  const [selectedLogTask, setSelectedLogTask] = useState(null);
  const [taskLogs, setTaskLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Sorted transfers with unaccepted/pending requests prioritized first
  const sortedTaskTransfers = useMemo(() => {
    const list = [...(taskTransfers || [])];
    list.sort((a, b) => {
      const aPending = a.status === 'pending' ? 1 : 0;
      const bPending = b.status === 'pending' ? 1 : 0;
      if (bPending !== aPending) return bPending - aPending;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
    return list;
  }, [taskTransfers]);

  // Drag and Drop Kanban State
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumnStatus, setDragOverColumnStatus] = useState(null);

  const handleDragStart = (e, taskId) => {
    if (isShyamMurali) return;
    e.dataTransfer.setData('text/plain', String(taskId));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTaskId(taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumnStatus(null);
  };

  const handleDragOver = (e, status) => {
    if (isShyamMurali) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumnStatus !== status) {
      setDragOverColumnStatus(status);
    }
  };

  const handleDragLeave = (e, status) => {
    if (isShyamMurali) return;
    e.preventDefault();
    if (e.currentTarget && e.currentTarget.contains(e.relatedTarget)) {
      return;
    }
    if (dragOverColumnStatus === status) {
      setDragOverColumnStatus(null);
    }
  };

  const handleDrop = (e, targetStatus) => {
    if (isShyamMurali) return;
    e.preventDefault();
    setDragOverColumnStatus(null);
    const taskIdStr = e.dataTransfer.getData('text/plain');
    const taskId = taskIdStr ? Number(taskIdStr) : (draggedTaskId ? Number(draggedTaskId) : null);
    setDraggedTaskId(null);

    if (!taskId || isNaN(taskId)) return;
    const task = tasks.find((t) => Number(t.id) === Number(taskId));
    if (!task) return;
    if (task.status === targetStatus) return;

    if (targetStatus === 'incomplete') {
      onUpdateTaskStatus(taskId, 'incomplete', 'Incomplete / Blocked by Manager');
    } else if (targetStatus === 'pending' && task.status === 'completed') {
      if (onReopenTask) {
        onReopenTask(taskId, 'Reopened from Pipeline drag & drop');
      } else {
        onUpdateTaskStatus(taskId, 'pending');
      }
    } else {
      onUpdateTaskStatus(taskId, targetStatus);
    }
  };

  const isLight = theme === 'light';

  // Parse UTC ISO strings safely without local timezone double-offset
  const parseUtcDate = (dateStr) => {
    if (!dateStr) return null;
    if (typeof dateStr === 'string') {
      let s = dateStr.trim();
      if (!s.endsWith('Z') && !s.includes('+')) {
        s = s.replace(' ', 'T') + 'Z';
      }
      return new Date(s);
    }
    return new Date(dateStr);
  };

  // Local calendar date string (YYYY-MM-DD) avoiding UTC offset skew
  const getLocalDateString = (d = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const todayStr = getLocalDateString();

  // Multi-Mode Date Filtering: 'single' | 'range' | 'all'
  const [dateFilterMode, setDateFilterMode] = useState('single');
  const [dateRangeStart, setDateRangeStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [dateRangeEnd, setDateRangeEnd] = useState(() => getLocalDateString());

  // 1-sec Ticker interval for live active timers on manager screen
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Helper function: check if task belongs to active date filter (Single Date, Date Range, or All Time)
  const isTaskForSelectedDate = (t) => {
    if (!t) return false;

    // 1. All Dates (All Time) -> include all tasks
    if (dateFilterMode === 'all') {
      return true;
    }

    // 2. Date Range Mode -> check if scheduled, completed, logged, or active within [dateRangeStart, dateRangeEnd]
    if (dateFilterMode === 'range') {
      const start = dateRangeStart || '1970-01-01';
      const end = dateRangeEnd || '2099-12-31';
      const minDate = start <= end ? start : end;
      const maxDate = start <= end ? end : start;

      // Scheduled date within range
      if (t.task_date && t.task_date >= minDate && t.task_date <= maxDate) {
        return true;
      }

      // Completed within range
      if (t.completed_at) {
        const compD = parseUtcDate(t.completed_at);
        if (compD && !isNaN(compD.getTime())) {
          const compDateStr = getLocalDateString(compD);
          if (compDateStr >= minDate && compDateStr <= maxDate) {
            return true;
          }
        }
      }

      // Time session logs within range
      const hasLogsInRange = (t.time_logs || []).some(log => {
        if (!log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        if (logD && !isNaN(logD.getTime())) {
          const logDateStr = getLocalDateString(logD);
          return logDateStr >= minDate && logDateStr <= maxDate;
        }
        return false;
      });
      if (hasLogsInRange) return true;

      // Carried-over uncompleted tasks: scheduled on or prior to maxDate and still pending/incomplete
      if (t.status !== 'completed' && t.task_date && t.task_date <= maxDate) {
        return true;
      }

      // Tasks without deadline created on or prior to maxDate
      const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
      const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
      const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;
      if (hasNoDeadline && t.status !== 'completed' && taskStartDate <= maxDate) {
        return true;
      }

      return false;
    }

    // 3. Single Date Mode (default)
    if (!selectedDate) return true;
    let completedOnSelectedDate = false;
    if (t.completed_at) {
      const compD = parseUtcDate(t.completed_at);
      if (compD && !isNaN(compD.getTime()) && getLocalDateString(compD) === selectedDate) {
        completedOnSelectedDate = true;
      }
    }
    const hasLogsOnDate = (t.time_logs || []).some(log => {
      if (!log.start_time) return false;
      const logD = parseUtcDate(log.start_time);
      return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === selectedDate;
    });

    const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
    const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
    const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;

    // If task has no deadline: it stays on all days from creation/start date until completed!
    if (hasNoDeadline && t.status !== 'completed') {
      if (selectedDate >= taskStartDate) {
        return true;
      }
    }

    return (
      t.task_date === selectedDate ||
      completedOnSelectedDate ||
      hasLogsOnDate ||
      (t.task_date <= selectedDate && t.status !== 'completed')
    );
  };

  const isProjectManager = currentUser?.role === 'management' || (currentUser?.specialization && currentUser.specialization.toLowerCase().includes('project'));

  const frontOfficeManagers = (managers || []).filter(m => {
    const spec = (m.specialization || '').toLowerCase();
    return spec.includes('front office') || (m.role === 'manager' && !spec.includes('project'));
  });

  const managementStaff = (managers || []).filter(m => {
    const spec = (m.specialization || '').toLowerCase();
    return m.role === 'management' || spec.includes('project');
  });

  // Comprehensive list of all dispatchers (Managers, Management Staff & Senior Designers who assign tasks)
  const allDispatchers = useMemo(() => {
    const list = [...(managers || [])];
    (designers || []).forEach(d => {
      const isSenior = isSeniorDesigner(d) || (tasks || []).some(t => !isBreakTask(t) && Number(t.assigned_by_id) === Number(d.id));
      if (isSenior && !list.some(m => Number(m.id) === Number(d.id))) {
        list.push({
          id: d.id,
          name: d.name,
          role: 'senior_designer',
          specialization: d.specialization || 'Senior Designer'
        });
      }
    });
    return list;
  }, [managers, designers, tasks]);

  const frontOfficeDispatches = (tasks || []).filter(t => 
    !isBreakTask(t) && (frontOfficeManagers.some(f => String(f.id) === String(t.assigned_by_id) || (t.assigned_by_role || '').toLowerCase().includes('front office')))
  );
  const frontOfficeCompleted = frontOfficeDispatches.filter(t => t.status === 'completed').length;
  const frontOfficeRate = frontOfficeDispatches.length > 0 ? Math.round((frontOfficeCompleted / frontOfficeDispatches.length) * 100) : 0;

  // Effective department filter: for Shyam Murali profile, lock strictly to 'interior'
  const effectiveDeptFilter = isShyamMurali ? 'interior' : selectedDeptFilter;

  const isTaskInterior = (t) => {
    const taskDesigner = (designers || []).find(d => Number(d.id) === Number(t.user_id));
    return Boolean(taskDesigner && getDesignerDepartment(taskDesigner) === 'interior');
  };

  // Filter tasks: include tasks scheduled for selectedDate, completed today, OR uncompleted tasks carried over from prior dates
  const filteredTasks = (tasks || []).filter((t) => {
    if (!t || isBreakTask(t)) return false;
    if (!isTaskForSelectedDate(t)) return false;
    if (effectiveDeptFilter !== 'all') {
      const taskDesigner = (designers || []).find(d => Number(d.id) === Number(t.user_id));
      if (!taskDesigner || getDesignerDepartment(taskDesigner) !== effectiveDeptFilter) return false;
    }
    if (selectedDesignerFilter !== 'all' && t.user_id !== Number(selectedDesignerFilter)) return false;
    if (selectedManagerFilter !== 'all' && String(t.assigned_by_id) !== String(selectedManagerFilter)) return false;
    if (selectedStatusFilter !== 'all' && t.status !== selectedStatusFilter) return false;
    if (selectedDeadlineFilter !== 'all') {
      const dlInfo = getTaskDeadlineInfo(t);
      if (!dlInfo) return false;
      if (t.status === 'completed') return false;
      if (selectedDeadlineFilter === 'overdue' && !dlInfo.isOverdue) return false;
      if (selectedDeadlineFilter === 'approaching' && !(dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000)) return false;
      if (selectedDeadlineFilter === 'urgent' && !(dlInfo.isOverdue || (dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000))) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (t.title || '').toLowerCase().includes(q);
      const matchDesc = (t.description || '').toLowerCase().includes(q);
      const matchDesigner = (t.user_name || '').toLowerCase().includes(q);
      const matchManager = (t.assigned_by_name || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchDesigner && !matchManager) return false;
    }
    return true;
  });

  // Statistics for selected date (including carried-over uncompleted tasks)
  const dateTasks = (tasks || []).filter(t => {
    if (!isTaskForSelectedDate(t)) return false;
    if (isShyamMurali && !isTaskInterior(t)) return false;
    return true;
  });
  const totalCount = dateTasks.length;
  const completedCount = dateTasks.filter(t => t.status === 'completed').length;
  const pendingCount = dateTasks.filter(t => t.status === 'pending').length;
  const incompleteCount = dateTasks.filter(t => t.status === 'incomplete').length;

  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Manager Operational Deadline & Overdue Monitoring (Strictly deterministic & stable)
  const allActiveTasksWithDeadlines = useMemo(() => {
    return (tasks || [])
      .filter(t => t && t.status !== 'completed' && !isBreakTask(t))
      .filter(t => !isShyamMurali || isTaskInterior(t))
      .map(t => ({ task: t, info: getTaskDeadlineInfo(t) }))
      .filter(item => item.info);
  }, [tasks, isShyamMurali, tick]);

  const overdueTasks = useMemo(() => {
    return allActiveTasksWithDeadlines
      .filter(item => item.info.isOverdue)
      .sort((a, b) => {
        const timeA = a.info.deadlineDate ? a.info.deadlineDate.getTime() : 0;
        const timeB = b.info.deadlineDate ? b.info.deadlineDate.getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return Number(a.task.id) - Number(b.task.id);
      });
  }, [allActiveTasksWithDeadlines]);

  const approachingTasks = useMemo(() => {
    return allActiveTasksWithDeadlines
      .filter(item => !item.info.isOverdue && item.info.diffMs > 0 && item.info.diffMs <= 2.5 * 3600 * 1000)
      .sort((a, b) => {
        const timeA = a.info.deadlineDate ? a.info.deadlineDate.getTime() : 0;
        const timeB = b.info.deadlineDate ? b.info.deadlineDate.getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return Number(a.task.id) - Number(b.task.id);
      });
  }, [allActiveTasksWithDeadlines]);

  const urgentTasks = useMemo(() => {
    return [...overdueTasks, ...approachingTasks];
  }, [overdueTasks, approachingTasks]);

  // Auto-advance overdue carousel every 3 seconds (pauses on hover, resets cleanly on slide switch)
  useEffect(() => {
    const listLength = overdueTasks.length > 0 ? overdueTasks.length : approachingTasks.length;
    if (isOverdueCarouselPaused || listLength <= 1) return;
    const timer = setTimeout(() => {
      setSlideDirection('next');
      setOverdueCarouselIndex(prev => (prev + 1) % listLength);
    }, 3000);
    return () => clearTimeout(timer);
  }, [isOverdueCarouselPaused, overdueCarouselIndex, overdueTasks.length, approachingTasks.length]);

  // Kanban Lists
  const pendingTasksList = filteredTasks.filter(t => t.status === 'pending');
  const completedTasksList = filteredTasks.filter(t => t.status === 'completed');
  const incompleteTasksList = filteredTasks.filter(t => t.status === 'incomplete');

  // Upgraded Deadline Badge with Real-Time Countdown & Urgency Indicators
  const getDeadlineBadge = (task) => {
    if (!task) return null;
    const dlInfo = getTaskDeadlineInfo(task);
    if (!dlInfo) {
      if (task.status === 'completed') {
        return (
          <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 class="w-3 h-3 text-emerald-500 shrink-0" />
            <span>Delivered</span>
          </span>
        );
      }
      return (
        <span 
          class={`px-2 py-0.5 rounded-md text-[10px] font-mono inline-flex items-center space-x-1 whitespace-nowrap shrink-0 border ${
            isLight ? 'bg-slate-100 text-slate-500 border-slate-200 font-medium' : 'bg-slate-800 text-slate-400 border-slate-700 font-medium'
          }`}
          title="No deadline specified - task remains active until completed"
        >
          <Clock class="w-3 h-3 text-slate-400 shrink-0" />
          <span>No Deadline</span>
        </span>
      );
    }
    
    const { formattedDeadline, countdownText, urgency, isOverdue, isCompleted } = dlInfo;
    if (isCompleted || task.status === 'completed') {
      return (
        <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 class="w-3 h-3 text-emerald-500 shrink-0" />
          <span>Delivered</span>
        </span>
      );
    }

    const urgencyStyles = {
      overdue: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40 ring-1 ring-rose-500/20 font-black',
      critical: 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/40 font-black',
      warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 font-bold',
      notice: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25 font-bold',
      normal: isLight ? 'bg-slate-100 text-slate-700 border-slate-200 font-bold' : 'bg-slate-800 text-slate-300 border-slate-700 font-bold'
    };

    return (
      <span 
        class={`px-2 py-0.5 rounded-md text-[10px] font-mono inline-flex items-center space-x-1.5 whitespace-nowrap shrink-0 border ${urgencyStyles[urgency] || urgencyStyles.normal}`}
        title={`Target Deadline: ${formattedDeadline} (${countdownText})`}
      >
        {isOverdue ? (
          <AlertTriangle class="w-3 h-3 text-rose-500 shrink-0 animate-pulse" />
        ) : (
          <Clock class={`w-3 h-3 shrink-0 ${urgency === 'warning' || urgency === 'critical' ? 'text-amber-500 animate-pulse' : 'text-amber-500'}`} />
        )}
        <span>{countdownText}</span>
        <span class="opacity-75 text-[9px] hidden sm:inline">• {formattedDeadline}</span>
      </span>
    );
  };

  // Time Calculation Helpers
  const formatSeconds = (sec) => {
    if (!sec || sec <= 0) return '00m 00s';
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = sec % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }
    return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  };

  const formatHours = (seconds) => {
    if (!seconds || seconds <= 0) return '0.0 hrs';
    const hrs = seconds / 3600;
    return `${hrs.toFixed(1)} hrs`;
  };

  const formatDurationExact = (seconds) => {
    const safeSec = Math.max(0, Math.floor(seconds || 0));
    const hrs = Math.floor(safeSec / 3600);
    const mins = Math.floor((safeSec % 3600) / 60);
    const secs = safeSec % 60;
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  };

  const formatClockTime = (isoString) => {
    if (!isoString) return '--:--';
    const d = parseUtcDate(isoString);
    if (!d || isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  };

  const getTaskActiveSeconds = (task) => {
    let total = task.total_active_seconds || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      const startD = parseUtcDate(task.updated_at);
      if (startD && !isNaN(startD.getTime())) {
        const startMs = startD.getTime();
        const currentMs = Date.now();
        const delta = Math.floor((currentMs - startMs) / 1000);
        if (delta > 0) total += delta;
      }
    }
    return total;
  };

  const getTaskActiveSecondsForDate = (task, dateStr) => {
    if (!task || !dateStr) return 0;
    const logs = task.time_logs || [];
    if (logs.length > 0) {
      let total = 0;
      logs.forEach(log => {
        if (!log.start_time) return;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return;
        const dStr = getLocalDateString(logD);
        if (dStr === dateStr) {
          let dur = log.duration_seconds || 0;
          if (!log.end_time && task.timer_status === 'running') {
            dur += Math.max(0, Math.floor((Date.now() - logD.getTime()) / 1000));
          }
          total += dur;
        }
      });
      return total;
    }
    const taskD = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
    if (taskD === dateStr) {
      return getTaskActiveSeconds(task);
    }
    return 0;
  };

  // Open Task Session Log History Modal
  const handleOpenLogsModal = async (task) => {
    setSelectedLogTask(task);
    setLogsLoading(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/logs`);
      const data = await res.json();
      setTaskLogs(data || []);
    } catch (err) {
      console.error('Error fetching task logs:', err);
    } finally {
      setLogsLoading(false);
    }
  };

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'high':
        return (
          <span class={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
            isLight 
              ? 'bg-rose-50 text-rose-700 border-rose-200' 
              : 'bg-[#231517] text-rose-300 border-rose-800/40'
          }`}>
            <Flame class="w-3 h-3 text-rose-500" />
            <span>High</span>
          </span>
        );
      case 'medium':
        return (
          <span class={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
            isLight 
              ? 'bg-amber-50 text-amber-700 border-amber-200' 
              : 'bg-[#1c1913] text-amber-300 border-amber-800/40'
          }`}>
            <span>Medium</span>
          </span>
        );
      default:
        return (
          <span class={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
            isLight 
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-[#121d17] text-emerald-300 border-emerald-800/40'
          }`}>
            <span>Low</span>
          </span>
        );
    }
  };

  // Overall Report Metrics (Deduplicated per designer to eliminate duplicate summation across concurrent tasks)
  const totalActiveSecondsAll = useMemo(() => {
    let sum = 0;
    designers.forEach((d) => {
      const uTasks = getUserAssociatedTasks(filteredTasks, d.id);
      sum += getPersonDeduplicatedActiveSeconds(uTasks, { userId: d.id });
    });
    return sum;
  }, [filteredTasks, designers, tick]);

  const todayActiveSecondsAll = useMemo(() => {
    let sum = 0;
    if (dateFilterMode === 'all') {
      designers.forEach((d) => {
        const uTasks = getUserAssociatedTasks(filteredTasks, d.id);
        sum += getPersonDeduplicatedActiveSeconds(uTasks, { userId: d.id });
      });
    } else if (dateFilterMode === 'range') {
      designers.forEach((d) => {
        const uTasks = getUserAssociatedTasks(filteredTasks, d.id);
        sum += getPersonDeduplicatedActiveSeconds(uTasks, { startDate: dateRangeStart, endDate: dateRangeEnd, userId: d.id });
      });
    } else {
      designers.forEach((d) => {
        const uTasks = getUserAssociatedTasks(filteredTasks, d.id);
        sum += getPersonDeduplicatedActiveSeconds(uTasks, { startDate: selectedDate || todayStr, endDate: selectedDate || todayStr, userId: d.id });
      });
    }
    return sum;
  }, [filteredTasks, designers, dateFilterMode, dateRangeStart, dateRangeEnd, selectedDate, todayStr, tick]);

  const runningTimersCount = filteredTasks.filter(t => t.timer_status === 'running').length;

  const renderDateFilter = () => (
    <div className={`flex flex-wrap items-center gap-2 border px-3 py-1.5 rounded-xl transition-all shadow-xs ${
      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
    }`}>
      <div className="flex items-center space-x-1.5 shrink-0">
        <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
        <select
          value={dateFilterMode}
          onChange={(e) => setDateFilterMode(e.target.value)}
          className={`bg-transparent text-xs font-bold focus:outline-none cursor-pointer pr-1 border-r ${
            isLight ? 'text-slate-800 border-slate-300' : 'text-[#e6edf3] border-[#30363d]'
          }`}
          title="Date Filter Mode"
        >
          <option value="single" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            Single Date
          </option>
          <option value="range" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            Date Range
          </option>
          <option value="all" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            All Dates (All Time)
          </option>
        </select>
      </div>

      {/* 1. Single Date Mode */}
      {dateFilterMode === 'single' && (
        <div className="flex items-center space-x-2 shrink-0">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="Pick date"
          />
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
              title="Jump to Today"
            >
              Today
            </button>
          )}
        </div>
      )}

      {/* 2. Date Range Mode */}
      {dateFilterMode === 'range' && (
        <div className="flex items-center space-x-1.5 shrink-0">
          <input
            type="date"
            value={dateRangeStart}
            onChange={(e) => setDateRangeStart(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="From Date"
          />
          <span className="text-xs text-slate-400 font-bold px-0.5">to</span>
          <input
            type="date"
            value={dateRangeEnd}
            onChange={(e) => setDateRangeEnd(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="To Date"
          />
          <button
            type="button"
            onClick={() => {
              setDateRangeStart(todayStr);
              setDateRangeEnd(todayStr);
            }}
            className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
            title="Set Range to Today"
          >
            Today
          </button>
        </div>
      )}

      {/* 3. All Dates (All Time) Mode */}
      {dateFilterMode === 'all' && (
        <div className="flex items-center space-x-2 shrink-0">
          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            All Time
          </span>
          <button
            type="button"
            onClick={() => {
              setDateFilterMode('single');
              setSelectedDate(todayStr);
            }}
            className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
            title="Switch back to Today"
          >
            Reset to Today
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div class="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6 animate-slide-up">
      
      {/* Manager Hero Header */}
      <div class={`p-4 sm:p-6 lg:p-8 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            {isShyamMurali ? (
              <div class={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-heading font-bold mb-3 border backdrop-blur-md ${
                isLight
                  ? 'bg-amber-50 text-amber-800 border-amber-200 shadow-sm'
                  : 'bg-amber-950/40 text-amber-300 border-amber-800/40 shadow-sm'
              }`}>
                <Briefcase class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>{currentUser?.name} • Material Cost Management • Interior & Exterior Pipeline</span>
              </div>
            ) : isProjectManager ? (
              <div class={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-heading font-bold mb-3 border backdrop-blur-md ${
                isLight
                  ? 'bg-amber-50 text-amber-800 border-amber-200 shadow-sm'
                  : 'bg-amber-950/40 text-amber-300 border-amber-800/40 shadow-sm'
              }`}>
                <Briefcase class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Management Section • {currentUser?.specialization || 'Management'} & Operations Oversight</span>
              </div>
            ) : (
              <div class={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-heading font-bold mb-3 border backdrop-blur-md ${
                isLight
                  ? 'bg-amber-50/80 text-amber-800 border-amber-200/80 shadow-sm'
                  : 'bg-amber-950/40 text-amber-300 border-amber-800/40 shadow-sm'
              }`}>
                <ShieldCheck class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Front Office Team Management & Dispatch</span>
              </div>
            )}
            <h2 class="text-xl sm:text-2xl lg:text-3xl font-heading font-black tracking-tight">
              {isShyamMurali
                ? 'Interior & Exterior Task Pipeline'
                : isProjectManager
                ? (currentUser?.specialization ? `${currentUser.specialization} & Operations Control` : 'Management & Front Office Control')
                : 'Designer Roster & Task Management'}
            </h2>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-[#8b949e] mt-1 font-normal max-w-2xl">
              {isShyamMurali
                ? 'Comprehensive task pipeline and delivery tracking for the Interior & Exterior design team.'
                : isProjectManager 
                ? `Executive supervision by ${currentUser?.specialization || 'Management'} over Front Office task dispatches, design allocations, deadline compliance, and workflow execution.`
                : 'Manage designer profiles under your team (add, edit, delete), assign daily tasks, push mid-day emergency jobs, and track live work hours.'}
            </p>

            {isProjectManager && !isShyamMurali && (
              <div class="mt-4 flex flex-wrap items-center gap-2 sm:gap-3 pt-3 border-t border-slate-200/60 dark:border-[#30363d]/60">
                <div class={`px-3 py-1 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 ${
                  isLight ? 'bg-amber-50/70 border-amber-200 text-amber-800' : 'bg-amber-950/30 border-amber-800/50 text-amber-300'
                }`}>
                  <ShieldCheck class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Front Office Team: <strong>{frontOfficeManagers.length} Managers</strong></span>
                </div>
                <div class={`px-3 py-1 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 ${
                  isLight ? 'bg-orange-50/70 border-orange-200 text-orange-800' : 'bg-orange-950/30 border-orange-800/50 text-orange-300'
                }`}>
                  <Layers class="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                  <span>FO Dispatches: <strong>{frontOfficeDispatches.length} Tasks</strong> ({frontOfficeCompleted} done • {frontOfficeRate}%)</span>
                </div>
                <button
                  onClick={() => setViewMode('frontoffice')}
                  class="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center space-x-1 ml-1 cursor-pointer"
                >
                  <span>Front Office Oversight &rarr;</span>
                </button>
              </div>
            )}
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">


            {!isShyamMurali && (
              <button
                onClick={() => {
                  setTimeTrackerInitialDesignerId('all');
                  setTimeTrackerInitialDateScope('today');
                  setIsTimeTrackerModalOpen(true);
                }}
                class="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-heading font-black rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer flex-1 sm:flex-initial"
                title="Open Design Time Tracker Daily Report (Daily Report, Timesheets & Matrix)"
              >
                <Clock class="w-4 h-4 text-slate-950" />
                <span>Daily Time Report</span>
              </button>
            )}

            {!isShyamMurali && (
              <button
                onClick={onOpenAddDesignerModal}
                class={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl border text-xs font-heading font-bold transition flex items-center justify-center space-x-2 shadow-sm cursor-pointer flex-1 sm:flex-initial ${
                  isLight 
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700' 
                    : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
                }`}
              >
                <UserPlus class="w-4 h-4" />
                <span>Add Profile</span>
              </button>
            )}

            <button
              onClick={() => onOpenTaskModal()}
              class="px-3.5 sm:px-4 py-2 sm:py-2.5 btn-premium-primary text-xs font-heading font-bold rounded-xl flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer w-full sm:w-auto"
            >
              <Plus class="w-4 h-4" />
              <span>Assign New Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Cards Grid */}
      {/* Summary KPI Cards & Operational Alert Center (Shown on task schedule tabs) */}
      {viewMode !== 'time-report' && viewMode !== 'transfers' && (
        <>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Total Scheduled Card */}
        <div 
          onClick={() => { setViewMode(isShyamMurali ? 'pipeline' : 'roster'); setSelectedDeadlineFilter('all'); }}
          class={`group p-5 rounded-2xl border transition-all cursor-pointer glass-card stat-card-gradient hover:border-blue-400 hover:shadow-xl ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
          }`}
          title={isShyamMurali ? "Click to view Task Pipeline" : "Click to view Designer Roster & Profiles"}
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Total Scheduled</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-transform group-hover:scale-110">
              <Layers class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{totalCount}</div>
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">{completionPct}% Done</span>
          </div>
          <div class={`w-full h-2 rounded-full mt-3 overflow-hidden transition-colors ${
            isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
          }`}>
            <div class="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500" style={{ width: `${completionPct}%` }}></div>
          </div>
        </div>

        {/* Completed Tasks Card */}
        <div 
          onClick={() => { setViewMode('pipeline'); setSelectedDeadlineFilter('all'); }}
          class={`group p-5 rounded-2xl border transition-all cursor-pointer glass-card stat-card-gradient stat-card-emerald hover:border-emerald-400 hover:shadow-xl ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
          }`}
          title="Click to view Task Pipeline"
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Completed Tasks</span>
            <div class="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-transform group-hover:scale-110">
              <CheckCircle2 class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{completedCount}</div>
            <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">Finished</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Delivered on shift</p>
        </div>

        {/* Pending Tasks Card */}
        <div 
          onClick={() => { setViewMode('pipeline'); setSelectedDeadlineFilter('all'); }}
          class={`group p-5 rounded-2xl border transition-all cursor-pointer glass-card stat-card-gradient stat-card-amber hover:border-amber-400 hover:shadow-xl ${
            isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
          }`}
          title="Click to view Task Pipeline"
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Pending Tasks</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-transform group-hover:scale-110">
              <Clock class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{pendingCount}</div>
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">In Progress</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Awaiting completion</p>
        </div>

        {/* Incomplete / Blocked Card */}
        <div 
          onClick={() => { setViewMode('pipeline'); setSelectedDeadlineFilter('all'); }}
          class={`group p-5 rounded-2xl border transition-all cursor-pointer glass-card stat-card-gradient stat-card-rose hover:border-rose-400 hover:shadow-xl ${
            isLight ? 'bg-rose-50/70 border-rose-200/90 shadow-sm' : 'bg-[#231517]/90 border-rose-800/40 shadow-md'
          }`}
          title="Click to view Task Pipeline"
        >
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">Incomplete</span>
            <div class="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center transition-transform group-hover:scale-110">
              <AlertTriangle class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-3xl font-heading font-black tracking-tight text-rose-600 dark:text-rose-400">{incompleteCount}</div>
            <span class="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full">Needs Review</span>
          </div>
          <p class="text-[11px] text-rose-500/80 mt-2 font-medium">{incompleteCount} reported issues</p>
        </div>

        {/* Manager Critical Deadline Alerts Card */}
        <div 
          onClick={() => {
            if (overdueTasks.length > 0) {
              setIsOverdueAuditModalOpen(true);
            } else if (approachingTasks.length > 0) {
              setSelectedDeadlineFilter('all');
              setViewMode('pipeline');
            }
          }}
          class={`group p-5 rounded-[24px] border transition-all ios-card-interactive hover:shadow-xl cursor-pointer ${
            overdueTasks.length > 0
              ? (isLight ? 'bg-rose-50/90 border-rose-300 hover:border-rose-400 shadow-rose-500/10 ring-1 ring-rose-300/40' : 'bg-rose-950/40 border-rose-800/60 hover:border-rose-600 shadow-rose-900/20')
              : approachingTasks.length > 0
              ? (isLight ? 'bg-amber-50/90 border-amber-300 hover:border-amber-400 shadow-amber-500/10 ring-1 ring-amber-300/40' : 'bg-amber-950/40 border-amber-800/60 hover:border-amber-600 shadow-amber-900/20')
              : (isLight ? 'bg-white/95 border-slate-200 shadow-sm hover:border-amber-400' : 'bg-[#161b22]/95 border-[#30363d] shadow-md hover:border-amber-500')
          }`}
          title={overdueTasks.length > 0 ? "Click to audit all overdue deliverables" : "Deadline monitoring"}
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${
              overdueTasks.length > 0 ? 'text-rose-600 dark:text-rose-400' : approachingTasks.length > 0 ? 'text-amber-600 dark:text-amber-400' : isLight ? 'text-slate-600' : 'text-[#8b949e]'
            }`}>
              Deadline Watch
            </span>
            <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-110 ${
              overdueTasks.length > 0
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 animate-pulse'
                : approachingTasks.length > 0
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            }`}>
              {overdueTasks.length > 0 ? <AlertTriangle class="w-4 h-4" /> : <Clock class="w-4 h-4" />}
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div className={`text-2xl lg:text-3xl font-heading font-black tracking-tight ${
              overdueTasks.length > 0 ? 'text-rose-600 dark:text-rose-400' : approachingTasks.length > 0 ? 'text-amber-600 dark:text-amber-400' : isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}>
              {overdueTasks.length > 0 ? `${overdueTasks.length} Overdue` : approachingTasks.length > 0 ? `${approachingTasks.length} Due Soon` : 'All On Track'}
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              overdueTasks.length > 0
                ? 'bg-rose-500 text-white font-black'
                : approachingTasks.length > 0
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
            }`}>
              {overdueTasks.length > 0 ? 'Action Req' : approachingTasks.length > 0 ? '< 2.5h Left' : 'Clear'}
            </span>
          </div>
          <p className={`text-[11px] mt-2 font-medium ${
            overdueTasks.length > 0 ? 'text-rose-500' : approachingTasks.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
          }`}>
            {overdueTasks.length > 0 
              ? `${overdueTasks.length} task${overdueTasks.length > 1 ? 's' : ''} past deadline` 
              : approachingTasks.length > 0 
              ? `${approachingTasks.length} deliverable${approachingTasks.length > 1 ? 's' : ''} due shortly` 
              : 'Zero delayed dispatches'}
          </p>
        </div>

        {/* Total Logged Work Hours Card */}
        <div 
          onClick={() => {
            setTimeTrackerInitialDesignerId('all');
            setTimeTrackerInitialDateScope('today');
            setIsTimeTrackerModalOpen(true);
          }}
          class={`group p-5 rounded-[24px] border transition-all cursor-pointer ios-card-interactive hover:border-amber-400 hover:shadow-xl ${
            isLight ? 'bg-white/95 border-slate-200 shadow-sm' : 'bg-[#161b22]/95 border-[#30363d] shadow-md'
          }`}
          title="Click to view Design Time Tracker Daily Report (Daily Report, Timesheets & Matrix)"
        >
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Productivity Time</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-transform group-hover:scale-110">
              <Clock class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class="text-2xl lg:text-3xl font-heading font-black tracking-tight text-amber-600 dark:text-amber-400">{formatDurationExact(todayActiveSecondsAll)}</div>
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">Report &rarr;</span>
          </div>
          <div class="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-2 flex items-center justify-between">
            <span>
              {dateFilterMode === 'all' 
                ? 'All-Time Hours' 
                : dateFilterMode === 'range' 
                ? 'Range Hours' 
                : selectedDate === todayStr 
                ? "Today's Hours" 
                : `${selectedDate} Hours`}
            </span>
            <span class="text-[10px] text-slate-400 font-mono font-medium">({formatHours(todayActiveSecondsAll)})</span>
          </div>
        </div>
      </div>

      {/* OPERATIONAL OVERDUE & CRITICAL DEADLINE ALERT BANNER (CAROUSEL) */}
      {(overdueTasks.length > 0 || approachingTasks.length > 0) && (() => {
        const isOverdueActive = overdueTasks.length > 0;
        const currentList = isOverdueActive ? overdueTasks : approachingTasks;
        const safeIndex = overdueCarouselIndex < currentList.length ? overdueCarouselIndex : 0;

        const handlePrev = (e) => {
          e.stopPropagation();
          setSlideDirection('prev');
          setOverdueCarouselIndex(prev => (prev - 1 + currentList.length) % currentList.length);
        };

        const handleNext = (e) => {
          e.stopPropagation();
          setSlideDirection('next');
          setOverdueCarouselIndex(prev => (prev + 1) % currentList.length);
        };

        return (
          <div 
            onMouseEnter={() => setIsOverdueCarouselPaused(true)}
            onMouseLeave={() => setIsOverdueCarouselPaused(false)}
            className="space-y-2.5"
          >
            {/* Header row: Outside of carousel with Audit All Overdue Works button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <div className="flex items-center space-x-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                  isOverdueActive
                    ? 'bg-rose-500 text-white shadow-rose-500/25 animate-pulse'
                    : 'bg-amber-500 text-white shadow-amber-500/25'
                }`}>
                  {isOverdueActive ? <AlertTriangle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>
                <div className="flex items-center space-x-2 flex-wrap">
                  <span className={`text-xs font-black tracking-wider uppercase font-heading ${
                    isOverdueActive ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'
                  }`}>
                    {isOverdueActive ? 'OPERATIONAL OVERDUE DELIVERABLES ALERT' : 'OPERATIONAL APPROACHING DEADLINE ALERT'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono text-white shadow-sm ${
                    isOverdueActive ? 'bg-rose-600' : 'bg-amber-600'
                  }`}>
                    {currentList.length} {currentList.length === 1 ? (isOverdueActive ? 'Task Overdue' : 'Approaching (< 2.5h)') : (isOverdueActive ? 'Tasks Overdue' : 'Approaching (< 2.5h)')}
                  </span>
                  {currentList.length > 1 && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono border ${
                      isOverdueActive
                        ? isLight ? 'bg-white text-rose-700 border-rose-200' : 'bg-[#21262d] text-rose-300 border-rose-800/40'
                        : isLight ? 'bg-white text-amber-700 border-amber-200' : 'bg-[#21262d] text-amber-300 border-amber-800/40'
                    }`}>
                      {safeIndex + 1} of {currentList.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Outside of carousel button: Audit All Overdue Works */}
              {isOverdueActive ? (
                <button
                  type="button"
                  onClick={() => setIsOverdueAuditModalOpen(true)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md shadow-rose-600/30 active:scale-95 cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Audit All Overdue Works</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeadlineFilter('all');
                    setViewMode('pipeline');
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md shadow-amber-500/20 active:scale-95 cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View in Pipeline Board</span>
                </button>
              )}
            </div>

            {/* Sliding Carousel Card Container */}
            <div 
              onMouseEnter={() => setIsOverdueCarouselPaused(true)}
              onMouseLeave={() => setIsOverdueCarouselPaused(false)}
              className={`rounded-2xl border transition-all duration-300 overflow-hidden shadow-lg relative ${
                isOverdueActive
                  ? isLight 
                    ? 'bg-gradient-to-r from-rose-50/90 via-rose-50/40 to-white border-rose-300/80 shadow-rose-100/60'
                    : 'bg-gradient-to-r from-rose-950/40 via-slate-900 to-[#161b22] border-rose-700/50 shadow-black/40'
                  : isLight
                    ? 'bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-white border-amber-300/80 shadow-amber-100/60'
                    : 'bg-gradient-to-r from-amber-950/40 via-slate-900 to-[#161b22] border-amber-700/50 shadow-black/40'
              }`}
            >
              {/* Active Deliverable Card with Directional Slide Transition & Consistent Height */}
              <div className="overflow-hidden relative w-full min-h-[96px] sm:min-h-[84px] flex flex-col justify-center">
                {(() => {
                  const currentItem = currentList[safeIndex] || currentList[0];
                  if (!currentItem) return null;
                  const task = currentItem.task;
                  const info = currentItem.info;

                  return (
                    <div 
                      key={`${task.id}-${safeIndex}`}
                      onClick={() => setSelectedDetailsTask(task)}
                      className={`min-w-full w-full px-6 py-5 cursor-pointer group select-none ${
                        slideDirection === 'prev' ? 'animate-carousel-prev' : 'animate-carousel-next'
                      }`}
                      title="Click to view full task details"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span className={`text-sm sm:text-base font-heading font-extrabold truncate transition-colors ${
                              isLight ? 'text-slate-900' : 'text-white'
                            } ${isOverdueActive ? 'group-hover:text-rose-600' : 'group-hover:text-amber-500'}`}>
                              {task.title}
                            </span>
                            {task.is_midday === 1 && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0 flex items-center">
                                <Zap className="w-3 h-3 mr-0.5" />
                                Urgent Mid-day
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border shrink-0 ${
                              task.priority === 'high' 
                                ? 'bg-rose-500/10 text-rose-600 border-rose-500/20' 
                                : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            }`}>
                              {(task.priority || 'medium').toUpperCase()} PRIORITY
                            </span>
                          </div>

                          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-slate-400 font-medium">Assigned To:</span>
                              <strong className="text-blue-600 dark:text-blue-400 font-extrabold flex items-center space-x-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{task.user_name || 'Designer'}</span>
                              </strong>
                              <span className="text-[11px] text-slate-400">({task.user_specialization || 'Designer'})</span>
                            </div>
                            <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">&bull;</span>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-slate-400 font-medium">Dispatched By:</span>
                              <strong className="text-amber-600 dark:text-amber-400 font-extrabold flex items-center space-x-1">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>{task.assigned_by_name || 'Manager'}</span>
                              </strong>
                            </div>
                            {task.client_name && (
                              <>
                                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">&bull;</span>
                                <div className="text-slate-500 dark:text-slate-400">
                                  Client: <strong className="text-slate-700 dark:text-slate-200">{task.client_name}</strong>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-start md:items-end justify-center shrink-0 space-y-1">
                          <div className={`inline-flex items-center px-3 py-1 rounded-xl text-xs font-black shadow-sm ${
                            isOverdueActive
                              ? 'bg-rose-600 text-white shadow-rose-600/20 animate-pulse'
                              : 'bg-amber-500 text-slate-950 shadow-amber-500/20'
                          }`}>
                            {isOverdueActive ? <AlertTriangle className="w-3.5 h-3.5 mr-1.5" /> : <Clock className="w-3.5 h-3.5 mr-1.5" />}
                            <span>{info.countdownText}</span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            Target: <strong className="text-slate-700 dark:text-slate-200">{info.formattedDeadline}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Bottom Control Bar: Matching < ● ● ● ▬ ● > or Smart Progress Bar */}
              {currentList.length > 1 && (
                <div className={`px-6 py-2.5 border-t flex items-center justify-center gap-3 sm:gap-4 select-none ${
                  isOverdueActive
                    ? isLight ? 'bg-rose-50/60 border-rose-200/70' : 'bg-[#161b22]/70 border-rose-900/30'
                    : isLight ? 'bg-amber-50/60 border-amber-200/70' : 'bg-[#161b22]/70 border-amber-900/30'
                }`}>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className={`p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer active:scale-90 shadow-sm ${
                      isOverdueActive
                        ? isLight 
                          ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200' 
                          : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
                        : isLight
                          ? 'bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-600 border-amber-200'
                          : 'bg-[#21262d] hover:bg-amber-950/40 text-slate-300 hover:text-amber-300 border-amber-800/40'
                    }`}
                    title="Previous Task"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Indicator: Dots for <= 12 items, Progress bar + counter for > 12 items */}
                  {currentList.length <= 12 ? (
                    <div className="flex items-center space-x-1.5 px-2">
                      {currentList.map((_, dotIdx) => (
                        <button
                          key={dotIdx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSlideDirection(dotIdx < safeIndex ? 'prev' : 'next');
                            setOverdueCarouselIndex(dotIdx);
                          }}
                          className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                            dotIdx === safeIndex 
                              ? isOverdueActive 
                                ? 'w-6 bg-rose-600 shadow-sm shadow-rose-500/30' 
                                : 'w-6 bg-amber-500 shadow-sm shadow-amber-500/30'
                              : isOverdueActive
                                ? isLight ? 'w-2 bg-rose-200 hover:bg-rose-300' : 'w-2 bg-rose-900/60 hover:bg-rose-700'
                                : isLight ? 'w-2 bg-amber-200 hover:bg-amber-300' : 'w-2 bg-amber-900/60 hover:bg-amber-700'
                          }`}
                          title={`Jump to Task ${dotIdx + 1}`}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2.5 sm:space-x-3 px-2">
                      <span className={`text-[11px] font-mono font-bold tracking-tight ${
                        isOverdueActive
                          ? isLight ? 'text-rose-700' : 'text-rose-400'
                          : isLight ? 'text-amber-700' : 'text-amber-400'
                      }`}>
                        {safeIndex + 1} <span className="opacity-50">/</span> {currentList.length}
                      </span>
                      <div className={`w-28 sm:w-44 h-1.5 rounded-full overflow-hidden ${
                        isOverdueActive
                          ? isLight ? 'bg-rose-200/60' : 'bg-rose-950/60'
                          : isLight ? 'bg-amber-200/60' : 'bg-amber-950/60'
                      }`}>
                        <div 
                          className={`h-full rounded-full transition-all duration-300 ${
                            isOverdueActive ? 'bg-rose-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${((safeIndex + 1) / currentList.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleNext}
                    className={`p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer active:scale-90 shadow-sm ${
                      isOverdueActive
                        ? isLight 
                          ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200' 
                          : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
                        : isLight
                          ? 'bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-600 border-amber-200'
                          : 'bg-[#21262d] hover:bg-amber-950/40 text-slate-300 hover:text-amber-300 border-amber-800/40'
                    }`}
                    title="Next Task"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
        </>
      )}

      {/* Main Filter & View Control Toolbar */}
      <div class={`p-3 rounded-2xl border flex flex-col lg:flex-row items-center justify-between gap-4 glass-panel ${
        isLight ? 'bg-white/80 border-slate-200/80 shadow-sm' : 'bg-[#161b22]/80 border-white/10 shadow-md'
      }`}>
        <div className="segmented-pill-track flex flex-wrap items-center gap-1.5 p-1.5 pr-3 rounded-2xl max-w-full overflow-x-auto">
          {/* Roster View */}
          {!isShyamMurali && (
            <button
              onClick={() => setViewMode('roster')}
              className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
                viewMode === 'roster'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Designers</span>
            </button>
          )}

          {/* Front Office Oversight Tab */}
          {!isShyamMurali && (
            <button
              onClick={() => setViewMode('frontoffice')}
              className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
                viewMode === 'frontoffice'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span><span className="hidden sm:inline">Front Office </span>Team</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                viewMode === 'frontoffice'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
              }`}>
                {frontOfficeManagers.length}
              </span>
            </button>
          )}

          {/* Grid View */}
          {!isShyamMurali && (
            <button
              onClick={() => setViewMode('grid')}
              className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
                viewMode === 'grid'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Grid View</span>
            </button>
          )}

          {/* Task Pipeline */}
          <button
            onClick={() => setViewMode('pipeline')}
            className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
              viewMode === 'pipeline' || viewMode === 'kanban'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Pipeline</span>
          </button>

          {/* Work Time & Duration Report Tab */}
          {!isShyamMurali && (
            <button
              onClick={() => setViewMode('time-report')}
              className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
                viewMode === 'time-report'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Staff Time<span className="hidden sm:inline"> Analytics</span></span>
              {runningTimersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500 text-white font-black animate-pulse">
                  {runningTimersCount}
                </span>
              )}
            </button>
          )}

          {/* Work Transfer & Delegation Audit Tab */}
          {!isShyamMurali && (
            <button
              onClick={() => setViewMode('transfers')}
              className={`shrink-0 flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer ios-btn-spring select-none ${
                viewMode === 'transfers'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Work Transfers</span>
              {taskTransfers.filter(t => t.status === 'pending').length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500 text-white font-black animate-pulse">
                  {taskTransfers.filter(t => t.status === 'pending').length}
                </span>
              )}
            </button>
          )}

        </div>

        <div class="flex items-center space-x-2">
          {/* Open Design Time Tracker Daily Report Modal */}
          {!isShyamMurali && (
            <button
              onClick={() => {
                setTimeTrackerInitialDesignerId('all');
                setTimeTrackerInitialDateScope('today');
                setIsTimeTrackerModalOpen(true);
              }}
              class={`px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-amber-950/40 hover:bg-amber-900/60 border-amber-800 text-amber-300'
              }`}
              title="Open Design Time Tracker Daily Report (Daily Report, Timesheets & Matrix)"
            >
              <Clock class="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span class="font-extrabold">Time Tracker</span>
            </button>
          )}

          {/* Export Excel Production Schedule */}
          {onExportCsv && viewMode !== 'time-report' && viewMode !== 'transfers' && (
            <button
              onClick={() => {
                const filename = dateFilterMode === 'all'
                  ? 'Production_Schedule_All_Time.xlsx'
                  : dateFilterMode === 'range'
                  ? `Production_Schedule_${dateRangeStart}_to_${dateRangeEnd}.xlsx`
                  : `Production_Schedule_${selectedDate}.xlsx`;
                onExportCsv(filteredTasks, filename);
              }}
              class={`px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900'
                  : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9] hover:text-white'
              }`}
              title="Download Current Production Schedule as Excel (.xlsx)"
            >
              <FileSpreadsheet class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span class="hidden sm:inline font-extrabold">Export Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. ROSTER VIEW */}
      {viewMode === 'roster' && (() => {
        const getCategory = (user) => {
          if (!user) return 'signage';
          const spec = (user.specialization || '').toLowerCase();
          if (spec.includes('management') || spec.includes('manager') || spec.includes('operations') || spec.includes('project') || spec.includes('executive') || spec.includes('lead')) {
            return 'management';
          }
          if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect')) {
            return 'interior';
          }
          return 'signage';
        };

        const safeDesigners = (designers || []).filter(d => {
          if (!d) return false;
          if (!rosterSearch.trim()) return true;
          const q = rosterSearch.toLowerCase();
          const matchName = (d.name || '').toLowerCase().includes(q);
          const matchSpec = (d.specialization || '').toLowerCase().includes(q);
          const matchTasks = (tasks || []).some(t => t.user_id === d.id && ((t.title || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q)));
          return matchName || matchSpec || matchTasks;
        });
        const signageDesigners = safeDesigners.filter(d => d && getCategory(d) === 'signage');
        const interiorDesigners = safeDesigners.filter(d => d && getCategory(d) === 'interior');

        const filteredManagementStaff = (managementStaff || []).filter(m => {
          if (!m) return false;
          if (!rosterSearch.trim()) return true;
          const q = rosterSearch.toLowerCase();
          return (m.name || '').toLowerCase().includes(q) || (m.specialization || '').toLowerCase().includes(q) || (m.email || '').toLowerCase().includes(q);
        });

        const filteredFrontOfficeManagers = (frontOfficeManagers || []).filter(m => {
          if (!m) return false;
          if (!rosterSearch.trim()) return true;
          const q = rosterSearch.toLowerCase();
          return (m.name || '').toLowerCase().includes(q) || (m.specialization || '').toLowerCase().includes(q) || (m.email || '').toLowerCase().includes(q);
        });

        const renderRosterCard = (designer) => {
          const designerTasks = filteredTasks.filter((t) => t.user_id === designer.id);
          const activeTasksCount = designerTasks.filter((t) => t.status === 'pending').length;
          const completedCount = designerTasks.filter((t) => t.status === 'completed').length;
          const runningTask = designerTasks.find(t => t.timer_status === 'running');

          const cat = getCategory(designer);
          const specLabel = cat === 'management'
            ? (designer.specialization || 'Management Staff')
            : cat === 'signage'
            ? (designer.specialization?.toLowerCase().includes('senior') ? 'Senior Signage Designer' : 'Signage Designer')
            : (designer.specialization?.toLowerCase().includes('senior') ? 'Senior Interior & Exterior Designer' : 'Interior & Exterior Designer');

          return (
            <div
              key={designer.id}
              class={`rounded-[24px] border shadow-sm p-5 space-y-4 transition-all ios-card-interactive flex flex-col justify-between h-full ${
                isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
              }`}
            >
              {/* Designer Card Header */}
              <div class="flex items-center justify-between">
                <div class="flex items-center space-x-3">
                  <div class={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm border ${
                    isLight
                      ? 'bg-blue-50 text-blue-600 border-blue-200'
                      : 'bg-[#21262d] text-blue-400 border-[#30363d]'
                  }`}>
                    {(designer.name || 'D').charAt(0)}
                  </div>
                  <div>
                    <div class="flex items-center space-x-2">
                      <h4 class={`font-extrabold text-sm ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                        {designer.name}
                      </h4>
                      <button
                        onClick={() => onOpenEditDesignerModal(designer)}
                        class="text-slate-400 hover:text-blue-500 transition p-0.5"
                        title="Edit Profile"
                      >
                        <Edit3 class="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p class="text-[11px] text-blue-600 dark:text-blue-400 font-bold mt-0.5">
                      {specLabel}
                    </p>
                  </div>
                </div>

                <span class={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  designer.status === 'active'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : designer.status === 'on_leave'
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                }`}>
                  {designer.status === 'active' ? 'Available' : designer.status === 'on_leave' ? 'On Leave' : 'Inactive'}
                </span>
              </div>

              {/* Live Working Activity Indicator */}
              {runningTask && (
                <div class="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                  <span class="flex items-center space-x-1.5">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                    <span>Working: {runningTask.title}</span>
                  </span>
                  <span class="font-mono">{formatSeconds(getTaskActiveSeconds(runningTask))}</span>
                </div>
              )}

              {/* Designer Metrics */}
              <div class="grid grid-cols-2 gap-3 pt-1">
                <div class={`p-3 rounded-xl border text-center ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}>
                  <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pending</span>
                  <span class="text-lg font-extrabold text-amber-500">{activeTasksCount}</span>
                </div>
                <div class={`p-3 rounded-xl border text-center ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}>
                  <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Completed</span>
                  <span class="text-lg font-extrabold text-emerald-500">{completedCount}</span>
                </div>
              </div>

              {/* Designer Active Working Time Bar */}
              {(() => {
                const designerAssociatedTasks = getUserAssociatedTasks(filteredTasks, designer.id);
                const designerTodaySecs = getPersonDeduplicatedActiveSeconds(designerAssociatedTasks, { startDate: todayStr, endDate: todayStr, userId: designer.id });
                return (
                  <div 
                    onClick={(e) => {
                      e.stopPropagation();
                      setTimeTrackerInitialDesignerId(String(designer.id));
                      setTimeTrackerInitialDateScope('today');
                      setIsTimeTrackerModalOpen(true);
                    }}
                    class={`p-2.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition shadow-2xs ${
                      isLight 
                        ? 'bg-amber-50/70 hover:bg-amber-100/80 border-amber-200/90 text-amber-900' 
                        : 'bg-amber-950/20 hover:bg-amber-950/40 border-amber-800/40 text-amber-300'
                    }`}
                    title={`Click to view today's Design Time Tracker report for ${designer.name}`}
                  >
                    <div class="flex items-center space-x-1.5 font-bold">
                      <Clock class="w-3.5 h-3.5 text-amber-500" />
                      <span>Today's Time:</span>
                    </div>
                    <div class="font-mono font-extrabold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                      <span>{formatDurationExact(designerTodaySecs)}</span>
                      <span class="text-[10px] text-slate-400 font-sans font-semibold">&rarr; View</span>
                    </div>
                  </div>
                );
              })()}

              {/* Designer Tasks List */}
              <div class="space-y-2 flex-1 pt-2">
                <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-[#8b949e]">
                  <span>Assigned Tasks ({designerTasks.length})</span>
                  <button
                    onClick={() => onOpenTaskModal(designer.id)}
                    class="text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
                  >
                    <Plus class="w-3.5 h-3.5" />
                    <span>Assign</span>
                  </button>
                </div>

                {designerTasks.length === 0 ? (
                  <div class={`text-center py-6 rounded-xl border border-dashed text-xs ${
                    isLight ? 'border-slate-200 text-slate-400' : 'border-[#30363d] text-slate-500'
                  }`}>
                    No tasks assigned for {dateFilterMode === 'all' ? 'All Time' : dateFilterMode === 'range' ? `${dateRangeStart} to ${dateRangeEnd}` : (selectedDate || 'selected date')}
                  </div>
                ) : (
                  <div class="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {designerTasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => setSelectedDetailsTask(t)}
                        class={`p-3 rounded-xl border text-xs space-y-1.5 transition cursor-pointer hover:border-amber-500/50 hover:shadow-sm ${
                          isLight ? 'bg-slate-50 border-slate-200 hover:bg-amber-50/20' : 'bg-[#21262d] border-[#30363d] hover:bg-[#272d37]'
                        }`}
                        title="Click to view full task details"
                      >
                        <div class="flex items-start justify-between gap-2">
                          <div class="space-y-1 min-w-0 flex-1">
                            <span class={`font-bold block truncate hover:text-amber-600 dark:hover:text-amber-400 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                              {t.title}
                            </span>
                            {getDeadlineBadge(t) && (
                              <div>
                                {getDeadlineBadge(t)}
                              </div>
                            )}
                          </div>
                          <div class="flex items-center space-x-1 shrink-0 pt-0.5" onClick={(e) => e.stopPropagation()}>
                            {getPriorityBadge(t.priority)}
                            {onOpenTaskModal && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenTaskModal(t.user_id, t);
                                }}
                                class="text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition p-1 rounded-lg"
                                title="Edit task specifications, priority, deadline, or assigned designer"
                              >
                                <Edit3 class="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteTask(t.id);
                              }}
                              class="text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition p-1 rounded-lg"
                              title="Delete task"
                            >
                              <Trash2 class="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div class="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-[#30363d] text-[11px]">
                          <span class="font-mono text-blue-500 font-bold flex items-center gap-1">
                            <Clock class="w-3 h-3 text-blue-500" /> {formatSeconds(getTaskActiveSeconds(t))}
                          </span>
                          <span class={`font-semibold capitalize ${
                            t.status === 'completed' ? 'text-emerald-500' : t.status === 'incomplete' ? 'text-rose-500' : 'text-amber-500'
                          }`}>
                            {t.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          );
        };

        return (
          <div class="space-y-8 animate-fade-slide">
            <div class="flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-100/50 dark:bg-[#161b22]/50 p-4 rounded-2xl border border-slate-200 dark:border-[#30363d]">
              <div class="flex items-center space-x-3 w-full md:w-auto">
                <div class="relative flex-1 md:w-72">
                  <Search class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search designers or tasks..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    class={`w-full pl-9 pr-4 py-1.5 text-xs rounded-xl border focus:outline-none transition ${
                      isLight 
                        ? 'bg-white border-slate-200 focus:border-blue-500 text-slate-900' 
                        : 'bg-[#0d1117] border-[#30363d] focus:border-blue-500 text-slate-100'
                    }`}
                  />
                </div>
                {rosterSearch && (
                  <button
                    onClick={() => setRosterSearch('')}
                    class="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium"
                  >
                    Clear
                  </button>
                )}
                {renderDateFilter()}
              </div>

              <div class="flex items-center space-x-3 text-xs font-semibold text-slate-500">
                <span class="flex items-center space-x-1">
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Live Working</span>
                </span>
                <span class="flex items-center space-x-1">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span>Active Idle</span>
                </span>
                <span class="flex items-center space-x-1">
                  <span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                  <span>Offline</span>
                </span>
              </div>
            </div>

            {/* SECTION 1: Signage Designers */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-500 text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Palette class="w-3.5 h-3.5" /> Signage Designers
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({signageDesigners.length} Designers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {signageDesigners.map(renderRosterCard)}
              </div>
            </div>

            {/* SECTION 2: Interior & Exterior Designers */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                    <Ruler class="w-3.5 h-3.5" /> Interior & Exterior Designers
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({interiorDesigners.length} Designers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {interiorDesigners.map(renderRosterCard)}
              </div>
            </div>

            {/* SECTION 3: Executive Project Management (Management Tier) */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-slate-950 uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                    <Briefcase class="w-3.5 h-3.5" /> Executive & Operations Management (Management Section)
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({filteredManagementStaff.length} Managers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredManagementStaff.length === 0 ? (
                  <div class="col-span-full p-6 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700">
                    No Executive Management staff registered yet.
                  </div>
                ) : (
                  filteredManagementStaff.map((mgr) => {
                    const assignedTasks = (tasks || []).filter(t => !isBreakTask(t) && String(t.assigned_by_id) === String(mgr.id));
                    const completedTasks = assignedTasks.filter(t => t.status === 'completed').length;
                    const completionRate = assignedTasks.length > 0 ? Math.round((completedTasks / assignedTasks.length) * 100) : 0;

                    return (
                      <div
                        key={mgr.id}
                        class={`rounded-[24px] border shadow-sm p-5 space-y-4 transition-all ios-card-interactive flex flex-col justify-between h-full border-amber-500/30 ${
                          isLight ? 'bg-gradient-to-br from-white via-amber-50/15 to-white border-amber-200/80 shadow-sm' : 'bg-gradient-to-br from-[#161b22] via-[#241a0d]/40 to-[#161b22] border-amber-900/40 shadow-md'
                        }`}
                      >
                        <div class="flex items-start justify-between">
                          <div class="flex items-center space-x-3">
                            <div class="h-11 w-11 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-extrabold text-sm shrink-0">
                              <Briefcase class="w-5 h-5" />
                            </div>
                            <div>
                              <div class="flex items-center space-x-2">
                                <h4 class={`font-extrabold text-sm ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                                  {mgr.name}
                                </h4>
                                {onOpenEditManagerModal && (
                                  <button
                                    onClick={() => onOpenEditManagerModal(mgr)}
                                    class="text-slate-400 hover:text-amber-500 transition p-0.5"
                                    title="Edit Manager Profile"
                                  >
                                    <Edit3 class="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <p class="text-[11px] text-amber-600 dark:text-amber-400 font-extrabold mt-0.5">
                                {mgr.specialization || 'Management Lead'}
                              </p>
                              <div class="flex items-center space-x-1 text-[11px] text-slate-400 mt-0.5">
                                <Mail class="w-3 h-3 text-slate-400" />
                                <span>{mgr.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            Management Tier
                          </span>
                        </div>

                        {/* Front Office Oversight Banner */}
                        <div class={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                          isLight ? 'bg-amber-50/70 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-800/40 text-amber-200'
                        }`}>
                          <div class="flex items-center space-x-1.5">
                            <ShieldCheck class="w-4 h-4 text-amber-500" />
                            <span>Front Office Oversight</span>
                          </div>
                          <span class="text-[11px] font-bold text-amber-600 dark:text-amber-300">
                            {frontOfficeManagers.length} FO Managers Supervised
                          </span>
                        </div>

                        {/* Metrics */}
                        <div class="grid grid-cols-2 gap-3 pt-1">
                          <div class={`p-2.5 rounded-xl border text-center ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                          }`}>
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Dispatched</span>
                            <span class="text-base font-extrabold text-amber-500">{assignedTasks.length}</span>
                          </div>
                          <div class={`p-2.5 rounded-xl border text-center ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                          }`}>
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Completion Rate</span>
                            <span class="text-base font-extrabold text-emerald-500">{completionRate}%</span>
                          </div>
                        </div>

                        {/* Action link */}
                        <div class="pt-2 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between text-xs">
                          <button
                            onClick={() => {
                              setSelectedManagerFilter(String(mgr.id));
                              setViewMode('grid');
                            }}
                            class="text-orange-600 dark:text-orange-400 hover:underline font-bold flex items-center space-x-1"
                          >
                            <span>Filter In Grid &rarr;</span>
                          </button>
                          {onOpenTaskModal && (
                            <button
                              onClick={() => onOpenTaskModal(mgr.id)}
                              class="px-2.5 py-1 rounded-xl bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold transition flex items-center space-x-1 active:scale-95 cursor-pointer"
                              title={`Assign task directly to ${mgr.name}`}
                            >
                              <Plus class="w-3.5 h-3.5" />
                              <span>Assign Task</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* SECTION 4: Front Office Managers */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-slate-950 uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                    <ShieldCheck class="w-3.5 h-3.5" /> Front Office Managers
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({filteredFrontOfficeManagers.length} Managers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredFrontOfficeManagers.length === 0 ? (
                  <div class="col-span-full p-6 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700">
                    No Front Office Managers registered yet.
                  </div>
                ) : (
                  filteredFrontOfficeManagers.map((m) => {
                    const managerDispatches = (tasks || []).filter(t => !isBreakTask(t) && String(t.assigned_by_id) === String(m.id));
                    const completedDispatches = managerDispatches.filter(t => t.status === 'completed').length;
                    const managerRate = managerDispatches.length > 0 ? Math.round((completedDispatches / managerDispatches.length) * 100) : 0;

                    return (
                      <div
                        key={m.id}
                        class={`rounded-2xl border shadow-sm p-5 space-y-4 transition-all card-interactive flex flex-col justify-between h-full ${
                          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                        }`}
                      >
                        <div class="flex items-start justify-between">
                          <div class="flex items-center space-x-3">
                            <div class="h-11 w-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-extrabold text-sm shrink-0">
                              <ShieldCheck class="w-5 h-5" />
                            </div>
                            <div>
                              <div class="flex items-center space-x-2">
                                <h4 class={`font-extrabold text-sm ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                                  {m.name}
                                </h4>
                                {onOpenEditManagerModal && (
                                  <button
                                    onClick={() => onOpenEditManagerModal(m)}
                                    class="text-slate-400 hover:text-blue-500 transition p-0.5"
                                    title="Edit Manager Profile"
                                  >
                                    <Edit3 class="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <p class="text-[11px] text-blue-600 dark:text-blue-400 font-extrabold mt-0.5">
                                {m.specialization || 'Front Office Manager'}
                              </p>
                              <div class="flex items-center space-x-1 text-[11px] text-slate-400 mt-0.5">
                                <Mail class="w-3 h-3 text-slate-400" />
                                <span>{m.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            Front Office
                          </span>
                        </div>

                        {/* Metrics */}
                        <div class="grid grid-cols-2 gap-3 pt-1">
                          <div class={`p-2.5 rounded-xl border text-center ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                          }`}>
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Dispatches</span>
                            <span class="text-base font-extrabold text-blue-500">{managerDispatches.length}</span>
                          </div>
                          <div class={`p-2.5 rounded-xl border text-center ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                          }`}>
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Completion Rate</span>
                            <span class="text-base font-extrabold text-emerald-500">{managerRate}%</span>
                          </div>
                        </div>

                        {/* Action link */}
                        <div class="pt-2 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between text-xs">
                          <button
                            onClick={() => {
                              setSelectedManagerFilter(String(m.id));
                              setViewMode('grid');
                            }}
                            class="text-blue-600 dark:text-blue-400 hover:underline font-bold flex items-center space-x-1"
                          >
                            <span>Filter In Grid</span>
                          </button>
                          <button
                            onClick={() => {
                              setViewMode('frontoffice');
                            }}
                            class="text-amber-600 dark:text-amber-400 hover:underline font-bold flex items-center space-x-1"
                          >
                            <span>FO Oversight &rarr;</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* FRONT OFFICE TEAM & DISPATCH OVERSIGHT VIEW */}
      {viewMode === 'frontoffice' && (
        <div class="space-y-6 animate-fade-slide">
          {/* Header Card */}
          <div class={`p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
            isLight
              ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
              : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
          }`}>
            <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
            }`} />
            <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
            }`} />
            <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck class="w-3.5 h-3.5 text-amber-500" /> Front Office Operations Oversight
                  </span>
                  <span class="text-xs text-slate-400 font-semibold">
                    Supervised by Executive Project Management
                  </span>
                </div>
                <h3 class={`text-xl font-heading font-black mt-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  Front Office Managers & Task Dispatch Performance
                </h3>
                <p class="text-xs text-slate-500 dark:text-[#8b949e] mt-1 max-w-3xl">
                  Comprehensive executive oversight of task dispatches, manager assignment throughput, deadline coverage, and execution efficiency across all Front Office Managers.
                </p>
              </div>

              <div class="flex items-center space-x-2 shrink-0">
                <button
                  onClick={() => onOpenTaskModal()}
                  class="px-4 py-2 btn-premium-primary text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Plus class="w-4 h-4" />
                  <span>Assign Task</span>
                </button>
              </div>
            </div>

            {/* Front Office Summary KPI Cards */}
            <div class="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
              <div class={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/80 border-[#30363d]'}`}>
                <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Front Office Managers</span>
                <span class="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 block">{frontOfficeManagers.length}</span>
                <span class="text-[10px] text-slate-400 font-medium">Covering All Design Shifts</span>
              </div>
              <div class={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/80 border-[#30363d]'}`}>
                <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Dispatches</span>
                <span class="text-2xl font-black mt-1 block">{frontOfficeDispatches.length}</span>
                <span class="text-[10px] text-slate-400 font-medium">Assigned by Front Office</span>
              </div>
              <div class={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/80 border-[#30363d]'}`}>
                <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Completed Dispatches</span>
                <span class="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">{frontOfficeCompleted}</span>
                <span class="text-[10px] text-slate-400 font-medium">Delivered to Clients</span>
              </div>
              <div class={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/80 border-[#30363d]'}`}>
                <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Overall Success Rate</span>
                <span class="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 block">{frontOfficeRate}%</span>
                <span class="text-[10px] text-slate-400 font-medium">Completion Efficiency</span>
              </div>
            </div>
          </div>

          {/* Front Office Managers Deep-Dive Cards */}
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            {frontOfficeManagers.map((fom) => {
              const fomTasks = (tasks || []).filter(t => !isBreakTask(t) && String(t.assigned_by_id) === String(fom.id));
              const fomCompleted = fomTasks.filter(t => t.status === 'completed').length;
              const fomPending = fomTasks.filter(t => t.status === 'pending').length;
              const fomIncomplete = fomTasks.filter(t => t.status === 'incomplete').length;
              const fomRate = fomTasks.length > 0 ? Math.round((fomCompleted / fomTasks.length) * 100) : 0;
              const recentDispatches = fomTasks.slice(0, 4);

              return (
                <div
                  key={fom.id}
                  class={`p-6 rounded-3xl border shadow-sm flex flex-col justify-between transition-all hover:border-amber-400/60 ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}
                >
                  <div class="space-y-4">
                    {/* Header */}
                    <div class="flex items-start justify-between">
                      <div class="flex items-center space-x-3">
                        <div class="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-extrabold text-base shrink-0">
                          <ShieldCheck class="w-6 h-6" />
                        </div>
                        <div>
                          <h4 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                            {fom.name}
                          </h4>
                          <p class="text-xs text-amber-600 dark:text-amber-400 font-bold mt-0.5">
                            {fom.specialization || 'Front Office Manager'}
                          </p>
                          <div class="flex items-center space-x-1 text-[11px] text-slate-400 mt-1">
                            <Mail class="w-3 h-3 text-slate-400" />
                            <span>{fom.email || 'No email set'}</span>
                          </div>
                        </div>
                      </div>

                      {onOpenEditManagerModal && (
                        <button
                          onClick={() => onOpenEditManagerModal(fom)}
                          class="p-1.5 text-slate-400 hover:text-amber-500 transition rounded-lg"
                          title="Edit Profile"
                        >
                          <Edit3 class="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Performance metrics breakdown */}
                    <div class="grid grid-cols-3 gap-2 pt-2">
                      <div class={`p-2.5 rounded-xl border text-center ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Dispatched</span>
                        <span class="text-sm font-extrabold text-blue-500">{fomTasks.length}</span>
                      </div>
                      <div class={`p-2.5 rounded-xl border text-center ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Completed</span>
                        <span class="text-sm font-extrabold text-emerald-500">{fomCompleted}</span>
                      </div>
                      <div class={`p-2.5 rounded-xl border text-center ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Success</span>
                        <span class="text-sm font-extrabold text-amber-500">{fomRate}%</span>
                      </div>
                    </div>

                    {/* Recent Dispatches by this Manager */}
                    <div class="space-y-2 pt-2">
                      <span class="text-[11px] font-extrabold uppercase text-slate-400 block tracking-wider">
                        Recent Dispatches ({recentDispatches.length})
                      </span>
                      {recentDispatches.length === 0 ? (
                        <div class="p-3 text-center text-xs text-slate-400 border border-dashed rounded-xl border-slate-200 dark:border-slate-800">
                          No tasks dispatched yet.
                        </div>
                      ) : (
                        <div class="space-y-1.5">
                          {recentDispatches.map((t) => (
                            <div
                              key={t.id}
                              onClick={() => setSelectedDetailsTask(t)}
                              class={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition hover:border-amber-400 ${
                                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#21262d]/60 border-[#30363d]'
                              }`}
                            >
                              <div class="min-w-0 pr-2">
                                <span class="font-bold truncate block">{t.title}</span>
                                <span class="text-[10px] text-slate-400 font-medium">To: {t.user_name}</span>
                              </div>
                              <span class={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 ${
                                t.status === 'completed'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : t.status === 'incomplete'
                                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              }`}>
                                {t.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div class="pt-4 mt-4 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between">
                    <button
                      onClick={() => {
                        setSelectedManagerFilter(String(fom.id));
                        setViewMode('grid');
                      }}
                      class="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
                    >
                      <span>Filter Dispatches in Grid &rarr;</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full Front Office Dispatch Table */}
          <div class={`p-6 rounded-3xl border shadow-sm ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class={`text-base font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  All Front Office Dispatches Log
                </h4>
                <p class="text-xs text-slate-400">Chronological audit of all tasks dispatched by Front Office Managers.</p>
              </div>
              <span class="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-xl text-xs font-extrabold">
                {frontOfficeDispatches.length} Total Records
              </span>
            </div>

            <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#30363d]">
              <table class="w-full text-left text-xs">
                <thead class={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                  isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-[#21262d] text-[#8b949e] border-[#30363d]'
                }`}>
                  <tr>
                    <th class="p-3.5">Task Title</th>
                    <th class="p-3.5">Dispatched By (FO Manager)</th>
                    <th class="p-3.5">Assigned Designer</th>
                    <th class="p-3.5">Work Deadline</th>
                    <th class="p-3.5">Scheduled Date</th>
                    <th class="p-3.5 text-center">Status</th>
                    <th class="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                  {frontOfficeDispatches.length === 0 ? (
                    <tr>
                      <td colSpan="7" class="p-12 text-center text-slate-400 font-semibold">
                        No Front Office tasks recorded in the system.
                      </td>
                    </tr>
                  ) : (
                    frontOfficeDispatches.slice(0, 20).map((t) => (
                      <tr key={t.id} class={`hover:bg-slate-50 dark:hover:bg-[#21262d]/50 transition ${
                        isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                      }`}>
                        <td class="p-3.5 font-bold">
                          <span class="block">{t.title}</span>
                          {t.description && <span class="text-[11px] text-slate-400 font-normal line-clamp-1">{t.description}</span>}
                        </td>
                        <td class="p-3.5">
                          <span class="font-extrabold text-amber-600 dark:text-amber-400 block">{t.assigned_by_name || 'Front Office'}</span>
                          <span class="text-[10px] text-slate-400 font-medium">{t.assigned_by_role || 'Front Office Manager'}</span>
                        </td>
                        <td class="p-3.5 font-bold">
                          {t.user_name || 'Unassigned'}
                        </td>
                        <td class="p-3.5">
                          {getDeadlineBadge(t) || <span class="text-slate-400 text-[11px]">No deadline</span>}
                        </td>
                        <td class="p-3.5 text-slate-400 font-mono text-[11px]">
                          {t.task_date}
                        </td>
                        <td class="p-3.5 text-center">
                          <span class={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                            t.status === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : t.status === 'incomplete'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                          }`}>
                            {t.status}
                          </span>
                        </td>
                        <td class="p-3.5 text-right whitespace-nowrap">
                          <div class="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => setSelectedDetailsTask(t)}
                              class="p-1.5 rounded-lg border border-slate-200 dark:border-[#30363d] text-blue-500 hover:bg-blue-500/10 transition"
                              title="View full details"
                            >
                              <Eye class="w-3.5 h-3.5" />
                            </button>
                            {onOpenTaskModal && (
                              <button
                                onClick={() => onOpenTaskModal(null, t)}
                                class="p-1.5 rounded-lg border border-slate-200 dark:border-[#30363d] text-amber-500 hover:bg-amber-500/10 transition"
                                title="Edit task"
                              >
                                <Edit3 class="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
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

      {/* 2. GRID VIEW */}
      {viewMode === 'grid' && (
        <div class="space-y-6 animate-fade-slide">
          {/* Grid View Filter Toolbar */}
          <div class={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex flex-wrap items-center gap-3">
              {/* Date Selector */}
              {renderDateFilter()}

              {/* Department Filter */}
              <select
                value={selectedDeptFilter}
                onChange={(e) => {
                  setSelectedDeptFilter(e.target.value);
                  setSelectedDesignerFilter('all');
                }}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Departments</option>
                <option value="signage">Signage Department</option>
                <option value="interior">Interior & Exterior</option>
              </select>

              {/* Designer Filter */}
              <select
                value={selectedDesignerFilter}
                onChange={(e) => setSelectedDesignerFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Designers</option>
                <optgroup label="Signage Designers">
                  {designers
                    .filter(d => getDesignerDepartment(d) === 'signage')
                    .map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                </optgroup>
                <optgroup label="Interior & Exterior Designers">
                  {designers
                    .filter(d => getDesignerDepartment(d) === 'interior')
                    .map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                </optgroup>
              </select>

              {/* Assigner / Front Office Manager & Senior Designer Filter */}
              <select
                value={selectedManagerFilter}
                onChange={(e) => setSelectedManagerFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Dispatchers & Seniors</option>
                <optgroup label="Management & Front Office">
                  {allDispatchers
                    .filter(m => m.role !== 'senior_designer')
                    .map(m => (
                      <option key={`mgr-${m.id}`} value={m.id}>{m.name} ({m.specialization || m.role})</option>
                    ))}
                </optgroup>
                <optgroup label="Senior Designers (Task Assigners)">
                  {allDispatchers
                    .filter(m => m.role === 'senior_designer')
                    .map(m => (
                      <option key={`sen-${m.id}`} value={m.id}>{m.name} ({m.specialization || 'Senior Designer'})</option>
                    ))}
                </optgroup>
              </select>

              {/* Status Filter */}
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="incomplete">Incomplete / Blocked</option>
              </select>

              {/* Deadline Urgency Filter */}
              <select
                value={selectedDeadlineFilter}
                onChange={(e) => setSelectedDeadlineFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none transition ${
                  selectedDeadlineFilter !== 'all'
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold ring-1 ring-rose-400/40'
                    : isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Deadlines</option>
                <option value="urgent">All Urgent ({urgentTasks.length})</option>
                <option value="overdue">Overdue Only ({overdueTasks.length})</option>
                <option value="approaching">Due &lt; 2.5h ({approachingTasks.length})</option>
              </select>
            </div>

            {/* Search Box */}
            <div class="relative min-w-[220px]">
              <Search class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search grid tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                class={`w-full pl-9 pr-4 py-1.5 rounded-xl border text-xs focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              />
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div class={`p-12 text-center rounded-2xl border border-dashed space-y-3 ${
              isLight ? 'bg-white/60 border-slate-200 text-slate-500' : 'bg-[#161b22]/60 border-[#30363d] text-slate-400'
            }`}>
              <div class="inline-flex p-4 rounded-full bg-blue-500/10 text-blue-500">
                <LayoutGrid class="w-8 h-8" />
              </div>
              <h4 class="font-extrabold text-base text-slate-800 dark:text-slate-100">No Tasks in Grid View</h4>
              <p class="text-xs max-w-md mx-auto font-medium text-slate-400">
                There are no tasks matching your selected date or designer filter. Try selecting a different date or clearing your search filters.
              </p>
            </div>
          ) : (
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredTasks.map((t) => {
                const isActiveTimer = t.timer_status === 'running';
                const activeSeconds = getTaskActiveSeconds(t);

                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedDetailsTask(t)}
                    class={`p-5 rounded-2xl border transition-all cursor-pointer card-interactive flex flex-col justify-between space-y-4 group/gridcard ${
                      isLight 
                        ? 'bg-white border-slate-200 hover:border-blue-400 shadow-sm hover:shadow-md' 
                        : 'bg-[#161b22] border-[#30363d] hover:border-blue-500/60 shadow-md'
                    } ${isActiveTimer ? 'ring-2 ring-emerald-500/40 glow-emerald' : ''}`}
                    title="Click to view full task details"
                  >
                    {/* Header: Designer Avatar + Priority Badge */}
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center space-x-2 min-w-0">
                        <div class="h-7 w-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold text-xs flex items-center justify-center border border-blue-500/20 shrink-0">
                          {t.user_name ? t.user_name.charAt(0) : 'D'}
                        </div>
                        <div class="min-w-0">
                          <span class="text-xs font-bold text-slate-700 dark:text-slate-300 truncate block">
                            {t.user_name || 'Unassigned'}
                          </span>
                          {t.assigned_by_name && (
                            <span class="text-[10px] font-semibold text-amber-600 dark:text-amber-400 truncate block">
                              By: {t.assigned_by_name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div class="flex items-center space-x-1.5 shrink-0">
                        {getPriorityBadge(t.priority)}
                      </div>
                    </div>

                    {/* Deadline / Overdue & Mid-Day Push Row */}
                    {(t.deadline_at || t.is_midday === 1) && (
                      <div class="flex items-center justify-between flex-wrap gap-1.5 -mt-1">
                        {getDeadlineBadge(t)}
                        {t.is_midday === 1 && (
                          <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500 text-amber-950 uppercase tracking-wider shrink-0">
                            Mid-Day Push
                          </span>
                        )}
                      </div>
                    )}

                    {/* Task Title & Description */}
                    <div class="space-y-1.5 flex-1">
                      <h4 class={`font-extrabold text-sm transition line-clamp-2 ${
                        isLight ? 'text-slate-900 group-hover/gridcard:text-blue-600' : 'text-[#e6edf3] group-hover/gridcard:text-blue-400'
                      }`}>
                        {t.title}
                      </h4>
                      {t.description && (
                        <p class={`text-xs font-medium line-clamp-2 leading-relaxed ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {t.description}
                        </p>
                      )}
                    </div>

                    {/* Meta info: Date & Live Timer */}
                    <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-[#30363d]">
                      <div class="flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-[#8b949e]">
                        <span class="flex items-center space-x-1">
                          <Calendar class="w-3 h-3 text-slate-400" />
                          <span>{t.task_date}</span>
                        </span>
                        
                        <span class={`font-mono font-bold flex items-center space-x-1 ${
                          isActiveTimer ? 'text-emerald-500 animate-pulse' : 'text-blue-500'
                        }`}>
                          {isActiveTimer && <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
                          <Clock class="w-3 h-3 text-blue-500" />
                          <span>{formatSeconds(activeSeconds)}</span>
                        </span>
                      </div>

                      {/* Status Indicator & Quick Actions Footer */}
                      <div class="flex items-center justify-between pt-1">
                        <span class={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                          t.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : t.status === 'incomplete'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        }`}>
                          {t.status}
                        </span>

                        <div class="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setSelectedDetailsTask(t)}
                            class={`px-2 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                              isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-[#21262d] text-slate-300 hover:bg-[#30363d]'
                            }`}
                            title="View full task details"
                          >
                            <Eye class="w-3 h-3 text-blue-500" />
                            <span>View</span>
                          </button>

                          {t.status !== 'completed' ? (
                            <button
                              onClick={() => onUpdateTaskStatus(t.id, 'completed')}
                              class="px-2 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition rounded-lg text-xs font-bold"
                              title="Mark task completed"
                            >
                              Complete
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                if (onReopenTask) {
                                  onReopenTask(t, 'Reopened by Manager for continuation');
                                } else {
                                  onUpdateTaskStatus(t.id, 'pending');
                                  if (onOpenTaskModal) onOpenTaskModal(t.user_id, t);
                                }
                              }}
                              className="px-2 py-1 bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 hover:bg-amber-600 hover:text-white transition rounded-lg text-xs font-bold cursor-pointer"
                              title="Reopen task for continuation & edit deadline"
                            >
                              Reopen
                            </button>
                          )}

                          {onOpenTaskModal && (
                            <button
                              type="button"
                              onClick={() => onOpenTaskModal(t.user_id, t)}
                              class="p-1 text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition rounded-lg"
                              title="Edit task specifications, priority, deadline, or assigned designer"
                            >
                              <Edit3 class="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => onDeleteTask(t.id)}
                            class="p-1 text-slate-400 hover:text-rose-500 transition rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete task"
                          >
                            <Trash2 class="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. TASK PIPELINE (KANBAN BOARD WITH DRAG & DROP) */}
      {(viewMode === 'pipeline' || viewMode === 'kanban') && (
        <div class="space-y-6 animate-fade-slide">
          {/* Pipeline Filter Toolbar */}
          <div class={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex flex-wrap items-center gap-3">
              {/* Date Selector */}
              {renderDateFilter()}

              {/* Department Filter */}
              {isShyamMurali ? (
                <div class={`border rounded-xl px-3 py-1.5 text-xs font-bold flex items-center space-x-1.5 ${
                  isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-950/40 border-amber-800 text-amber-300'
                }`}>
                  <span>Interior & Exterior</span>
                </div>
              ) : (
                <select
                  value={selectedDeptFilter}
                  onChange={(e) => {
                    setSelectedDeptFilter(e.target.value);
                    setSelectedDesignerFilter('all');
                  }}
                  class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Departments</option>
                  <option value="signage">Signage Department</option>
                  <option value="interior">Interior & Exterior</option>
                </select>
              )}

              {/* Designer Filter */}
              <select
                value={selectedDesignerFilter}
                onChange={(e) => setSelectedDesignerFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">{isShyamMurali ? 'All Interior & Exterior Designers' : 'All Designers'}</option>
                {!isShyamMurali && (
                  <optgroup label="Signage Designers">
                    {designers
                      .filter(d => getDesignerDepartment(d) === 'signage')
                      .map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                  </optgroup>
                )}
                {isShyamMurali ? (
                  designers
                    .filter(d => getDesignerDepartment(d) === 'interior')
                    .map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))
                ) : (
                  <optgroup label="Interior & Exterior Designers">
                    {designers
                      .filter(d => getDesignerDepartment(d) === 'interior')
                      .map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                  </optgroup>
                )}
              </select>

              {/* Assigner / Front Office Manager & Senior Designer Filter */}
              <select
                value={selectedManagerFilter}
                onChange={(e) => setSelectedManagerFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Dispatchers & Seniors</option>
                <optgroup label="Management & Front Office">
                  {allDispatchers
                    .filter(m => m.role !== 'senior_designer')
                    .map(m => (
                      <option key={`mgr-pipe-${m.id}`} value={m.id}>{m.name} ({m.specialization || m.role})</option>
                    ))}
                </optgroup>
                <optgroup label="Senior Designers (Task Assigners)">
                  {allDispatchers
                    .filter(m => m.role === 'senior_designer')
                    .map(m => (
                      <option key={`sen-pipe-${m.id}`} value={m.id}>{m.name} ({m.specialization || 'Senior Designer'})</option>
                    ))}
                </optgroup>
              </select>

              {/* Deadline Urgency Filter */}
              <select
                value={selectedDeadlineFilter}
                onChange={(e) => setSelectedDeadlineFilter(e.target.value)}
                class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none transition ${
                  selectedDeadlineFilter !== 'all'
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold ring-1 ring-rose-400/40'
                    : isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Deadlines</option>
                <option value="urgent">All Urgent ({urgentTasks.length})</option>
                <option value="overdue">Overdue Only ({overdueTasks.length})</option>
                <option value="approaching">Due &lt; 2.5h ({approachingTasks.length})</option>
              </select>
            </div>

            {/* Search Box */}
            <div class="relative min-w-[220px]">
              <Search class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search pipeline tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                class={`w-full pl-9 pr-4 py-1.5 rounded-xl border text-xs focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          {/* PENDING COLUMN */}
          <div 
            onDragOver={!isShyamMurali ? (e) => handleDragOver(e, 'pending') : undefined}
            onDragLeave={!isShyamMurali ? (e) => handleDragLeave(e, 'pending') : undefined}
            onDrop={!isShyamMurali ? (e) => handleDrop(e, 'pending') : undefined}
            class={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
              dragOverColumnStatus === 'pending'
                ? 'ring-2 ring-amber-500/80 border-amber-400 bg-amber-500/10 shadow-lg'
                : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}
          >
            <div class="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-amber-600 dark:text-amber-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <span>Pending ({pendingTasksList.length})</span>
                {dragOverColumnStatus === 'pending' && !isShyamMurali && (
                  <span class="text-[10px] font-semibold text-amber-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                )}
              </span>
              <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            </div>
            <div class="space-y-2 min-h-[140px]">
              {pendingTasksList.length === 0 ? (
                <div class="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                  {isShyamMurali ? 'No Pending Tasks' : 'Drop tasks here to mark as Pending'}
                </div>
              ) : (
                pendingTasksList.map(task => (
                  <div 
                    key={task.id} 
                    draggable={!isShyamMurali}
                    onDragStart={!isShyamMurali ? (e) => handleDragStart(e, task.id) : undefined}
                    onDragEnd={!isShyamMurali ? handleDragEnd : undefined}
                    onClick={() => setSelectedDetailsTask(task)}
                    class={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition ${isShyamMurali ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} ${
                      draggedTaskId === task.id ? 'opacity-40 border-amber-500 ring-2 ring-amber-500/50' : ''
                    } ${isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#21262d] border-[#30363d] hover:border-amber-500/60'}`}
                  >
                    <div class="flex items-center justify-between gap-1.5 text-xs font-bold">
                      <span class="text-blue-600 dark:text-blue-400 truncate max-w-[150px]">{task.user_name}</span>
                      <div class="flex items-center space-x-1 shrink-0">
                        {task.deadline_at && getDeadlineBadge(task)}
                        {getPriorityBadge(task.priority)}
                      </div>
                    </div>
                    <h4 class={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>{task.title}</h4>
                    {task.assigned_by_name && (
                      <div class="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span class="opacity-75">By:</span>
                        <span class="font-bold text-amber-600 dark:text-amber-400 truncate">{task.assigned_by_name}</span>
                        {task.assigned_by_role && (
                          <span class="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                        )}
                      </div>
                    )}
                    {task.reason && (
                      <div className={`p-1.5 rounded-lg border text-[10px] font-medium flex items-start space-x-1 ${
                        task.reason.startsWith('Reopened on')
                          ? isLight ? 'bg-amber-50/90 border-amber-300/80 text-amber-900' : 'bg-amber-950/40 border-amber-600/40 text-amber-200'
                          : isLight ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-rose-950/40 border-rose-800 text-rose-200'
                      }`}>
                        {task.reason.startsWith('Reopened on') ? (
                          <RotateCcw className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <span className="line-clamp-2 italic leading-tight">{task.reason}</span>
                      </div>
                    )}
                    <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                      <span class="font-mono text-blue-500 font-bold flex items-center gap-1"><Clock class="w-2.5 h-2.5 text-blue-500" /> {formatSeconds(getTaskActiveSeconds(task))}</span>
                      <button onClick={(e) => { e.stopPropagation(); onUpdateTaskStatus(task.id, 'completed'); }} class="px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-[#121d17] dark:text-emerald-300 rounded-md font-bold hover:bg-emerald-600 hover:text-white transition text-[10px]">Complete</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* COMPLETED COLUMN */}
          <div 
            onDragOver={!isShyamMurali ? (e) => handleDragOver(e, 'completed') : undefined}
            onDragLeave={!isShyamMurali ? (e) => handleDragLeave(e, 'completed') : undefined}
            onDrop={!isShyamMurali ? (e) => handleDrop(e, 'completed') : undefined}
            class={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
              dragOverColumnStatus === 'completed'
                ? 'ring-2 ring-emerald-500/80 border-emerald-400 bg-emerald-500/10 shadow-lg'
                : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}
          >
            <div class="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-emerald-600 dark:text-emerald-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <span>Completed ({completedTasksList.length})</span>
                {dragOverColumnStatus === 'completed' && !isShyamMurali && (
                  <span class="text-[10px] font-semibold text-emerald-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                )}
              </span>
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            </div>
            <div class="space-y-2 min-h-[140px]">
              {completedTasksList.length === 0 ? (
                <div class="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                  {isShyamMurali ? 'No Completed Tasks' : 'Drop tasks here to mark as Completed'}
                </div>
              ) : (
                completedTasksList.map(task => (
                  <div 
                    key={task.id} 
                    draggable={!isShyamMurali}
                    onDragStart={!isShyamMurali ? (e) => handleDragStart(e, task.id) : undefined}
                    onDragEnd={!isShyamMurali ? handleDragEnd : undefined}
                    onClick={() => setSelectedDetailsTask(task)}
                    class={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition ${isShyamMurali ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} ${
                      draggedTaskId === task.id ? 'opacity-40 border-emerald-500 ring-2 ring-emerald-500/50' : ''
                    } ${isLight ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400' : 'bg-[#121d17] border-emerald-800/40 hover:border-emerald-600'}`}
                  >
                    <div class="flex items-center justify-between gap-1.5 text-xs font-bold">
                      <span class="text-emerald-700 dark:text-emerald-300 truncate max-w-[150px]">{task.user_name}</span>
                      <div class="flex items-center space-x-1 shrink-0">
                        {task.deadline_at && getDeadlineBadge(task)}
                        {getPriorityBadge(task.priority)}
                      </div>
                    </div>
                    <h4 class={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>{task.title}</h4>
                    {task.assigned_by_name && (
                      <div class="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span class="opacity-75">By:</span>
                        <span class="font-bold text-emerald-600 dark:text-emerald-400 truncate">{task.assigned_by_name}</span>
                        {task.assigned_by_role && (
                          <span class="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                        )}
                      </div>
                    )}
                    <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                      <span class="font-mono text-emerald-500 font-bold flex items-center gap-1"><Clock class="w-2.5 h-2.5 text-emerald-500" /> {formatSeconds(getTaskActiveSeconds(task))}</span>
                      <div class="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                        {onReopenTask && (
                          <button
                            type="button"
                            onClick={() => onReopenTask(task, 'Reopened from Pipeline completed list')}
                            className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-slate-950 transition active:scale-95 cursor-pointer flex items-center space-x-1"
                            title="Reopen completed task for client edits continuation"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reopen</span>
                          </button>
                        )}
                        <span class="font-bold text-emerald-600 text-[10px]">Finished</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* INCOMPLETE / BLOCKED COLUMN */}
          <div 
            onDragOver={!isShyamMurali ? (e) => handleDragOver(e, 'incomplete') : undefined}
            onDragLeave={!isShyamMurali ? (e) => handleDragLeave(e, 'incomplete') : undefined}
            onDrop={!isShyamMurali ? (e) => handleDrop(e, 'incomplete') : undefined}
            class={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
              dragOverColumnStatus === 'incomplete'
                ? 'ring-2 ring-rose-500/80 border-rose-400 bg-rose-500/10 shadow-lg'
                : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}
          >
            <div class="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
              <span class="font-bold text-rose-600 dark:text-rose-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <span>Incomplete / Blocked ({incompleteTasksList.length})</span>
                {dragOverColumnStatus === 'incomplete' && !isShyamMurali && (
                  <span class="text-[10px] font-semibold text-rose-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                )}
              </span>
              <span class="w-2 h-2 rounded-full bg-rose-500"></span>
            </div>
            <div class="space-y-2 min-h-[140px]">
              {incompleteTasksList.length === 0 ? (
                <div class="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                  {isShyamMurali ? 'No Incomplete or Blocked Tasks' : 'Drop tasks here to mark as Incomplete/Blocked'}
                </div>
              ) : (
                incompleteTasksList.map(task => (
                  <div 
                    key={task.id} 
                    draggable={!isShyamMurali}
                    onDragStart={!isShyamMurali ? (e) => handleDragStart(e, task.id) : undefined}
                    onDragEnd={!isShyamMurali ? handleDragEnd : undefined}
                    onClick={() => setSelectedDetailsTask(task)}
                    class={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition ${isShyamMurali ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} ${
                      draggedTaskId === task.id ? 'opacity-40 border-rose-500 ring-2 ring-rose-500/50' : ''
                    } ${isLight ? 'bg-rose-50/50 border-rose-200 hover:border-rose-400' : 'bg-[#231517] border-rose-800/40 hover:border-rose-600'}`}
                  >
                    <div class="flex items-center justify-between gap-1.5 text-xs font-bold">
                      <span class="text-rose-700 dark:text-rose-300 truncate max-w-[150px]">{task.user_name}</span>
                      <div class="flex items-center space-x-1 shrink-0">
                        {task.deadline_at && getDeadlineBadge(task)}
                        {getPriorityBadge(task.priority)}
                      </div>
                    </div>
                    <h4 class={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>{task.title}</h4>
                    {task.assigned_by_name && (
                      <div class="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span class="opacity-75">By:</span>
                        <span class="font-bold text-rose-600 dark:text-rose-400 truncate">{task.assigned_by_name}</span>
                        {task.assigned_by_role && (
                          <span class="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                        )}
                      </div>
                    )}
                    {task.reason && (
                      <p class="text-[10px] text-rose-600 dark:text-rose-300 italic font-medium line-clamp-2 leading-tight">"{task.reason}"</p>
                    )}
                    <div class="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                      <span class="font-mono text-rose-500 font-bold flex items-center gap-1"><Clock class="w-2.5 h-2.5 text-rose-500" /> {formatSeconds(getTaskActiveSeconds(task))}</span>
                      <div class="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                        {onReopenTask && (
                          <button
                            type="button"
                            onClick={() => onReopenTask(task, 'Reopened from Pipeline incomplete list')}
                            className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-slate-950 transition active:scale-95 cursor-pointer flex items-center space-x-1"
                            title="Reopen task to continue work"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reopen</span>
                          </button>
                        )}
                        <span class="font-bold text-rose-600 text-[10px]">Blocked</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    )}

      {/* 3. STAFF TIME ANALYTICS & LEADERBOARD TAB */}
      {viewMode === 'time-report' && (
        <div class="animate-fade-slide">
          <StaffTimeAnalytics 
            designers={designers} 
            tasks={tasks} 
            theme={theme} 
            currentUser={currentUser}
            onDeleteTask={onDeleteTask}
            onOpenTimeTrackerModal={() => {
              setTimeTrackerInitialDesignerId('all');
              setTimeTrackerInitialDateScope('today');
              setIsTimeTrackerModalOpen(true);
            }}
          />
        </div>
      )}

      {/* 5. WORK TRANSFER AUDIT VIEW */}
      {viewMode === 'transfers' && (
        <div class="space-y-6 animate-fade-slide">
          <div class={`p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
            isLight
              ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
              : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
          }`}>
            <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
            }`} />
            <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
            }`} />
            <div class="relative z-10 flex items-center justify-between mb-6">
              <div>
                <h3 class={`text-xl font-extrabold flex items-center space-x-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  <Share2 class="w-5 h-5 text-amber-500" />
                  <span>Designer Work Transfer & Peer Delegation Audit Log</span>
                </h3>
                <p class="text-xs text-slate-400 mt-1 font-medium">
                  Real-time manager & HR oversight for task transfers requested, accepted, or declined across designers.
                </p>
              </div>

              <div class="flex items-center space-x-2">
                <span class="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold rounded-xl">
                  Total Requests: {taskTransfers.length}
                </span>
              </div>
            </div>

            <div class="relative z-10 overflow-x-auto rounded-xl border border-slate-200 dark:border-[#30363d]">
              <table class="w-full text-left text-xs">
                <thead class={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                  isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-[#21262d] text-[#8b949e] border-[#30363d]'
                }`}>
                  <tr>
                    <th class="p-4">Original Designer</th>
                    <th class="p-4">Target Colleague</th>
                    <th class="p-4">Task Title & Priority</th>
                    <th class="p-4">Delegation Reason</th>
                    <th class="p-4 text-center">Status</th>
                    <th class="p-4 text-right">Requested At</th>
                    <th class="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                  {taskTransfers.length === 0 ? (
                    <tr>
                      <td colSpan="7" class="p-12 text-center text-slate-400 font-semibold">
                        No work transfer requests logged in the system yet.
                      </td>
                    </tr>
                  ) : (
                    sortedTaskTransfers.map((tr) => (
                      <tr key={tr.id} class={`hover:bg-slate-50 dark:hover:bg-[#21262d]/50 transition ${
                        isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                      }`}>
                        <td class="p-4 font-bold text-amber-600 dark:text-amber-400">
                          {tr.from_user_name}
                        </td>
                        <td class="p-4 font-bold text-orange-600 dark:text-orange-400">
                          {tr.to_user_name}
                        </td>
                        <td class="p-4">
                          <div 
                            onClick={() => setSelectedDetailsTransfer(tr)}
                            class="font-extrabold cursor-pointer hover:text-amber-500 transition flex items-center space-x-1.5"
                          >
                            <span>{tr.task_title}</span>
                            <Eye class="w-3.5 h-3.5 text-amber-500" />
                          </div>
                          {tr.task_description && (
                            <div class="text-[11px] text-slate-500 dark:text-slate-400 font-medium line-clamp-1 mt-0.5">
                              {tr.task_description}
                            </div>
                          )}
                          <div class="text-[10px] text-slate-400 font-mono capitalize mt-0.5">Priority: {tr.task_priority}</div>
                        </td>
                        <td class="p-4 max-w-xs font-medium italic text-slate-600 dark:text-slate-300">
                          "{tr.reason}"
                        </td>
                        <td class="p-4 text-center">
                          {tr.status === 'pending' && (
                            <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-500 border border-amber-500/20 inline-flex items-center gap-1">
                              <Clock class="w-3 h-3 text-amber-500" /> Pending Permission
                            </span>
                          )}
                          {tr.status === 'accepted' && (
                            <div>
                              <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 inline-flex items-center gap-1">
                                <CheckCircle2 class="w-3 h-3 text-emerald-500" /> Permitted & Reassigned
                              </span>
                              {tr.approved_by_name && (
                                <div class="text-[9px] text-slate-400 font-medium mt-0.5">By {tr.approved_by_name}</div>
                              )}
                            </div>
                          )}
                          {tr.status === 'declined' && (
                            <div>
                              <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-500/10 text-rose-500 border border-rose-500/20 inline-flex items-center gap-1">
                                <XCircle class="w-3 h-3 text-rose-500" /> Transfer Declined
                              </span>
                              {tr.approved_by_name && (
                                <div class="text-[9px] text-slate-400 font-medium mt-0.5">By {tr.approved_by_name}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td class="p-4 text-right font-mono text-[11px] text-slate-400">
                          {formatClockTime(tr.created_at)}
                        </td>
                        <td class="p-4 text-right whitespace-nowrap">
                          <div class="flex items-center justify-end space-x-1.5">
                            {tr.status === 'pending' && onRespondTransfer && (
                              <>
                                <button
                                  onClick={() => onRespondTransfer(tr.id, 'accept')}
                                  class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition inline-flex items-center space-x-1 active:scale-95"
                                  title="Permit and authorize this work transfer"
                                >
                                  <CheckCircle2 class="w-3.5 h-3.5" />
                                  <span>Permit</span>
                                </button>
                                <button
                                  onClick={() => onRespondTransfer(tr.id, 'decline')}
                                  class="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition inline-flex items-center space-x-1 active:scale-95"
                                  title="Decline transfer request"
                                >
                                  <XCircle class="w-3.5 h-3.5" />
                                  <span>Decline</span>
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => setSelectedDetailsTransfer(tr)}
                              class="px-3 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow-sm transition inline-flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                              title="View complete project & transfer audit details"
                            >
                              <Eye class="w-3.5 h-3.5" />
                              <span>View Details</span>
                            </button>
                          </div>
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

      {/* Task Session Log History Modal */}
      {selectedLogTask && (
        <AnimatedModal onClose={() => setSelectedLogTask(null)} maxWidth="max-w-lg" theme={theme}>
          {({ handleClose }) => (
            <>
              <div class="flex items-center space-x-3.5 mb-5">
                <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <History class="w-6 h-6" />
                </div>
                <div>
                  <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Task Work Session Timeline
                  </h3>
                  <p class="text-xs text-slate-400 font-medium">{selectedLogTask.user_name} &bull; {selectedLogTask.title}</p>
                </div>
              </div>

              {logsLoading ? (
                <div class="py-12 text-center text-xs font-bold text-amber-500">Loading session history logs...</div>
              ) : taskLogs.length === 0 ? (
                <div class="py-12 text-center text-xs text-slate-400 font-semibold">No work sessions logged yet for this task.</div>
              ) : (
                <div class="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {taskLogs.map((log, idx) => (
                    <div key={log.id} class={`p-3.5 rounded-xl border text-xs font-mono flex items-center justify-between ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <span class="font-sans text-[11px] font-bold text-slate-400 block">Session #{idx + 1}</span>
                        <span class="font-extrabold text-slate-900 dark:text-[#e6edf3]">
                          {formatClockTime(log.start_time)} &rarr; {log.end_time ? `Paused at ${formatClockTime(log.end_time)}` : 'Live Working'}
                        </span>
                      </div>
                      <span class="font-extrabold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {formatSeconds(log.duration_seconds || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div class="pt-4 border-t border-slate-200 dark:border-[#30363d] flex justify-end mt-4">
                <button
                  onClick={handleClose}
                  class="px-4 py-2 btn-premium-primary text-white rounded-xl font-bold text-xs shadow-sm transition cursor-pointer"
                >
                  Close Timeline
                </button>
              </div>
            </>
          )}
        </AnimatedModal>
      )}

      {/* Professional Full Screen Task Details Modal */}
      {selectedDetailsTask && (
        <TaskDetailsModal
          task={selectedDetailsTask}
          currentUser={currentUser}
          onRespondTransfer={onRespondTransfer}
          onClose={() => setSelectedDetailsTask(null)}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onReopenTask={onReopenTask}
          onDeleteTask={onDeleteTask}
          onEditTask={(task) => {
            setSelectedDetailsTask(null);
            setIsTimeTrackerModalOpen(false);
            if (onOpenTaskModal) onOpenTaskModal(task.user_id, task);
          }}
          theme={theme}
        />
      )}

      {/* Work Transfer Audit Details Modal */}
      {selectedDetailsTransfer && (
        <WorkTransferDetailsModal
          transfer={selectedDetailsTransfer}
          task={tasks.find(t => t.id === selectedDetailsTransfer.task_id)}
          currentUser={currentUser}
          onRespondTransfer={onRespondTransfer}
          onClose={() => setSelectedDetailsTransfer(null)}
          onOpenTaskDetails={(taskObj) => {
            setSelectedDetailsTransfer(null);
            setSelectedDetailsTask(taskObj);
          }}
          theme={theme}
        />
      )}

      {/* Design Time Tracker Daily Report Modal */}
      <DesignTimeTrackerDailyReportModal
        isOpen={isTimeTrackerModalOpen}
        onClose={() => setIsTimeTrackerModalOpen(false)}
        tasks={tasks}
        designers={designers}
        managers={managers}
        theme={theme}
        onSelectTask={(task) => setSelectedDetailsTask(task)}
        initialDesignerId={timeTrackerInitialDesignerId}
        initialDateScope={timeTrackerInitialDateScope}
      />

      {/* Overdue Deliverables Audit Modal for Front Office & Management Staff */}
      {isOverdueAuditModalOpen && (
        <AnimatedModal
          onClose={() => {
            setIsOverdueAuditModalOpen(false);
            setOverdueModalSearchTerm('');
          }}
          maxWidth="max-w-5xl"
          theme={theme}
        >
          <div className="p-6 space-y-4">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-rose-200/50 dark:border-rose-900/30">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/25">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className={`text-base sm:text-lg font-black font-heading ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      Operational Overdue Deliverables Audit
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black font-mono bg-rose-600 text-white shadow-sm">
                      {overdueTasks.length} {overdueTasks.length === 1 ? 'Task' : 'Tasks'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Tasks past delivery deadline requiring urgent front office & management coordination
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setIsOverdueAuditModalOpen(false);
                    setSelectedDeadlineFilter('overdue');
                    setViewMode('pipeline');
                  }}
                  className="px-3.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40 rounded-xl text-xs font-bold hover:bg-rose-100 transition flex items-center space-x-1.5 cursor-pointer"
                  title="Filter the Pipeline Kanban Board to Overdue Tasks"
                >
                  <Kanban className="w-3.5 h-3.5" />
                  <span>Filter Board to Overdue</span>
                </button>
              </div>
            </div>

            {/* In-Modal Search Bar */}
            <div className="relative">
              <Search className={`w-4 h-4 absolute left-3.5 top-3 ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
              <input
                type="text"
                value={overdueModalSearchTerm}
                onChange={(e) => setOverdueModalSearchTerm(e.target.value)}
                placeholder="Filter by designer name, task title, client, or notes..."
                className={`w-full pl-10 pr-8 py-2 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-rose-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-rose-500'
                }`}
              />
              {overdueModalSearchTerm && (
                <button
                  type="button"
                  onClick={() => setOverdueModalSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Overdue Tasks Table */}
            <div className="border border-rose-200/60 dark:border-rose-900/30 rounded-2xl overflow-hidden max-h-[55vh] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className={`text-[11px] font-black uppercase tracking-wider sticky top-0 z-10 border-b ${
                  isLight ? 'bg-rose-50/90 text-rose-900 border-rose-200' : 'bg-[#1c1417] text-rose-300 border-rose-900/50'
                }`}>
                  <tr>
                    <th className="p-3">Task Details</th>
                    <th className="p-3">Assigned Designer</th>
                    <th className="p-3">Dispatched By</th>
                    <th className="p-3">Priority</th>
                    <th className="p-3">Deadline & Delay</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-100 dark:divide-rose-900/20">
                  {overdueTasks
                    .filter(({ task }) => {
                      if (!overdueModalSearchTerm.trim()) return true;
                      const q = overdueModalSearchTerm.toLowerCase();
                      return (
                        (task.title || '').toLowerCase().includes(q) ||
                        (task.client_name || '').toLowerCase().includes(q) ||
                        (task.user_name || '').toLowerCase().includes(q) ||
                        (task.assigned_by_name || '').toLowerCase().includes(q) ||
                        (task.description || '').toLowerCase().includes(q)
                      );
                    })
                    .map(({ task, info }) => (
                      <tr 
                        key={task.id} 
                        className={`transition hover:bg-rose-50/40 dark:hover:bg-rose-950/20 cursor-pointer ${
                          isLight ? 'bg-white' : 'bg-[#161b22]'
                        }`}
                        onClick={() => setSelectedDetailsTask(task)}
                      >
                        <td className="p-3">
                          <div className="font-extrabold text-slate-900 dark:text-white line-clamp-1">{task.title}</div>
                          {task.client_name && (
                            <div className="text-[10px] text-slate-500 font-medium">Client: {task.client_name}</div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="font-extrabold text-blue-600 dark:text-blue-400 flex items-center space-x-1">
                            <Users className="w-3 h-3" />
                            <span>{task.user_name || 'Unassigned'}</span>
                          </div>
                          <div className="text-[10px] text-slate-400">{task.user_specialization || 'Designer'}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{task.assigned_by_name || 'Manager'}</span>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center space-x-1 flex-wrap gap-1">
                            {task.is_midday === 1 && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center">
                                <Zap className="w-2.5 h-2.5 mr-0.5" />
                                Mid-day
                              </span>
                            )}
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${
                              task.priority === 'high' 
                                ? 'bg-rose-500/10 text-rose-600 border-rose-500/20' 
                                : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            }`}>
                              {(task.priority || 'medium').toUpperCase()}
                            </span>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-600 text-white shadow-sm">
                            <AlertTriangle className="w-2.5 h-2.5 mr-1" />
                            <span>{info.countdownText}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{info.formattedDeadline}</div>
                        </td>
                        <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDetailsTask(task)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition cursor-pointer"
                              title="Inspect Task"
                            >
                              Inspect
                            </button>
                            {onOpenTaskModal && (
                              <button
                                type="button"
                                onClick={() => onOpenTaskModal(null, task)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition cursor-pointer"
                                title="Edit Task"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Footer Summary */}
            <div className="flex items-center justify-between pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Showing {overdueTasks.length} overdue task{overdueTasks.length === 1 ? '' : 's'}</span>
              <button
                type="button"
                onClick={() => {
                  setIsOverdueAuditModalOpen(false);
                  setOverdueModalSearchTerm('');
                }}
                className="px-4 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262d] transition cursor-pointer"
              >
                Close Audit
              </button>
            </div>
          </div>
        </AnimatedModal>
      )}

    </div>
  );
}

import DailyReportPdfButton from './DailyReportPdfButton';
import { dailyWork, personalBreak } from '../utils/dailyWork';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, User, ShieldCheck, CheckCircle2, Clock, AlertTriangle, 
  Search, Filter, Eye, ArrowRightLeft, 
  BarChart3, Layers, Calendar, Printer, FileSpreadsheet,
  X, Zap, Coffee, Table, Briefcase, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { formatIndianTime, formatIndianReportDate, getTaskDeadlineInfo, getPersonDeduplicatedActiveSeconds, getUserAssociatedTasks, getTaskActiveSecondsForUser, isBreakActivity, isBreakTask, getEffectiveRunningDelta } from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';

const getDesignerDepartment = (user) => {
  if (!user) return 'signage';
  if (user.department) {
    const d = user.department.toLowerCase();
    if (d.includes('interior') || d.includes('exterior')) return 'interior';
    if (d.includes('signage') || d.includes('graphic')) return 'signage';
  }
  const spec = (user.specialization || '').toLowerCase();
  if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect')) {
    return 'interior';
  }
  return 'signage';
};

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

function getTaskActiveSeconds(task) {
  if (!task) return 0;
  let total = task.total_active_seconds || 0;
  if (task.timer_status === 'running' && task.updated_at) {
    const delta = getEffectiveRunningDelta(task.updated_at);
    if (delta > 0) total += delta;
  }
  return total;
}

function formatHours(seconds) {
  if (!seconds || seconds <= 0) return '0.0 hrs';
  const hrs = seconds / 3600;
  return `${hrs.toFixed(1)} hrs`;
}

function formatDurationExact(seconds) {
  const safeSec = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function formatTime12h(dateStr) {
  return formatIndianTime(dateStr, true);
}

function formatReportDate(dateStr) {
  return formatIndianReportDate(dateStr);
}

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

function getTaskActiveSecondsForDate(task, dateStr) {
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
}

function getTaskSessionsForDate(task, dateStr) {
  if (!task) return [];
  const logs = task.time_logs || [];
  if (!dateStr || dateStr === 'all') return logs;
  return logs.filter(log => {
    if (!log.start_time) return false;
    const logD = parseUtcDate(log.start_time);
    if (!logD || isNaN(logD.getTime())) return false;
    return getLocalDateString(logD) === dateStr;
  });
}

function isTaskForDate(task, dateStr) {
  if (!task) return false;
  if (!dateStr || dateStr === 'all') return true;

  // 1. Has session logs on dateStr
  const hasLogsOnDate = (task.time_logs || []).some(log => {
    if (!log.start_time) return false;
    const logD = parseUtcDate(log.start_time);
    return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === dateStr;
  });
  if (hasLogsOnDate) return true;

  // 2. Scheduled for dateStr
  const taskDate = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
  if (taskDate === dateStr) return true;

  // 3. Completed on dateStr
  if (task.completed_at) {
    const compD = parseUtcDate(task.completed_at);
    if (compD && !isNaN(compD.getTime()) && getLocalDateString(compD) === dateStr) {
      return true;
    }
  }

  // 4. Carried over to dateStr: scheduled before dateStr and is still not completed (pending or incomplete)
  if (taskDate && taskDate < dateStr && task.status !== 'completed') {
    return true;
  }

  return false;
}

function isTaskCarriedOver(task, dateStr) {
  if (!task || !dateStr || dateStr === 'all') return false;
  const taskDate = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
  return Boolean(taskDate && taskDate < dateStr && task.status !== 'completed');
}

function formatDateFull(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    if (!isNaN(d.getTime())) {
      const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
      const day = String(d.getDate()).padStart(2, '0');
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      const year = d.getFullYear();
      return `${weekday}, ${day}-${month}-${year}`;
    }
  }
  return dateStr;
}

function renderPracticalDeadlineBadge(task, isLight) {
  if (!task) return null;
  const dlInfo = getTaskDeadlineInfo(task);
  if (!dlInfo) {
    return (
      <span className="text-slate-400 font-medium text-xs flex items-center">
        <Clock className="w-3 h-3 mr-1 opacity-40 shrink-0" />
        <span>Standard Delivery</span>
      </span>
    );
  }

  const { countdownText, urgency, isOverdue, isCompleted } = dlInfo;

  if (isCompleted || task.status === 'completed') {
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
        isLight ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-emerald-950/40 text-emerald-400 border-emerald-800/40'
      }`}>
        <CheckCircle2 className="w-3 h-3 mr-1" />
        <span>Delivered</span>
      </span>
    );
  }

  if (isOverdue) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-500 text-white shadow-xs animate-pulse">
        <AlertTriangle className="w-3 h-3 mr-1" />
        <span>Overdue ({countdownText})</span>
      </span>
    );
  }

  if (urgency === 'urgent') {
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
        isLight ? 'bg-amber-50 text-amber-700 border-amber-300' : 'bg-amber-950/40 text-amber-400 border-amber-800/50'
      }`}>
        <Clock className="w-3 h-3 mr-1" />
        <span>Due soon ({countdownText})</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-medium border ${
      isLight ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-[#21262d] text-slate-300 border-[#30363d]'
    }`}>
      <Clock className="w-3 h-3 mr-1 text-slate-400" />
      <span>{countdownText}</span>
    </span>
  );
}

export default function DesignTimeTrackerDailyReportModal({
  isOpen,
  onClose,
  tasks = [],
  designers = [],
  managers = [],
  theme = 'light',
  onSelectTask,
  initialDesignerId = 'all',
  initialDateScope = 'today',
  initialReportMode = 'daily-report'
}) {
  const isLight = theme === 'light';

  const [modalReportMode, setModalReportMode] = useState(initialReportMode);
  const [modalDesignerId, setModalDesignerId] = useState(initialDesignerId);
  const [modalDateScope, setModalDateScope] = useState(initialDateScope);
  const [modalSelectedDate, setModalSelectedDate] = useState(() => getLocalDateString());
  const [modalSearchTerm, setModalSearchTerm] = useState('');
  const [hasLoggedHoursOnly, setHasLoggedHoursOnly] = useState(false);
  const [modalMatrixPage, setModalMatrixPage] = useState(1);
  const [modalMatrixPageSize, setModalMatrixPageSize] = useState(50);
  const [modalLedgerPage, setModalLedgerPage] = useState(1);
  const [modalLedgerPageSize, setModalLedgerPageSize] = useState(50);
  const [tick, setTick] = useState(0);

  const [reportBreakTasks, setReportBreakTasks] = useState([]);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/tasks?include_breaks=true')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setReportBreakTasks(data);
        })
        .catch(err => console.error('Error fetching report break tasks:', err));
    }
  }, [isOpen]);

  const effectiveTasks = useMemo(() => {
    const existing = new Set(tasks.map(t => t.id));
    return [...tasks, ...reportBreakTasks.filter(t => t.is_break && !existing.has(t.id))];
  }, [reportBreakTasks, tasks]);

  // Sync initial state when modal opens
  useEffect(() => {
    if (isOpen) {
      setModalReportMode(initialReportMode);
      setModalDesignerId(initialDesignerId || 'all');
      setModalDateScope(initialDateScope || 'today');
      setModalSelectedDate(getLocalDateString());
      setModalSearchTerm('');
      setHasLoggedHoursOnly(false);
      setModalMatrixPage(1);
      setModalLedgerPage(1);
    }
  }, [isOpen, initialDesignerId, initialDateScope, initialReportMode]);

  // Reset pagination when filters change
  useEffect(() => {
    setModalMatrixPage(1);
    setModalLedgerPage(1);
  }, [modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, modalReportMode, hasLoggedHoursOnly]);

  // Lock background scroll when open
  useScrollLock(isOpen);

  // Close on Escape key
  useEscapeKey(onClose, isOpen);

  // 1-sec timer tick for live timers
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  // Scan all tasks to get all distinct dates that have recorded stopwatch work
  const availableDatesWithWork = useMemo(() => {
    const dateMap = new Map();
    if (!isOpen || modalReportMode !== 'daily-report') return [];
    const datedTasks = dailyWork(effectiveTasks, designers, null);
    datedTasks.forEach((t) => {
      if (modalDesignerId !== 'all' && String(t.user_id) !== String(modalDesignerId)) return;
      const logs = t.time_logs || [];
      if (logs.length > 0) {
        logs.forEach((log) => {
          if (!log.start_time) return;
          const logD = parseUtcDate(log.start_time);
          if (!logD || isNaN(logD.getTime())) return;
          const dStr = getLocalDateString(logD);
          if (!dStr) return;
          if (!dateMap.has(dStr)) {
            dateMap.set(dStr, { date: dStr, totalSeconds: 0, taskCount: 0, taskIds: new Set() });
          }
          const entry = dateMap.get(dStr);
          let dur = log.duration_seconds || 0;
          if (!log.end_time && t.timer_status === 'running') {
            dur += Math.max(0, Math.floor((Date.now() - logD.getTime()) / 1000));
          }
          entry.totalSeconds += dur;
          if (!entry.taskIds.has(t.id)) {
            entry.taskIds.add(t.id);
            entry.taskCount += 1;
          }
        });
      } else {
        const dStr = t.task_date || (t.created_at ? t.created_at.split(' ')[0].split('T')[0] : null);
        if (!dStr) return;
        const sec = getTaskActiveSeconds(t);
        if (!dateMap.has(dStr)) {
          dateMap.set(dStr, { date: dStr, totalSeconds: 0, taskCount: 0, taskIds: new Set() });
        }
        const entry = dateMap.get(dStr);
        entry.totalSeconds += sec;
        if (!entry.taskIds.has(t.id)) {
          entry.taskIds.add(t.id);
          entry.taskCount += 1;
        }
      }
    });
    return Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [effectiveTasks, modalReportMode, isOpen, designers, modalDesignerId]);

  const activeDateScopeLabel = useMemo(() => {
    const todayStr = getLocalDateString();
    const yesterdayStr = getYesterdayDateString();

    if (modalDateScope === 'today') {
      return `Today (${formatReportDate(todayStr)})`;
    }
    if (modalDateScope === 'yesterday') {
      return `Yesterday (${formatReportDate(yesterdayStr)})`;
    }
    if (modalDateScope === 'custom') {
      return formatReportDate(modalSelectedDate);
    }
    return 'All Work Dates (Date-Wise Arranged)';
  }, [modalDateScope, modalSelectedDate]);

  const targetDateForModal = modalDateScope === 'today'
    ? getLocalDateString()
    : modalDateScope === 'yesterday'
    ? getYesterdayDateString()
    : modalDateScope === 'custom'
    ? modalSelectedDate
    : null;

  // Filter tasks matching modal filters
  const modalTasks = useMemo(() => {
    if (!isOpen) return [];
    const reportTasks = modalReportMode === 'daily-report'
      ? dailyWork(effectiveTasks, designers, targetDateForModal)
      : effectiveTasks;
    const list = reportTasks.filter((t) => {
      // Exclude breaks and non-task activities only when in standard task matrix table mode
      if (modalReportMode === 'table' && isBreakTask(t)) return false;
      if (targetDateForModal) {
        if (!isTaskForDate(t, targetDateForModal)) return false;
      }

      if (modalDesignerId !== 'all') {
        const uId = Number(modalDesignerId);
        const isCurrentAssignee = Number(t.user_id) === uId;
        const hasLogsByDesigner = Array.isArray(t.time_logs) && t.time_logs.some(l => l && Number(l.user_id) === uId);
        if (!isCurrentAssignee && !hasLogsByDesigner) return false;
      }

      if (hasLoggedHoursOnly) {
        const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
        if (activeSecs <= 0) return false;
      }

      if (modalSearchTerm.trim()) {
        const q = modalSearchTerm.toLowerCase();
        const matchTitle = (t.title || '').toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchDesigner = (t.user_name || '').toLowerCase().includes(q);
        const matchManager = (t.assigned_by_name || '').toLowerCase().includes(q);
        const matchClient = (t.client_name || t.client || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchDesigner && !matchManager && !matchClient) return false;
      }
      return true;
    });

    if (modalDateScope === 'all') {
      return [...list].sort((a, b) => {
        const dateA = a.task_date || (a.created_at ? a.created_at.split(' ')[0] : '');
        const dateB = b.task_date || (b.created_at ? b.created_at.split(' ')[0] : '');
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return getTaskActiveSeconds(b) - getTaskActiveSeconds(a);
      });
    }

    return [...list].sort((a, b) => {
      const secA = targetDateForModal ? getTaskActiveSecondsForDate(a, targetDateForModal) : getTaskActiveSeconds(a);
      const secB = targetDateForModal ? getTaskActiveSecondsForDate(b, targetDateForModal) : getTaskActiveSeconds(b);
      return secB - secA;
    });
  }, [isOpen, designers, effectiveTasks, modalReportMode, modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, targetDateForModal, hasLoggedHoursOnly, tick]);

  // Timesheet Ledger flat rows
  const timesheetLedgerRows = useMemo(() => {
    const rows = [];
    const filterUserId = modalDesignerId !== 'all' ? Number(modalDesignerId) : null;

    modalTasks.forEach((t) => {
      const sessions = getTaskSessionsForDate(t, targetDateForModal);
      if (sessions.length > 0) {
        sessions.forEach((s, sIdx) => {
          const sessionUserId = s.user_id !== undefined && s.user_id !== null ? Number(s.user_id) : Number(t.user_id);
          if (filterUserId !== null && sessionUserId !== filterUserId) {
            return;
          }

          const designerObj = designers.find(d => Number(d.id) === sessionUserId);
          const designerName = (s.user_name || designerObj?.name || (sessionUserId === Number(t.user_id) ? t.user_name : 'Designer')).toUpperCase();
          const department = getDesignerDepartment(designerObj || { specialization: designerObj?.specialization || t.user_specialization });
          const deptLabel = department === 'interior' ? 'Interior' : 'Signage';

          const isLive = !s.end_time && t.timer_status === 'running' && sessionUserId === Number(t.user_id);
          const sDur = (isLive && s.start_time)
            ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000))
            : (s.duration_seconds || 0);
          const sDate = s.start_time ? formatIndianReportDate(s.start_time) : formatReportDate(t.task_date);
          const isBreak = isBreakActivity(s.activity_type, t.title);
          rows.push({
            id: s.id || `${t.id}-${sIdx + 1}`,
            taskId: t.id,
            date: sDate,
            rawDate: s.start_time,
            designerName,
            clientName: isBreak ? 'Lunch Break (Meal Intermission)' : (t.client_name || t.client || t.title),
            category: deptLabel,
            activityType: isBreak ? 'Lunch Break' : (s.activity_type || (t.title.toLowerCase().includes('site visit') ? 'Site Visit' : t.title.toLowerCase().includes('workshop') ? 'Workshop' : t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : '2D Drawing')),
            startTime: formatTime12h(s.start_time),
            endTime: isLive ? 'Live Working' : (s.end_time ? formatTime12h(s.end_time) : 'Paused'),
            durationStr: formatDurationExact(sDur),
            durationSecs: sDur,
            status: isLive ? 'Live Working' : (s.end_time ? (isBreak ? 'Break Concluded' : (t.status === 'completed' ? 'Delivered' : 'Paused')) : 'Paused')
          });
        });
      } else {
        if (filterUserId !== null && Number(t.user_id) !== filterUserId) return;
        const designerObj = designers.find(d => Number(d.id) === Number(t.user_id));
        const designerName = (designerObj?.name || t.user_name || 'Designer').toUpperCase();
        const department = getDesignerDepartment(designerObj || { specialization: t.user_specialization });
        const deptLabel = department === 'interior' ? 'Interior' : 'Signage';

        const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
        const isLive = t.timer_status === 'running';
        const isBreak = isBreakTask(t);
        if (activeSecs > 0 || isLive) {
          rows.push({
            id: t.id,
            taskId: t.id,
            date: formatReportDate(t.task_date),
            rawDate: t.first_started_at || t.task_date,
            designerName,
            clientName: isBreak ? 'Lunch Break (Meal Intermission)' : (t.client_name || t.client || t.title),
            category: deptLabel,
            activityType: isBreak ? 'Lunch Break' : (t.title.toLowerCase().includes('site visit') ? 'Site Visit' : t.title.toLowerCase().includes('workshop') ? 'Workshop' : t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : '2D Drawing'),
            startTime: t.first_started_at ? formatTime12h(t.first_started_at) : 'N/A',
            endTime: t.completed_at ? (isBreak ? 'Break Concluded' : formatTime12h(t.completed_at)) : (isLive ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : 'Queued')),
            durationStr: formatDurationExact(activeSecs),
            durationSecs: activeSecs,
            status: isBreak ? (isLive ? 'Live Working' : 'Break Concluded') : (t.status === 'completed' ? 'Delivered' : (isLive ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : 'Queued')))
          });
        }
      }
    });

    return rows.sort((a, b) => {
      if (a.rawDate && b.rawDate) {
        return new Date(a.rawDate) - new Date(b.rawDate);
      }
      return 0;
    });
  }, [modalTasks, targetDateForModal, designers, modalDesignerId, tick]);

  // Modal Task Dispatches Matrix Pagination (around 50 tasks per page)
  const isMatrixPageAll = modalMatrixPageSize === 'all';
  const effectiveMatrixPageSize = isMatrixPageAll ? (modalTasks.length || 1) : Number(modalMatrixPageSize);
  const modalMatrixTotalPages = isMatrixPageAll ? 1 : (Math.ceil(modalTasks.length / effectiveMatrixPageSize) || 1);
  const safeModalMatrixPage = Math.min(Math.max(1, modalMatrixPage), modalMatrixTotalPages);

  const paginatedModalTasks = useMemo(() => {
    if (isMatrixPageAll) return modalTasks;
    const start = (safeModalMatrixPage - 1) * effectiveMatrixPageSize;
    return modalTasks.slice(start, start + effectiveMatrixPageSize);
  }, [modalTasks, safeModalMatrixPage, effectiveMatrixPageSize, isMatrixPageAll]);

  const startMatrixIndex = modalTasks.length === 0 ? 0 : (safeModalMatrixPage - 1) * effectiveMatrixPageSize + 1;
  const endMatrixIndex = isMatrixPageAll ? modalTasks.length : Math.min(safeModalMatrixPage * effectiveMatrixPageSize, modalTasks.length);

  // Modal Timesheet Ledger Pagination
  const isLedgerPageAll = modalLedgerPageSize === 'all';
  const effectiveLedgerPageSize = isLedgerPageAll ? (timesheetLedgerRows.length || 1) : Number(modalLedgerPageSize);
  const modalLedgerTotalPages = isLedgerPageAll ? 1 : (Math.ceil(timesheetLedgerRows.length / effectiveLedgerPageSize) || 1);
  const safeModalLedgerPage = Math.min(Math.max(1, modalLedgerPage), modalLedgerTotalPages);

  const paginatedTimesheetLedgerRows = useMemo(() => {
    if (isLedgerPageAll) return timesheetLedgerRows;
    const start = (safeModalLedgerPage - 1) * effectiveLedgerPageSize;
    return timesheetLedgerRows.slice(start, start + effectiveLedgerPageSize);
  }, [timesheetLedgerRows, safeModalLedgerPage, effectiveLedgerPageSize, isLedgerPageAll]);

  const startLedgerIndex = timesheetLedgerRows.length === 0 ? 0 : (safeModalLedgerPage - 1) * effectiveLedgerPageSize + 1;
  const endLedgerIndex = isLedgerPageAll ? timesheetLedgerRows.length : Math.min(safeModalLedgerPage * effectiveLedgerPageSize, timesheetLedgerRows.length);

  const buildGroupedDesigners = (taskList, dateScope = null) => {
    if (!taskList || taskList.length === 0) return [];

    const map = new Map();

    const ensureDesignerEntry = (uId, fallbackName, fallbackSpec) => {
      const idKey = String(uId);
      if (!map.has(idKey)) {
        const dObj = designers.find(d => Number(d.id) === Number(uId));
        map.set(idKey, {
          designerId: idKey,
          designerName: dObj?.name || fallbackName || 'Designer',
          specialization: dObj?.specialization || fallbackSpec || 'Graphic Designer',
          tasks: [],
          totalActiveSeconds: 0,
          completedCount: 0,
          pendingCount: 0,
        });
      }
      return map.get(idKey);
    };

    // Preload all registered designers when viewing entire team
    if (modalReportMode !== 'daily-report' && modalDesignerId === 'all') {
      (designers || []).filter(d => !d.role || d.role.toLowerCase() === 'designer').forEach(d => {
        ensureDesignerEntry(String(d.id), d.name, d.specialization || d.department);
      });
    }

    taskList.forEach((task) => {
      const currentAssigneeId = task.user_id ? String(task.user_id) : 'unassigned';
      const userIdsOnTask = new Set();
      if (task.user_id) userIdsOnTask.add(String(task.user_id));

      const logs = task.time_logs || [];
      logs.forEach(l => {
        if (l && l.user_id) userIdsOnTask.add(String(l.user_id));
      });

      userIdsOnTask.forEach(uId => {
        const entry = ensureDesignerEntry(uId, uId === currentAssigneeId ? task.user_name : null, task.user_specialization);
        if (!entry.tasks.some(t => t.id === task.id)) {
          entry.tasks.push(task);
        }
        if (uId === currentAssigneeId && !isBreakTask(task)) {
          if (task.status === 'completed') {
            entry.completedCount += 1;
          } else {
            entry.pendingCount += 1;
          }
        }
      });
    });

    map.forEach((entry) => {
      const uIdNum = Number(entry.designerId);
      entry.totalActiveSeconds = getPersonDeduplicatedActiveSeconds(entry.tasks, {
        ...(dateScope ? { date: dateScope } : {}),
        userId: !isNaN(uIdNum) ? uIdNum : undefined
      });
      entry.tasks.sort((a, b) => {
        const secA = getTaskActiveSecondsForUser(a, uIdNum, dateScope);
        const secB = getTaskActiveSecondsForUser(b, uIdNum, dateScope);
        if (secB !== secA) return secB - secA;
        return (b.id || 0) - (a.id || 0);
      });
    });

    return Array.from(map.values())
      .sort((a, b) => {
        if (b.totalActiveSeconds !== a.totalActiveSeconds) {
          return b.totalActiveSeconds - a.totalActiveSeconds;
        }
        if (b.tasks.length !== a.tasks.length) {
          return b.tasks.length - a.tasks.length;
        }
        return (a.designerName || '').localeCompare(b.designerName || '');
      });
  };

  const groupedDesigners = useMemo(() => {
    return buildGroupedDesigners(modalTasks, targetDateForModal);
  }, [modalTasks, targetDateForModal, tick]);

  const dateWiseGroups = useMemo(() => {
    if (!modalTasks || modalTasks.length === 0) return [];
    const dateMap = new Map();

    modalTasks.forEach((task) => {
      const datesForTask = new Set();
      const logs = task.time_logs || [];
      if (logs.length > 0) {
        logs.forEach(log => {
          if (!log.start_time) return;
          const logD = parseUtcDate(log.start_time);
          if (logD && !isNaN(logD.getTime())) {
            datesForTask.add(getLocalDateString(logD));
          }
        });
      }
      datesForTask.forEach(dStr => {
        if (!dateMap.has(dStr)) {
          dateMap.set(dStr, {
            date: dStr,
            dateFormatted: formatDateFull(dStr),
            tasks: [],
            totalActiveSeconds: 0,
            completedCount: 0,
            pendingCount: 0,
          });
        }
        const group = dateMap.get(dStr);
        group.tasks.push(task);
        if (!isBreakTask(task)) {
          if (task.status === 'completed') {
            group.completedCount += 1;
          } else {
            group.pendingCount += 1;
          }
        }
      });
    });

    const sorted = Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    return sorted.map((dGroup) => {
      const designersInGroup = buildGroupedDesigners(dGroup.tasks, dGroup.date);
      const totalActiveSeconds = designersInGroup.reduce((sum, g) => sum + (g.totalActiveSeconds || 0), 0);
      return {
        ...dGroup,
        totalActiveSeconds,
        groupedDesigners: designersInGroup,
      };
    });
  }, [modalTasks, tick]);

  const reportWorkersLogged = useMemo(() => {
    return groupedDesigners.filter(d => d.totalActiveSeconds > 0).length;
  }, [groupedDesigners]);

  const reportTasksCompleted = useMemo(() => {
    if (targetDateForModal) {
      return modalTasks.filter(t => {
        if (t.status !== 'completed') return false;
        if (t.completed_at) {
          const compD = parseUtcDate(t.completed_at);
          if (compD && getLocalDateString(compD) === targetDateForModal) return true;
        }
        return t.task_date === targetDateForModal;
      }).length;
    }
    return modalTasks.filter(t => t.status === 'completed').length;
  }, [modalTasks, targetDateForModal]);

  const reportTasksPending = useMemo(() => {
    return modalTasks.filter(t => t.status !== 'completed').length;
  }, [modalTasks]);

  const reportTotalSeconds = useMemo(() => {
    return groupedDesigners.reduce((sum, g) => sum + (g.totalActiveSeconds || 0), 0);
  }, [groupedDesigners]);

  // Extract and sort work session entries for each designer chronologically
  const getDesignerChronologicalEntries = (group, dateScope = null) => {
    if (!group || !group.tasks || group.tasks.length === 0) return [];
    const entries = [];

    group.tasks.forEach((task) => {
      const sessionsForDate = getTaskSessionsForDate(task, dateScope);
      const activeSecs = dateScope
        ? getTaskActiveSecondsForDate(task, dateScope)
        : getTaskActiveSeconds(task);
      const carriedOver = isTaskCarriedOver(task, dateScope);

      if (sessionsForDate.length > 0) {
        sessionsForDate.forEach((s, sIdx) => {
          const isLive = !s.end_time && task.timer_status === 'running';
          const sDur = (isLive && s.start_time)
            ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000))
            : (s.duration_seconds || 0);
          
          entries.push({
            id: s.id ? `sess-${s.id}` : `${task.id}-session-${sIdx + 1}`,
            task,
            session: s,
            sessionIndex: sIdx + 1,
            totalSessionsForTask: sessionsForDate.length,
            taskTitle: task.title || 'Untitled Task',
            clientName: task.client_name || task.client || '',
            activityType: s.activity_type || '',
            startTime: s.start_time ? formatTime12h(s.start_time) : '—',
            rawStartTime: s.start_time,
            endTime: isLive ? 'Live Working' : (s.end_time ? formatTime12h(s.end_time) : 'Paused'),
            rawEndTime: s.end_time,
            isLive,
            durationSecs: sDur,
            durationStr: formatDurationExact(sDur),
            status: isLive ? 'running' : (s.end_time ? (task.status === 'completed' ? 'completed' : 'paused') : 'paused'),
            carriedOver
          });
        });
      } else {
        // If task has no discrete session logs for this date
        const isLive = task.timer_status === 'running';
        let startTime = '—';
        let rawStartTime = task.first_started_at || task.created_at;
        if (task.first_started_at && !carriedOver) {
          startTime = formatTime12h(task.first_started_at);
        }
        
        let endTime = '—';
        if (isLive) {
          endTime = 'Live Working';
        } else if (task.status === 'completed' && task.completed_at) {
          endTime = formatTime12h(task.completed_at);
        } else if (task.timer_status === 'paused') {
          endTime = 'Paused';
        } else if (task.status === 'incomplete') {
          endTime = 'Incomplete';
        } else if (carriedOver) {
          endTime = 'Carried Over';
        } else {
          endTime = 'Queued';
        }

        // If filtering strictly to logged hours and no time logged and not live, omit
        if (hasLoggedHoursOnly && activeSecs <= 0 && !isLive) {
          return;
        }

        entries.push({
          id: `task-${task.id}`,
          task,
          session: null,
          sessionIndex: 1,
          totalSessionsForTask: 1,
          taskTitle: task.title || 'Untitled Task',
          clientName: task.client_name || task.client || '',
          activityType: '',
          startTime,
          rawStartTime,
          endTime,
          rawEndTime: task.completed_at,
          isLive,
          durationSecs: activeSecs,
          durationStr: activeSecs > 0 ? formatDurationExact(activeSecs) : '0m 00s',
          status: isLive ? 'running' : task.status,
          carriedOver
        });
      }
    });

    // Sort chronologically: earlier start time first (e.g. 9:15 AM before 10:16 AM, etc.)
    entries.sort((a, b) => {
      const timeA = a.rawStartTime ? new Date(a.rawStartTime).getTime() : Infinity;
      const timeB = b.rawStartTime ? new Date(b.rawStartTime).getTime() : Infinity;
      if (timeA !== timeB) return timeA - timeB;
      return (a.task.id || 0) - (b.task.id || 0);
    });

    return entries;
  };

  const handleExportDailyReportExcel = () => {
    const scopeName = modalDateScope === 'all'
      ? 'All_Dates_DateWise'
      : (modalDateScope === 'today' ? 'Today' : (modalDateScope === 'yesterday' ? 'Yesterday' : (modalSelectedDate || 'Custom_Date')));
    const reportDateFormatted = activeDateScopeLabel;
    const nowFormatted = formatIndianTime(new Date(), true);

    if (modalReportMode === 'timesheet-ledger') {
      const totalLedgerSecs = timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0);
      const designerTag = modalDesignerId !== 'all' ? `_${(designers.find(d => Number(d.id) === Number(modalDesignerId))?.name || 'Designer').replace(/\s+/g, '_')}` : '';

      const summaryBlock = [
        ['DESIGN TIME TRACKER - TIMESHEET LEDGER AUDIT REPORT'],
        ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
        ['Total Sessions Logged:', timesheetLedgerRows.length, '', 'Cumulative Total Duration:', `${formatDurationExact(totalLedgerSecs)} (${formatHours(totalLedgerSecs)})`],
        []
      ];

      const headers = [
        '# ID',
        'Date (IST)',
        'Designer Name',
        'Task / Client Name',
        'Department',
        'Activity / Work Type',
        'Start Time (IST)',
        'End Time (IST)',
        'Duration',
        'Status'
      ];

      const dataRows = timesheetLedgerRows.map(r => [
        r.id,
        r.date,
        r.designerName || '',
        r.clientName || '',
        r.category || '',
        r.activityType || '',
        r.startTime || 'N/A',
        r.endTime || 'N/A',
        r.durationStr || '0h 00m 00s',
        r.status || 'N/A'
      ]);

      const footerRow = [
        '', '', '', 'CUMULATIVE TOTAL TIME:', '', '', '', '',
        formatDurationExact(totalLedgerSecs),
        `${timesheetLedgerRows.length} sessions`
      ];

      const filename = `Design_Timesheet_Ledger${designerTag}_${scopeName}.xlsx`;
      exportAoaToExcel(filename, 'Timesheet Ledger', [...summaryBlock, headers, ...dataRows, footerRow]);
      return;
    }

    if (modalReportMode === 'table') {
      const summaryBlock = [
        ['DESIGN TIME TRACKER - MATRIX ASSIGNMENT OVERVIEW'],
        ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
        ['Total Assignments Displayed:', modalTasks.length, '', 'Cumulative Work Duration:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`],
        []
      ];

      const headers = [
        '# ID', 'Task Title', 'Designer Name', 'Specialization', 'Department',
        'Priority', 'Scheduled Date', 'Start Time (IST)', 'End Time (IST)', 'Duration', 'Status', 'Description / Notes'
      ];

      const dataRows = modalTasks.map((t, idx) => {
        const designer = designers.find(d => Number(d.id) === Number(t.user_id));
        const dept = getDesignerDepartment(designer || { specialization: t.user_specialization });
        const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
        const sessions = getTaskSessionsForDate(t, targetDateForModal);
        let startT = 'N/A';
        let endT = 'N/A';
        if (sessions.length > 0) {
          startT = formatTime12h(sessions[0].start_time);
          const lastS = sessions[sessions.length - 1];
          endT = !lastS.end_time && t.timer_status === 'running' ? 'Live Working' : (lastS.end_time ? formatTime12h(lastS.end_time) : 'Paused');
        } else if (t.first_started_at) {
          startT = formatTime12h(t.first_started_at);
          endT = t.completed_at ? formatTime12h(t.completed_at) : (t.timer_status === 'running' ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : 'Queued'));
        }

        return [
          t.id || idx + 1,
          t.title || '',
          t.user_name || 'Unassigned',
          t.user_specialization || 'Designer',
          dept === 'interior' ? 'Interior' : 'Signage',
          (t.priority || 'medium').toUpperCase(),
          t.task_date || 'N/A',
          startT,
          endT,
          formatDurationExact(activeSecs),
          t.status === 'completed' ? 'Delivered' : (t.timer_status === 'running' ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : (t.status || 'Pending'))),
          t.description || ''
        ];
      });

      const footerRow = [
        '', '', '', '', 'CUMULATIVE TOTAL TIME:', '', '', '', '',
        formatDurationExact(reportTotalSeconds),
        `${modalTasks.length} tasks`, ''
      ];

      const filename = `Design_Matrix_Assignment_Overview_${scopeName}.xlsx`;
      exportAoaToExcel(filename, 'Matrix Overview', [...summaryBlock, headers, ...dataRows, footerRow]);
      return;
    }

    // Default Daily Report export - Structured Grouped Format matching user mockup
    const summaryBlock = [
      ['DESIGN TIME TRACKER DAILY REPORT'],
      ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
      ['Workers Logged on Shift:', reportWorkersLogged, '', 'Tasks Completed (Delivered):', reportTasksCompleted],
      ['Tasks Pending / In Progress:', reportTasksPending, '', 'Total Working Time Logged:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`],
      []
    ];

    const headers = [
      '#', 'Date (IST)', 'Designer Name', 'Department / Specialization', 'Task / Client Name',
      'Client', 'Session / Activity', 'Priority', 'Start Time (IST)', 'End Time (IST)',
      'Duration', 'Status'
    ];

    const rows = [];
    let rowNum = 1;

    const processGroupForExport = (group, dateScope) => {
      const entries = getDesignerChronologicalEntries(group, dateScope);
      entries.forEach(entry => {
        const isBreak = personalBreak(entry.activityType, entry.taskTitle);
        rows.push([
          rowNum++,
          dateScope || entry.task.task_date || 'N/A',
          group.designerName,
          group.specialization,
          isBreak ? 'Lunch Break' : entry.taskTitle,
          isBreak ? 'N/A' : (entry.clientName || 'N/A'),
          isBreak ? 'Meal Intermission' : (entry.activityType || (entry.totalSessionsForTask > 1 ? `Session #${entry.sessionIndex}` : 'General Work')),
          isBreak ? 'N/A' : (entry.task.priority || 'medium').toUpperCase(),
          entry.startTime,
          entry.endTime,
          entry.durationStr,
          isBreak
            ? (entry.isLive ? 'On Lunch Break' : (entry.status === 'paused' ? 'Break Paused' : 'Break Concluded'))
            : (entry.isLive ? 'Live Working' : (entry.status === 'completed' ? 'Delivered' : (entry.status === 'paused' ? 'Paused' : 'Queued')))
        ]);
      });

      // Designer Subtotal row
      rows.push([
        '', '', `SUBTOTAL FOR ${group.designerName}:`, '', '', '',
        `${entries.length} sessions`, '', '', 'Total Logged:',
        formatDurationExact(group.totalActiveSeconds),
        `${group.completedCount} delivered`
      ]);
      rows.push([]); // blank separator line
    };

    if (modalDateScope === 'all') {
      dateWiseGroups.forEach(dGroup => {
        rows.push([`=== WORK DATE: ${dGroup.dateFormatted || dGroup.date} ===`]);
        dGroup.groupedDesigners.forEach(group => {
          processGroupForExport(group, dGroup.date);
        });
      });
    } else {
      groupedDesigners.forEach(group => {
        processGroupForExport(group, targetDateForModal);
      });
    }

    const footerRow = [
      '', '', 'GRAND TOTAL WORK TIME:', '', '', '', '', '', '', '',
      formatDurationExact(reportTotalSeconds),
      `${reportWorkersLogged} designers on shift`
    ];

    const filename = `Design_Time_Tracker_Daily_Report_${scopeName}.xlsx`;
    exportAoaToExcel(filename, 'Daily Report', [...summaryBlock, headers, ...rows, footerRow]);
  };

  const handlePrintDailyReport = () => {
    const reportDateFormatted = activeDateScopeLabel;
    const nowFormatted = new Date().toLocaleString();

    let bodyContent = '';

    if (modalReportMode === 'timesheet-ledger') {
      const selectedDesigner = designers.find(d => Number(d.id) === Number(modalDesignerId));
      const designerTitle = selectedDesigner ? `${selectedDesigner.name} - Detailed Timesheet` : 'All Designers Timesheet Ledger';
      let tableRowsHtml = '';
      if (timesheetLedgerRows.length === 0) {
        tableRowsHtml = '<tr><td colspan="10" style="text-align: center; padding: 24px; color: #64748b;">No time tracker sessions recorded for this selection.</td></tr>';
      } else {
        timesheetLedgerRows.forEach((r) => {
          tableRowsHtml += `
            <tr>
              <td style="text-align: center; font-family: monospace; font-weight: bold; color: #64748b; font-size: 11px;">${r.id}</td>
              <td style="white-space: nowrap; font-size: 11px;">${r.date}</td>
              <td style="font-weight: 800; color: #1e40af; font-size: 11px;">${r.designerName}</td>
              <td style="font-weight: 700; font-size: 12px;">${r.clientName}</td>
              <td><span style="background: #fef3c7; color: #92400e; padding: 2px 6px; border-radius: 4px; font-weight: bold; font-size: 10px;">${r.category}</span></td>
              <td><span style="background: #f1f5f9; color: #334155; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 600;">${r.activityType}</span></td>
              <td style="font-family: monospace; font-weight: bold; color: #2563eb; white-space: nowrap; font-size: 11px;">${r.startTime}</td>
              <td style="font-family: monospace; font-weight: bold; white-space: nowrap; font-size: 11px;">${r.endTime}</td>
              <td style="text-align: right; font-family: monospace; font-weight: 800; font-size: 12px;">${r.durationStr}</td>
              <td style="text-align: center; font-size: 10px; font-weight: 800;">${r.status}</td>
            </tr>
          `;
        });
      }

      const totalLedgerSecs = timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0);

      bodyContent = `
        <div class="header-banner">
          <h1>Design Time Tracker - Timesheet Ledger</h1>
          <div class="date-line">${designerTitle} &bull; Date: ${reportDateFormatted} &bull; Total: ${timesheetLedgerRows.length} Sessions</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 50px; text-align: center;"># ID</th>
              <th style="width: 85px;">Date</th>
              <th style="width: 110px;">Designer</th>
              <th>Client / Project Name</th>
              <th style="width: 75px;">Dept</th>
              <th style="width: 110px;">Activity</th>
              <th style="width: 90px;">Start (IST)</th>
              <th style="width: 90px;">End (IST)</th>
              <th style="width: 70px; text-align: right;">Duration</th>
              <th style="width: 75px; text-align: center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
          <tfoot>
            <tr style="background: #f8fafc; font-weight: bold;">
              <td colspan="8" style="text-align: right; padding: 8px 12px; font-size: 12px;">Total Work Duration:</td>
              <td style="text-align: right; padding: 8px 12px; font-family: monospace; font-size: 13px; color: #1e40af; white-space: nowrap;">${formatDurationExact(totalLedgerSecs)} (${formatHours(totalLedgerSecs)})</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      // Print HTML for Daily Report - Exact grouped structure matching user screenshot
      const renderPrintDesignerSections = (groups, dateScope) => {
        if (!groups || groups.length === 0) {
          return '<tr><td colspan="5" style="text-align: center; padding: 24px; color: #64748b;">No work records found for this selection.</td></tr>';
        }

        let html = '';
        groups.forEach(group => {
          const entries = getDesignerChronologicalEntries(group, dateScope);
          if (entries.length === 0) return;

          entries.forEach((entry, eIdx) => {
            const isFirst = eIdx === 0;
            const designerCell = isFirst ? `
              <td rowspan="${entries.length}" style="vertical-align: top; background: #f8fafc; font-weight: bold; border-right: 2px solid #cbd5e1; padding: 10px 8px; width: 140px;">
                <div style="font-size: 13px; font-weight: 900; color: #b45309;">${group.designerName}</div>
                <div style="font-size: 10px; color: #64748b; font-weight: normal; margin-top: 2px;">${group.specialization}</div>
                <div style="margin-top: 6px; padding: 3px 6px; background: #fef3c7; border: 1px solid #fde68a; border-radius: 4px; font-family: monospace; font-size: 11px; font-weight: bold; color: #92400e; width: fit-content;">
                  Logged: ${formatDurationExact(group.totalActiveSeconds)}
                </div>
                <div style="font-size: 9px; color: #64748b; margin-top: 4px;">
                  ${entries.length} sessions &bull; ${group.completedCount} delivered
                </div>
              </td>
            ` : '';

            const isBreak = personalBreak(entry.activityType, entry.taskTitle);
            const liveStr = isBreak
              ? (entry.isLive ? '<span style="color: #d97706; font-weight: bold;">On Lunch Break</span>' : entry.endTime)
              : (entry.isLive ? '<span style="color: #16a34a; font-weight: bold;">Live Working</span>' : entry.endTime);

            html += `
              <tr style="${eIdx === entries.length - 1 ? 'border-bottom: 2px solid #cbd5e1;' : 'border-bottom: 1px solid #e2e8f0;'}">
                ${designerCell}
                <td style="padding: 8px;">
                  <div style="font-weight: 800; font-size: 11.5px; color: #0f172a;">${isBreak ? '🍽️ Lunch Break' : entry.taskTitle}</div>
                  ${!isBreak && entry.clientName ? `<div style="font-size: 10px; color: #b45309; font-weight: bold; margin-top: 1px;">Client: ${entry.clientName}</div>` : ''}
                  <div style="margin-top: 3px; font-size: 9px;">
                    ${isBreak ? `
                      <span style="background: #fef3c7; padding: 1px 5px; border-radius: 3px; border: 1px solid #fde68a; color: #92400e; font-weight: bold; margin-right: 4px;">🍽️ Meal Break</span>
                      <span style="color: #64748b; font-weight: bold;">${entry.isLive ? 'On Lunch Break' : 'Break Concluded'}</span>
                    ` : `
                      ${entry.totalSessionsForTask > 1 ? `<span style="background: #f1f5f9; padding: 1px 4px; border-radius: 3px; border: 1px solid #cbd5e1; font-weight: bold; margin-right: 4px;">Session #${entry.sessionIndex}</span>` : ''}
                      ${entry.activityType ? `<span style="background: #fef3c7; padding: 1px 5px; border-radius: 3px; border: 1px solid #fde68a; color: #92400e; font-weight: bold; margin-right: 4px;">${entry.activityType}</span>` : ''}
                      <span style="background: #f8fafc; padding: 1px 4px; border-radius: 3px; border: 1px solid #cbd5e1; text-transform: uppercase; font-weight: bold;">${entry.task.priority || 'MEDIUM'}</span>
                      ${entry.status === 'completed' ? '<span style="color: #16a34a; font-weight: bold; margin-left: 4px;">✓ Delivered</span>' : ''}
                    `}
                  </div>
                </td>
                <td style="font-family: monospace; font-size: 11px; font-weight: bold; padding: 8px; white-space: nowrap;">${entry.startTime}</td>
                <td style="font-family: monospace; font-size: 11px; font-weight: bold; padding: 8px; white-space: nowrap;">${liveStr}</td>
                <td style="font-family: monospace; font-size: 11px; font-weight: 900; padding: 8px; white-space: nowrap; text-align: right; color: #0f172a;">${entry.durationStr}</td>
              </tr>
            `;
          });

          // Subtotal row for print
          html += `
            <tr style="background: #fffbeb; font-weight: bold; border-bottom: 2px solid #f59e0b;">
              <td colspan="2" style="padding: 6px 8px; font-size: 10.5px; color: #92400e;">
                Subtotal &bull; ${group.designerName} (${entries.length} sessions &bull; ${group.completedCount} delivered)
              </td>
              <td colspan="2" style="text-align: right; padding: 6px 8px; font-size: 10px; text-transform: uppercase; color: #78350f;">
                Total Time:
              </td>
              <td style="padding: 6px 8px; font-family: monospace; font-weight: 900; font-size: 12px; text-align: right; color: #b45309;">
                ${formatDurationExact(group.totalActiveSeconds)}
              </td>
            </tr>
          `;
        });

        return html;
      };

      let tableSectionsHtml = '';
      if (modalDateScope === 'all') {
        dateWiseGroups.forEach(dGroup => {
          tableSectionsHtml += `
            <div style="margin-top: 18px; margin-bottom: 8px; page-break-inside: avoid;">
              <div style="background: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <strong style="color: #92400e; font-size: 13px;">📅 ${dGroup.dateFormatted || formatReportDate(dGroup.date)}</strong>
                <span style="font-size: 11px; color: #b45309; font-weight: bold;">
                  Total: ${formatDurationExact(dGroup.totalActiveSeconds)} &bull; ${dGroup.groupedDesigners.length} Designers &bull; ${dGroup.completedCount} Delivered
                </span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th style="width: 140px;">Designer Name</th>
                    <th>Task / Client Name</th>
                    <th style="width: 95px;">Start Time</th>
                    <th style="width: 95px;">End Time</th>
                    <th style="width: 85px; text-align: right;">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  ${renderPrintDesignerSections(dGroup.groupedDesigners, dGroup.date)}
                </tbody>
              </table>
            </div>
          `;
        });
      } else {
        tableSectionsHtml = `
          <table>
            <thead>
              <tr>
                <th style="width: 140px;">Designer Name</th>
                <th>Task / Client Name</th>
                <th style="width: 95px;">Start Time</th>
                <th style="width: 95px;">End Time</th>
                <th style="width: 85px; text-align: right;">Duration</th>
              </tr>
            </thead>
            <tbody>
              ${renderPrintDesignerSections(groupedDesigners, targetDateForModal)}
            </tbody>
            <tfoot>
              <tr style="background: #f8fafc; font-weight: 900; border-top: 2px solid #0f172a;">
                <td style="padding: 10px 8px; font-size: 12px;">GRAND TOTAL</td>
                <td style="padding: 10px 8px; font-size: 11px; color: #64748b;">${reportWorkersLogged} Designers Logged &bull; ${modalTasks.length} Assignments</td>
                <td colspan="2" style="text-align: right; padding: 10px 8px; font-size: 11px; text-transform: uppercase;">Cumulative Work Time:</td>
                <td style="padding: 10px 8px; text-align: right; font-family: monospace; font-size: 14px; color: #b45309; white-space: nowrap;">${formatDurationExact(reportTotalSeconds)}</td>
              </tr>
            </tfoot>
          </table>
        `;
      }

      bodyContent = `
        <div class="header-banner">
          <h1>Design Time Tracker Daily Report</h1>
          <div class="date-line">${reportDateFormatted}</div>
        </div>
        <div class="kpi-grid">
          <div class="kpi-card blue">
            <div class="kpi-label">Workers Logged</div>
            <div class="kpi-value">${reportWorkersLogged}</div>
            <div class="kpi-sub">Active designers on shift</div>
          </div>
          <div class="kpi-card green">
            <div class="kpi-label">Tasks Completed</div>
            <div class="kpi-value">${reportTasksCompleted}</div>
            <div class="kpi-sub">Finished & delivered</div>
          </div>
          <div class="kpi-card red">
            <div class="kpi-label">Tasks Pending</div>
            <div class="kpi-value">${reportTasksPending}</div>
            <div class="kpi-sub">In progress & queued</div>
          </div>
          <div class="kpi-card amber">
            <div class="kpi-label">Total Time Logged</div>
            <div class="kpi-value" style="font-size: 17px; margin-top: 4px;">${formatDurationExact(reportTotalSeconds)}</div>
            <div class="kpi-sub">${formatHours(reportTotalSeconds)} cumulative</div>
          </div>
        </div>
        ${tableSectionsHtml}
      `;
    }

    const printHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Design Time Tracker Daily Report - ${reportDateFormatted}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm 12mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 0; color: #0f172a; background: #ffffff; font-size: 11px; }
          .header-banner { background: #b45309 !important; color: #ffffff !important; padding: 16px 20px; border-radius: 8px; text-align: center; margin-bottom: 16px; }
          .header-banner h1 { margin: 0 0 4px 0; font-size: 20px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff !important; }
          .header-banner .date-line { font-size: 12px; font-weight: 600; color: #fde68a !important; }
          .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
          .kpi-card { border: 1px solid #cbd5e1; border-top: 4px solid #f59e0b; border-radius: 8px; padding: 10px 12px; text-align: center; background: #f8fafc !important; }
          .kpi-card.blue { border-top-color: #2563eb !important; }
          .kpi-card.green { border-top-color: #10b981 !important; }
          .kpi-card.red { border-top-color: #ef4444 !important; }
          .kpi-card.amber { border-top-color: #f59e0b !important; }
          .kpi-label { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 4px; }
          .kpi-value { font-size: 24px; font-weight: 900; line-height: 1.1; }
          .kpi-card.blue .kpi-value { color: #1d4ed8; }
          .kpi-card.green .kpi-value { color: #047857; }
          .kpi-card.red .kpi-value { color: #b91c1c; }
          .kpi-card.amber .kpi-value { color: #b45309; }
          .kpi-sub { font-size: 9.5px; color: #64748b; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11px; }
          th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 7px 8px; font-weight: 900; text-align: left; }
          td { border: 1px solid #e2e8f0; padding: 6px 8px; }
          .report-footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 9px; color: #94a3b8; }
        </style>
      </head>
      <body>
        ${bodyContent}
        <div class="report-footer">
          <span>Designers Task Scheduler & Operations System</span>
          <span>Generated: ${nowFormatted}</span>
        </div>
      </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(printHtml);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 300);
  };

  const renderDesignerRows = (groups, dateScope = targetDateForModal) => {
    if (!groups || groups.length === 0) {
      return (
        <tr>
          <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
            No designer work logs recorded for this selection.
          </td>
        </tr>
      );
    }

    return groups.map((group, gIdx) => {
      const entries = getDesignerChronologicalEntries(group, dateScope);
      const isDesignerLive = entries.some(e => e.isLive);
      const isSignage = !((group.specialization || '').toLowerCase().includes('interior') || (group.specialization || '').toLowerCase().includes('exterior'));

      if (entries.length === 0) {
        return (
          <tr 
            key={group.designerId || gIdx}
            className={`border-b ${isLight ? 'border-slate-200' : 'border-[#30363d]'}`}
          >
            <td className={`py-4 px-4 align-top border-r ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#161b22]/90 border-[#30363d]'}`}>
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                  {group.designerName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="font-heading font-black text-sm text-slate-900 dark:text-white">
                    {group.designerName}
                  </div>
                  <div className="text-[11px] text-slate-400">{group.specialization}</div>
                </div>
              </div>
            </td>
            <td colSpan={5} className="py-4 px-4 text-center text-slate-400 italic">
              No task activity logged for this date.
            </td>
          </tr>
        );
      }

      return (
        <React.Fragment key={group.designerId || gIdx}>
          {entries.map((entry, eIdx) => {
            const isFirst = eIdx === 0;
            const isBreak = personalBreak(entry.activityType, entry.taskTitle);
            return (
              <tr
                key={entry.id || `${group.designerId}-${eIdx}`}
                className={`transition-colors group ${
                  entry.isLive
                    ? isLight ? 'bg-emerald-50/30 hover:bg-emerald-50/60' : 'bg-emerald-950/20 hover:bg-emerald-950/30'
                    : isLight ? 'hover:bg-amber-50/30' : 'hover:bg-slate-800/40'
                } ${eIdx === entries.length - 1 ? '' : isLight ? 'border-b border-slate-100' : 'border-b border-[#21262d]'}`}
              >
                {/* Column 1: Designer Name with RowSpan */}
                {isFirst && (
                  <td
                    rowSpan={entries.length}
                    className={`py-4 px-4 align-top border-r transition-colors ${
                      isLight
                        ? 'bg-slate-50/90 border-slate-200 text-slate-900'
                        : 'bg-[#161b22]/95 border-[#30363d] text-white'
                    }`}
                  >
                    <div className="sticky top-12 flex flex-col space-y-2.5">
                      {/* Avatar & Name */}
                      <div className="flex items-start space-x-3">
                        <div className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shadow-xs shrink-0 ${
                          isSignage
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-purple-600 text-white'
                        }`}>
                          {group.designerName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-heading font-black text-sm md:text-base text-slate-900 dark:text-white leading-tight">
                            {group.designerName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate mt-0.5">
                            {group.specialization}
                          </div>
                        </div>
                      </div>

                      {/* Live Badge */}
                      {isDesignerLive && (
                        <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 animate-pulse w-fit">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                          <span>● LIVE ON CLOCK</span>
                        </div>
                      )}

                      {/* Department Tag */}
                      <div>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border inline-block ${
                          !isSignage
                            ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                        }`}>
                          {isSignage ? 'Signage' : 'Interior & Exterior'}
                        </span>
                      </div>

                      {/* Total Logged Summary */}
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          Total Logged
                        </div>
                        <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-black bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30 w-fit shadow-2xs">
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>{formatDurationExact(group.totalActiveSeconds)}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                          {entries.length} {entries.length === 1 ? 'session' : 'sessions'} &bull; {group.completedCount} delivered
                        </div>
                      </div>
                    </div>
                  </td>
                )}

                {/* Column 2: Task / Client Name */}
                <td className="py-3 px-4 align-top">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-snug">
                        {isBreak ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                            <span>🍽️</span>
                            <span>Lunch Break</span>
                          </span>
                        ) : (
                          entry.taskTitle
                        )}
                      </div>
                      {!isBreak && entry.clientName && (
                        <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5 flex items-center space-x-1">
                          <Briefcase className="w-3 h-3 shrink-0 text-amber-500" />
                          <span>Client: {entry.clientName}</span>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-400 font-medium leading-normal line-clamp-1 mt-0.5">
                        {isBreak ? 'Staff Meal Intermission & Rest Period' : entry.task.description}
                      </p>
                    </div>

                    {/* Session number badge if multi-session */}
                    {!isBreak && entry.totalSessionsForTask > 1 && (
                      <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-mono font-extrabold bg-slate-100 dark:bg-[#21262d] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#30363d]">
                        Session #{entry.sessionIndex}
                      </span>
                    )}
                  </div>

                  {/* Badges */}
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1 mt-1.5">
                    {isBreak ? (
                      <>
                        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                          🍽️ Meal Break
                        </span>
                        {entry.isLive ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-500 text-white animate-pulse inline-flex items-center">
                            <span className="w-1.5 h-1.5 rounded-full bg-white mr-1 animate-ping" />
                            On Lunch Break
                          </span>
                        ) : entry.status === 'paused' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                            Break Paused
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-[#21262d] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#30363d]">
                            Break Concluded
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {entry.activityType && (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            entry.activityType.toLowerCase().includes('tea')
                              ? 'bg-amber-600/20 text-amber-900 dark:text-amber-200 border border-amber-600/30'
                              : entry.activityType.toLowerCase().includes('meeting')
                              ? 'bg-purple-500/20 text-purple-800 dark:text-purple-200 border border-purple-500/30'
                              : 'bg-slate-100 dark:bg-[#21262d] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#30363d]'
                          }`}>
                            {entry.activityType}
                          </span>
                        )}
                        {entry.task.is_midday === 1 && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                            <Zap className="w-3 h-3 mr-1 text-amber-500" />
                            <span>Urgent Mid-day</span>
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                          entry.task.priority === 'high'
                            ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                            : entry.task.priority === 'low'
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                        }`}>
                          {(entry.task.priority || 'medium').toUpperCase()}
                        </span>
                        {entry.status === 'completed' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 inline-flex items-center">
                            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-500" />
                            Delivered
                          </span>
                        )}
                        {entry.isLive && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500 text-white animate-pulse inline-flex items-center">
                            <span className="w-1.5 h-1.5 rounded-full bg-white mr-1 animate-ping" />
                            Live Working
                          </span>
                        )}
                        {entry.status === 'paused' && !entry.isLive && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                            Paused
                          </span>
                        )}
                        {entry.status === 'incomplete' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                            Incomplete
                          </span>
                        )}
                        {entry.status === 'pending' && !entry.isLive && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-[#21262d] text-slate-500 border border-slate-200 dark:border-[#30363d]">
                            Queued
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </td>

                {/* Column 3: Start Time */}
                <td className="py-3 px-3 font-mono text-xs font-bold whitespace-nowrap align-top pt-3.5">
                  {entry.startTime !== '—' && entry.startTime !== 'N/A' ? (
                    <span className="text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-[#21262d] px-2 py-1 rounded-lg border border-slate-200 dark:border-[#30363d]">
                      {entry.startTime}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                {/* Column 4: End Time */}
                <td className="py-3 px-3 font-mono text-xs font-bold whitespace-nowrap align-top pt-3.5">
                  {entry.isLive ? (
                    <span className="inline-flex items-center px-2 py-1 rounded-lg text-[10px] font-black bg-emerald-500 text-white animate-pulse shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-ping" />
                      Live Working
                    </span>
                  ) : entry.endTime !== '—' && entry.endTime !== 'N/A' && entry.endTime !== 'Live Working' ? (
                    <span className="text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-[#21262d] px-2 py-1 rounded-lg border border-slate-200 dark:border-[#30363d]">
                      {entry.endTime}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                {/* Column 5: Duration */}
                <td className="py-3 px-3 whitespace-nowrap align-top pt-3.5">
                  {entry.durationSecs > 0 ? (
                    <span className={`font-mono font-black text-xs md:text-sm px-2.5 py-1 rounded-lg border inline-block shadow-xs ${
                      entry.isLive
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700 animate-pulse'
                        : isLight
                        ? 'bg-slate-100 text-slate-900 border-slate-200'
                        : 'bg-[#21262d] text-white border-[#30363d]'
                    }`}>
                      {formatDurationExact(entry.durationSecs)}
                    </span>
                  ) : (
                    <span className="text-slate-400 font-mono text-xs font-semibold">0m 00s</span>
                  )}
                </td>

                {/* Column 6: Action */}
                <td className="py-3 px-3 text-right whitespace-nowrap align-top pt-3.5 no-print">
                  {onSelectTask && entry.task && (
                    <button
                      type="button"
                      onClick={() => onSelectTask(tasks.find(t => t.id === entry.task.id) || entry.task)}
                      className="px-2.5 py-1 rounded-lg btn-premium-primary text-white text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer inline-flex items-center space-x-1"
                      title="View Task Details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  )}
                </td>
              </tr>
            );
          })}

          {/* Designer Subtotal Row */}
          <tr className={`border-b-2 font-bold text-xs ${
            isLight
              ? 'bg-amber-50/60 border-amber-300/60 text-amber-950'
              : 'bg-amber-950/30 border-amber-800/50 text-amber-200'
          }`}>
            <td colSpan={2} className="py-2.5 px-4">
              <div className="flex items-center space-x-2">
                <span className="font-extrabold uppercase tracking-wider text-[11px] text-amber-600 dark:text-amber-400">
                  Subtotal &bull; {group.designerName}:
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({entries.length} {entries.length === 1 ? 'session' : 'sessions'} &bull; {group.completedCount} delivered)
                </span>
              </div>
            </td>
            <td colSpan={2} className="py-2.5 px-3 text-right text-[11px] uppercase tracking-wider text-slate-400">
              Total Active Time:
            </td>
            <td className="py-2.5 px-3 whitespace-nowrap font-mono font-black text-sm text-amber-600 dark:text-amber-400">
              {formatDurationExact(group.totalActiveSeconds)}
            </td>
            <td className="no-print"></td>
          </tr>
        </React.Fragment>
      );
    });
  };

  if (!isOpen) return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 md:p-6 modal-backdrop-overlay animate-backdrop-fade"
      onClick={onClose}
    >
      <div 
        className={`w-full max-w-6xl xl:max-w-7xl max-h-[94vh] sm:max-h-[92vh] flex flex-col rounded-2xl sm:rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 transform overscroll-contain ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Executive Header Banner */}
        <div className={`px-3.5 sm:px-6 py-3.5 md:py-5 border-b flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4 shrink-0 shadow-sm ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
        }`}>
          <div className="flex items-center space-x-3.5">
            <div className={`h-11 w-11 rounded-2xl flex items-center justify-center font-extrabold text-sm border shrink-0 ${
              modalReportMode === 'timesheet-ledger'
                ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                : modalReportMode === 'daily-report'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                : 'bg-orange-500/10 text-orange-600 border-orange-500/20'
            }`}>
              {modalReportMode === 'daily-report' ? (
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              ) : modalReportMode === 'timesheet-ledger' ? (
                <Table className="w-5 h-5 text-amber-500" />
              ) : (
                <BarChart3 className="w-5 h-5 text-orange-500" />
              )}
            </div>
            <div>
              <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                <h3 className={`font-heading font-black text-lg md:text-xl tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                }`}>
                  {modalReportMode === 'daily-report' 
                    ? 'Design Time Tracker Daily Report' 
                    : modalReportMode === 'timesheet-ledger'
                    ? 'Design Time Tracker - Timesheet Ledger'
                    : 'Design Time Tracker - Matrix Table'}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${
                  modalReportMode === 'timesheet-ledger'
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                    : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                }`}>
                  {modalReportMode === 'timesheet-ledger'
                    ? `${timesheetLedgerRows.length} Sessions Logged`
                    : `${modalTasks.length} Assignments`}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Total: <strong>{formatDurationExact(reportTotalSeconds)}</strong> ({formatHours(reportTotalSeconds)})</span>
                </span>
              </div>
              <p className="text-xs mt-0.5 font-normal flex items-center space-x-2 text-slate-500 dark:text-[#8b949e]">
                <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <span>Report Period: <strong className="text-slate-800 dark:text-slate-200 underline decoration-amber-400/60 decoration-2 underline-offset-2">{activeDateScopeLabel}</strong></span>
              </p>
            </div>
          </div>

          {/* Action Tabs & Controls */}
          <div className="flex items-center gap-2 self-end md:self-auto flex-wrap justify-end">
            {/* View Mode Switcher Pill */}
            <div className={`flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => {
                  setModalReportMode('daily-report');
                  setModalDateScope('today');
                  setModalSelectedDate(getLocalDateString());
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  modalReportMode === 'daily-report'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight 
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-white/60' 
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Daily Report</span>
              </button>

              <button
                type="button"
                onClick={() => setModalReportMode('timesheet-ledger')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  modalReportMode === 'timesheet-ledger'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight 
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-white/60' 
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Table className="w-3.5 h-3.5" />
                <span>Timesheet Ledger</span>
              </button>

              <button
                type="button"
                onClick={() => setModalReportMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  modalReportMode === 'table'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight 
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-white/60' 
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Matrix Table</span>
              </button>
            </div>

            {modalReportMode === 'daily-report' && (
              <DailyReportPdfButton date={targetDateForModal} period={activeDateScopeLabel}
                groups={groupedDesigners} days={dateWiseGroups} entriesFor={getDesignerChronologicalEntries}
                seconds={reportTotalSeconds} search={modalSearchTerm} />
            )}
            {/* Export Excel Button */}
            <button
              type="button"
              onClick={handleExportDailyReportExcel}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 active:scale-95 shadow-sm border cursor-pointer ${
                isLight 
                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-950' 
                  : 'bg-[#161b22] hover:bg-[#30363d] border-[#30363d] text-slate-200 hover:text-white'
              }`}
              title="Export Report Data as Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline font-extrabold">Export Excel</span>
            </button>

            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrintDailyReport}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 active:scale-95 shadow-sm border cursor-pointer ${
                isLight 
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-500 shadow-amber-500/10' 
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 shadow-amber-500/20'
              }`}
              title="Print Report or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-slate-950" />
              <span className="hidden sm:inline">Print</span>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className={`p-2 rounded-xl border transition active:scale-95 cursor-pointer ${
                isLight 
                  ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200 hover:text-slate-900' 
                  : 'bg-[#161b22] hover:bg-[#30363d] text-[#8b949e] border-[#30363d] hover:text-white'
              }`}
              title="Close Window (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal In-App Toolbar */}
        <div className={`px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2.5 shrink-0 no-print ${
          isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          {/* Left Cluster: Search & Designer Filter */}
          <div className="flex items-center gap-2 flex-1 min-w-[240px] sm:min-w-[280px] max-w-xl">
            {/* Search Bar - min-w-[170px] guarantees it never collapses into an icon box */}
            <div className="relative flex-1 min-w-[170px]">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
              <input
                type="text"
                value={modalSearchTerm}
                onChange={(e) => setModalSearchTerm(e.target.value)}
                placeholder="Filter tasks, designer, client..."
                className={`w-full pl-9 pr-8 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 placeholder-slate-400'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 placeholder-slate-500'
                }`}
              />
              {modalSearchTerm && (
                <button
                  type="button"
                  onClick={() => setModalSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full"
                  title="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Designer Selector Filter */}
            <div className="flex items-center space-x-1 shrink-0">
              <Users className={`w-3.5 h-3.5 hidden sm:inline ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
              <select
                value={modalDesignerId}
                onChange={(e) => setModalDesignerId(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer max-w-[175px] truncate ${
                  modalDesignerId !== 'all'
                    ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200'
                    : isLight ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] hover:bg-[#30363d]'
                }`}
                title="Filter Time Tracker by Single Designer or All Designers"
              >
                <option value="all">👥 All Designers ({designers.filter(d => !d.role || d.role.toLowerCase() === 'designer' || d.role.toLowerCase() === 'manager').length})</option>
                {designers.filter(d => !d.role || d.role.toLowerCase() === 'designer' || d.role.toLowerCase() === 'manager').map(d => (
                  <option key={d.id} value={d.id}>👤 {d.name} ({d.specialization || d.department || 'Designer'})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Cluster: Dates & Logged Hours Toggle */}
          <div className="flex items-center flex-wrap gap-2 justify-end">
            {/* Date Scope Navigation Pills */}
            <div className={`inline-flex items-center p-0.5 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => {
                  setModalDateScope('today');
                  setModalSelectedDate(getLocalDateString());
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  modalDateScope === 'today'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalDateScope('yesterday');
                  setModalSelectedDate(getYesterdayDateString());
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  modalDateScope === 'yesterday'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                Yesterday
              </button>

              <button
                type="button"
                onClick={() => setModalDateScope('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer ${
                  modalDateScope === 'all'
                    ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>All Dates</span>
              </button>
            </div>

            {/* Custom Date Input */}
            <input
              type="date"
              value={modalSelectedDate}
              onChange={(e) => {
                setModalSelectedDate(e.target.value);
                setModalDateScope('custom');
              }}
              className={`px-2.5 py-1 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer ${
                modalDateScope === 'custom'
                  ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                  : isLight ? 'bg-white border-slate-300 text-slate-700 hover:border-slate-400' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] hover:border-slate-500'
              }`}
              title={modalDateScope === 'custom' ? `Filtering by custom date: ${modalSelectedDate}` : "Pick custom date"}
            />

            {modalReportMode !== 'daily-report' && <div className={`inline-flex items-center p-0.5 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setHasLoggedHoursOnly(false)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  !hasLoggedHoursOnly
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
                title="View all queued, pending, and carried-over tasks"
              >
                All Queue ({tasks.filter(t => !isBreakTask(t) && isTaskForDate(t, targetDateForModal)).length})
              </button>
              <button
                type="button"
                onClick={() => setHasLoggedHoursOnly(true)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  hasLoggedHoursOnly
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
                title="Filter strictly to tasks with active stopwatch seconds logged"
              >
                With Logged Time ({tasks.filter(t => !isBreakTask(t) && isTaskForDate(t, targetDateForModal) && (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)) > 0).length})
              </button>
            </div>}
          </div>
        </div>

        {/* Modal Body: Daily Report vs Timesheet Ledger vs Matrix Table */}
        {modalReportMode === 'daily-report' ? (
          <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-6 py-4 space-y-4">
            {/* 4 Summary KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <div className={`p-4 rounded-2xl border shadow-xs transition ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Workers Logged
                  </span>
                  <span className="w-2 h-2 rounded-full bg-blue-500/70 shrink-0" />
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                  {reportWorkersLogged}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">Designers on clock</div>
              </div>

              <div className={`p-4 rounded-2xl border shadow-xs transition ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tasks Completed
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500/70 shrink-0" />
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                  {reportTasksCompleted}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">Delivered on shift</div>
              </div>

              <div className={`p-4 rounded-2xl border shadow-xs transition ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tasks Pending
                  </span>
                  <span className="w-2 h-2 rounded-full bg-rose-500/70 shrink-0" />
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                  {reportTasksPending}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">In progress &amp; queued</div>
              </div>

              <div className={`p-4 rounded-2xl border shadow-xs transition ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Time Logged
                  </span>
                  <span className="w-2 h-2 rounded-full bg-amber-500/70 shrink-0" />
                </div>
                <div className="text-2xl md:text-3xl font-heading font-black text-slate-900 dark:text-white tracking-tight font-mono">
                  {formatDurationExact(reportTotalSeconds)}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1 font-mono">
                  {formatHours(reportTotalSeconds)} {modalDateScope === 'today' ? 'today' : modalDateScope === 'yesterday' ? 'yesterday' : 'cumulative'}
                </div>
              </div>
            </div>

            {/* Content: All Dates vs Single Date */}
            {modalDateScope === 'all' ? (
              <div className="space-y-6 pt-2">
                <div className="flex items-center justify-between pb-2 border-b-2 border-amber-500/30">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-5 h-5 text-amber-500" />
                    <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-amber-950 dark:text-amber-200">
                      Chronological Date-Wise Work Logs
                    </h4>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                      isLight ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
                    }`}>
                      {dateWiseGroups.length} Work Dates • {modalTasks.length} Total Dispatches
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 font-medium hidden sm:block">
                    Arranged date-wise (latest date first)
                  </div>
                </div>

                {dateWiseGroups.length === 0 ? (
                  <div className={`p-12 rounded-2xl border text-center text-slate-400 font-medium ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}>
                    No designer work logs recorded matching this filter.
                  </div>
                ) : (
                  dateWiseGroups.map((dGroup) => (
                    <div 
                      key={dGroup.date} 
                      className={`border rounded-2xl overflow-hidden shadow-sm ${
                        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                      }`}
                    >
                      <div className={`px-4 py-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                        isLight ? 'bg-amber-50/90 border-slate-200 text-amber-950' : 'bg-amber-950/40 border-[#30363d] text-amber-200'
                      }`}>
                        <div className="flex items-center space-x-2">
                          <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="font-heading font-black text-sm md:text-base">
                            {dGroup.dateFormatted || formatReportDate(dGroup.date)}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{formatDurationExact(dGroup.totalActiveSeconds)} logged</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            {dGroup.groupedDesigners.length} Designers
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            {dGroup.completedCount} Delivered
                          </span>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 z-10 shadow-sm">
                            <tr className={`border-b text-[11px] font-heading font-extrabold tracking-wider ${
                              isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-slate-200'
                            }`}>
                              <th className="py-3 px-4 w-48 font-black border-r border-slate-200 dark:border-[#30363d]">Designer Name</th>
                              <th className="py-3 px-4 font-black">Task/Client Name</th>
                              <th className="py-3 px-3 font-black whitespace-nowrap">Start Time</th>
                              <th className="py-3 px-3 font-black whitespace-nowrap">End Time</th>
                              <th className="py-3 px-3 font-black whitespace-nowrap">Duration</th>
                              <th className="py-3 px-3 font-black text-right whitespace-nowrap no-print">Action</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                            {renderDesignerRows(dGroup.groupedDesigners, dGroup.date)}
                          </tbody>
                          <tfoot className="sticky bottom-0 z-10 shadow-md">
                            <tr className={`border-t-2 font-heading font-black text-xs ${
                              isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                            }`}>
                              <td className="py-2.5 px-4 font-black uppercase tracking-wider text-[11px]">
                                DATE TOTAL
                              </td>
                              <td className="py-2.5 px-4 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                {dGroup.groupedDesigners.filter(d => d.totalActiveSeconds > 0).length} Designers &bull; {dGroup.completedCount} Delivered
                              </td>
                              <td colSpan={2} className="py-2.5 px-3 text-right text-[11px] uppercase tracking-wider text-slate-400">
                                Total Logged:
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap font-mono font-black text-sm text-amber-600 dark:text-amber-400">
                                {formatDurationExact(dGroup.totalActiveSeconds)}
                              </td>
                              <td className="no-print"></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              modalTasks.length === 0 ? (
                <div className={`p-8 rounded-2xl border text-center space-y-4 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                }`}>
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-heading font-black text-base md:text-lg text-slate-800 dark:text-slate-200">
                      No Work Tasks Logged for {activeDateScopeLabel} Yet
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                      Today's report strictly displays only work tasks recorded for today. You can jump directly to previous active work days or view all dates date-wise:
                    </p>
                  </div>

                  {availableDatesWithWork.filter(d => d.totalSeconds > 0).length > 0 && (
                    <div className="pt-2">
                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                        Previous Active Work Days in System:
                      </div>
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        {availableDatesWithWork.filter(d => d.totalSeconds > 0).map(d => (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => {
                              setModalSelectedDate(d.date);
                              setModalDateScope('custom');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                              isLight
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-amber-950/30 hover:bg-amber-900/40 text-amber-300 border-amber-800/40'
                            }`}
                          >
                            <Calendar className="w-3.5 h-3.5 text-amber-500" />
                            <span>{formatReportDate(d.date)}</span>
                            <span className="font-mono text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                              ({formatDurationExact(d.totalSeconds)})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setModalDateScope('all')}
                      className="px-4 py-2 rounded-xl text-xs font-bold btn-premium-primary text-white shadow transition inline-flex items-center space-x-2 active:scale-95 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>View All Dates (Date-Wise Grouped)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="pt-2">
                    <div className="flex items-center justify-between pb-2 border-b-2 border-amber-500/30">
                      <div className="flex items-center space-x-2">
                        <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-amber-950 dark:text-amber-200">
                          Designers Detailed Tasks
                        </h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                          isLight ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
                        }`}>
                          {groupedDesigners.length} Designers Assigned - {modalTasks.length} Dispatches
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-medium hidden sm:block">
                        Active timers refresh every second
                      </div>
                    </div>
                  </div>

                  <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                  }`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 z-10 shadow-sm">
                          <tr className={`border-b text-[11px] font-heading font-extrabold tracking-wider ${
                            isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-slate-200'
                          }`}>
                            <th className="py-3.5 px-4 w-48 font-black border-r border-slate-200 dark:border-[#30363d]">Designer Name</th>
                            <th className="py-3.5 px-4 font-black">Task/Client Name</th>
                            <th className="py-3.5 px-3 font-black whitespace-nowrap">Start Time</th>
                            <th className="py-3.5 px-3 font-black whitespace-nowrap">End Time</th>
                            <th className="py-3.5 px-3 font-black whitespace-nowrap">Duration</th>
                            <th className="py-3.5 px-3 font-black text-right whitespace-nowrap no-print">Action</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                          {renderDesignerRows(groupedDesigners)}
                        </tbody>
                        <tfoot className="sticky bottom-0 z-10 shadow-md">
                          <tr className={`border-t-2 font-heading font-black text-xs md:text-sm ${
                            isLight ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                          }`}>
                            <td className="py-3 px-4 font-black uppercase tracking-wider text-xs">
                              GRAND TOTAL
                            </td>
                            <td className="py-3 px-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                              {groupedDesigners.filter(d => d.totalActiveSeconds > 0).length} Designers on Clock &bull; {reportTasksCompleted} Delivered
                            </td>
                            <td colSpan={2} className="py-3 px-3 text-right text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Cumulative Time Logged:
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap font-mono font-black text-sm md:text-base text-amber-600 dark:text-amber-400">
                              {formatDurationExact(reportTotalSeconds)}
                            </td>
                            <td className="no-print"></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        ) : modalReportMode === 'timesheet-ledger' ? (
          <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-6 py-4 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <div className={`p-4 rounded-2xl border border-t-4 border-t-amber-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                  Total Sessions
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-amber-500 tracking-tight">
                  {timesheetLedgerRows.length}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">Start & Pause intervals</div>
              </div>

              <div className={`p-4 rounded-2xl border border-t-4 border-t-orange-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                  Logged Designers
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-orange-500 dark:text-orange-400 tracking-tight">
                  {new Set(timesheetLedgerRows.map(r => r.designerName)).size}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">
                  {modalDesignerId !== 'all' ? 'Single designer filtered' : 'Active team members'}
                </div>
              </div>

              {(() => {
                const breakRows = timesheetLedgerRows.filter(r => 
                  (r.activityType || '').toLowerCase().includes('break') || 
                  (r.activityType || '').toLowerCase().includes('lunch') || 
                  (r.activityType || '').toLowerCase().includes('tea') || 
                  (r.activityType || '').toLowerCase().includes('meeting')
                );
                const totalBreakSecs = breakRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0);
                return (
                  <div className={`p-4 rounded-2xl border border-t-4 border-t-emerald-500 shadow-sm transition ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}>
                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                      Breaks & Meetings
                    </div>
                    <div className="text-2xl md:text-3xl font-heading font-black text-emerald-600 dark:text-emerald-400 tracking-tight flex items-center gap-1.5">
                      <Coffee className="w-6 h-6 text-emerald-500 inline" />
                      <span>{formatDurationExact(totalBreakSecs)}</span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">
                      {breakRows.length} break & meeting sessions logged
                    </div>
                  </div>
                );
              })()}

              <div className={`p-4 rounded-2xl border border-t-4 border-t-amber-600 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                  Cumulative Duration
                </div>
                <div className="text-2xl md:text-3xl font-heading font-black text-amber-600 dark:text-amber-400 tracking-tight font-mono">
                  {formatDurationExact(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))}
                </div>
                <div className="text-[11px] font-bold text-amber-600/80 dark:text-amber-400/80 mt-1 font-mono">
                  {formatHours(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))} total hours
                </div>
              </div>
            </div>

            {modalDesignerId !== 'all' && (
              <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                isLight ? 'bg-amber-50/80 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-800 text-amber-200'
              }`}>
                <div className="flex items-center space-x-2">
                  <Users className="w-4 h-4 text-amber-500" />
                  <span>Viewing Timesheet Records specifically for: <span className="underline decoration-amber-500 font-extrabold">{designers.find(d => String(d.id) === String(modalDesignerId))?.name || 'Selected Designer'}</span></span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalDesignerId('all')}
                  className="text-xs text-amber-600 hover:text-amber-800 dark:text-amber-400 font-bold hover:underline cursor-pointer"
                >
                  Clear Filter (Show All)
                </button>
              </div>
            )}

            <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 shadow-sm">
                    <tr className={`border-b text-[11px] font-heading font-black uppercase tracking-wider ${
                      isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
                    }`}>
                      <th className="py-3 px-3 w-12 text-center"># ID</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Designer</th>
                      <th className="py-3 px-4">Client / Project Name</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Activity / Work Type</th>
                      <th className="py-3 px-3">Start Time (IST)</th>
                      <th className="py-3 px-3">End Time (IST)</th>
                      <th className="py-3 px-3 font-mono">Duration</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-3 text-right no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'}`}>
                    {timesheetLedgerRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 text-center text-slate-400 font-medium">
                          No time tracker session intervals recorded matching this filter.
                        </td>
                      </tr>
                    ) : (
                      paginatedTimesheetLedgerRows.map((r, rIdx) => {
                        const rowGlobalIndex = startLedgerIndex + rIdx;
                        return (
                        <tr 
                          key={`${r.id}-${rIdx}`}
                          className={`transition hover:bg-amber-500/5 ${
                            rIdx % 2 === 1 ? (isLight ? 'bg-slate-50/50' : 'bg-[#161b22]/40') : ''
                          }`}
                        >
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-400 text-[11px]">
                            {rowGlobalIndex}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-bold text-slate-600 dark:text-slate-300 text-xs">
                            {r.date}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-black tracking-wide text-xs">
                            <span className="text-amber-700 dark:text-amber-300 font-heading">
                              {r.designerName}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-xs leading-snug line-clamp-1">{r.clientName}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                              r.category === 'Interior'
                                ? 'bg-orange-500/10 text-orange-600 border-orange-500/20'
                                : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                            }`}>
                              {r.category}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center space-x-1">
                              <span>{r.activityType}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                            {r.startTime}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap font-semibold">
                            {r.endTime}
                          </td>
                          <td className="py-3 px-3 font-mono font-black text-slate-900 dark:text-white whitespace-nowrap">
                            {r.durationStr}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                              r.status === 'Live Working'
                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 animate-pulse'
                                : r.status === 'Delivered'
                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                            }`}>
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap no-print">
                            {onSelectTask && (
                              <button
                                type="button"
                                onClick={() => {
                                  const t = modalTasks.find(item => item.id === r.taskId);
                                  if (t) onSelectTask(t);
                                }}
                                className="px-2 py-1 rounded-lg btn-premium-primary text-white text-[11px] font-bold shadow-sm transition active:scale-95 cursor-pointer inline-flex items-center space-x-1"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Inspect</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {timesheetLedgerRows.length > 0 && (
                  <tfoot>
                    <tr className={`border-t font-heading font-black text-xs uppercase ${
                      isLight ? 'bg-slate-100 text-slate-800' : 'bg-[#21262d] text-[#e6edf3]'
                    }`}>
                      <td colSpan={8} className="py-3 px-4 text-right">
                        Cumulative Total Time Logged:
                      </td>
                      <td className="py-3 px-3 font-mono font-black text-xs text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {formatDurationExact(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))}
                      </td>
                      <td colSpan={2} className="py-3 px-3 text-slate-500 text-[11px] font-normal font-sans">
                        ({timesheetLedgerRows.length} sessions)
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Timesheet Ledger Pagination Controls Bar */}
            {timesheetLedgerRows.length > 0 && (
              <div className={`p-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs no-print ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#1c2333]/60 border-[#30363d]'
              }`}>
                {/* Count & Range Info */}
                <div className="flex items-center gap-2">
                  <span className={`font-semibold ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                    Showing <span className="font-bold text-slate-900 dark:text-white">{startLedgerIndex}-{endLedgerIndex}</span> of <span className="font-bold text-amber-600 dark:text-amber-400">{timesheetLedgerRows.length}</span> sessions
                  </span>
                  {!isLedgerPageAll && modalLedgerTotalPages > 1 && (
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      isLight ? 'bg-white border border-slate-200 text-slate-700' : 'bg-[#21262d] text-slate-300'
                    }`}>
                      Page {safeModalLedgerPage} of {modalLedgerTotalPages}
                    </span>
                  )}
                </div>

                {/* Per-Page Selector & Navigation Controls */}
                <div className="flex items-center flex-wrap gap-2.5">
                  <div className="flex items-center space-x-1.5">
                    <span className={`text-[11px] font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Sessions / Page:</span>
                    <select
                      value={modalLedgerPageSize}
                      onChange={(e) => {
                        const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                        setModalLedgerPageSize(val);
                        setModalLedgerPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                      }`}
                    >
                      <option value={25}>25 sessions</option>
                      <option value={50}>50 sessions</option>
                      <option value={100}>100 sessions</option>
                      <option value="all">All ({timesheetLedgerRows.length})</option>
                    </select>
                  </div>

                  {!isLedgerPageAll && modalLedgerTotalPages > 1 && (
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        disabled={safeModalLedgerPage <= 1}
                        onClick={() => setModalLedgerPage(1)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                            : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                        }`}
                        title="First Page"
                      >
                        « First
                      </button>
                      <button
                        type="button"
                        disabled={safeModalLedgerPage <= 1}
                        onClick={() => setModalLedgerPage(p => Math.max(1, p - 1))}
                        className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                            : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                        }`}
                        title="Previous Page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {(() => {
                        const pages = [];
                        const windowSize = 5;
                        let start = Math.max(1, safeModalLedgerPage - 2);
                        let end = Math.min(modalLedgerTotalPages, start + windowSize - 1);
                        if (end - start + 1 < windowSize) {
                          start = Math.max(1, end - windowSize + 1);
                        }
                        for (let i = start; i <= end; i++) {
                          pages.push(i);
                        }
                        return pages.map(num => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setModalLedgerPage(num)}
                            className={`w-7 h-7 rounded-xl font-black text-xs border transition cursor-pointer ${
                              num === safeModalLedgerPage
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                                : isLight 
                                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                                  : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                            }`}
                          >
                            {num}
                          </button>
                        ));
                      })()}

                      <button
                        type="button"
                        disabled={safeModalLedgerPage >= modalLedgerTotalPages}
                        onClick={() => setModalLedgerPage(p => Math.min(modalLedgerTotalPages, p + 1))}
                        className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                            : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                        }`}
                        title="Next Page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={safeModalLedgerPage >= modalLedgerTotalPages}
                        onClick={() => setModalLedgerPage(modalLedgerTotalPages)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                            : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                        }`}
                        title="Last Page"
                      >
                        Last »
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          </div>
        ) : (
          /* MATRIX TABLE VIEW */
          <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-6 py-4 space-y-4">
            <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 shadow-sm">
                    <tr className={`border-b text-[11px] font-heading font-black uppercase tracking-wider ${
                      isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
                    }`}>
                      <th className="py-3 px-4">Task Details</th>
                      <th className="py-3 px-3">Assigned By</th>
                      <th className="py-3 px-3">Assigned To</th>
                      <th className="py-3 px-3">Task Date</th>
                      <th className="py-3 px-3">Deadline</th>
                      <th className="py-3 px-3">Active Hours</th>
                      <th className="py-3 px-4 text-right no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                    {modalTasks.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                          No task records found matching this filter.
                        </td>
                      </tr>
                    ) : (
                      paginatedModalTasks.map(t => {
                        const assignerName = t.assigned_by_name || 'Front Office Dispatch';
                        const assignerRole = t.assigned_by_role || 'Front Office Manager';
                        const activeSecs = getTaskActiveSeconds(t);

                        return (
                          <tr key={t.id} className={`transition hover:bg-amber-500/5 ${
                            isLight ? 'text-slate-800' : 'text-[#e6edf3]'
                          }`}>
                            <td className="py-3 px-4">
                              <div className="font-extrabold text-sm mb-0.5 leading-snug line-clamp-1">{t.title}</div>
                              {t.description && (
                                <p className="text-[11px] text-slate-400 font-medium leading-normal line-clamp-1">{t.description}</p>
                              )}
                              <div className="flex items-center space-x-1.5 mt-1 flex-wrap gap-y-1">
                                {t.is_midday === 1 && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                                    <Zap className="w-3 h-3 mr-1 text-amber-500" />
                                    <span>Urgent Mid-day</span>
                                  </span>
                                )}
                                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                                  t.priority === 'high'
                                    ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                    : t.priority === 'low'
                                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                    : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                }`}>
                                  {t.priority?.toUpperCase()} PRIORITY
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              <div className="flex items-center space-x-2">
                                <div className="h-7 w-7 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                  <span className="font-bold block text-xs">{assignerName}</span>
                                  <span className="text-[10px] text-slate-400 block">{assignerRole}</span>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              <div className="flex items-center space-x-2">
                                <div className="h-7 w-7 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                                  <Users className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                  <span className="font-bold block text-xs">{t.user_name || 'Unassigned'}</span>
                                  <span className="text-[10px] text-slate-400 block">{t.user_specialization || 'Designer'}</span>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              <span className="inline-flex items-center text-xs font-bold">
                                <Calendar className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                                <span>{t.task_date || 'N/A'}</span>
                              </span>
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              {renderPracticalDeadlineBadge(t, isLight)}
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              <div className="flex flex-col space-y-1">
                                <div className="flex items-center space-x-1.5">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-block text-center border ${
                                    t.status === 'completed'
                                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                      : t.status === 'incomplete'
                                      ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                      : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                  }`}>
                                    {t.status === 'completed' ? 'Completed' : t.status === 'incomplete' ? 'Incomplete' : 'In Progress'}
                                  </span>
                                  {t.timer_status === 'running' && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-500 text-white animate-pulse">
                                      Live
                                    </span>
                                  )}
                                </div>

                                <div className={`flex items-center space-x-1 font-mono text-[11px] ${
                                  activeSecs > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-400 font-medium'
                                }`}>
                                  <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                                  <span>{activeSecs > 0 ? formatDurationExact(activeSecs) : '0s'}</span>
                                  {activeSecs > 0 && (
                                    <span className="text-[10px] text-slate-400 font-normal">({formatHours(activeSecs)})</span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {onSelectTask && (
                                <button
                                  type="button"
                                  onClick={() => onSelectTask(t)}
                                  className="px-3 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow transition flex items-center space-x-1.5 shrink-0 ml-auto active:scale-95 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View Task</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Task Dispatches Matrix Pagination Controls Bar */}
              {modalTasks.length > 0 && (
                <div className={`p-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs no-print ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#1c2333]/60 border-[#30363d]'
                }`}>
                  {/* Count & Range Info */}
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                      Showing <span className="font-bold text-slate-900 dark:text-white">{startMatrixIndex}-{endMatrixIndex}</span> of <span className="font-bold text-amber-600 dark:text-amber-400">{modalTasks.length}</span> dispatches
                    </span>
                    {!isMatrixPageAll && modalMatrixTotalPages > 1 && (
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        isLight ? 'bg-white border border-slate-200 text-slate-700' : 'bg-[#21262d] text-slate-300'
                      }`}>
                        Page {safeModalMatrixPage} of {modalMatrixTotalPages}
                      </span>
                    )}
                  </div>

                  {/* Per-Page Selector & Navigation Controls */}
                  <div className="flex items-center flex-wrap gap-2.5">
                    <div className="flex items-center space-x-1.5">
                      <span className={`text-[11px] font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Tasks / Page:</span>
                      <select
                        value={modalMatrixPageSize}
                        onChange={(e) => {
                          const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                          setModalMatrixPageSize(val);
                          setModalMatrixPage(1);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                          isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                        }`}
                      >
                        <option value={25}>25 tasks</option>
                        <option value={50}>50 tasks</option>
                        <option value={100}>100 tasks</option>
                        <option value="all">All ({modalTasks.length})</option>
                      </select>
                    </div>

                    {!isMatrixPageAll && modalMatrixTotalPages > 1 && (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          disabled={safeModalMatrixPage <= 1}
                          onClick={() => setModalMatrixPage(1)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isLight 
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                              : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                          }`}
                          title="First Page"
                        >
                          « First
                        </button>
                        <button
                          type="button"
                          disabled={safeModalMatrixPage <= 1}
                          onClick={() => setModalMatrixPage(p => Math.max(1, p - 1))}
                          className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isLight 
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                              : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                          }`}
                          title="Previous Page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {(() => {
                          const pages = [];
                          const windowSize = 5;
                          let start = Math.max(1, safeModalMatrixPage - 2);
                          let end = Math.min(modalMatrixTotalPages, start + windowSize - 1);
                          if (end - start + 1 < windowSize) {
                            start = Math.max(1, end - windowSize + 1);
                          }
                          for (let i = start; i <= end; i++) {
                            pages.push(i);
                          }
                          return pages.map(num => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setModalMatrixPage(num)}
                              className={`w-7 h-7 rounded-xl font-black text-xs border transition cursor-pointer ${
                                num === safeModalMatrixPage
                                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                                  : isLight 
                                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                                    : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                              }`}
                            >
                              {num}
                            </button>
                          ));
                        })()}

                        <button
                          type="button"
                          disabled={safeModalMatrixPage >= modalMatrixTotalPages}
                          onClick={() => setModalMatrixPage(p => Math.min(modalMatrixTotalPages, p + 1))}
                          className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isLight 
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                              : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                          }`}
                          title="Next Page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={safeModalMatrixPage >= modalMatrixTotalPages}
                          onClick={() => setModalMatrixPage(modalMatrixTotalPages)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            isLight 
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                              : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                          }`}
                          title="Last Page"
                        >
                          Last »
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className={`p-4 border-t flex items-center justify-between gap-4 no-print ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
            Showing <strong className="text-slate-900 dark:text-white font-bold">{modalReportMode === 'table' ? `${startMatrixIndex}-${endMatrixIndex} of ${modalTasks.length}` : modalReportMode === 'timesheet-ledger' ? `${startLedgerIndex}-${endLedgerIndex} of ${timesheetLedgerRows.length}` : modalTasks.length}</strong> matching records across <strong className="text-slate-900 dark:text-white font-bold">{groupedDesigners.length}</strong> active designer{groupedDesigners.length === 1 ? '' : 's'}.
            {modalReportMode === 'table' && !isMatrixPageAll && modalMatrixTotalPages > 1 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400 font-bold">(Page {safeModalMatrixPage} of {modalMatrixTotalPages})</span>
            )}
            {modalReportMode === 'timesheet-ledger' && !isLedgerPageAll && modalLedgerTotalPages > 1 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400 font-bold">(Page {safeModalLedgerPage} of {modalLedgerTotalPages})</span>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 btn-premium-primary text-white text-xs font-bold rounded-xl shadow transition active:scale-95 cursor-pointer"
            >
              Close Window
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

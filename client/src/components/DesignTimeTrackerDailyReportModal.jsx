import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, User, ShieldCheck, CheckCircle2, Clock, AlertTriangle, 
  Search, Filter, Eye, ArrowRightLeft, 
  BarChart3, Layers, Calendar, Printer, FileSpreadsheet,
  X, Zap, Coffee, Table
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { formatIndianTime, formatIndianReportDate, getTaskDeadlineInfo } from '../utils/timeUtils';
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
    const startD = parseUtcDate(task.updated_at);
    if (startD && !isNaN(startD.getTime())) {
      const delta = Math.floor((Date.now() - startD.getTime()) / 1000);
      if (delta > 0) total += delta;
    }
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
  return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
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
  const [, setTick] = useState(0);

  // Sync initial state when modal opens
  useEffect(() => {
    if (isOpen) {
      setModalReportMode(initialReportMode);
      setModalDesignerId(initialDesignerId || 'all');
      setModalDateScope(initialDateScope || 'today');
      setModalSelectedDate(getLocalDateString());
      setModalSearchTerm('');
      setHasLoggedHoursOnly(false);
    }
  }, [isOpen, initialDesignerId, initialDateScope, initialReportMode]);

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
    tasks.forEach((t) => {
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
  }, [tasks]);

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
    const list = tasks.filter((t) => {
      if (targetDateForModal) {
        if (!isTaskForDate(t, targetDateForModal)) return false;
      }

      if (modalDesignerId !== 'all') {
        if (String(t.user_id) !== String(modalDesignerId)) return false;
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
        if (!matchTitle && !matchDesc && !matchDesigner && !matchManager) return false;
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
  }, [tasks, modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, targetDateForModal, hasLoggedHoursOnly]);

  // Timesheet Ledger flat rows
  const timesheetLedgerRows = useMemo(() => {
    const rows = [];
    modalTasks.forEach((t) => {
      const designerObj = designers.find(d => Number(d.id) === Number(t.user_id));
      const designerName = (designerObj?.name || t.user_name || 'Designer').toUpperCase();
      const department = getDesignerDepartment(designerObj || { specialization: t.user_specialization });
      const deptLabel = department === 'interior' ? 'Interior' : 'Signage';

      const sessions = getTaskSessionsForDate(t, targetDateForModal);
      if (sessions.length > 0) {
        sessions.forEach((s, sIdx) => {
          const isLive = !s.end_time && t.timer_status === 'running';
          const sDur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
          const sDate = s.start_time ? formatIndianReportDate(s.start_time) : formatReportDate(t.task_date);
          rows.push({
            id: s.id || `${t.id}-${sIdx + 1}`,
            taskId: t.id,
            date: sDate,
            rawDate: s.start_time,
            designerName,
            clientName: t.title,
            category: deptLabel,
            activityType: s.activity_type || (t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing'),
            startTime: formatTime12h(s.start_time),
            endTime: isLive ? 'Live Working' : (s.end_time ? formatTime12h(s.end_time) : 'Paused'),
            durationStr: formatDurationExact(sDur),
            durationSecs: sDur,
            status: isLive ? 'Live Working' : (s.end_time ? (t.status === 'completed' ? 'Delivered' : 'Paused') : 'Paused')
          });
        });
      } else {
        const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
        const isLive = t.timer_status === 'running';
        if (activeSecs > 0 || isLive) {
          rows.push({
            id: t.id,
            taskId: t.id,
            date: formatReportDate(t.task_date),
            rawDate: t.first_started_at || t.task_date,
            designerName,
            clientName: t.title,
            category: deptLabel,
            activityType: t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing',
            startTime: t.first_started_at ? formatTime12h(t.first_started_at) : 'N/A',
            endTime: t.completed_at ? formatTime12h(t.completed_at) : (isLive ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : 'Queued')),
            durationStr: formatDurationExact(activeSecs),
            durationSecs: activeSecs,
            status: t.status === 'completed' ? 'Delivered' : (isLive ? 'Live Working' : (t.timer_status === 'paused' ? 'Paused' : 'Queued'))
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
  }, [modalTasks, targetDateForModal, designers]);

  const buildGroupedDesigners = (taskList, dateScope = null) => {
    if (!taskList || taskList.length === 0) return [];

    const map = new Map();
    taskList.forEach((task) => {
      const dId = task.user_id ? String(task.user_id) : 'unassigned';
      const dName = task.user_name || 'Unassigned Designer';
      const dSpec = task.user_specialization || 'Graphic Designer';

      if (!map.has(dId)) {
        map.set(dId, {
          designerId: dId,
          designerName: dName,
          specialization: dSpec,
          tasks: [],
          totalActiveSeconds: 0,
          completedCount: 0,
          pendingCount: 0,
        });
      }

      const entry = map.get(dId);
      entry.tasks.push(task);
      const activeSecs = dateScope ? getTaskActiveSecondsForDate(task, dateScope) : getTaskActiveSeconds(task);
      entry.totalActiveSeconds += activeSecs;
      if (task.status === 'completed') {
        entry.completedCount += 1;
      } else {
        entry.pendingCount += 1;
      }
    });

    map.forEach((entry) => {
      entry.tasks.sort((a, b) => {
        const secA = dateScope ? getTaskActiveSecondsForDate(a, dateScope) : getTaskActiveSeconds(a);
        const secB = dateScope ? getTaskActiveSecondsForDate(b, dateScope) : getTaskActiveSeconds(b);
        if (secB !== secA) return secB - secA;
        return (b.id || 0) - (a.id || 0);
      });
    });

    return Array.from(map.values()).sort((a, b) => b.totalActiveSeconds - a.totalActiveSeconds);
  };

  const groupedDesigners = useMemo(() => {
    return buildGroupedDesigners(modalTasks, targetDateForModal);
  }, [modalTasks, targetDateForModal]);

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
      if (task.task_date) {
        datesForTask.add(task.task_date);
      } else if (task.created_at) {
        datesForTask.add(task.created_at.split(' ')[0].split('T')[0]);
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
        const secs = getTaskActiveSecondsForDate(task, dStr);
        group.totalActiveSeconds += secs;
        if (task.status === 'completed') {
          group.completedCount += 1;
        } else {
          group.pendingCount += 1;
        }
      });
    });

    const sorted = Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    return sorted.map((dGroup) => ({
      ...dGroup,
      groupedDesigners: buildGroupedDesigners(dGroup.tasks, dGroup.date),
    }));
  }, [modalTasks]);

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
    return modalTasks.reduce((acc, t) => {
      const s = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
      return acc + s;
    }, 0);
  }, [modalTasks, targetDateForModal]);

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
        ['DESIGN TIME TRACKER - MATRIX DISPATCH OVERVIEW'],
        ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
        ['Total Dispatches Displayed:', modalTasks.length, '', 'Cumulative Work Duration:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`],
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

      const filename = `Design_Matrix_Dispatch_Overview_${scopeName}.xlsx`;
      exportAoaToExcel(filename, 'Matrix Overview', [...summaryBlock, headers, ...dataRows, footerRow]);
      return;
    }

    // Default Daily Report export
    const summaryBlock = [
      ['DESIGN TIME TRACKER DAILY REPORT'],
      ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
      ['Workers Logged on Shift:', reportWorkersLogged, '', 'Tasks Completed (Delivered):', reportTasksCompleted],
      ['Tasks Pending / In Progress:', reportTasksPending, '', 'Total Working Time Logged:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`],
      []
    ];

    const headers = [
      '#', 'Date (IST)', 'Designer Name', 'Specialization', 'Task / Client Name',
      'Priority', 'Carried Over', 'Start Time (IST)', 'End Time (IST)',
      'Duration (HH:MM:SS)', 'Active Seconds', 'Status'
    ];

    const rows = [];
    let rowNum = 1;

    if (modalDateScope === 'all') {
      dateWiseGroups.forEach(dGroup => {
        dGroup.groupedDesigners.forEach(group => {
          group.tasks.forEach(task => {
            const sessionsForDate = getTaskSessionsForDate(task, dGroup.date);
            const activeSecs = getTaskActiveSecondsForDate(task, dGroup.date);
            const carriedOver = isTaskCarriedOver(task, dGroup.date);

            let startTime = 'N/A';
            let endTime = 'N/A';
            if (sessionsForDate.length > 0) {
              startTime = formatTime12h(sessionsForDate[0].start_time);
              const lastS = sessionsForDate[sessionsForDate.length - 1];
              endTime = !lastS.end_time && task.timer_status === 'running' ? 'Live Working' : (lastS.end_time ? formatTime12h(lastS.end_time) : 'Paused');
            } else if (task.first_started_at && !carriedOver) {
              startTime = formatTime12h(task.first_started_at);
              endTime = task.completed_at ? formatTime12h(task.completed_at) : (task.timer_status === 'running' ? 'Live Working' : (task.timer_status === 'paused' ? 'Paused' : 'Queued'));
            }

            rows.push([
              rowNum++,
              dGroup.date,
              group.designerName,
              group.specialization,
              task.title,
              (task.priority || 'medium').toUpperCase(),
              carriedOver ? 'Yes' : 'No',
              startTime,
              endTime,
              formatDurationExact(activeSecs),
              activeSecs,
              task.status === 'completed' ? 'Delivered' : (task.timer_status === 'running' ? 'Live Working' : (task.timer_status === 'paused' ? 'Paused' : 'Queued'))
            ]);
          });
        });
      });
    } else {
      groupedDesigners.forEach(group => {
        group.tasks.forEach(task => {
          const sessionsForDate = getTaskSessionsForDate(task, targetDateForModal);
          const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(task, targetDateForModal) : getTaskActiveSeconds(task);
          const carriedOver = isTaskCarriedOver(task, targetDateForModal);

          let startTime = 'N/A';
          let endTime = 'N/A';
          if (sessionsForDate.length > 0) {
            startTime = formatTime12h(sessionsForDate[0].start_time);
            const lastS = sessionsForDate[sessionsForDate.length - 1];
            endTime = !lastS.end_time && task.timer_status === 'running' ? 'Live Working' : (lastS.end_time ? formatTime12h(lastS.end_time) : 'Paused');
          } else if (task.first_started_at && !carriedOver) {
            startTime = formatTime12h(task.first_started_at);
            endTime = task.completed_at ? formatTime12h(task.completed_at) : (task.timer_status === 'running' ? 'Live Working' : (task.timer_status === 'paused' ? 'Paused' : 'Queued'));
          }

          rows.push([
            rowNum++,
            targetDateForModal || task.task_date || 'N/A',
            group.designerName,
            group.specialization,
            task.title,
            (task.priority || 'medium').toUpperCase(),
            carriedOver ? 'Yes' : 'No',
            startTime,
            endTime,
            formatDurationExact(activeSecs),
            activeSecs,
            task.status === 'completed' ? 'Delivered' : (task.timer_status === 'running' ? 'Live Working' : (task.timer_status === 'paused' ? 'Paused' : 'Queued'))
          ]);
        });
      });
    }

    const footerRow = [
      '', '', '', '', 'TOTAL WORK TIME:', '', '', '', '',
      formatDurationExact(reportTotalSeconds),
      reportTotalSeconds,
      `${rows.length} total tasks`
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
          .header-banner { background: #1e3a8a !important; color: #ffffff !important; padding: 16px 20px; border-radius: 8px; text-align: center; margin-bottom: 16px; }
          .header-banner h1 { margin: 0 0 4px 0; font-size: 20px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff !important; }
          .header-banner .date-line { font-size: 12px; font-weight: 600; color: #bfdbfe !important; }
          .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
          .kpi-card { border: 1px solid #cbd5e1; border-top: 4px solid #3b82f6; border-radius: 8px; padding: 10px 12px; text-align: center; background: #f8fafc !important; }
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
          th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 800; text-align: left; }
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
          <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
            No designer work logs recorded for this selection.
          </td>
        </tr>
      );
    }

    return groups.map((group) => {
      return group.tasks.map((task, tIndex) => {
        const sessionsForDate = getTaskSessionsForDate(task, dateScope);
        const activeSecs = dateScope
          ? getTaskActiveSecondsForDate(task, dateScope)
          : getTaskActiveSeconds(task);
        const carriedOver = isTaskCarriedOver(task, dateScope);

        let startTime = 'N/A';
        let endTimeDisplay = 'N/A';

        if (sessionsForDate.length > 0) {
          startTime = formatTime12h(sessionsForDate[0].start_time);
          const lastSession = sessionsForDate[sessionsForDate.length - 1];
          if (!lastSession.end_time && task.timer_status === 'running') {
            endTimeDisplay = 'running';
          } else if (lastSession.end_time) {
            endTimeDisplay = formatTime12h(lastSession.end_time);
          } else {
            endTimeDisplay = 'paused';
          }
        } else {
          if (task.first_started_at && !carriedOver) {
            startTime = formatTime12h(task.first_started_at);
          }
          if (task.status === 'completed' && task.completed_at) {
            endTimeDisplay = formatTime12h(task.completed_at);
          } else if (task.timer_status === 'running') {
            endTimeDisplay = 'running';
          } else if (task.timer_status === 'paused') {
            endTimeDisplay = 'paused';
          } else if (task.status === 'incomplete') {
            endTimeDisplay = 'incomplete';
          } else if (task.status === 'completed') {
            endTimeDisplay = 'Completed';
          } else if (carriedOver) {
            endTimeDisplay = 'carried_over';
          } else {
            endTimeDisplay = 'queued';
          }
        }

        return (
          <tr 
            key={`${task.id}-${tIndex}`} 
            className={`transition hover:bg-blue-500/5 ${
              isLight ? 'text-slate-800' : 'text-[#e6edf3]'
            }`}
          >
            {/* Grouped Designer Name Cell with RowSpan */}
            {tIndex === 0 && (
              <td 
                rowSpan={group.tasks.length} 
                className={`py-4 px-4 align-top font-semibold border-r ${
                  isLight 
                    ? 'bg-slate-50/80 border-slate-200 text-blue-900' 
                    : 'bg-[#161b22]/90 border-[#30363d] text-blue-300'
                }`}
              >
                <div className="sticky top-12 flex flex-col space-y-1.5">
                  <div className="font-heading font-black text-sm md:text-base text-blue-700 dark:text-blue-400 leading-tight">
                    {group.designerName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {group.specialization}
                  </div>

                  <div className="pt-1 flex flex-col space-y-1">
                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 w-fit">
                      <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>{formatDurationExact(group.totalActiveSeconds)}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold">
                      {group.completedCount} of {group.tasks.length} completed
                    </div>
                  </div>
                </div>
              </td>
            )}

            {/* Task / Client Name */}
            <td className="py-3 px-4 align-top pt-3.5">
              <div className="font-extrabold text-sm mb-0.5 leading-snug line-clamp-2">
                {task.title}
              </div>
              {task.description && (
                <p className="text-[11px] text-slate-400 font-medium leading-normal line-clamp-1 mb-1">
                  {task.description}
                </p>
              )}
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                {task.task_date && (modalDateScope === 'all' || carriedOver) && (
                  <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border inline-flex items-center ${
                    carriedOver
                      ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30'
                      : 'bg-slate-100 dark:bg-[#21262d] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#30363d]'
                  }`}>
                    {carriedOver && <ArrowRightLeft className="w-3 h-3 mr-1 text-purple-500" />}
                    <span>{carriedOver ? `Carried Over (${formatReportDate(task.task_date)})` : formatReportDate(task.task_date)}</span>
                  </span>
                )}
                {task.is_midday === 1 && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                    <Zap className="w-3 h-3 mr-1 text-amber-500" />
                    <span>Urgent Mid-day</span>
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                  task.priority === 'high'
                    ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                    : task.priority === 'low'
                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                    : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                }`}>
                  {task.priority?.toUpperCase()} PRIORITY
                </span>
                {task.status === 'completed' && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 inline-flex items-center">
                    <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-500" />
                    <span>Delivered</span>
                  </span>
                )}
                {task.status === 'incomplete' && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 inline-flex items-center" title={task.reason || 'Reported Incomplete'}>
                    <AlertTriangle className="w-3 h-3 mr-1 text-rose-500" />
                    <span>Incomplete {task.reason ? `• ${task.reason}` : ''}</span>
                  </span>
                )}
                {task.status === 'pending' && !carriedOver && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 dark:bg-[#21262d] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#30363d] inline-flex items-center">
                    <Clock className="w-3 h-3 mr-1 text-slate-400" />
                    <span>Queued</span>
                  </span>
                )}
              </div>

              {/* Every Start Time & Pause Time Breakdown with Activity Badges */}
              {sessionsForDate.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                  <div className="flex items-center space-x-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <Clock className="w-3 h-3 text-blue-500 shrink-0" />
                    <span>Start & Pause Timestamps ({sessionsForDate.length} sessions):</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {sessionsForDate.map((s, sIdx) => {
                      const isLive = !s.end_time && task.timer_status === 'running';
                      const sessionSecs = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                      const isLunch = (s.activity_type || '').toLowerCase().includes('lunch');
                      const isTea = (s.activity_type || '').toLowerCase().includes('tea');
                      const isMeeting = (s.activity_type || '').toLowerCase().includes('meeting');

                      return (
                        <div 
                          key={s.id || sIdx}
                          className={`inline-flex items-center space-x-1.5 px-2 py-1 rounded-lg text-[10px] font-mono border transition ${
                            isLive
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-600 animate-pulse'
                              : isLunch
                              ? 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700'
                              : isLight
                              ? 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50 shadow-2xs'
                              : 'bg-[#21262d] text-[#e6edf3] border-[#30363d] hover:bg-[#30363d]'
                          }`}
                          title={`Session #${sIdx + 1}${s.activity_type ? ` [${s.activity_type}]` : ''}: Started at ${formatTime12h(s.start_time)}${s.end_time ? `, Paused at ${formatTime12h(s.end_time)}` : ' (Currently Active)'}`}
                        >
                          <span className="font-sans font-bold text-slate-400">#{sIdx + 1}:</span>
                          {s.activity_type && (
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold font-sans ${
                              isLunch
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30'
                                : isTea
                                ? 'bg-amber-600/20 text-amber-900 dark:text-amber-200 border border-amber-600/30'
                                : isMeeting
                                ? 'bg-purple-500/20 text-purple-800 dark:text-purple-200 border border-purple-500/30'
                                : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20'
                            }`}>
                              {isLunch ? '🍱 Lunch' : isTea ? '☕ Tea' : isMeeting ? '👥 Meeting' : s.activity_type}
                            </span>
                          )}
                          <span className="font-bold text-blue-600 dark:text-blue-400">{formatTime12h(s.start_time)}</span>
                          <span className="text-slate-400 font-bold">&rarr;</span>
                          <span className={`font-bold ${isLive ? 'text-emerald-600 dark:text-emerald-400' : isLunch ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>
                            {isLive ? 'Live Working' : (s.end_time ? `Paused ${formatTime12h(s.end_time)}` : 'Paused')}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-bold font-mono">
                            ({formatDurationExact(sessionSecs)})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </td>

            {/* Start Time */}
            <td className="py-3 px-3 font-mono text-xs font-semibold whitespace-nowrap align-top pt-3.5">
              {startTime !== 'N/A' ? (
                <span className="text-slate-700 dark:text-slate-300 font-bold">{startTime}</span>
              ) : (
                <span className="text-slate-400">N/A</span>
              )}
            </td>

            {/* End Time */}
            <td className="py-3 px-3 font-mono text-xs font-semibold whitespace-nowrap align-top pt-3.5">
              {endTimeDisplay === 'running' ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-ping" />
                  Live Working
                </span>
              ) : endTimeDisplay === 'paused' ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                  Paused
                </span>
              ) : endTimeDisplay === 'incomplete' ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                  Incomplete
                </span>
              ) : endTimeDisplay === 'carried_over' ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                  Carried Over
                </span>
              ) : endTimeDisplay === 'queued' ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-[#21262d] dark:text-slate-400 border border-slate-200 dark:border-[#30363d]">
                  Queued
                </span>
              ) : endTimeDisplay !== 'N/A' ? (
                <span className="text-slate-700 dark:text-slate-300 font-bold">{endTimeDisplay}</span>
              ) : (
                <span className="text-slate-400">N/A</span>
              )}
            </td>

            {/* Duration */}
            <td className="py-3 px-3 whitespace-nowrap align-top pt-3.5">
              {activeSecs > 0 ? (
                <span className="font-mono font-black text-xs md:text-sm text-slate-900 dark:text-white bg-slate-100 dark:bg-[#21262d] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#30363d] inline-block shadow-sm">
                  {formatDurationExact(activeSecs)}
                </span>
              ) : (
                <span className="text-slate-400 font-mono text-xs font-semibold">N/A</span>
              )}
            </td>

            {/* Action */}
            <td className="py-3 px-3 text-right whitespace-nowrap align-top pt-3.5 no-print">
              {onSelectTask && (
                <button
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer inline-flex items-center space-x-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View</span>
                </button>
              )}
            </td>
          </tr>
        );
      });
    });
  };

  if (!isOpen) return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        className={`w-full max-w-6xl xl:max-w-7xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 transform overscroll-contain ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Executive Header Banner */}
        <div className={`px-6 py-4 md:py-5 border-b flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shrink-0 shadow-sm ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
        }`}>
          <div className="flex items-center space-x-3.5">
            <div className={`h-11 w-11 rounded-2xl flex items-center justify-center font-extrabold text-sm border shrink-0 ${
              modalReportMode === 'timesheet-ledger'
                ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                : modalReportMode === 'daily-report'
                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                : 'bg-purple-500/10 text-purple-600 border-purple-500/20'
            }`}>
              {modalReportMode === 'daily-report' ? (
                <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              ) : modalReportMode === 'timesheet-ledger' ? (
                <Table className="w-5 h-5 text-amber-500" />
              ) : (
                <BarChart3 className="w-5 h-5 text-purple-500" />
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
                    : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                }`}>
                  {modalReportMode === 'timesheet-ledger'
                    ? `${timesheetLedgerRows.length} Sessions Logged`
                    : `${modalTasks.length} Dispatches`}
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
          <div className="flex items-center space-x-2 shrink-0 self-end md:self-auto flex-wrap gap-y-2">
            {/* View Mode Switcher Pill */}
            <div className={`flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-white border-slate-300' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setModalReportMode('daily-report')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                  modalReportMode === 'daily-report'
                    ? 'bg-blue-600 text-white font-extrabold shadow-sm'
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
                    ? isLight 
                    ? 'bg-slate-900 text-white font-extrabold shadow-sm' 
                    : 'bg-purple-600 text-white font-extrabold shadow-md'
                    : isLight 
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-white/60' 
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Matrix Table</span>
              </button>
            </div>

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
        <div className={`px-6 py-3 border-b flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 no-print ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div className="flex-1 w-full relative">
            <Search className={`w-4 h-4 absolute left-3.5 top-3 ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
            <input
              type="text"
              value={modalSearchTerm}
              onChange={(e) => setModalSearchTerm(e.target.value)}
              placeholder="Filter tasks by designer, title, client, or notes..."
              className={`w-full pl-10 pr-4 py-2 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900 focus:border-blue-600'
                  : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
              }`}
            />
          </div>

          {/* Designer Selector Filter */}
          <div className="flex items-center space-x-1.5 shrink-0">
            <Users className={`w-3.5 h-3.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <select
              value={modalDesignerId}
              onChange={(e) => setModalDesignerId(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer ${
                modalDesignerId !== 'all'
                  ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/80 dark:text-blue-200'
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

          <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto flex-wrap gap-y-2">
            {/* Date Scope Navigation Pills */}
            <div className={`flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => {
                  setModalDateScope('today');
                  setModalSelectedDate(getLocalDateString());
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  modalDateScope === 'today'
                    ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                    : isLight ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'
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
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  modalDateScope === 'yesterday'
                    ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                    : isLight ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                Yesterday
              </button>

              <button
                type="button"
                onClick={() => setModalDateScope('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer ${
                  modalDateScope === 'all'
                    ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                    : isLight ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>All Dates (Date-Wise)</span>
              </button>
            </div>

            {/* Custom Date Input */}
            <div className="flex items-center space-x-1">
              <input
                type="date"
                value={modalSelectedDate}
                onChange={(e) => {
                  setModalSelectedDate(e.target.value);
                  setModalDateScope('custom');
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition ${
                  modalDateScope === 'custom'
                    ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                    : isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
                title="Select a specific date for report"
              />
            </div>

            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setHasLoggedHoursOnly(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                  !hasLoggedHoursOnly
                    ? 'bg-amber-500 text-slate-950 font-extrabold border-amber-600 shadow-sm'
                    : isLight ? 'bg-white text-slate-600 hover:bg-slate-100 border-slate-300' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d] border-[#30363d]'
                }`}
                title="View all queued, pending, and carried-over tasks for this date"
              >
                All Queue & Carried Over ({tasks.filter(t => isTaskForDate(t, targetDateForModal)).length})
              </button>
              <button
                type="button"
                onClick={() => setHasLoggedHoursOnly(true)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                  hasLoggedHoursOnly
                    ? 'bg-amber-500 text-slate-950 font-extrabold border-amber-600 shadow-sm'
                    : isLight ? 'bg-white text-slate-600 hover:bg-slate-100 border-slate-300' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d] border-[#30363d]'
                }`}
                title="Filter strictly to tasks with active stopwatch seconds logged on this date"
              >
                Only With Logged Time ({tasks.filter(t => isTaskForDate(t, targetDateForModal) && (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)) > 0).length})
              </button>
            </div>
          </div>
        </div>

        {/* Quick-Jump Work Dates Row */}
        {availableDatesWithWork.filter(d => d.totalSeconds > 0).length > 0 && (
          <div className={`px-4 md:px-6 py-2.5 border-b flex flex-wrap items-center gap-2 text-xs no-print shrink-0 ${
            isLight ? 'bg-amber-50/50 border-slate-200' : 'bg-[#161b22]/70 border-[#30363d]'
          }`}>
            <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-400 shrink-0 flex items-center space-x-1">
              <Clock className="w-3.5 h-3.5 text-amber-500 inline mr-1 shrink-0" />
              <span>Work Recorded Dates:</span>
            </span>
            <div className="flex items-center space-x-1.5 flex-wrap gap-1.5">
              {availableDatesWithWork.filter(d => d.totalSeconds > 0).map(d => {
                const isSelected = modalDateScope === 'custom' && modalSelectedDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => {
                      setModalSelectedDate(d.date);
                      setModalDateScope('custom');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 border-amber-600 font-extrabold shadow-sm'
                        : isLight
                        ? 'bg-white hover:bg-amber-100 text-amber-900 border-amber-200 shadow-2xs'
                        : 'bg-[#21262d] hover:bg-[#30363d] text-amber-300 border-amber-800/40 shadow-2xs'
                    }`}
                    title={`View report for ${formatReportDate(d.date)} (${formatDurationExact(d.totalSeconds)})`}
                  >
                    <span>{formatReportDate(d.date)}</span>
                    <span className="ml-1 opacity-75 font-mono">({formatDurationExact(d.totalSeconds)})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Modal Body: Daily Report vs Timesheet Ledger vs Matrix Table */}
        {modalReportMode === 'daily-report' ? (
          <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-6 py-4 space-y-4">
            {/* 4 Summary KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <div className={`p-4 rounded-2xl border border-t-4 border-t-blue-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                  Workers Logged
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-blue-600 dark:text-blue-400 tracking-tight">
                  {reportWorkersLogged}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">Designers on clock</div>
              </div>

              <div className={`p-4 rounded-2xl border border-t-4 border-t-emerald-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                  Tasks Completed
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                  {reportTasksCompleted}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">Delivered on shift</div>
              </div>

              <div className={`p-4 rounded-2xl border border-t-4 border-t-rose-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                  Tasks Pending
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-rose-600 dark:text-rose-400 tracking-tight">
                  {reportTasksPending}
                </div>
                <div className="text-[11px] font-medium text-slate-400 mt-1">In progress & queued</div>
              </div>

              <div className={`p-4 rounded-2xl border border-t-4 border-t-amber-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                  Total Time Logged
                </div>
                <div className="text-2xl md:text-3xl font-heading font-black text-amber-600 dark:text-amber-400 tracking-tight">
                  {formatDurationExact(reportTotalSeconds)}
                </div>
                <div className="text-[11px] font-bold text-amber-600/80 dark:text-amber-400/80 mt-1 font-mono">
                  {formatHours(reportTotalSeconds)} {modalDateScope === 'today' ? 'today' : modalDateScope === 'yesterday' ? 'yesterday' : 'cumulative'}
                </div>
              </div>
            </div>

            {/* Content: All Dates vs Single Date */}
            {modalDateScope === 'all' ? (
              <div className="space-y-6 pt-2">
                <div className="flex items-center justify-between pb-2 border-b-2 border-blue-600/30 dark:border-blue-500/30">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-blue-950 dark:text-blue-200">
                      Chronological Date-Wise Work Logs
                    </h4>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                      isLight ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-blue-950/40 text-blue-300 border-blue-800/40'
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
                        isLight ? 'bg-blue-50/90 border-slate-200 text-blue-950' : 'bg-blue-950/40 border-[#30363d] text-blue-200'
                      }`}>
                        <div className="flex items-center space-x-2">
                          <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className="font-heading font-black text-sm md:text-base">
                            {dGroup.dateFormatted || formatReportDate(dGroup.date)}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{formatDurationExact(dGroup.totalActiveSeconds)} logged</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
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
                              isLight ? 'bg-slate-50 border-slate-200 text-blue-950' : 'bg-[#21262d] border-[#30363d] text-blue-300'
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
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow transition inline-flex items-center space-x-2 active:scale-95 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>View All Dates (Date-Wise Grouped)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="pt-2">
                    <div className="flex items-center justify-between pb-2 border-b-2 border-blue-600/30 dark:border-blue-500/30">
                      <div className="flex items-center space-x-2">
                        <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-blue-950 dark:text-blue-200">
                          Designers Detailed Tasks
                        </h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                          isLight ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-blue-950/40 text-blue-300 border-blue-800/40'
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
                            isLight ? 'bg-slate-50 border-slate-200 text-blue-950' : 'bg-[#21262d] border-[#30363d] text-blue-300'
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

              <div className={`p-4 rounded-2xl border border-t-4 border-t-blue-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                  Logged Designers
                </div>
                <div className="text-3xl md:text-4xl font-heading font-black text-blue-600 dark:text-blue-400 tracking-tight">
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

              <div className={`p-4 rounded-2xl border border-t-4 border-t-purple-500 shadow-sm transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
              }`}>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1">
                  Cumulative Duration
                </div>
                <div className="text-2xl md:text-3xl font-heading font-black text-purple-600 dark:text-purple-400 tracking-tight font-mono">
                  {formatDurationExact(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))}
                </div>
                <div className="text-[11px] font-bold text-purple-600/80 dark:text-purple-400/80 mt-1 font-mono">
                  {formatHours(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))} total hours
                </div>
              </div>
            </div>

            {modalDesignerId !== 'all' && (
              <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                isLight ? 'bg-blue-50/80 border-blue-200 text-blue-900' : 'bg-blue-950/40 border-blue-800 text-blue-200'
              }`}>
                <div className="flex items-center space-x-2">
                  <Users className="w-4 h-4 text-blue-500" />
                  <span>Viewing Timesheet Records specifically for: <span className="underline decoration-blue-500 font-extrabold">{designers.find(d => String(d.id) === String(modalDesignerId))?.name || 'Selected Designer'}</span></span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalDesignerId('all')}
                  className="text-xs text-blue-600 hover:text-blue-800 dark:text-blue-400 font-bold hover:underline cursor-pointer"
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
                      timesheetLedgerRows.map((r, rIdx) => (
                        <tr 
                          key={`${r.id}-${rIdx}`}
                          className={`transition hover:bg-amber-500/5 ${
                            rIdx % 2 === 1 ? (isLight ? 'bg-slate-50/50' : 'bg-[#161b22]/40') : ''
                          }`}
                        >
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-400 text-[11px]">
                            {rIdx + 1}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-bold text-slate-600 dark:text-slate-300 text-xs">
                            {r.date}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-black tracking-wide text-xs">
                            <span className="text-blue-700 dark:text-blue-300 font-heading">
                              {r.designerName}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-xs leading-snug line-clamp-1">{r.clientName}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                              r.category === 'Interior'
                                ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
                                : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            }`}>
                              {r.category}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center space-x-1">
                              <span>{r.activityType}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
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
                                className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-sm transition active:scale-95 cursor-pointer inline-flex items-center space-x-1"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Inspect</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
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
                      modalTasks.map(t => {
                        const assignerName = t.assigned_by_name || 'Front Office Dispatch';
                        const assignerRole = t.assigned_by_role || 'Front Office Manager';
                        const activeSecs = getTaskActiveSeconds(t);

                        return (
                          <tr key={t.id} className={`transition hover:bg-blue-500/5 ${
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
                                    : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                }`}>
                                  {t.priority?.toUpperCase()} PRIORITY
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 font-semibold whitespace-nowrap">
                              <div className="flex items-center space-x-2">
                                <div className="h-7 w-7 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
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
                                <div className="h-7 w-7 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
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
                                      : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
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
                                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition flex items-center space-x-1.5 shrink-0 ml-auto active:scale-95 cursor-pointer"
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
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className={`p-4 border-t flex items-center justify-between gap-4 no-print ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
        }`}>
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
            Showing <strong className="text-slate-900 dark:text-white font-bold">{modalTasks.length}</strong> matching task records across <strong className="text-slate-900 dark:text-white font-bold">{groupedDesigners.length}</strong> active designer{groupedDesigners.length === 1 ? '' : 's'}.
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow transition active:scale-95 cursor-pointer"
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

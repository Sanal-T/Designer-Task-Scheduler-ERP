import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Search,
  Calendar,
  Clock,
  Plus,
  Edit3,
  Trash2,
  Palette,
  Ruler,
  CheckCircle2,
  Flame,
  AlertCircle
} from 'lucide-react';
import {
  formatDurationExact,
  getTaskDeadlineInfo,
  getUserAssociatedTasks,
  getPersonDeduplicatedActiveSeconds,
  parseUtcDate,
  isBreakTask,
  getEffectiveRunningDelta
} from '../utils/timeUtils';

function getLocalDateString(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isTaskCarriedOver(task, dateStr) {
  if (!task || !dateStr || dateStr === 'all') return false;
  const taskDate = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
  return Boolean(taskDate && taskDate < dateStr && task.status !== 'completed');
}

export default function DesignersRosterView({
  designers = [],
  tasks = [],
  currentUser = null,
  onOpenTaskModal,
  onDeleteTask,
  onOpenEditDesignerModal,
  onSelectTask,
  onOpenTimeTrackerReport,
  theme = 'light',
  initialSelectedDate = null,
  onDateChange = null
}) {
  const isLight = theme === 'light';
  const todayStr = getLocalDateString();

  // Search & Filter States
  const [rosterSearch, setRosterSearch] = useState('');
  const [dateFilterMode, setDateFilterMode] = useState('single'); // 'single' | 'range' | 'all'
  const [selectedDate, setSelectedDate] = useState(() => initialSelectedDate || todayStr);
  const [dateRangeStart, setDateRangeStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return getLocalDateString(d);
  });
  const [dateRangeEnd, setDateRangeEnd] = useState(todayStr);

  // Sync initialSelectedDate if passed
  useEffect(() => {
    if (initialSelectedDate) {
      setSelectedDate(initialSelectedDate);
    }
  }, [initialSelectedDate]);

  // Keep live timers actively updating every second
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleDateChange = (newDate) => {
    setSelectedDate(newDate);
    if (onDateChange) onDateChange(newDate);
  };

  // Helper for live task active time calculation (capped at 8:00 PM IST)
  const getTaskActiveSeconds = (task) => {
    if (!task) return 0;
    let total = task.total_active_seconds || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      const delta = getEffectiveRunningDelta(task.updated_at);
      if (delta > 0) total += delta;
    }
    return total;
  };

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

  // Comprehensive Date Filtering (includes carried-over pending tasks from prior dates)
  const isTaskForSelectedDate = (t) => {
    if (!t || isBreakTask(t)) return false;

    // 1. All Dates Mode
    if (dateFilterMode === 'all') {
      return true;
    }

    // 2. Date Range Mode
    if (dateFilterMode === 'range') {
      const start = dateRangeStart || '1970-01-01';
      const end = dateRangeEnd || '2099-12-31';
      const minDate = start <= end ? start : end;
      const maxDate = start <= end ? end : start;

      // Scheduled within range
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
      const hasLogsInRange = (t.time_logs || []).some((log) => {
        if (!log || !log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        if (logD && !isNaN(logD.getTime())) {
          const logDateStr = getLocalDateString(logD);
          return logDateStr >= minDate && logDateStr <= maxDate;
        }
        return false;
      });
      if (hasLogsInRange) return true;

      // Carried over uncompleted tasks: scheduled on or prior to maxDate and still pending / incomplete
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

    // 3. Single Date Mode
    const targetDate = selectedDate || todayStr;
    if (!targetDate) return true;

    // Completed on targetDate
    let completedOnTargetDate = false;
    if (t.completed_at) {
      const compD = parseUtcDate(t.completed_at);
      if (compD && !isNaN(compD.getTime()) && getLocalDateString(compD) === targetDate) {
        completedOnTargetDate = true;
      }
    }

    // Time session logs on targetDate
    const hasLogsOnDate = (t.time_logs || []).some((log) => {
      if (!log || !log.start_time) return false;
      const logD = parseUtcDate(log.start_time);
      return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === targetDate;
    });

    // Scheduled for targetDate
    const taskDate = t.task_date || (t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : null);
    if (taskDate === targetDate) return true;

    // Completed on targetDate or has logs on targetDate
    if (completedOnTargetDate || hasLogsOnDate) return true;

    // Carried over to targetDate: scheduled before targetDate and still pending or incomplete
    if (taskDate && taskDate < targetDate && t.status !== 'completed') {
      return true;
    }

    // Tasks without deadline created before or on targetDate and still not completed
    const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
    const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
    const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;
    if (hasNoDeadline && t.status !== 'completed') {
      if (targetDate >= taskStartDate) {
        return true;
      }
    }

    return false;
  };

  // Filter Tasks by Date Mode
  const filteredTasks = useMemo(() => {
    return (tasks || []).filter(isTaskForSelectedDate);
  }, [tasks, dateFilterMode, selectedDate, dateRangeStart, dateRangeEnd, todayStr]);

  const getCategory = (user) => {
    if (!user) return 'signage';
    const spec = (user.specialization || '').toLowerCase();
    if (
      spec.includes('interior') ||
      spec.includes('exterior') ||
      spec.includes('3d') ||
      spec.includes('architect')
    ) {
      return 'interior';
    }
    return 'signage';
  };

  // Filter Designers by Search
  const safeDesigners = useMemo(() => {
    return (designers || []).filter((d) => {
      if (!d) return false;
      if (!rosterSearch.trim()) return true;
      const q = rosterSearch.toLowerCase();
      const matchName = (d.name || '').toLowerCase().includes(q);
      const matchSpec = (d.specialization || '').toLowerCase().includes(q);
      const matchTasks = (tasks || []).some(
        (t) =>
          Number(t.user_id) === Number(d.id) &&
          ((t.title || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q))
      );
      return matchName || matchSpec || matchTasks;
    });
  }, [designers, rosterSearch, tasks]);

  const signageDesigners = useMemo(
    () => safeDesigners.filter((d) => d && getCategory(d) === 'signage'),
    [safeDesigners]
  );
  const interiorDesigners = useMemo(
    () => safeDesigners.filter((d) => d && getCategory(d) === 'interior'),
    [safeDesigners]
  );

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'high':
        return (
          <span
            className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
              isLight
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-[#231517] text-rose-300 border-rose-800/40'
            }`}
          >
            <Flame className="w-3 h-3 text-rose-500" />
            <span>High</span>
          </span>
        );
      case 'medium':
        return (
          <span
            className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
              isLight
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-[#1c1913] text-amber-300 border-amber-800/40'
            }`}
          >
            <span>Medium</span>
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
              isLight
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-[#121d17] text-emerald-300 border-emerald-800/40'
            }`}
          >
            <span>Low</span>
          </span>
        );
    }
  };

  const getDeadlineBadge = (task) => {
    if (!task) return null;
    const dlInfo = getTaskDeadlineInfo(task);
    if (!dlInfo) {
      if (task.status === 'completed') {
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>Delivered</span>
          </span>
        );
      }
      return null;
    }

    const { formattedDeadline, countdownText, urgency, isOverdue, isCompleted } = dlInfo;

    if (isCompleted || task.status === 'completed') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
          <span>Delivered</span>
        </span>
      );
    }

    const badgeStyles = {
      overdue: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40 ring-1 ring-rose-500/20 font-black',
      critical: 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/40 font-black',
      warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 font-bold',
      notice: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25 font-bold',
      normal: isLight ? 'bg-slate-100 text-slate-700 border-slate-200 font-bold' : 'bg-slate-800 text-slate-300 border-slate-700 font-bold'
    };

    return (
      <span
        className={`px-2 py-0.5 rounded-md text-[10px] font-mono inline-flex items-center space-x-1.5 whitespace-nowrap shrink-0 border ${
          badgeStyles[urgency] || badgeStyles.normal
        }`}
        title={`Due: ${formattedDeadline}`}
      >
        {isOverdue ? (
          <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
        ) : (
          <Clock className="w-3 h-3 opacity-60 shrink-0" />
        )}
        <span>{countdownText}</span>
        <span className="opacity-40">•</span>
        <span className="opacity-75">{formattedDeadline}</span>
      </span>
    );
  };

  const renderDateFilter = () => (
    <div
      className={`flex flex-wrap items-center gap-2 border px-3 py-1.5 rounded-xl transition-all shadow-xs ${
        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
      }`}
    >
      <div className="flex items-center space-x-1.5 shrink-0">
        <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
        <select
          value={dateFilterMode}
          onChange={(e) => setDateFilterMode(e.target.value)}
          className={`bg-transparent text-xs font-bold focus:outline-none cursor-pointer pr-1 border-r ${
            isLight ? 'text-slate-800 border-slate-300' : 'text-[#e6edf3] border-[#30363d]'
          }`}
        >
          <option value="single" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            Single Date
          </option>
          <option value="range" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            Date Range
          </option>
          <option value="all" className={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
            All Dates
          </option>
        </select>
      </div>

      {dateFilterMode === 'single' && (
        <div className="flex items-center space-x-2 shrink-0">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
          />
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => handleDateChange(todayStr)}
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
            >
              Today
            </button>
          )}
        </div>
      )}

      {dateFilterMode === 'range' && (
        <div className="flex items-center space-x-1.5 text-xs font-semibold shrink-0">
          <input
            type="date"
            value={dateRangeStart}
            onChange={(e) => setDateRangeStart(e.target.value)}
            className="bg-transparent focus:outline-none cursor-pointer"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={dateRangeEnd}
            onChange={(e) => setDateRangeEnd(e.target.value)}
            className="bg-transparent focus:outline-none cursor-pointer"
          />
        </div>
      )}
    </div>
  );

  const renderRosterCard = (designer) => {
    const designerTasks = filteredTasks.filter((t) => Number(t.user_id) === Number(designer.id));
    const activeTasksCount = designerTasks.filter((t) => t.status === 'pending').length;
    const completedCount = designerTasks.filter((t) => t.status === 'completed').length;
    const runningTask = designerTasks.find((t) => t.timer_status === 'running');

    // Determine dynamic live status for this designer
    let statusLabel = 'Idle';
    let statusClasses = isLight
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-amber-950/40 text-amber-400 border-amber-800/60';
    let dotClasses = 'bg-amber-500';

    if (designer.status === 'on_leave') {
      statusLabel = 'On Leave';
      statusClasses = isLight
        ? 'bg-slate-100 text-slate-700 border-slate-200'
        : 'bg-slate-800 text-slate-300 border-slate-700';
      dotClasses = 'bg-slate-400';
    } else if (designer.status === 'inactive') {
      statusLabel = 'Inactive';
      statusClasses = isLight
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-rose-950/40 text-rose-400 border-rose-800/60';
      dotClasses = 'bg-rose-500';
    } else if (runningTask) {
      if (isBreakTask && isBreakTask(runningTask)) {
        statusLabel = 'On Break';
        statusClasses = isLight
          ? 'bg-blue-50 text-blue-700 border-blue-200'
          : 'bg-blue-950/40 text-blue-400 border-blue-800/60';
        dotClasses = 'bg-blue-500';
      } else {
        statusLabel = 'Working';
        statusClasses = isLight
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-emerald-950/40 text-emerald-400 border-emerald-800/60';
        dotClasses = 'bg-emerald-500 animate-ping';
      }
    } else {
      statusLabel = 'Idle';
      statusClasses = isLight
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-amber-950/40 text-amber-400 border-amber-800/60';
      dotClasses = 'bg-amber-500';
    }

    const cat = getCategory(designer);
    const specLabel =
      cat === 'interior'
        ? designer.specialization?.toLowerCase().includes('senior')
          ? 'Senior Interior & Exterior Designer'
          : 'Interior & Exterior Designer'
        : designer.specialization?.toLowerCase().includes('senior')
        ? 'Senior Signage Designer'
        : 'Signage Designer';

    return (
      <div
        key={designer.id}
        className={`rounded-2xl border shadow-xs p-3.5 space-y-2.5 transition-all ios-card-interactive flex flex-col justify-between h-full ${
          isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
        }`}
      >
        {/* Designer Card Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border ${
                isLight
                  ? 'bg-blue-50 text-blue-600 border-blue-200'
                  : 'bg-[#21262d] text-blue-400 border-[#30363d]'
              }`}
            >
              {(designer.name || 'D').charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <h4 className={`font-bold text-[13px] truncate ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  {designer.name}
                </h4>
                {onOpenEditDesignerModal && (
                  <button
                    onClick={() => onOpenEditDesignerModal(designer)}
                    className="text-slate-400 hover:text-blue-500 transition p-0.5 cursor-pointer shrink-0"
                    title="Edit Profile"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-blue-600 dark:text-blue-400 font-bold truncate">
                {specLabel}
              </p>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center space-x-1.5 border shrink-0 shadow-2xs ${statusClasses}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClasses}`}></span>
            <span>{statusLabel}</span>
          </span>
        </div>

        {/* Live Working Activity Indicator */}
        {runningTask && (
          <div className="py-1.5 px-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-between gap-2">
            <span className="flex items-center space-x-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping shrink-0"></span>
              <span className="truncate">Working: {runningTask.title}</span>
            </span>
            <span className="font-mono text-xs shrink-0">{formatSeconds(getTaskActiveSeconds(runningTask))}</span>
          </div>
        )}

        {/* Designer Metrics */}
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`py-1 px-2.5 rounded-lg border flex items-center justify-between ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}
          >
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending</span>
            <span className="text-sm font-extrabold text-amber-500">{activeTasksCount}</span>
          </div>
          <div
            className={`py-1 px-2.5 rounded-lg border flex items-center justify-between ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}
          >
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Completed</span>
            <span className="text-sm font-extrabold text-emerald-500">{completedCount}</span>
          </div>
        </div>

        {/* Designer Active Working Time Bar */}
        {(() => {
          const designerAssociatedTasks = getUserAssociatedTasks(filteredTasks, designer.id);
          const targetDay = selectedDate || todayStr;
          const designerDaySecs = getPersonDeduplicatedActiveSeconds(designerAssociatedTasks, {
            startDate: targetDay,
            endDate: targetDay,
            userId: designer.id
          });
          return (
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenTimeTrackerReport) {
                  onOpenTimeTrackerReport(String(designer.id));
                }
              }}
              className={`py-1.5 px-2.5 rounded-lg border flex items-center justify-between text-[11px] cursor-pointer transition shadow-2xs ${
                isLight
                  ? 'bg-amber-50/70 hover:bg-amber-100/80 border-amber-200/90 text-amber-900'
                  : 'bg-amber-950/20 hover:bg-amber-950/40 border-amber-800/40 text-amber-300'
              }`}
              title={`Click to view Design Time Tracker report for ${designer.name}`}
            >
              <div className="flex items-center space-x-1.5 font-bold">
                <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                <span>{dateFilterMode === 'all' ? 'Total Logged:' : targetDay === todayStr ? "Today's Time:" : `Time (${targetDay}):`}</span>
              </div>
              <div className="font-mono font-extrabold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                <span>{formatDurationExact(designerDaySecs)}</span>
                <span className="text-[10px] text-slate-400 font-sans font-semibold">&rarr; View</span>
              </div>
            </div>
          );
        })()}

        {/* Designer Tasks List */}
        <div className="space-y-1.5 flex-1 pt-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-[#8b949e]">
            <span>Assigned Tasks ({designerTasks.length})</span>
            {onOpenTaskModal && (
              <button
                onClick={() => onOpenTaskModal(designer.id)}
                className="text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Assign</span>
              </button>
            )}
          </div>

          {designerTasks.length === 0 ? (
            <div
              className={`text-center py-3.5 rounded-lg border border-dashed text-[11px] ${
                isLight ? 'border-slate-200 text-slate-400' : 'border-[#30363d] text-slate-500'
              }`}
            >
              No tasks assigned or carried over for{' '}
              {dateFilterMode === 'all'
                ? 'All Time'
                : dateFilterMode === 'range'
                ? `${dateRangeStart} to ${dateRangeEnd}`
                : selectedDate || 'selected date'}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {designerTasks.map((t) => {
                const carriedOver = isTaskCarriedOver(t, selectedDate || todayStr);
                return (
                  <div
                    key={t.id}
                    onClick={() => onSelectTask && onSelectTask(t)}
                    className={`p-2 rounded-lg border text-xs space-y-1 transition cursor-pointer hover:border-amber-500/50 hover:shadow-xs ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 hover:bg-amber-50/20'
                        : 'bg-[#21262d] border-[#30363d] hover:bg-[#272d37]'
                    }`}
                    title="Click to view full task details"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center space-x-1.5">
                          <span
                            className={`font-bold block truncate hover:text-amber-600 dark:hover:text-amber-400 ${
                              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                            }`}
                          >
                            {t.title}
                          </span>
                          {carriedOver && (
                            <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                              Carried Over
                            </span>
                          )}
                        </div>
                        {getDeadlineBadge(t) && <div>{getDeadlineBadge(t)}</div>}
                      </div>
                      <div className="flex items-center space-x-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {getPriorityBadge(t.priority)}
                        {onOpenTaskModal && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTaskModal(t.user_id, t);
                            }}
                            className="text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition p-0.5 rounded cursor-pointer"
                            title="Edit task specifications, priority, deadline, or assigned designer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        )}
                        {onDeleteTask && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteTask(t.id);
                            }}
                            className="text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition p-0.5 rounded cursor-pointer"
                            title="Delete task"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/60 dark:border-[#30363d]/60 text-[10px]">
                      <span className="font-mono text-blue-500 font-bold flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-blue-500 shrink-0" /> {formatSeconds(getTaskActiveSeconds(t))}
                      </span>
                      <span
                        className={`font-bold capitalize ${
                          t.status === 'completed'
                            ? 'text-emerald-500'
                            : t.status === 'incomplete'
                            ? 'text-rose-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-slide">
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-slate-100/50 dark:bg-[#161b22]/50 p-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-[#30363d]">
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              placeholder="Search designers or tasks..."
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              className={`w-full pl-8 pr-3 py-1 text-xs rounded-lg border focus:outline-none transition ${
                isLight
                  ? 'bg-white border-slate-200 focus:border-blue-500 text-slate-900'
                  : 'bg-[#0d1117] border-[#30363d] focus:border-blue-500 text-slate-100'
              }`}
            />
          </div>
          {rosterSearch && (
            <button
              onClick={() => setRosterSearch('')}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium cursor-pointer"
            >
              Clear
            </button>
          )}
          {renderDateFilter()}
        </div>

        <div className="flex items-center space-x-3 text-xs font-semibold text-slate-500">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span>Working</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
            <span>Idle</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
            <span>On Leave / Inactive</span>
          </span>
        </div>
      </div>

      {/* SECTION 1: Signage Designers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-[#30363d]">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-500 text-white uppercase tracking-wider flex items-center gap-1.5">
              <Palette className="w-3 h-3" /> Signage Designers
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              ({signageDesigners.length} Designers)
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {signageDesigners.map(renderRosterCard)}
        </div>
      </div>

      {/* SECTION 2: Interior & Exterior Designers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-[#30363d]">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-500 text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
              <Ruler className="w-3 h-3" /> Interior & Exterior Designers
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              ({interiorDesigners.length} Designers)
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {interiorDesigners.map(renderRosterCard)}
        </div>
      </div>
    </div>
  );
}

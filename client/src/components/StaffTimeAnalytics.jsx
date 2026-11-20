import React, { useState, useEffect } from 'react';
import { 
  Trophy, Medal, Award, Crown, TrendingUp, BarChart3, Clock, Calendar, 
  Users, CheckCircle2, AlertTriangle, Download, Search, Play, Flame, Sparkles, Filter, ChevronDown, ChevronUp, Layers, Compass, Palette, Briefcase, FileSpreadsheet, ListChecks, XCircle, Edit3
} from 'lucide-react';
import TaskDetailsModal from './TaskDetailsModal';
import {
  formatIndianTime,
  formatIndianReportDate,
  formatDurationBrief,
  formatDurationExact,
  getTaskDetailedSessions,
  getPersonDeduplicatedActiveSeconds,
  getIndianDateString,
  getUserAssociatedTasks,
  getTaskActiveSecondsForUser,
  isBreakActivity,
  isBreakTask
} from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';

export default function StaffTimeAnalytics({ designers = [], tasks = [], theme, onOpenTimeTrackerModal, currentUser = null, onDeleteTask }) {
  const isLight = theme === 'light';

  // Strict check: Duration editing and session management is authorized exclusively for M S Arjun
  const isArjun = Boolean(
    currentUser && (
      currentUser.name === 'M S Arjun' ||
      currentUser.email === 'arjunmstdpa@gmail.com' ||
      currentUser.role === 'developer' ||
      Number(currentUser.id) === 18
    )
  );

  const [selectedTaskForDetails, setSelectedTaskForDetails] = useState(null);
  const getLocalDateString = (d = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const todayStr = getLocalDateString();

  // Filters State
  const [period, setPeriod] = useState('all'); // 'today', 'week', 'month', 'all', 'custom'
  const [customStartDate, setCustomStartDate] = useState(todayStr);
  const [customEndDate, setCustomEndDate] = useState(todayStr);
  const [isCustomPopoverOpen, setIsCustomPopoverOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all', 'signage', 'interior'
  const [selectedDesignerId, setSelectedDesignerId] = useState('all'); // Single Designer Filter
  const [expandedSubTab, setExpandedSubTab] = useState({}); // map of userId -> 'ledger' | 'tasks'
  const [searchQuery, setSearchQuery] = useState('');
  const [viewStyle, setViewStyle] = useState('cards'); // 'cards', 'table'
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [, setTick] = useState(0);

  // Live Stopwatch Ticker (1-sec)
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // UTC Date Parser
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

  // Helper to categorize designers into two primary sections: Signage vs Interior & Exterior
  const getDesignerCategory = (user) => {
    if (!user) return 'signage';
    const spec = (user.specialization || '').toLowerCase();
    const dept = (user.department || '').toLowerCase();
    if (spec.includes('interior') || spec.includes('exterior') || spec.includes('3d') || spec.includes('architect') ||
        dept.includes('interior') || dept.includes('exterior')) {
      return 'interior';
    }
    return 'signage';
  };

  const getCategoryLabel = (user) => {
    if (!user) return 'Signage Designer';
    const cat = getDesignerCategory(user);
    const isSenior = (user.specialization || '').toLowerCase().includes('senior');
    if (cat === 'signage') {
      return isSenior ? 'Senior Signage Designer' : 'Signage Designer';
    }
    return isSenior ? 'Senior Interior & Exterior Designer' : 'Interior & Exterior Designer';
  };

  // Calculate task live active seconds
  const getTaskActiveSeconds = (task) => {
    let total = task.total_active_seconds || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      const startD = parseUtcDate(task.updated_at);
      if (startD && !isNaN(startD.getTime())) {
        const delta = Math.floor((Date.now() - startD.getTime()) / 1000);
        if (delta > 0) total += delta;
      }
    }
    return total;
  };

  // Calculate task active seconds scoped to a specific local date (YYYY-MM-DD)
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

  // Time Formatter (HH:MM:SS)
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

  const formatDecimalHours = (sec) => {
    if (!sec || sec <= 0) return '0.0 hrs';
    const hrs = (sec / 3600).toFixed(1);
    return `${hrs} hrs`;
  };

  // Helper to format custom date range button text cleanly
  const formatRangeLabel = (start, end) => {
    if (!start || !end) return 'Custom Range';
    try {
      const s = new Date(start + 'T00:00:00');
      const e = new Date(end + 'T00:00:00');
      if (isNaN(s.getTime()) || isNaN(e.getTime())) return 'Custom Range';
      const sStr = s.toLocaleDateString([], { day: '2-digit', month: 'short' });
      const eStr = e.toLocaleDateString([], { day: '2-digit', month: 'short' });
      if (start === end) return `Custom (${sStr})`;
      return `${sStr} – ${eStr}`;
    } catch (e) {
      return 'Custom Range';
    }
  };

  // Date Range Helper for Period Filter
  const getWeekRange = () => {
    const d = new Date();
    const day = d.getDay();
    const diffToMon = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diffToMon));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      start: getLocalDateString(monday),
      end: getLocalDateString(sunday)
    };
  };

  const currentMonthPrefix = todayStr.substring(0, 7);
  const weekRange = getWeekRange();
  const monthRange = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    return {
      start: getLocalDateString(firstDay),
      end: getLocalDateString(lastDay)
    };
  })();

  // Helper to determine if a specific calendar date (YYYY-MM-DD) falls inside the active filter period
  const isDateInPeriod = (dateStr) => {
    if (!dateStr) return false;
    if (period === 'today') return dateStr === todayStr;
    if (period === 'week') return dateStr >= weekRange.start && dateStr <= weekRange.end;
    if (period === 'month') return dateStr >= monthRange.start && dateStr <= monthRange.end;
    if (period === 'custom') return dateStr >= customStartDate && dateStr <= customEndDate;
    return true; // 'all'
  };

  // Helper to determine if a specific session timestamp falls inside the active filter period
  const isSessionInPeriod = (session) => {
    if (period === 'all') return true;
    if (!session || !session.startTime) return false;
    const d = getIndianDateString(session.startTime);
    return isDateInPeriod(d);
  };

  // Calculate task active seconds scoped strictly to the active period
  const getTaskActiveSecondsForPeriod = (task) => {
    if (!task) return 0;
    if (period === 'all') return getTaskActiveSeconds(task);

    const logs = Array.isArray(task.time_logs)
      ? task.time_logs
      : (typeof task.time_logs === 'string' ? (() => { try { return JSON.parse(task.time_logs); } catch (e) { return []; } })() : []);

    if (logs.length > 0) {
      let total = 0;
      logs.forEach(log => {
        if (!log.start_time) return;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return;
        const dStr = getIndianDateString(logD);
        if (isDateInPeriod(dStr)) {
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
    if (taskD && isDateInPeriod(taskD)) {
      return getTaskActiveSeconds(task);
    }
    return 0;
  };

  // Filter tasks based on selected date period (Excluding non-task meal/tea breaks)
  const periodFilteredTasks = tasks.filter((t) => {
    if (!t || isBreakTask(t)) return false;
    if (period === 'today') {
      const hasLogsToday = (t.time_logs || []).some(log => {
        if (!log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === todayStr;
      });
      const isCarriedOver = Boolean(t.task_date && t.task_date < todayStr && t.status !== 'completed');
      return t.task_date === todayStr || hasLogsToday || isCarriedOver;
    }
    if (period === 'week') {
      const hasLogsInWeek = (t.time_logs || []).some(log => {
        if (!log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return false;
        const d = getLocalDateString(logD);
        return d >= weekRange.start && d <= weekRange.end;
      });
      return (t.task_date >= weekRange.start && t.task_date <= weekRange.end) || hasLogsInWeek;
    }
    if (period === 'month') {
      const hasLogsInMonth = (t.time_logs || []).some(log => {
        if (!log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return false;
        const d = getLocalDateString(logD);
        return d.startsWith(currentMonthPrefix);
      });
      return t.task_date.startsWith(currentMonthPrefix) || hasLogsInMonth;
    }
    if (period === 'custom') {
      const hasLogsInCustom = (t.time_logs || []).some(log => {
        if (!log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime())) return false;
        const d = getLocalDateString(logD);
        return d >= customStartDate && d <= customEndDate;
      });
      return (t.task_date >= customStartDate && t.task_date <= customEndDate) || hasLogsInCustom;
    }
    return true; // 'all'
  });

  // Calculate per-employee stats
  const allStaffStats = designers
    .filter((user) => user.role === 'designer' || user.role === 'manager')
    .map((user) => {
      const category = getDesignerCategory(user);
      const categoryLabel = getCategoryLabel(user);
      const userTasks = getUserAssociatedTasks(periodFilteredTasks, user.id);
      let totalSeconds = 0;
      if (period === 'today') {
        totalSeconds = getPersonDeduplicatedActiveSeconds(userTasks, { startDate: todayStr, endDate: todayStr, userId: user.id });
      } else if (period === 'week') {
        totalSeconds = getPersonDeduplicatedActiveSeconds(userTasks, { startDate: weekRange.start, endDate: weekRange.end, userId: user.id });
      } else if (period === 'month') {
        totalSeconds = getPersonDeduplicatedActiveSeconds(userTasks, { startDate: monthRange.start, endDate: monthRange.end, userId: user.id });
      } else if (period === 'custom') {
        totalSeconds = getPersonDeduplicatedActiveSeconds(userTasks, { startDate: customStartDate, endDate: customEndDate, userId: user.id });
      } else {
        totalSeconds = getPersonDeduplicatedActiveSeconds(userTasks, { userId: user.id });
      }
      const assignedTasks = userTasks.filter((t) => Number(t.user_id) === Number(user.id));
      const completedCount = assignedTasks.filter((t) => t.status === 'completed').length;
      const pendingCount = assignedTasks.filter((t) => t.status === 'pending').length;
      const incompleteCount = assignedTasks.filter((t) => t.status === 'incomplete').length;
      const runningTask = userTasks.find((t) => Number(t.user_id) === Number(user.id) && t.timer_status === 'running');
      const completionRate = assignedTasks.length > 0 ? Math.round((completedCount / assignedTasks.length) * 100) : 0;
      const avgSecPerTask = userTasks.length > 0 ? Math.round(totalSeconds / userTasks.length) : 0;

      return {
        user,
        category,
        categoryLabel,
        userTasks,
        totalSeconds,
        completedCount,
        pendingCount,
        incompleteCount,
        totalTasksCount: userTasks.length,
        completionRate,
        avgSecPerTask,
        runningTask
      };
    });

  // Search & Designer Filtered
  const filteredStaffStats = allStaffStats.filter((stat) => {
    if (selectedDesignerId !== 'all' && String(stat.user.id) !== String(selectedDesignerId)) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = stat.user.name.toLowerCase().includes(q);
      const matchLabel = stat.categoryLabel.toLowerCase().includes(q);
      if (!matchName && !matchLabel) return false;
    }
    return true;
  });

  // Categorize into two distinct sections: Signage vs Interior & Exterior
  const signageStaffStats = filteredStaffStats
    .filter((stat) => stat.category === 'signage')
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  const interiorStaffStats = filteredStaffStats
    .filter((stat) => stat.category === 'interior')
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  // Summaries per section
  const signageTotalSeconds = signageStaffStats.reduce((acc, s) => acc + s.totalSeconds, 0);
  const interiorTotalSeconds = interiorStaffStats.reduce((acc, s) => acc + s.totalSeconds, 0);
  const overallTotalSeconds = signageTotalSeconds + interiorTotalSeconds;

  const topSignageWorker = signageStaffStats.length > 0 && signageStaffStats[0].totalSeconds > 0 ? signageStaffStats[0] : null;
  const topInteriorWorker = interiorStaffStats.length > 0 && interiorStaffStats[0].totalSeconds > 0 ? interiorStaffStats[0] : null;

  // Excel Export Function
  const exportExcelReport = () => {
    const headers = ['Rank', 'Category', 'Employee Name', 'Specialization', 'Total Active Hours', 'Total Seconds', 'Completed Tasks', 'Pending Tasks', 'Total Tasks', 'Completion Rate %'];
    
    const generateRows = (statsList, catName) => {
      return statsList.map((s, idx) => {
        const hours = Number((s.totalSeconds / 3600).toFixed(2));
        return [
          idx + 1,
          catName,
          s.user.name,
          s.categoryLabel,
          hours,
          s.totalSeconds,
          s.completedCount,
          s.pendingCount,
          s.totalTasksCount,
          `${s.completionRate}%`
        ];
      });
    };

    const signageRows = generateRows(signageStaffStats, 'Signage Designers');
    const interiorRows = generateRows(interiorStaffStats, 'Interior & Exterior Designers');

    const aoaData = [headers, ...signageRows, ...interiorRows];
    exportAoaToExcel(`Staff_Working_Hours_${period}_Categorized_${todayStr}.xlsx`, 'Staff Hours', aoaData);
  };

  // Backward compatible alias
  const exportCsvReport = exportExcelReport;

  // Single Designer Timesheet Excel Export (.xlsx)
  const exportDesignerTimesheetExcel = (stat) => {
    if (!stat || !stat.user) return;
    const headers = ['# ID', 'Date (IST)', 'Designer', 'Task / Client Name', 'Department', 'Activity / Work Type', 'Start Time (IST)', 'End Time (IST)', 'Duration', 'Duration Seconds', 'Status'];
    const allSessions = stat.userTasks.flatMap(t => {
      const taskSessions = getTaskDetailedSessions(t);
      if (taskSessions.length > 0) return taskSessions;
      const active = getTaskActiveSeconds(t);
      if (active > 0 || t.first_started_at) {
        return [{
          sessionNumber: 1,
          taskId: t.id,
          taskTitle: t.title,
          startTime: t.first_started_at || t.task_date,
          endTime: t.completed_at || (t.timer_status === 'running' ? null : 'Paused'),
          durationSeconds: active,
          isLive: t.timer_status === 'running',
          activityType: t.title.toLowerCase().includes('site visit') ? 'Site Visit' : t.title.toLowerCase().includes('workshop') ? 'Workshop' : t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing'
        }];
      }
      return [];
    });

    const sessions = allSessions
      .filter(isSessionInPeriod)
      .sort((a, b) => {
        if (a.startTime && b.startTime) return new Date(a.startTime) - new Date(b.startTime);
        return 0;
      });

    const rows = sessions.map((s, idx) => {
      const dateStr = s.startTime ? formatIndianReportDate(s.startTime) : 'N/A';
      const deptStr = stat.category === 'interior' ? 'Interior' : 'Signage';
      const startStr = s.startTime ? formatIndianTime(s.startTime) : 'N/A';
      const endStr = s.isLive ? 'Live Working' : (s.endTime ? (s.endTime === 'Paused' ? 'Paused' : formatIndianTime(s.endTime)) : 'Paused');
      const durStr = formatDurationExact(s.durationSeconds);
      const statusStr = s.isLive ? 'Live Working' : (s.endTime && s.endTime !== 'Paused' ? 'Completed' : 'Paused');
      return [
        idx + 1,
        dateStr,
        stat.user.name,
        s.taskTitle || '',
        deptStr,
        s.activityType || 'Design Work',
        startStr,
        endStr,
        durStr,
        s.durationSeconds || 0,
        statusStr
      ];
    });

    exportAoaToExcel(`Timesheet_Ledger_${stat.user.name.replace(/\s+/g, '_')}_${period}_${todayStr}.xlsx`, 'Timesheet Ledger', [headers, ...rows]);
  };

  // Backward compatible alias
  const exportDesignerTimesheetCsv = exportDesignerTimesheetExcel;

  // Render Employee Section Component
  const renderEmployeeSection = (sectionTitle, sectionSubtitle, icon, statsList, sectionTotalSeconds, topWorker, badgeColorClass) => {
    return (
      <div class={`rounded-[26px] border p-6 space-y-6 ios-glass transition-all ${
        isLight ? 'border-slate-200/90 shadow-sm' : 'border-[#30363d]/90 shadow-md'
      }`}>
        
        {/* Section Header Banner */}
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4 border-slate-200 dark:border-[#30363d]">
          <div class="flex items-center space-x-3.5">
            <div class={`h-12 w-12 rounded-2xl flex items-center justify-center font-extrabold text-lg shadow-sm border ${badgeColorClass}`}>
              {icon}
            </div>
            <div>
              <div class="flex items-center space-x-2">
                <h3 class={`font-extrabold text-lg ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  {sectionTitle}
                </h3>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  {statsList.length} Designers
                </span>
              </div>
              <p class="text-xs font-medium text-slate-500 dark:text-[#8b949e] mt-0.5">
                {sectionSubtitle}
              </p>
            </div>
          </div>

          <div class="flex items-center space-x-3 self-start sm:self-auto">
            <div class={`px-4 py-2 rounded-xl border text-right font-mono ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <span class="text-[10px] uppercase font-bold text-slate-400 block">Section Total Hours</span>
              <span class="text-sm font-extrabold text-amber-600 dark:text-amber-400 flex items-center justify-end gap-1.5"><Clock class="w-3.5 h-3.5 text-amber-500" /> {formatSeconds(sectionTotalSeconds)}</span>
            </div>
          </div>
        </div>

        {/* Section Roster Cards */}
        {statsList.length === 0 ? (
          <div class={`p-8 text-center rounded-xl border border-dashed text-xs text-slate-400 ${
            isLight ? 'border-slate-200' : 'border-[#30363d]'
          }`}>
            No designers in this category for the selected filter.
          </div>
        ) : (
          <div class="space-y-3">
            {statsList.map((stat, idx) => {
              const rankNum = idx + 1;
              const isExpanded = expandedUserId === stat.user.id;
              const maxSecInSec = topWorker?.totalSeconds > 0 ? topWorker.totalSeconds : 1;
              const relPct = Math.min(100, Math.round((stat.totalSeconds / maxSecInSec) * 100));

              return (
                <div
                  key={stat.user.id}
                  class={`p-5 rounded-[24px] border transition-colors duration-200 flex flex-col space-y-4 ${
                    isLight 
                      ? 'bg-slate-50/70 border-slate-200 shadow-sm hover:border-amber-400/80 hover:shadow-md' 
                      : 'bg-[#21262d]/70 border-[#30363d] shadow-md hover:border-amber-500/50 hover:shadow-lg'
                  } ${stat.runningTask ? 'ring-2 ring-emerald-500/40 glow-emerald' : ''} ${
                    isExpanded ? (isLight ? 'bg-white border-amber-300 ring-1 ring-amber-400/30 shadow-md' : 'bg-[#21262d] border-amber-500/40 ring-1 ring-amber-500/30 shadow-lg') : ''
                  }`}
                >
                  <div 
                    onClick={() => setExpandedUserId(isExpanded ? null : stat.user.id)}
                    class="grid grid-cols-1 md:grid-cols-[1fr_minmax(280px,440px)_1fr] items-center gap-4 cursor-pointer select-none group"
                    title={isExpanded ? 'Click to collapse task breakdown' : 'Click to expand task breakdown'}
                  >
                    
                    {/* Left: Rank Badge + Avatar + Name */}
                    <div class="flex items-center space-x-3 sm:space-x-4 min-w-0">
                      <div class={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-xs border transition ${
                        rankNum === 1
                          ? 'bg-amber-500 text-amber-950 border-amber-400 shadow-sm'
                          : rankNum === 2
                          ? 'bg-slate-300 text-slate-900 border-slate-400'
                          : rankNum === 3
                          ? 'bg-amber-800 text-amber-100 border-amber-700'
                          : isLight ? 'bg-white text-slate-600 border-slate-200' : 'bg-[#161b22] text-slate-400 border-[#30363d]'
                      }`}>
                        #{rankNum}
                      </div>

                      <div class="h-11 w-11 shrink-0 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold text-base flex items-center justify-center border border-amber-500/20">
                        {stat.user.name.charAt(0)}
                      </div>

                      <div class="min-w-0">
                        <div class="flex items-center space-x-2">
                          <h4 class={`font-extrabold text-base truncate transition ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                            {stat.user.name}
                          </h4>
                          {stat.runningTask && (
                            <span class="px-2 py-0.5 shrink-0 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse flex items-center space-x-1">
                              <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
                              <span>Live Working</span>
                            </span>
                          )}
                        </div>
                        <p class="text-xs font-semibold text-slate-500 dark:text-[#8b949e] mt-0.5 truncate">
                          <span class="text-amber-600 dark:text-amber-400 font-bold">{stat.categoryLabel}</span>
                        </p>
                      </div>
                    </div>

                    {/* Middle: Work Duration Meter & Stats (Fixed perfectly in the middle) */}
                    <div class="w-full max-w-md mx-auto space-y-1.5">
                      <div class="flex items-center justify-between text-xs font-bold">
                        <span class="text-slate-500 dark:text-slate-400">Active Work Hours</span>
                        <span class="font-mono text-amber-600 dark:text-amber-400 font-extrabold text-base flex items-center gap-1.5">
                          <Clock class="w-4 h-4 text-amber-500" /> {formatSeconds(stat.totalSeconds)}
                        </span>
                      </div>

                      <div class={`w-full h-3 rounded-full overflow-hidden transition-colors ${
                        isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                      }`}>
                        <div
                          class="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${relPct}%` }}
                        ></div>
                      </div>

                      <div class="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                        <span>{formatDecimalHours(stat.totalSeconds)} total</span>
                        <span>{relPct}% of top category worker</span>
                      </div>
                    </div>

                    {/* Right: Metrics Pills & Expand Tasks Indicator */}
                    <div class="flex items-center justify-between md:justify-end space-x-3 shrink-0">
                      <div class="text-right space-y-0.5">
                        <div class="text-xs font-bold text-emerald-500 flex items-center justify-end gap-1">
                          <CheckCircle2 class="w-3.5 h-3.5 text-emerald-500" /> {stat.completedCount} / {stat.totalTasksCount} Done ({stat.completionRate}%)
                        </div>
                        <div class="text-[11px] text-slate-400 font-medium">
                          {stat.pendingCount} Pending Tasks
                        </div>
                      </div>

                      <div
                        class={`p-2.5 rounded-xl border transition-all duration-200 flex items-center justify-center shrink-0 ${
                          isExpanded
                            ? 'btn-premium-primary text-white border-amber-600 shadow-sm'
                            : isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500' 
                            : 'bg-[#161b22] hover:bg-[#30363d] border-[#30363d] text-slate-400'
                        }`}
                      >
                        {isExpanded ? <ChevronUp class="w-4.5 h-4.5 text-white transition-transform duration-200" /> : <ChevronDown class="w-4.5 h-4.5 transition-transform duration-200" />}
                      </div>
                    </div>

                  </div>

                  {/* Expandable Task Breakdown & Timesheet Ledger for Employee */}
                  {isExpanded && (() => {
                    const allRawSessions = stat.userTasks.flatMap(t => {
                      const taskSessions = getTaskDetailedSessions(t);
                      if (taskSessions.length > 0) {
                        return taskSessions.filter(s => Number(s.userId) === Number(stat.user.id));
                      }
                      const active = getTaskActiveSecondsForUser(t, stat.user.id);
                      if (active > 0 || (Number(t.user_id) === Number(stat.user.id) && t.first_started_at)) {
                        return [{
                          sessionNumber: 1,
                          id: t.id,
                          taskId: t.id,
                          userId: stat.user.id,
                          userName: stat.user.name,
                          taskTitle: t.title,
                          startTime: t.first_started_at || t.task_date,
                          endTime: t.completed_at || (t.timer_status === 'running' ? null : (t.timer_status === 'paused' ? 'Paused' : null)),
                          durationSeconds: active,
                          isLive: t.timer_status === 'running' && Number(t.user_id) === Number(stat.user.id),
                          activityType: t.title.toLowerCase().includes('site visit') ? 'Site Visit' : t.title.toLowerCase().includes('workshop') ? 'Workshop' : t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing',
                          notes: ''
                        }];
                      }
                      return [];
                    });

                    const userSessions = allRawSessions
                      .filter(isSessionInPeriod)
                      .sort((a, b) => {
                        if (a.startTime && b.startTime) return new Date(a.startTime) - new Date(b.startTime);
                        return 0;
                      });

                    // Filter tasks for the Task Cards subtab: only tasks with sessions, work, or schedule in this period
                    const displayedTasks = period === 'all'
                      ? stat.userTasks
                      : stat.userTasks.filter(t => {
                          const taskSessions = getTaskDetailedSessions(t);
                          if (taskSessions.some(isSessionInPeriod)) return true;
                          if (getTaskActiveSecondsForPeriod(t) > 0) return true;
                          return isDateInPeriod(t.task_date);
                        });

                    const currentSubTab = expandedSubTab[stat.user.id] || expandedSubTab[String(stat.user.id)] || 'ledger';
                    const totalSessionSecs = userSessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0);

                    return (
                      <div 
                        onClick={(e) => e.stopPropagation()}
                        class="pt-4 border-t border-slate-200 dark:border-[#30363d] space-y-3.5 animate-fade-in cursor-default select-text"
                      >
                        {/* Subtabs and Export Toolbar */}
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1 border-b border-slate-200/60 dark:border-[#30363d]/60">
                          <div class="flex items-center space-x-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setExpandedSubTab(prev => ({
                                  ...prev,
                                  [stat.user.id]: 'ledger',
                                  [String(stat.user.id)]: 'ledger'
                                }));
                              }}
                              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer select-none active:opacity-90 ${
                                currentSubTab === 'ledger'
                                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm ring-1 ring-amber-400'
                                  : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#161b22] hover:bg-[#30363d] text-slate-300'
                              }`}
                            >
                              <FileSpreadsheet class="w-3.5 h-3.5 pointer-events-none" />
                              <span class="pointer-events-none">Timesheet Ledger (IST)</span>
                              <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-black/10 dark:bg-white/20 font-mono font-bold pointer-events-none">
                                {userSessions.length}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setExpandedSubTab(prev => ({
                                  ...prev,
                                  [stat.user.id]: 'tasks',
                                  [String(stat.user.id)]: 'tasks'
                                }));
                              }}
                              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer select-none active:opacity-90 ${
                                currentSubTab === 'tasks'
                                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm ring-1 ring-amber-400'
                                  : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#161b22] hover:bg-[#30363d] text-slate-300'
                              }`}
                            >
                              <ListChecks class="w-3.5 h-3.5 pointer-events-none" />
                              <span class="pointer-events-none">Task Cards ({displayedTasks.length})</span>
                            </button>
                          </div>

                          <div class="flex items-center space-x-2">
                            <span class="text-[11px] font-mono font-bold text-slate-400 hidden md:inline">
                              Total: <strong class="text-amber-600 dark:text-amber-400">{formatDurationExact(totalSessionSecs)}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                exportDesignerTimesheetExcel(stat);
                              }}
                              class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 active:opacity-90 border cursor-pointer ${
                                isLight 
                                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700' 
                                  : 'bg-[#161b22] hover:bg-[#30363d] border-[#30363d] text-slate-200'
                              }`}
                              title="Export this designer's Timesheet Ledger as Excel (.xlsx)"
                            >
                              <FileSpreadsheet class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Export Excel</span>
                            </button>
                          </div>
                        </div>

                        {/* Content: Timesheet Ledger Table vs Task Cards */}
                        {currentSubTab === 'ledger' ? (
                          <div class={`rounded-xl border overflow-hidden ${
                            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                          }`}>
                            <div class="overflow-x-auto">
                              <table class="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr class={`border-b text-[10px] font-black uppercase tracking-wider ${
                                    isLight ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-400 border-[#30363d]'
                                  }`}>
                                    <th class="py-2.5 px-3 w-10 text-center">#</th>
                                    <th class="py-2.5 px-3">Date (IST)</th>
                                    <th class="py-2.5 px-3">Task / Client Name</th>
                                    <th class="py-2.5 px-3">Activity / Work Type</th>
                                    <th class="py-2.5 px-3">Start Time (IST)</th>
                                    <th class="py-2.5 px-3">End / Pause Time (IST)</th>
                                    <th class="py-2.5 px-3 font-mono">Duration</th>
                                    <th class="py-2.5 px-3 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody class={`divide-y font-medium ${isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'}`}>
                                  {userSessions.length === 0 ? (
                                    <tr>
                                      <td colSpan={8} class="py-6 text-center text-slate-400 italic">
                                        {period === 'today'
                                          ? 'No work sessions logged for today yet.'
                                          : period === 'week'
                                          ? 'No work sessions logged for this week.'
                                          : period === 'month'
                                          ? 'No work sessions logged for this month.'
                                          : 'No session intervals logged for this timeframe.'}
                                      </td>
                                    </tr>
                                  ) : (
                                    userSessions.map((s, sIdx) => {
                                      const isLive = s.isLive;
                                      const startTimeStr = s.startTime ? formatIndianTime(s.startTime) : 'N/A';
                                      const endTimeStr = isLive ? 'Live Working' : (s.endTime ? (s.endTime === 'Paused' ? 'Paused' : formatIndianTime(s.endTime)) : 'Paused');
                                      const dateStr = s.startTime ? formatIndianReportDate(s.startTime) : 'N/A';
                                      const durStr = formatDurationExact(s.durationSeconds || 0);

                                      return (
                                        <tr key={`${s.id || sIdx}-${sIdx}`} class={`transition ${
                                          sIdx % 2 === 1 ? (isLight ? 'bg-slate-50/50' : 'bg-[#21262d]/20') : ''
                                        }`}>
                                          <td class="py-2 px-3 text-center font-mono font-bold text-slate-400 text-[11px]">
                                            {sIdx + 1}
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-bold text-slate-600 dark:text-slate-300 text-xs">
                                            {dateStr}
                                          </td>
                                          <td class="py-2 px-3">
                                            <div class="font-extrabold text-xs line-clamp-1">
                                              {isBreakActivity(s.activityType, s.taskTitle) ? (
                                                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                                                  <span>🍽️</span>
                                                  <span>Lunch Break</span>
                                                </span>
                                              ) : (
                                                s.taskTitle
                                              )}
                                            </div>
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap">
                                            <span class={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                              isBreakActivity(s.activityType, s.taskTitle)
                                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-extrabold'
                                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                                            }`}>
                                              {isBreakActivity(s.activityType, s.taskTitle) ? '🍽️ Meal Break' : (s.activityType || 'Design Work')}
                                            </span>
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-mono font-bold text-xs text-amber-600 dark:text-amber-400">
                                            {startTimeStr}
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-mono font-bold text-xs">
                                            {isLive ? (
                                              <span class={`px-2 py-0.5 rounded text-[10px] font-black text-white animate-pulse ${
                                                isBreakActivity(s.activityType, s.taskTitle) ? 'bg-amber-500' : 'bg-emerald-500'
                                              }`}>
                                                {isBreakActivity(s.activityType, s.taskTitle) ? '● On Lunch Break' : '● Live Working'}
                                              </span>
                                            ) : (
                                              <span class={endTimeStr === 'Paused' ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}>
                                                {endTimeStr}
                                              </span>
                                            )}
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-mono font-black text-xs text-amber-600 dark:text-amber-400">
                                            {durStr}
                                          </td>
                                          <td class="py-2 px-3 text-center whitespace-nowrap">
                                            <span class={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                              isLive
                                                ? (isBreakActivity(s.activityType, s.taskTitle) ? 'bg-amber-500/20 text-amber-600 border-amber-500/40' : 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40')
                                                : isBreakActivity(s.activityType, s.taskTitle)
                                                ? 'bg-slate-100 dark:bg-[#21262d] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#30363d]'
                                                : s.endTime && s.endTime !== 'Paused'
                                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                                : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                            }`}>
                                              {isLive
                                                ? (isBreakActivity(s.activityType, s.taskTitle) ? 'On Break' : 'Live')
                                                : isBreakActivity(s.activityType, s.taskTitle)
                                                ? (s.endTime === 'Paused' ? 'Break Paused' : 'Break Concluded')
                                                : (s.endTime && s.endTime !== 'Paused' ? 'Delivered' : 'Paused')}
                                            </span>
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                                {userSessions.length > 0 && (
                                  <tfoot>
                                    <tr class={`border-t font-heading font-black text-xs uppercase ${
                                      isLight ? 'bg-slate-50 text-slate-800' : 'bg-[#21262d] text-[#e6edf3]'
                                    }`}>
                                      <td colSpan={6} class="py-2.5 px-3 text-right">
                                        Cumulative Time:
                                      </td>
                                      <td class="py-2.5 px-3 font-mono font-black text-xs text-amber-500 whitespace-nowrap">
                                        {formatDurationExact(totalSessionSecs)}
                                      </td>
                                      <td></td>
                                    </tr>
                                  </tfoot>
                                )}
                              </table>
                            </div>
                          </div>
                        ) : (
                          /* Task Cards View */
                          displayedTasks.length === 0 ? (
                            <div class="text-xs text-slate-400 italic py-2">
                              {period === 'today'
                                ? 'No tasks with activity logged for today.'
                                : period === 'week'
                                ? 'No tasks with activity logged for this week.'
                                : period === 'month'
                                ? 'No tasks with activity logged for this month.'
                                : 'No tasks logged for this timeframe.'}
                            </div>
                          ) : (
                            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                              {displayedTasks.map((t) => (
                                <div
                                  key={t.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTaskForDetails(t);
                                  }}
                                  class={`p-3 rounded-xl border text-xs space-y-2 transition cursor-pointer hover:border-amber-500 hover:shadow-md active:scale-[0.99] select-none ${
                                    isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500/40'
                                  }`}
                                  title="Click to view full task details & session logs"
                                >
                                  <div class="flex items-start justify-between gap-2 font-bold">
                                    <span class="truncate flex-1 font-heading font-extrabold text-xs" title={t.title}>{t.title}</span>
                                    <div class="flex items-center space-x-1.5 shrink-0">
                                      {isArjun && (
                                        <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500 text-amber-950 flex items-center space-x-0.5 shadow-2xs">
                                          <Edit3 class="w-2.5 h-2.5" />
                                          <span>Adjust</span>
                                        </span>
                                      )}
                                      <span class={`px-2 py-0.5 rounded text-[10px] uppercase font-extrabold ${
                                        t.status === 'completed'
                                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                      }`}>
                                        {t.status === 'completed' ? 'Delivered' : t.status}
                                      </span>
                                    </div>
                                  </div>
                                  <div class="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-1 border-t border-slate-100 dark:border-slate-800">
                                    <span class="flex items-center gap-1 font-sans"><Calendar class="w-3 h-3 text-slate-400" /> {t.task_date || 'N/A'}</span>
                                    <span class="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1"><Clock class="w-3 h-3 text-amber-500" /> {formatDurationExact(getTaskActiveSecondsForPeriod(t))}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )
                        )}
                      </div>
                    );
                  })()}

                </div>
              );
            })}
          </div>
        )}

      </div>
    );
  };

  return (
    <div class="space-y-6">
      
      {/* 1. Header & Summary Metric Cards Bar */}
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Total Team Logged Hours Card */}
        <div class={`p-5 sm:p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all ios-card-interactive ${
          isLight
            ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
            : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
        }`}>
          <div class={`absolute -top-16 -right-16 w-60 h-60 rounded-full blur-3xl pointer-events-none ${
            isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
          }`} />
          <div class="relative z-10 flex items-center justify-between">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              Total Active Work Time
            </span>
            <div class="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500 shadow-sm">
              <Clock class="w-5 h-5" />
            </div>
          </div>
          <div class="relative z-10 mt-3 flex items-baseline justify-between">
            <div class={`text-2xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(overallTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
              {formatDecimalHours(overallTotalSeconds)}
            </span>
          </div>
          <p class="relative z-10 text-[11px] text-slate-400 mt-2 font-medium">Cumulative hours logged across all designers</p>
        </div>

        {/* Signage Team Total Hours */}
        <div class={`p-5 sm:p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all ios-card-interactive ${
          isLight
            ? 'bg-gradient-to-br from-white via-orange-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
            : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
        }`}>
          <div class={`absolute -top-16 -right-16 w-60 h-60 rounded-full blur-3xl pointer-events-none ${
            isLight ? 'bg-orange-400/15' : 'bg-orange-500/15'
          }`} />
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Palette class="w-4 h-4" />
              <span>Signage Designers</span>
            </span>
            <div class="p-2.5 rounded-2xl bg-orange-500/10 text-orange-500 shadow-sm">
              <Sparkles class="w-5 h-5" />
            </div>
          </div>
          <div class="relative z-10 mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(signageTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-500/10 px-2.5 py-1 rounded-full border border-orange-500/20">
              {signageStaffStats.length} Staff
            </span>
          </div>
          <p class="relative z-10 text-[11px] text-slate-400 mt-2 font-medium">Top Worker: {topSignageWorker ? topSignageWorker.user.name : 'None'}</p>
        </div>

        {/* Interior & Exterior Team Total Hours */}
        <div class={`p-5 sm:p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all ios-card-interactive ${
          isLight
            ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
            : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
        }`}>
          <div class={`absolute -top-16 -right-16 w-60 h-60 rounded-full blur-3xl pointer-events-none ${
            isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
          }`} />
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Compass class="w-4 h-4" />
              <span>Interior & Exterior Designers</span>
            </span>
            <div class="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500 shadow-sm">
              <Crown class="w-5 h-5" />
            </div>
          </div>
          <div class="relative z-10 mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(interiorTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
              {interiorStaffStats.length} Staff
            </span>
          </div>
          <p class="relative z-10 text-[11px] text-slate-400 mt-2 font-medium">Top Worker: {topInteriorWorker ? topInteriorWorker.user.name : 'None'}</p>
        </div>

      </div>

      {/* 2. Control Toolbar (Tier 1: Scope Filters, Tier 2: Search & Actions) */}
      <div class={`relative z-30 p-3.5 rounded-2xl border flex flex-col gap-3 glass-panel ${
        isLight ? 'bg-white/80 border-slate-200/80 shadow-sm' : 'bg-[#161b22]/80 border-[#30363d]/80 shadow-md'
      }`}>
        
        {/* Tier 1: High-Level Scopes (Time Period & Category Section) */}
        <div class="flex flex-wrap items-center justify-between gap-3 w-full">
          {/* Time Period Filter Tabs & Custom Date Dropdown */}
          <div class="flex flex-wrap items-center gap-2 max-w-full">
            {/* Standard Period Preset Pills */}
            <div class="segmented-pill-track flex items-center gap-1 p-1 rounded-2xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPeriod('today');
                  setIsCustomPopoverOpen(false);
                }}
                class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 select-none ${
                  period === 'today'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <Calendar class="w-3.5 h-3.5 text-amber-500" />
                <span>Today</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPeriod('week');
                  setIsCustomPopoverOpen(false);
                }}
                class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 select-none ${
                  period === 'week'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <Clock class="w-3.5 h-3.5 text-amber-500" />
                <span>This Week</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPeriod('month');
                  setIsCustomPopoverOpen(false);
                }}
                class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 select-none ${
                  period === 'month'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <BarChart3 class="w-3.5 h-3.5 text-amber-500" />
                <span>This Month</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPeriod('all');
                  setIsCustomPopoverOpen(false);
                }}
                class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 select-none ${
                  period === 'all'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <Sparkles class="w-3.5 h-3.5 text-amber-500" />
                <span>All Time</span>
              </button>
            </div>

            {/* Standalone Custom Date Range Dropdown Button (OUTSIDE the segmented pill track) */}
            <div class="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPeriod('custom');
                  setIsCustomPopoverOpen(prev => !prev);
                }}
                class={`ios-btn-spring px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border shadow-xs ${
                  period === 'custom'
                    ? 'btn-premium-primary text-white border-amber-500 shadow-amber-500/25'
                    : isLight
                    ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border-slate-200'
                    : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                }`}
                title="Click to pick custom date range"
              >
                <Filter class={`w-3.5 h-3.5 ${period === 'custom' ? 'text-white' : 'text-amber-500'}`} />
                <span>{period === 'custom' ? formatRangeLabel(customStartDate, customEndDate) : 'Custom Range'}</span>
                <ChevronDown class={`w-3.5 h-3.5 transition-transform duration-200 ${isCustomPopoverOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Floating Custom Date Range Popover */}
              {isCustomPopoverOpen && (
                <>
                  <div 
                    class="fixed inset-0 z-40" 
                    onClick={() => setIsCustomPopoverOpen(false)} 
                  />
                  <div class={`absolute left-0 top-full mt-2 z-50 p-4 rounded-2xl border shadow-2xl w-[calc(100vw-32px)] max-w-xs sm:w-80 animate-modal-enter ${
                    isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/15' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/50'
                  }`}>
                    <div class="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-[#30363d]">
                      <div class="flex items-center space-x-2">
                        <Calendar class="w-4 h-4 text-amber-500" />
                        <span class="text-xs font-extrabold uppercase tracking-wider">Custom Date Range</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCustomPopoverOpen(false)}
                        class="text-slate-400 hover:text-slate-600 dark:hover:text-white text-sm font-bold leading-none p-1"
                      >
                        &times;
                      </button>
                    </div>

                    <div class="grid grid-cols-2 gap-3 py-3">
                      <div>
                        <label class="block text-[10px] font-extrabold uppercase text-slate-400 mb-1">From Date</label>
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomStartDate(val);
                            if (val && customEndDate && val > customEndDate) {
                              setCustomEndDate(val);
                            }
                            setPeriod('custom');
                          }}
                          class={`w-full px-2.5 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                            isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-slate-100'
                          }`}
                        />
                      </div>
                      <div>
                        <label class="block text-[10px] font-extrabold uppercase text-slate-400 mb-1">To Date</label>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomEndDate(val);
                            if (val && customStartDate && val < customStartDate) {
                              setCustomStartDate(val);
                            }
                            setPeriod('custom');
                          }}
                          class={`w-full px-2.5 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                            isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-slate-100'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Quick Presets */}
                    <div class="pt-2 border-t border-slate-200 dark:border-[#30363d] space-y-2">
                      <span class="text-[10px] font-extrabold uppercase text-slate-400 block">Quick Presets</span>
                      <div class="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomStartDate(todayStr);
                            setCustomEndDate(todayStr);
                            setPeriod('custom');
                            setIsCustomPopoverOpen(false);
                          }}
                          class={`ios-btn-spring px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                            isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                          }`}
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const y = new Date();
                            y.setDate(y.getDate() - 1);
                            const yStr = getLocalDateString(y);
                            setCustomStartDate(yStr);
                            setCustomEndDate(yStr);
                            setPeriod('custom');
                            setIsCustomPopoverOpen(false);
                          }}
                          class={`ios-btn-spring px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                            isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                          }`}
                        >
                          Yesterday
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const past7 = new Date();
                            past7.setDate(past7.getDate() - 6);
                            setCustomStartDate(getLocalDateString(past7));
                            setCustomEndDate(todayStr);
                            setPeriod('custom');
                            setIsCustomPopoverOpen(false);
                          }}
                          class={`ios-btn-spring px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                            isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                          }`}
                        >
                          Last 7 Days
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const past30 = new Date();
                            past30.setDate(past30.getDate() - 29);
                            setCustomStartDate(getLocalDateString(past30));
                            setCustomEndDate(todayStr);
                            setPeriod('custom');
                            setIsCustomPopoverOpen(false);
                          }}
                          class={`ios-btn-spring px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
                            isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                          }`}
                        >
                          Last 30 Days
                        </button>
                      </div>
                    </div>

                    <div class="pt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (customStartDate && customEndDate && customStartDate > customEndDate) {
                            setCustomEndDate(customStartDate);
                          }
                          setIsCustomPopoverOpen(false);
                        }}
                        class="w-full py-2 btn-premium-primary text-white rounded-xl text-xs font-extrabold shadow-sm transition active:scale-95 cursor-pointer ios-btn-spring"
                      >
                        Apply Range
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Category Section Filter Pills (Luxury Segmented Track) */}
          <div class="segmented-pill-track flex items-center gap-1 p-1 pr-3 rounded-2xl max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none ${
                categoryFilter === 'all'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              All Sections
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('signage')}
              class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none ${
                categoryFilter === 'signage'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              Signage
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('interior')}
              class={`ios-btn-spring px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none ${
                categoryFilter === 'interior'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              Interior & Exterior
            </button>
          </div>
        </div>

        {/* Subtle Horizontal Divider */}
        <div class={`h-px w-full ${isLight ? 'bg-slate-200/80' : 'bg-[#30363d]/80'}`} />

        {/* Tier 2: Search, Designer Dropdown & Actions */}
        <div class="flex flex-wrap items-center justify-between gap-3 w-full">
          {/* Left: Search & Single Designer Dropdown */}
          <div class="flex flex-wrap items-center gap-2.5">
            {/* Search Box */}
            <div class="relative w-44 sm:w-52">
              <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400" />
              <input
                type="text"
                placeholder="Search designer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                class={`w-full pl-9 pr-8 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none transition ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-amber-500' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  title="Clear search"
                >
                  <XCircle class="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Single Designer Selector Dropdown */}
            <div class="flex items-center space-x-1.5 shrink-0">
              <Users class={`w-3.5 h-3.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
              <select
                value={selectedDesignerId}
                onChange={(e) => setSelectedDesignerId(e.target.value)}
                class={`px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer max-w-[190px] sm:max-w-xs truncate ${
                  selectedDesignerId !== 'all'
                    ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200'
                    : isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
                title="Isolate leaderboard & timesheet for single designer"
              >
                <option value="all">👥 All Designers ({designers.length})</option>
                {designers.map(d => (
                  <option key={d.id} value={d.id}>👤 {d.name} ({d.specialization || d.department || 'Designer'})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Right: View Switcher & Action Buttons */}
          <div class="flex items-center flex-wrap gap-2.5 shrink-0">
            {/* View Style Switcher */}
            <div class={`flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={() => setViewStyle('cards')}
                class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer ${
                  viewStyle === 'cards'
                    ? 'btn-premium-primary text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
                title="Cards View"
              >
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewStyle('table')}
                class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer ${
                  viewStyle === 'table'
                    ? 'btn-premium-primary text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
                title="Audit Table View"
              >
                <span>Table</span>
              </button>
            </div>

            {/* Daily Report Tracker Modal Button */}
            {onOpenTimeTrackerModal && (
              <button
                type="button"
                onClick={onOpenTimeTrackerModal}
                class={`px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                    : 'bg-amber-950/40 hover:bg-amber-900/60 border-amber-800 text-amber-300'
                }`}
                title="Open Design Time Tracker Daily Report (Daily Report, Timesheets & Matrix Table)"
              >
                <Clock class="w-3.5 h-3.5 text-amber-500" />
                <span>Daily Report</span>
              </button>
            )}

            {/* Export Excel Button */}
            <button
              type="button"
              onClick={exportExcelReport}
              class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
              title="Export Categorized Excel (.xlsx) Report"
            >
              <FileSpreadsheet class="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

      </div>

      {/* 3. Categorized Sections (Cards View) */}
      {viewStyle === 'cards' && (
        <div class="space-y-8">
          
          {/* SECTION 1: Signage Designers */}
          {(categoryFilter === 'all' || categoryFilter === 'signage') && renderEmployeeSection(
            'Signage Designers',
            'Graphic Design & Signage Task Operations',
            <Palette class="w-6 h-6 text-orange-500" />,
            signageStaffStats,
            signageTotalSeconds,
            topSignageWorker,
            isLight ? 'bg-orange-50 border-orange-200 text-orange-600' : 'bg-[#21262d] border-[#30363d] text-orange-400'
          )}

          {/* SECTION 2: Interior & Exterior Designers */}
          {(categoryFilter === 'all' || categoryFilter === 'interior') && renderEmployeeSection(
            'Interior & Exterior Designers',
            '3D Architectural, Interior & Exterior Task Operations',
            <Compass class="w-6 h-6 text-amber-500" />,
            interiorStaffStats,
            interiorTotalSeconds,
            topInteriorWorker,
            isLight ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-[#21262d] border-[#30363d] text-amber-400'
          )}

        </div>
      )}

      {/* 4. Complete Employee Working Hours Categorized Table View */}
      {viewStyle === 'table' && (
        <div class="space-y-6">
          
          {/* Signage Designers Table */}
          {(categoryFilter === 'all' || categoryFilter === 'signage') && (
            <div class={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="p-5 border-b flex items-center justify-between border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <Palette class="w-5 h-5 text-blue-500" />
                  <div>
                    <h3 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                      Signage Designers Working Hours Audit ({period.toUpperCase()})
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5 font-medium">
                      Exact active hours and completed tasks logged by Signage & Graphic Designers.
                    </p>
                  </div>
                </div>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class={`border-b font-extrabold uppercase tracking-wider text-[11px] ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#21262d] border-[#30363d] text-[#c9d1d9]'
                    }`}>
                      <th class="p-4">Rank</th>
                      <th class="p-4">Designer Name</th>
                      <th class="p-4">Category</th>
                      <th class="p-4"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-blue-500 inline" /> Active Work Duration</span></th>
                      <th class="p-4">Decimal Hours</th>
                      <th class="p-4 text-center">Completed Tasks</th>
                      <th class="p-4 text-center">Pending Tasks</th>
                      <th class="p-4 text-center">Completion Rate</th>
                      <th class="p-4 text-right">Avg Time / Task</th>
                    </tr>
                  </thead>
                  <tbody class={`divide-y font-medium ${
                    isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'
                  }`}>
                    {signageStaffStats.length === 0 ? (
                      <tr>
                        <td colSpan={9} class="p-8 text-center text-slate-400 font-semibold">
                          No Signage Designers found.
                        </td>
                      </tr>
                    ) : (
                      signageStaffStats.map((stat, idx) => (
                        <tr key={stat.user.id} class={`transition ${isLight ? 'hover:bg-slate-50/80' : 'hover:bg-[#21262d]/50'}`}>
                          <td class="p-4 font-mono font-extrabold">
                            <span class={`px-2 py-0.5 rounded-full text-xs ${idx === 0 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' : idx === 1 ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/30' : idx === 2 ? 'bg-amber-700/15 text-amber-700 dark:text-amber-500 border border-amber-700/30' : 'text-slate-400'}`}>#{idx + 1}</span>
                          </td>
                          <td class="p-4">
                            <div class="font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                              <span>{stat.user.name}</span>
                              {stat.runningTask && <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
                            </div>
                          </td>
                          <td class="p-4 font-bold text-blue-500">{stat.categoryLabel}</td>
                          <td class="p-4 font-mono font-extrabold text-blue-600 dark:text-blue-400 text-sm"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-blue-500 inline" /> {formatSeconds(stat.totalSeconds)}</span></td>
                          <td class="p-4 font-mono font-bold text-slate-500">{formatDecimalHours(stat.totalSeconds)}</td>
                          <td class="p-4 text-center font-bold text-emerald-500">{stat.completedCount}</td>
                          <td class="p-4 text-center font-bold text-amber-500">{stat.pendingCount}</td>
                          <td class="p-4 text-center font-extrabold"><span class="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-xs">{stat.completionRate}%</span></td>
                          <td class="p-4 text-right font-mono text-slate-400">{formatSeconds(stat.avgSecPerTask)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Interior & Exterior Designers Table */}
          {(categoryFilter === 'all' || categoryFilter === 'interior') && (
            <div class={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="p-5 border-b flex items-center justify-between border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <Compass class="w-5 h-5 text-amber-500" />
                  <div>
                    <h3 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                      Interior & Exterior Designers Working Hours Audit ({period.toUpperCase()})
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5 font-medium">
                      Exact active hours and completed tasks logged by Interior & Exterior Designers.
                    </p>
                  </div>
                </div>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class={`border-b font-extrabold uppercase tracking-wider text-[11px] ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#21262d] border-[#30363d] text-[#c9d1d9]'
                    }`}>
                      <th class="p-4">Rank</th>
                      <th class="p-4">Designer Name</th>
                      <th class="p-4">Category</th>
                      <th class="p-4"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-blue-500 inline" /> Active Work Duration</span></th>
                      <th class="p-4">Decimal Hours</th>
                      <th class="p-4 text-center">Completed Tasks</th>
                      <th class="p-4 text-center">Pending Tasks</th>
                      <th class="p-4 text-center">Completion Rate</th>
                      <th class="p-4 text-right">Avg Time / Task</th>
                    </tr>
                  </thead>
                  <tbody class={`divide-y font-medium ${
                    isLight ? 'divide-slate-200 text-slate-800' : 'divide-[#30363d] text-[#e6edf3]'
                  }`}>
                    {interiorStaffStats.length === 0 ? (
                      <tr>
                        <td colSpan={9} class="p-8 text-center text-slate-400 font-semibold">
                          No Interior & Exterior Designers found.
                        </td>
                      </tr>
                    ) : (
                      interiorStaffStats.map((stat, idx) => (
                        <tr key={stat.user.id} class={`transition ${isLight ? 'hover:bg-slate-50/80' : 'hover:bg-[#21262d]/50'}`}>
                          <td class="p-4 font-mono font-extrabold">
                            <span class={`px-2 py-0.5 rounded-full text-xs ${idx === 0 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' : idx === 1 ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/30' : idx === 2 ? 'bg-amber-700/15 text-amber-700 dark:text-amber-500 border border-amber-700/30' : 'text-slate-400'}`}>#{idx + 1}</span>
                          </td>
                          <td class="p-4">
                            <div class="font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                              <span>{stat.user.name}</span>
                              {stat.runningTask && <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
                            </div>
                          </td>
                          <td class="p-4 font-bold text-amber-500">{stat.categoryLabel}</td>
                          <td class="p-4 font-mono font-extrabold text-blue-600 dark:text-blue-400 text-sm"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-blue-500 inline" /> {formatSeconds(stat.totalSeconds)}</span></td>
                          <td class="p-4 font-mono font-bold text-slate-500">{formatDecimalHours(stat.totalSeconds)}</td>
                          <td class="p-4 text-center font-bold text-emerald-500">{stat.completedCount}</td>
                          <td class="p-4 text-center font-bold text-amber-500">{stat.pendingCount}</td>
                          <td class="p-4 text-center font-extrabold"><span class="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-xs">{stat.completionRate}%</span></td>
                          <td class="p-4 text-right font-mono text-slate-400">{formatSeconds(stat.avgSecPerTask)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Task Details & Duration Adjustment Modal (M S Arjun Exclusive) */}
      {selectedTaskForDetails && (
        <TaskDetailsModal
          task={selectedTaskForDetails}
          currentUser={currentUser}
          onDeleteTask={onDeleteTask}
          onClose={() => setSelectedTaskForDetails(null)}
          theme={theme}
        />
      )}

    </div>
  );
}

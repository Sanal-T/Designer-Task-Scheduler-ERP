import React, { useState, useEffect } from 'react';
import { 
  Trophy, Medal, Award, Crown, TrendingUp, BarChart3, Clock, Calendar, 
  Users, CheckCircle2, AlertTriangle, Download, Search, Play, Flame, Sparkles, Filter, ChevronDown, ChevronUp, Layers, Compass, Palette, Briefcase, FileSpreadsheet, ListChecks
} from 'lucide-react';
import {
  formatIndianTime,
  formatIndianReportDate,
  formatDurationBrief,
  formatDurationExact,
  getTaskDetailedSessions
} from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';

export default function StaffTimeAnalytics({ designers = [], tasks = [], theme, onOpenTimeTrackerModal }) {
  const isLight = theme === 'light';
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

  // Helper to categorize designers into three primary sections: Signage vs Interior & Exterior vs Management
  const getDesignerCategory = (user) => {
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

  const getCategoryLabel = (user) => {
    if (!user) return 'Signage Designer';
    const cat = getDesignerCategory(user);
    if (cat === 'management') {
      return user.specialization || 'Management Staff';
    }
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

  // Filter tasks based on selected date period
  const periodFilteredTasks = tasks.filter((t) => {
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
      const userTasks = periodFilteredTasks.filter((t) => t.user_id === user.id);
      const totalSeconds = userTasks.reduce((acc, t) => {
        if (period === 'today') {
          return acc + getTaskActiveSecondsForDate(t, todayStr);
        }
        return acc + getTaskActiveSeconds(t);
      }, 0);
      const completedCount = userTasks.filter((t) => t.status === 'completed').length;
      const pendingCount = userTasks.filter((t) => t.status === 'pending').length;
      const incompleteCount = userTasks.filter((t) => t.status === 'incomplete').length;
      const runningTask = userTasks.find((t) => t.timer_status === 'running');
      const completionRate = userTasks.length > 0 ? Math.round((completedCount / userTasks.length) * 100) : 0;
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

  // Categorize into three distinct sections: Signage vs Interior & Exterior vs Management
  const signageStaffStats = filteredStaffStats
    .filter((stat) => stat.category === 'signage')
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  const interiorStaffStats = filteredStaffStats
    .filter((stat) => stat.category === 'interior')
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  const managementStaffStats = filteredStaffStats
    .filter((stat) => stat.category === 'management')
    .sort((a, b) => b.totalSeconds - a.totalSeconds);

  // Summaries per section
  const signageTotalSeconds = signageStaffStats.reduce((acc, s) => acc + s.totalSeconds, 0);
  const interiorTotalSeconds = interiorStaffStats.reduce((acc, s) => acc + s.totalSeconds, 0);
  const managementTotalSeconds = managementStaffStats.reduce((acc, s) => acc + s.totalSeconds, 0);
  const overallTotalSeconds = signageTotalSeconds + interiorTotalSeconds + managementTotalSeconds;

  const topSignageWorker = signageStaffStats.length > 0 && signageStaffStats[0].totalSeconds > 0 ? signageStaffStats[0] : null;
  const topInteriorWorker = interiorStaffStats.length > 0 && interiorStaffStats[0].totalSeconds > 0 ? interiorStaffStats[0] : null;
  const topManagementWorker = managementStaffStats.length > 0 && managementStaffStats[0].totalSeconds > 0 ? managementStaffStats[0] : null;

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
    const managementRows = generateRows(managementStaffStats, 'Management');

    const aoaData = [headers, ...signageRows, ...interiorRows, ...managementRows];
    exportAoaToExcel(`Staff_Working_Hours_${period}_Categorized_${todayStr}.xlsx`, 'Staff Hours', aoaData);
  };

  // Backward compatible alias
  const exportCsvReport = exportExcelReport;

  // Single Designer Timesheet Excel Export (.xlsx)
  const exportDesignerTimesheetExcel = (stat) => {
    if (!stat || !stat.user) return;
    const headers = ['# ID', 'Date (IST)', 'Designer', 'Task / Client Name', 'Department', 'Activity / Work Type', 'Start Time (IST)', 'End Time (IST)', 'Duration', 'Duration Seconds', 'Status'];
    const sessions = stat.userTasks.flatMap(t => {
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
          activityType: t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing'
        }];
      }
      return [];
    }).sort((a, b) => {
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

    exportAoaToExcel(`Timesheet_Ledger_${stat.user.name.replace(/\s+/g, '_')}_${todayStr}.xlsx`, 'Timesheet Ledger', [headers, ...rows]);
  };

  // Backward compatible alias
  const exportDesignerTimesheetCsv = exportDesignerTimesheetExcel;

  // Render Employee Section Component
  const renderEmployeeSection = (sectionTitle, sectionSubtitle, icon, statsList, sectionTotalSeconds, topWorker, badgeColorClass) => {
    return (
      <div class={`rounded-2xl border p-6 space-y-6 glass-panel transition-all ${
        isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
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
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-500 border border-blue-500/20">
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
              <span class="text-sm font-extrabold text-blue-600 dark:text-blue-400 flex items-center justify-end gap-1.5"><Clock class="w-3.5 h-3.5 text-blue-500" /> {formatSeconds(sectionTotalSeconds)}</span>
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
                  onClick={() => setExpandedUserId(isExpanded ? null : stat.user.id)}
                  class={`p-5 rounded-2xl border transition-all duration-200 card-interactive flex flex-col space-y-4 cursor-pointer select-none ${
                    isLight 
                      ? 'bg-slate-50/70 border-slate-200 shadow-sm hover:bg-white hover:border-blue-400 hover:shadow-md' 
                      : 'bg-[#21262d]/70 border-[#30363d] shadow-md hover:bg-[#21262d] hover:border-blue-500/50 hover:shadow-lg'
                  } ${stat.runningTask ? 'ring-2 ring-emerald-500/40 glow-emerald' : ''} ${
                    isExpanded ? (isLight ? 'bg-white border-blue-300 ring-1 ring-blue-400/30 shadow-md' : 'bg-[#21262d] border-blue-500/40 ring-1 ring-blue-500/30 shadow-lg') : ''
                  }`}
                  title={isExpanded ? 'Click anywhere to collapse task breakdown' : 'Click anywhere to expand task breakdown'}
                >
                  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    
                    {/* Left: Rank Badge + Avatar + Name */}
                    <div class="flex items-center space-x-4">
                      <div class={`h-9 w-9 rounded-xl flex items-center justify-center font-extrabold text-xs border transition ${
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

                      <div class="h-11 w-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold text-base flex items-center justify-center border border-blue-500/20">
                        {stat.user.name.charAt(0)}
                      </div>

                      <div>
                        <div class="flex items-center space-x-2">
                          <h4 class={`font-extrabold text-base transition ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                            {stat.user.name}
                          </h4>
                          {stat.runningTask && (
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white animate-pulse flex items-center space-x-1">
                              <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
                              <span>Live Working</span>
                            </span>
                          )}
                        </div>
                        <p class="text-xs font-semibold text-slate-500 dark:text-[#8b949e] mt-0.5">
                          <span class="text-blue-600 dark:text-blue-400 font-bold">{stat.categoryLabel}</span>
                        </p>
                      </div>
                    </div>

                    {/* Middle: Work Duration Meter & Stats */}
                    <div class="flex-1 max-w-md space-y-1.5">
                      <div class="flex items-center justify-between text-xs font-bold">
                        <span class="text-slate-500 dark:text-slate-400">Active Work Hours</span>
                        <span class="font-mono text-blue-600 dark:text-blue-400 font-extrabold text-base flex items-center gap-1.5">
                          <Clock class="w-4 h-4 text-blue-500" /> {formatSeconds(stat.totalSeconds)}
                        </span>
                      </div>

                      <div class={`w-full h-3 rounded-full overflow-hidden transition-colors ${
                        isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                      }`}>
                        <div
                          class="bg-gradient-to-r from-blue-600 to-indigo-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${relPct}%` }}
                        ></div>
                      </div>

                      <div class="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                        <span>{formatDecimalHours(stat.totalSeconds)} total</span>
                        <span>{relPct}% of top category worker</span>
                      </div>
                    </div>

                    {/* Right: Metrics Pills & Expand Tasks Indicator */}
                    <div class="flex items-center space-x-3">
                      <div class="text-right space-y-0.5">
                        <div class="text-xs font-bold text-emerald-500 flex items-center justify-end gap-1">
                          <CheckCircle2 class="w-3.5 h-3.5 text-emerald-500" /> {stat.completedCount} / {stat.totalTasksCount} Done ({stat.completionRate}%)
                        </div>
                        <div class="text-[11px] text-slate-400 font-medium">
                          {stat.pendingCount} Pending Tasks
                        </div>
                      </div>

                      <div
                        class={`p-2.5 rounded-xl border transition-all duration-200 flex items-center justify-center ${
                          isExpanded
                            ? 'bg-blue-500 text-white border-blue-600 shadow-sm'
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
                    const userSessions = stat.userTasks.flatMap(t => {
                      const taskSessions = getTaskDetailedSessions(t);
                      if (taskSessions.length > 0) return taskSessions;
                      const active = getTaskActiveSeconds(t);
                      if (active > 0 || t.first_started_at) {
                        return [{
                          sessionNumber: 1,
                          id: t.id,
                          taskId: t.id,
                          userId: t.user_id,
                          taskTitle: t.title,
                          startTime: t.first_started_at || t.task_date,
                          endTime: t.completed_at || (t.timer_status === 'running' ? null : (t.timer_status === 'paused' ? 'Paused' : null)),
                          durationSeconds: active,
                          isLive: t.timer_status === 'running',
                          activityType: t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : t.title.toLowerCase().includes('lunch') ? 'Lunch Break' : '2D Drawing',
                          notes: ''
                        }];
                      }
                      return [];
                    }).sort((a, b) => {
                      if (a.startTime && b.startTime) return new Date(a.startTime) - new Date(b.startTime);
                      return 0;
                    });

                    const currentSubTab = expandedSubTab[stat.user.id] || 'ledger';
                    const totalSessionSecs = userSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0);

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
                              onClick={() => setExpandedSubTab(prev => ({ ...prev, [stat.user.id]: 'ledger' }))}
                              class={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                                currentSubTab === 'ledger'
                                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                                  : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#161b22] hover:bg-[#30363d] text-slate-300'
                              }`}
                            >
                              <FileSpreadsheet class="w-3.5 h-3.5" />
                              <span>Timesheet Ledger (IST)</span>
                              <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-black/10 dark:bg-white/20 font-mono font-bold">
                                {userSessions.length}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setExpandedSubTab(prev => ({ ...prev, [stat.user.id]: 'tasks' }))}
                              class={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                                currentSubTab === 'tasks'
                                  ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                                  : isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#161b22] hover:bg-[#30363d] text-slate-300'
                              }`}
                            >
                              <ListChecks class="w-3.5 h-3.5" />
                              <span>Task Cards ({stat.userTasks.length})</span>
                            </button>
                          </div>

                          <div class="flex items-center space-x-2">
                            <span class="text-[11px] font-mono font-bold text-slate-400 hidden md:inline">
                              Total: <strong class="text-blue-600 dark:text-blue-400">{formatDurationExact(totalSessionSecs)}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => exportDesignerTimesheetExcel(stat)}
                              class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 active:scale-95 border cursor-pointer ${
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
                                        No session intervals logged for this designer.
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
                                            <div class="font-extrabold text-xs line-clamp-1">{s.taskTitle}</div>
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap">
                                            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                                              {s.activityType || 'Design Work'}
                                            </span>
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                                            {startTimeStr}
                                          </td>
                                          <td class="py-2 px-3 whitespace-nowrap font-mono font-bold text-xs">
                                            {isLive ? (
                                              <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500 text-white animate-pulse">
                                                ● Live Working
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
                                                ? 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40'
                                                : s.endTime && s.endTime !== 'Paused'
                                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                                : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                            }`}>
                                              {isLive ? 'Live' : (s.endTime && s.endTime !== 'Paused' ? 'Delivered' : 'Paused')}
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
                          stat.userTasks.length === 0 ? (
                            <div class="text-xs text-slate-400 italic py-2">No tasks logged for this timeframe.</div>
                          ) : (
                            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                              {stat.userTasks.map((t) => (
                                <div
                                  key={t.id}
                                  class={`p-3 rounded-xl border text-xs space-y-1.5 transition ${
                                    isLight ? 'bg-white border-slate-200 hover:border-blue-300' : 'bg-[#161b22] border-[#30363d] hover:border-blue-500/40'
                                  }`}
                                >
                                  <div class="flex items-center justify-between font-bold">
                                    <span class="truncate max-w-[150px]">{t.title}</span>
                                    <span class={`px-2 py-0.5 rounded text-[10px] uppercase font-extrabold ${
                                      t.status === 'completed' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'
                                    }`}>
                                      {t.status}
                                    </span>
                                  </div>
                                  <div class="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                                    <span class="flex items-center gap-1"><Calendar class="w-3 h-3 text-slate-400" /> {t.task_date}</span>
                                    <span class="text-blue-500 font-bold flex items-center gap-1"><Clock class="w-3 h-3" /> {formatDurationExact(getTaskActiveSeconds(t))}</span>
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
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        
        {/* Total Team Logged Hours Card */}
        <div class={`p-5 rounded-2xl border transition-all glass-card stat-card-gradient stat-card-purple ${
          isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              Total Active Work Time
            </span>
            <div class="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <Clock class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-2xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(overallTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-purple-500 bg-purple-500/10 px-2 py-0.5 rounded-full">
              {formatDecimalHours(overallTotalSeconds)}
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Cumulative hours logged across all designers</p>
        </div>

        {/* Signage Team Total Hours */}
        <div class={`p-5 rounded-2xl border transition-all glass-card stat-card-gradient stat-card-blue ${
          isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Palette class="w-4 h-4" />
              <span>Signage Designers</span>
            </span>
            <div class="p-2.5 rounded-xl bg-blue-500/10 text-blue-500">
              <Sparkles class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(signageTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-blue-500 bg-blue-500/10 px-2 py-0.5 rounded-full">
              {signageStaffStats.length} Staff
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Top Worker: {topSignageWorker ? topSignageWorker.user.name : 'None'}</p>
        </div>

        {/* Interior & Exterior Team Total Hours */}
        <div class={`p-5 rounded-2xl border transition-all glass-card stat-card-gradient stat-card-amber ${
          isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Compass class="w-4 h-4" />
              <span>Interior & Exterior Designers</span>
            </span>
            <div class="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
              <Crown class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(interiorTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">
              {interiorStaffStats.length} Staff
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Top Worker: {topInteriorWorker ? topInteriorWorker.user.name : 'None'}</p>
        </div>

        {/* Management Team Total Hours */}
        <div class={`p-5 rounded-2xl border transition-all glass-card stat-card-gradient stat-card-purple ${
          isLight ? 'bg-white/90 border-slate-200/90 shadow-sm' : 'bg-[#161b22]/90 border-[#30363d]/90 shadow-md'
        }`}>
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Briefcase class="w-4 h-4" />
              <span>Management</span>
            </span>
            <div class="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <Trophy class="w-5 h-5" />
            </div>
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-mono font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(managementTotalSeconds)}
            </div>
            <span class="text-xs font-bold text-purple-500 bg-purple-500/10 px-2 py-0.5 rounded-full">
              {managementStaffStats.length} Staff
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Top Worker: {topManagementWorker ? topManagementWorker.user.name : 'None'}</p>
        </div>

      </div>

      {/* 2. Control Toolbar (Period Tabs, Category Filters, View Switcher, CSV Export) */}
      <div class={`relative z-30 p-3.5 rounded-2xl border flex flex-wrap xl:flex-nowrap items-center justify-between gap-3 glass-panel ${
        isLight ? 'bg-white/80 border-slate-200/80 shadow-sm' : 'bg-[#161b22]/80 border-[#30363d]/80 shadow-md'
      }`}>
        
        {/* Time Period Filter Tabs */}
        <div class="shrink-0">
          <div class={`flex items-center p-1 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={() => {
                setPeriod('today');
                setIsCustomPopoverOpen(false);
              }}
              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                period === 'today'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calendar class="w-3.5 h-3.5" />
              <span>Today</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPeriod('week');
                setIsCustomPopoverOpen(false);
              }}
              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                period === 'week'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Clock class="w-3.5 h-3.5" />
              <span>This Week</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPeriod('month');
                setIsCustomPopoverOpen(false);
              }}
              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                period === 'month'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 class="w-3.5 h-3.5" />
              <span>This Month</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPeriod('all');
                setIsCustomPopoverOpen(false);
              }}
              class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                period === 'all'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles class="w-3.5 h-3.5" />
              <span>All Time</span>
            </button>

            <div class="relative">
              <button
                type="button"
                onClick={() => {
                  setPeriod('custom');
                  setIsCustomPopoverOpen(prev => !prev);
                }}
                class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                  period === 'custom'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Click to pick custom date range"
              >
                <Filter class="w-3.5 h-3.5" />
                <span>{period === 'custom' ? formatRangeLabel(customStartDate, customEndDate) : 'Custom Range'}</span>
                <ChevronDown class={`w-3 h-3 transition-transform ${isCustomPopoverOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Floating Custom Date Range Popover */}
              {isCustomPopoverOpen && (
                <>
                  <div 
                    class="fixed inset-0 z-40" 
                    onClick={() => setIsCustomPopoverOpen(false)} 
                  />
                  <div class={`absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-50 p-4 rounded-2xl border shadow-2xl w-80 animate-modal-enter ${
                    isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/15' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/50'
                  }`}>
                    <div class="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-[#30363d]">
                      <div class="flex items-center space-x-2">
                        <Calendar class="w-4 h-4 text-purple-500" />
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
                          class={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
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
                          class={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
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
                          class={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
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
                          class={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${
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
                        class="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-extrabold shadow-sm transition active:scale-95"
                      >
                        Apply Range
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Category Section Filter & Actions */}
        <div class="flex flex-wrap items-center gap-3">
          
          {/* Category Filter Pills */}
          <div class={`flex items-center p-1 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              onClick={() => setCategoryFilter('all')}
              class={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'all'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All Sections
            </button>
            <button
              onClick={() => setCategoryFilter('signage')}
              class={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'signage'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Signage
            </button>
            <button
              onClick={() => setCategoryFilter('interior')}
              class={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'interior'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Interior & Exterior
            </button>
            <button
              onClick={() => setCategoryFilter('management')}
              class={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                categoryFilter === 'management'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Management
            </button>
          </div>

          {/* Single Designer Selector Dropdown */}
          <div class="flex items-center space-x-1.5 shrink-0">
            <Users class={`w-3.5 h-3.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            <select
              value={selectedDesignerId}
              onChange={(e) => setSelectedDesignerId(e.target.value)}
              class={`px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer ${
                selectedDesignerId !== 'all'
                  ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/80 dark:text-blue-200'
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

          {/* Search Box */}
          <div class="relative">
            <Search class="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search designer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              class={`pl-8 pr-3 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none transition w-36 sm:w-44 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
              }`}
            />
          </div>

          {/* View Style Switcher */}
          <div class={`flex items-center p-1 rounded-xl border ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <button
              onClick={() => setViewStyle('cards')}
              class={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                viewStyle === 'cards'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              title="Cards View"
            >
              Cards
            </button>
            <button
              onClick={() => setViewStyle('table')}
              class={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                viewStyle === 'table'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              title="Audit Table View"
            >
              Table
            </button>
          </div>

          {/* Daily Report Tracker Modal Button */}
          {onOpenTimeTrackerModal && (
            <button
              type="button"
              onClick={onOpenTimeTrackerModal}
              class={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-amber-950/40 hover:bg-amber-900/60 border-amber-800 text-amber-300'
              }`}
              title="Open Design Time Tracker Daily Report (Daily Report, Timesheets & Matrix Table)"
            >
              <Clock class="w-3.5 h-3.5 text-amber-500" />
              <span>Daily Report Modal</span>
            </button>
          )}

          {/* Export Excel Button */}
          <button
            onClick={exportExcelReport}
            class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
            title="Export Categorized Excel (.xlsx) Report"
          >
            <FileSpreadsheet class="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>

      </div>

      {/* 3. Categorized Sections (Cards View) */}
      {viewStyle === 'cards' && (
        <div class="space-y-8">
          
          {/* SECTION 1: Signage Designers */}
          {(categoryFilter === 'all' || categoryFilter === 'signage') && renderEmployeeSection(
            'Signage Designers',
            'Graphic Design & Signage Task Operations',
            <Palette class="w-6 h-6 text-blue-500" />,
            signageStaffStats,
            signageTotalSeconds,
            topSignageWorker,
            isLight ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-[#21262d] border-[#30363d] text-blue-400'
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

          {/* SECTION 3: Management */}
          {(categoryFilter === 'all' || categoryFilter === 'management') && renderEmployeeSection(
            'Management',
            'Project Management, Operations & Front Office Lead Operations',
            <Briefcase class="w-6 h-6 text-purple-500" />,
            managementStaffStats,
            managementTotalSeconds,
            topManagementWorker,
            isLight ? 'bg-purple-50 border-purple-200 text-purple-600' : 'bg-[#21262d] border-[#30363d] text-purple-400'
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

          {/* Management Staff Table */}
          {(categoryFilter === 'all' || categoryFilter === 'management') && (
            <div class={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="p-5 border-b flex items-center justify-between border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <Briefcase class="w-5 h-5 text-purple-500" />
                  <div>
                    <h3 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                      Management Working Hours Audit ({period.toUpperCase()})
                    </h3>
                    <p class="text-xs text-slate-400 mt-0.5 font-medium">
                      Exact active hours and completed tasks logged by Management & Operations staff.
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
                      <th class="p-4">Staff Name</th>
                      <th class="p-4">Category</th>
                      <th class="p-4"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-purple-500 inline" /> Active Work Duration</span></th>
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
                    {managementStaffStats.length === 0 ? (
                      <tr>
                        <td colSpan={9} class="p-8 text-center text-slate-400 font-semibold">
                          No Management staff found.
                        </td>
                      </tr>
                    ) : (
                      managementStaffStats.map((stat, idx) => (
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
                          <td class="p-4 font-bold text-purple-500">{stat.categoryLabel}</td>
                          <td class="p-4 font-mono font-extrabold text-purple-600 dark:text-purple-400 text-sm"><span class="flex items-center gap-1.5"><Clock class="w-3.5 h-3.5 text-purple-500 inline" /> {formatSeconds(stat.totalSeconds)}</span></td>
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

    </div>
  );
}

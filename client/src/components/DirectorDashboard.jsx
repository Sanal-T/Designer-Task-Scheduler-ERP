import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { 
  Building2, Users, User, ShieldCheck, CheckCircle2, Clock, AlertTriangle, 
  Search, Filter, Plus, UserPlus, RefreshCw, Eye, ArrowRightLeft, 
  BarChart3, Layers, FileText, ChevronLeft, ChevronRight, Sparkles, TrendingUp, Mail, Edit3, Edit,
  X, ExternalLink, Zap, Calendar, CalendarDays, XCircle, Briefcase, Printer, Download, Table, LayoutList,
  Palette, Ruler, Coffee, FileSpreadsheet, Trophy, ClipboardList, RotateCcw, Flame, Wrench
} from 'lucide-react';
import ComplaintsRegister from './ComplaintsRegister';
import TaskDetailsModal from './TaskDetailsModal';
import WorkTransferDetailsModal from './WorkTransferDetailsModal';
import DesignerLeaderboard from './DesignerLeaderboard';
import StaffTimeAnalytics from './StaffTimeAnalytics';
import EmployeeProfileModal from './EmployeeProfileModal';
import WorkReportModal from './WorkReportModal';
import UsersDirectory from './UsersDirectory';
import DesignersRosterView from './DesignersRosterView';
import ManagementStaffsModal from './ManagementStaffsModal';
import CompanyScheduleCalendar from './CompanyScheduleCalendar';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { formatIndianTime, formatIndianReportDate, formatDurationBrief, getTaskDeadlineInfo, getPersonDeduplicatedActiveSeconds, getUserAssociatedTasks, isBreakActivity, isBreakTask } from '../utils/timeUtils';
import { exportAoaToExcel } from '../utils/excelExport';
import { matchAccount, scoreAccountMatch } from '../utils/searchMatcher';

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

  // 0. Tasks without deadline: stay active across all days from creation/start date until completed!
  const hasNoDeadline = !task.deadline_at || String(task.deadline_at).trim() === '';
  const taskCreationDate = task.created_at ? getLocalDateString(parseUtcDate(task.created_at)) : task.task_date;
  const taskStartDate = (task.task_date && task.task_date < taskCreationDate) ? task.task_date : taskCreationDate;

  if (hasNoDeadline && task.status !== 'completed') {
    if (dateStr >= taskStartDate) {
      return true;
    }
  }

  // 1. Has session logs on dateStr
  const hasLogsOnDate = (task.time_logs || []).some(log => {
    if (!log || !log.start_time) return false;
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

function formatDeadlineDisplay(isoStr) {
  if (!isoStr) return 'No Deadline Set';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;

  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  let hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;

  return `${day}-${month}-${year} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
}

function renderPracticalDeadlineBadge(task, isLight) {
  if (!task) return null;
  const dlInfo = getTaskDeadlineInfo(task);
  if (!dlInfo) {
    return (
      <span className="text-slate-400 font-medium text-xs flex items-center">
        <Clock className="w-3 h-3 mr-1 opacity-40 shrink-0" />
        <span>No Deadline</span>
      </span>
    );
  }

  const { formattedDeadline, countdownText, urgency, isOverdue, isCompleted } = dlInfo;

  if (isCompleted || task.status === 'completed') {
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
          isLight
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-emerald-950/40 text-emerald-300 border-emerald-800/40'
        }`}
        title={`Delivered task. Target was: ${formattedDeadline}`}
      >
        <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-500 shrink-0" />
        <span>Delivered</span>
      </span>
    );
  }

  if (isOverdue) {
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border animate-pulse ${
          isLight
            ? 'bg-rose-50 text-rose-700 border-rose-300'
            : 'bg-rose-950/50 text-rose-300 border-rose-800/50'
        }`}
        title={`Overdue! Target deadline was: ${formattedDeadline}`}
      >
        <AlertTriangle className="w-3 h-3 mr-1 text-rose-500 shrink-0" />
        <span>{countdownText}</span>
      </span>
    );
  }

  const urgencyStyles = {
    critical: isLight ? 'bg-orange-50 text-orange-800 border-orange-300' : 'bg-orange-950/40 text-orange-300 border-orange-800/40',
    warning: isLight ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-amber-950/40 text-amber-300 border-amber-800/40',
    notice: isLight ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-blue-950/40 text-blue-300 border-blue-800/40',
    normal: isLight ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-[#21262d] text-slate-300 border-[#30363d]'
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
        urgencyStyles[urgency] || urgencyStyles.normal
      }`}
      title={`Target deadline: ${formattedDeadline}`}
    >
      <Clock className={`w-3 h-3 mr-1 shrink-0 ${urgency === 'warning' || urgency === 'critical' ? 'text-amber-500 animate-pulse' : 'text-blue-500'}`} />
      <span>{countdownText}</span>
    </span>
  );
}


function formatPipelineSeconds(sec) {
  if (!sec || sec <= 0) return '00m 00s';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function getPipelinePriorityBadge(priority, isLight) {
  switch (priority) {
    case 'high':
      return (
        <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
          isLight 
            ? 'bg-rose-50 text-rose-700 border-rose-200' 
            : 'bg-[#231517] text-rose-300 border-rose-800/40'
        }`}>
          <Flame className="w-3 h-3 text-rose-500" />
          <span>High</span>
        </span>
      );
    case 'medium':
      return (
        <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
          isLight 
            ? 'bg-amber-50 text-amber-700 border-amber-200' 
            : 'bg-[#1c1913] text-amber-300 border-amber-800/40'
        }`}>
          <span>Medium</span>
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
          isLight 
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
            : 'bg-[#121d17] text-emerald-300 border-emerald-800/40'
        }`}>
          <span>Low</span>
        </span>
      );
  }
}

function getPipelineDeadlineBadge(task, isLight) {
  if (!task) return null;
  const dlInfo = getTaskDeadlineInfo(task);
  if (!dlInfo) {
    if (task.status === 'completed') {
      return (
        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
          <span>Delivered</span>
        </span>
      );
    }
    return (
      <span className="text-slate-400 font-medium text-[10px] flex items-center">
        <Clock className="w-2.5 h-2.5 mr-0.5 opacity-40 shrink-0" />
        <span>No Deadline</span>
      </span>
    );
  }

  const { formattedDeadline, countdownText, urgency, isOverdue, isCompleted } = dlInfo;

  if (isCompleted || task.status === 'completed') {
    return (
      <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold inline-flex items-center space-x-1 whitespace-nowrap shrink-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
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
      className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono inline-flex items-center space-x-1 whitespace-nowrap shrink-0 border ${urgencyStyles[urgency] || urgencyStyles.normal}`}
      title={`Target Deadline: ${formattedDeadline} (${countdownText})`}
    >
      {isOverdue ? (
        <AlertTriangle className="w-2.5 h-2.5 text-rose-500 shrink-0 animate-pulse" />
      ) : (
        <Clock className={`w-2.5 h-2.5 shrink-0 ${urgency === 'warning' || urgency === 'critical' ? 'text-amber-500 animate-pulse' : 'text-amber-500'}`} />
      )}
      <span>{countdownText}</span>
    </span>
  );
}

function describeDonutArc(cx, cy, r, R, startAngle, endAngle) {
  const x1 = cx + R * Math.sin(startAngle);
  const y1 = cy - R * Math.cos(startAngle);
  const x2 = cx + R * Math.sin(endAngle);
  const y2 = cy - R * Math.cos(endAngle);
  const x3 = cx + r * Math.sin(endAngle);
  const y3 = cy - r * Math.cos(endAngle);
  const x4 = cx + r * Math.sin(startAngle);
  const y4 = cy - r * Math.cos(startAngle);
  const largeArc = (endAngle - startAngle) > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${r} ${r} 0 ${largeArc} 0 ${x4} ${y4} Z`;
}

function InteractiveDonutChart({ items, centerValue, centerSubtext, isLight }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const total = items.reduce((sum, item) => sum + item.count, 0);

  const activeItem = hoveredIdx !== null ? items[hoveredIdx] : null;

  // Calculate slice geometry
  let currentAngle = 0;
  const slices = items.map((item, idx) => {
    if (item.count <= 0 || total === 0) return null;
    const sliceAngle = (item.count / total) * 2 * Math.PI;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    currentAngle += sliceAngle;
    return { ...item, idx, startAngle, endAngle, sliceAngle };
  }).filter(Boolean);

  const innerR = 26;
  const defaultOuterR = 39;

  return (
    <div class="flex flex-col sm:flex-row items-center justify-between gap-6 pt-2 w-full">
      {/* Donut SVG Ring */}
      <div class="relative w-44 h-44 shrink-0 flex items-center justify-center">
        <svg class="w-full h-full" viewBox="0 0 100 100">
          {/* Subtle Background Ring */}
          <circle
            cx="50"
            cy="50"
            r={(innerR + defaultOuterR) / 2}
            fill="none"
            stroke={isLight ? '#f1f5f9' : '#21262d'}
            strokeWidth={defaultOuterR - innerR}
          />

          {slices.length === 1 ? (
            <circle
              cx="50"
              cy="50"
              r={(innerR + (hoveredIdx === slices[0].idx ? defaultOuterR + 3 : defaultOuterR)) / 2}
              fill="none"
              stroke={slices[0].color}
              strokeWidth={hoveredIdx === slices[0].idx ? (defaultOuterR + 3 - innerR) : (defaultOuterR - innerR)}
              className="transition-all duration-150 ease-out cursor-pointer"
              onClick={slices[0].onClick}
              onMouseEnter={() => setHoveredIdx(slices[0].idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <title>{`${slices[0].label}: ${slices[0].count} tasks (100%) — Click for details`}</title>
            </circle>
          ) : (
            slices.map((slice) => {
              const isHovered = hoveredIdx === slice.idx;
              const pad = Math.min(0.02, slice.sliceAngle * 0.12);
              const safeStart = slice.startAngle + pad;
              const safeEnd = slice.endAngle - pad;
              const currentOuterR = isHovered ? defaultOuterR + 3 : defaultOuterR;
              const pathD = describeDonutArc(50, 50, innerR, currentOuterR, safeStart, safeEnd);

              return (
                <path
                  key={slice.idx}
                  d={pathD}
                  fill={slice.color}
                  className="transition-all duration-150 ease-out cursor-pointer"
                  style={{
                    opacity: hoveredIdx !== null && !isHovered ? 0.35 : 1
                  }}
                  onClick={slice.onClick}
                  onMouseEnter={() => setHoveredIdx(slice.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <title>{`${slice.label}: ${slice.count} tasks (${Math.round((slice.count / total) * 100)}%) — Click for details`}</title>
                </path>
              );
            })
          )}
        </svg>

        {/* Dynamic Center Display */}
        <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none transition-all">
          {activeItem ? (
            <>
              <span class="text-3xl font-heading font-black tracking-tight" style={{ color: activeItem.color }}>
                {activeItem.count}
              </span>
              <span class="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-center px-1">
                {activeItem.shortLabel || activeItem.label}
              </span>
              <span class="text-[11px] font-bold font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                {total ? Math.round((activeItem.count / total) * 100) : 0}%
              </span>
            </>
          ) : (
            <>
              <span class={`text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {centerValue}
              </span>
              <span class="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-center px-1 mt-0.5">
                {centerSubtext}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Styled Card-Button Legend List (Full Width, No Truncation, Color Matching) */}
      <div class="space-y-2.5 w-full flex-1 max-w-sm">
        {items.map((item, idx) => {
          const isHovered = hoveredIdx === idx;
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;

          const isRose = item.color.includes('f43f5e') || item.color.includes('rose');
          const isEmerald = item.color.includes('10b981') || item.color.includes('emerald');

          const hoverClass = isHovered
            ? isRose
              ? isLight
                ? 'border-rose-400 bg-rose-50/70 shadow-sm ring-1 ring-rose-400/30'
                : 'border-rose-500/80 bg-rose-950/30 shadow-md ring-1 ring-rose-500/20'
              : isEmerald
              ? isLight
                ? 'border-emerald-400 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-400/30'
                : 'border-emerald-500/80 bg-emerald-950/30 shadow-md ring-1 ring-emerald-500/20'
              : isLight
              ? 'border-blue-400 bg-blue-50/70 shadow-sm ring-1 ring-blue-400/30'
              : 'border-blue-500/80 bg-blue-950/30 shadow-md ring-1 ring-blue-500/20'
            : isLight
            ? 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
            : 'bg-[#161b22] border-[#30363d] hover:border-slate-600 hover:bg-[#21262d]';

          return (
            <div
              key={idx}
              onClick={item.onClick}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              title={`Click to view details of ${item.label}`}
              class={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${hoverClass}`}
            >
              <div class="flex items-center space-x-2.5 min-w-0">
                <span class="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: item.color }}></span>
                <span class={`text-xs font-bold leading-tight ${
                  isHovered 
                    ? isRose 
                      ? 'text-rose-600 dark:text-rose-400' 
                      : isEmerald 
                      ? 'text-emerald-600 dark:text-emerald-400' 
                      : 'text-blue-600 dark:text-blue-400'
                    : isLight 
                    ? 'text-slate-800' 
                    : 'text-slate-200'
                }`}>
                  {item.label}
                </span>
              </div>

              <div class="flex items-center space-x-2 shrink-0">
                <span class={`text-xs font-mono font-bold px-2 py-0.5 rounded-md border ${
                  item.count > 0 
                    ? isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-slate-200' 
                    : isLight ? 'bg-slate-50/50 border-slate-100 text-slate-400' : 'bg-[#21262d]/40 border-slate-800 text-slate-500'
                }`}>
                  {item.count} <span class="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                </span>
                <ChevronRight class={`w-4 h-4 transition-transform ${isHovered ? 'translate-x-0.5' : 'text-slate-400'}`} style={{ color: isHovered ? item.color : undefined }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DirectorDashboard({
  currentUser,
  designers = [],
  managers = [],
  employees = [],
  allEmployees = [],
  tasks = [],
  taskTransfers = [],
  onOpenTaskModal,
  onOpenAddDesignerModal,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
  selectedDate,
  setSelectedDate,
  theme,
  onUpdateTaskStatus,
  onReopenTask,
  onDeleteTask,
  onRespondTransfer,
  onExportCsv,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenHistory,
  historyCount = 0
}) {
  const isLight = theme === 'light';

  // Task Details Modal State
  const [selectedDetailsTask, setSelectedDetailsTask] = React.useState(null);

  // Multi-Page URL Navigation & SearchParams State (Preserves exact section on F5 Refresh!)
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeTab = searchParams.get('tab') || (searchParams.get('deadline') === 'overdue' ? 'matrix' : 'analytics'); // 'analytics' | 'matrix' | 'time-report' | 'leaderboard' | 'managers' | 'roster' | 'transfers'
  const selectedStatusFilter = searchParams.get('status') || 'all';
  const selectedPriorityFilter = searchParams.get('priority') || 'all';
  const selectedManagerFilter = searchParams.get('manager') || 'all';
  const selectedDesignerFilter = searchParams.get('designer') || 'all';
  const selectedDeadlineFilter = searchParams.get('deadline') || 'all';
  const selectedDateFilter = searchParams.get('dateScope') || 'all';
  const searchTerm = searchParams.get('search') || '';

  // Matrix Pagination & Scheduled Date Filter States
  const [matrixPageSize, setMatrixPageSize] = useState(30); // 30, 50, 100, or 'all'
  const [matrixCurrentPage, setMatrixCurrentPage] = useState(1);
  const [customScheduledDate, setCustomScheduledDate] = useState(() => {
    return /^\d{4}-\d{2}-\d{2}$/.test(selectedDateFilter) ? selectedDateFilter : '';
  });

  // Reset pagination to page 1 whenever any matrix filter changes
  useEffect(() => {
    setMatrixCurrentPage(1);
  }, [
    searchTerm,
    selectedManagerFilter,
    selectedDesignerFilter,
    selectedStatusFilter,
    selectedPriorityFilter,
    selectedDeadlineFilter,
    selectedDateFilter,
    matrixPageSize
  ]);

  // Redirect users/managers/roster tabs to the dedicated top Users page
  useEffect(() => {
    if (activeTab === 'users' || activeTab === 'managers') {
      const cat = searchParams.get('category') || (activeTab === 'managers' ? 'management' : 'all');
      navigate(`/users${cat !== 'all' ? `?category=${cat}` : ''}`, { replace: true });
    } else if (activeTab === 'employees-reports') {
      navigate('/director?tab=analytics', { replace: true });
    } else if (activeTab === 'schedule' || activeTab === 'calendar') {
      navigate('/schedule', { replace: true });
    }
  }, [activeTab]);

  // Analytics Pop-up Details Modal State
  const [analyticsModalConfig, setAnalyticsModalConfig] = React.useState(null);
  const [modalSearchTerm, setModalSearchTerm] = React.useState('');
  const [modalReportMode, setModalReportMode] = useState('daily-report'); // 'daily-report' | 'timesheet-ledger' | 'table'
  const [modalDesignerId, setModalDesignerId] = useState('all'); // 'all' or designer user id
  const [modalDateScope, setModalDateScope] = useState('today'); // 'today' | 'yesterday' | 'custom' | 'all'
  const [modalSelectedDate, setModalSelectedDate] = useState(() => getLocalDateString());
  const [modalMatrixPage, setModalMatrixPage] = useState(1);
  const [modalMatrixPageSize, setModalMatrixPageSize] = useState(50);
  const [modalLedgerPage, setModalLedgerPage] = useState(1);
  const [modalLedgerPageSize, setModalLedgerPageSize] = useState(50);
  const [selectedTransferAudit, setSelectedTransferAudit] = useState(null);
  const [transferStatusFilter, setTransferStatusFilter] = useState('all'); // 'all' | 'pending' | 'accepted' | 'declined'
  const [dispatcherFilterTab, setDispatcherFilterTab] = useState('all'); // 'all' | 'active'
  const [dispatcherViewMode, setDispatcherViewMode] = useState('grid'); // 'grid' | 'table'
  const [tick, setTick] = useState(0);

  // Live running timers count for Staff Time Analytics notification pill
  const runningTimersCount = useMemo(() => {
    return (tasks || []).filter(t => t && t.timer_status === 'running').length;
  }, [tasks, tick]);

  // Employee Work Reports & Roster State (72+ Employees)
  const [selectedEmployeeForProfile, setSelectedEmployeeForProfile] = useState(null);
  const [isManagementStaffsModalOpen, setIsManagementStaffsModalOpen] = useState(false);
  const [isGlobalAllocateModalOpen, setIsGlobalAllocateModalOpen] = useState(false);
  const [targetEmployeeForAllocate, setTargetEmployeeForAllocate] = useState(null);
  const [workReportsSummary, setWorkReportsSummary] = useState([]);
  const [userCategoryFilter, setUserCategoryFilter] = useState('all');

  const fetchWorkReportsSummary = async () => {
    try {
      const res = await fetch('/api/work-reports/summary');
      if (res.ok) {
        const data = await res.json();
        setWorkReportsSummary(data);
      }
    } catch (e) {
      console.error('Failed to fetch work reports summary:', e);
    }
  };

  useEffect(() => {
    fetchWorkReportsSummary();

    const socket = io();
    socket.on('work_report_allocated', () => fetchWorkReportsSummary());
    socket.on('work_report_submitted', () => fetchWorkReportsSummary());
    socket.on('work_report_updated', () => fetchWorkReportsSummary());
    socket.on('work_report_deleted', () => fetchWorkReportsSummary());

    return () => {
      socket.disconnect();
    };
  }, []);

  // Comprehensive list of all dispatchers (Managers, Management Staff, Managing Director & Senior Designers who assign tasks)
  const allDispatchers = useMemo(() => {
    const list = [];
    const seenIds = new Set();

    // 1. All Management Staff
    (managers || []).forEach(m => {
      if (m && !seenIds.has(Number(m.id))) {
        seenIds.add(Number(m.id));
        list.push({
          ...m,
          role: m.role || 'manager',
          specialization: m.specialization || 'Management Staff',
          category: 'management'
        });
      }
    });

    // 2. Managing Director & Developers / Admins from allEmployees
    (allEmployees || []).forEach(u => {
      if (u && (u.role === 'director' || u.role === 'developer') && !seenIds.has(Number(u.id))) {
        seenIds.add(Number(u.id));
        list.push({
          ...u,
          role: u.role,
          specialization: u.specialization || (u.role === 'director' ? 'Managing Director' : 'Executive'),
          category: u.role === 'director' ? 'director' : 'management'
        });
      }
    });

    // 3. Senior Designers & any Designer who has assigned tasks
    (designers || []).forEach(d => {
      if (!d) return;
      const name = (d.name || '').toLowerCase();
      const spec = (d.specialization || '').toLowerCase();
      const hasDispatches = (tasks || []).some(t => !isBreakTask(t) && Number(t.assigned_by_id) === Number(d.id));
      const isSenior = name.includes('george') || name.includes('shahana') || name.includes('akhil') ||
                       spec.includes('senior') || spec.includes('lead') || spec.includes('head') || hasDispatches;
      if (isSenior && !seenIds.has(Number(d.id))) {
        seenIds.add(Number(d.id));
        list.push({
          ...d,
          role: 'senior_designer',
          specialization: d.specialization || 'Senior Designer',
          category: 'designer'
        });
      }
    });

    // 4. Any other user found in tasks table as an assigner
    (tasks || []).forEach(t => {
      if (t && t.assigned_by_id && !seenIds.has(Number(t.assigned_by_id))) {
        seenIds.add(Number(t.assigned_by_id));
        const matchedEmp = (allEmployees || []).find(e => Number(e.id) === Number(t.assigned_by_id));
        list.push({
          id: t.assigned_by_id,
          name: t.assigned_by_name || (matchedEmp && matchedEmp.name) || `Staff #${t.assigned_by_id}`,
          role: t.assigned_by_role || (matchedEmp && matchedEmp.role) || 'staff',
          specialization: (matchedEmp && matchedEmp.specialization) || t.assigned_by_role || 'Task Dispatcher',
          category: 'other'
        });
      }
    });

    return list;
  }, [managers, designers, allEmployees, tasks]);

  // Org-wide Overdue & Deadline Monitoring (Excluding meal/tea breaks)
  // Org-wide Overdue & Deadline Monitoring (Excluding meal/tea breaks, strictly deterministic)
  const allActiveTasksWithDeadlines = useMemo(() => {
    return (tasks || [])
      .filter(t => t && t.status !== 'completed' && !isBreakTask(t))
      .map(t => ({ task: t, info: getTaskDeadlineInfo(t) }))
      .filter(item => item.info);
  }, [tasks, tick]);

  const overdueTasksOrgWide = useMemo(() => {
    return allActiveTasksWithDeadlines
      .filter(item => item.info.isOverdue)
      .sort((a, b) => {
        const timeA = a.info.deadlineDate ? a.info.deadlineDate.getTime() : 0;
        const timeB = b.info.deadlineDate ? b.info.deadlineDate.getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return Number(a.task.id) - Number(b.task.id);
      });
  }, [allActiveTasksWithDeadlines]);

  // Overdue Works Carousel State
  const [overdueCarouselIndex, setOverdueCarouselIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState('next');
  const [isOverdueCarouselPaused, setIsOverdueCarouselPaused] = useState(false);

  // Guarantee carousel index is always in bounds
  useEffect(() => {
    if (overdueTasksOrgWide.length === 0) {
      if (overdueCarouselIndex !== 0) setOverdueCarouselIndex(0);
    } else if (overdueCarouselIndex >= overdueTasksOrgWide.length) {
      setOverdueCarouselIndex(0);
    }
  }, [overdueTasksOrgWide.length, overdueCarouselIndex]);

  // Auto-advance carousel every 3.5 seconds (pauses on hover, resets cleanly on slide switch)
  useEffect(() => {
    if (isOverdueCarouselPaused || overdueTasksOrgWide.length <= 1) return;
    const timer = setTimeout(() => {
      setSlideDirection('next');
      setOverdueCarouselIndex(prev => (prev + 1) % overdueTasksOrgWide.length);
    }, 3500);
    return () => clearTimeout(timer);
  }, [isOverdueCarouselPaused, overdueCarouselIndex, overdueTasksOrgWide.length]);

  // Unaccepted / pending transfer requests count for tab notification badge
  const unacceptedTransfers = useMemo(() => {
    return (taskTransfers || []).filter(t => t.status === 'pending');
  }, [taskTransfers]);
  const unacceptedTransfersCount = unacceptedTransfers.length;

  const acceptedTransfersCount = useMemo(() => {
    return (taskTransfers || []).filter(t => t.status === 'accepted').length;
  }, [taskTransfers]);

  const declinedTransfersCount = useMemo(() => {
    return (taskTransfers || []).filter(t => t.status === 'declined').length;
  }, [taskTransfers]);

  // Processed transfer records: sorted with pending first, then filtered by active status filter
  const processedTransfersList = useMemo(() => {
    const list = [...(taskTransfers || [])];
    list.sort((a, b) => {
      const aPending = a.status === 'pending' ? 1 : 0;
      const bPending = b.status === 'pending' ? 1 : 0;
      if (bPending !== aPending) return bPending - aPending;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

    if (transferStatusFilter === 'pending') {
      return list.filter(t => t.status === 'pending');
    }
    if (transferStatusFilter === 'accepted') {
      return list.filter(t => t.status === 'accepted');
    }
    if (transferStatusFilter === 'declined') {
      return list.filter(t => t.status === 'declined');
    }
    return list;
  }, [taskTransfers, transferStatusFilter]);

  // ==========================================
  // Managing Director Kanban Task Pipeline State & Handlers
  // ==========================================
  const [pipelineDateFilterMode, setPipelineDateFilterMode] = useState('single');
  const [pipelineDateRangeStart, setPipelineDateRangeStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [pipelineDateRangeEnd, setPipelineDateRangeEnd] = useState(() => getLocalDateString());
  const [pipelineDeptFilter, setPipelineDeptFilter] = useState('all');
  const [pipelineDesignerFilter, setPipelineDesignerFilter] = useState('all');
  const [pipelineManagerFilter, setPipelineManagerFilter] = useState('all');
  const [pipelineDeadlineFilter, setPipelineDeadlineFilter] = useState('all');
  const [pipelineSearchQuery, setPipelineSearchQuery] = useState('');

  // Drag and Drop State for Managing Director Pipeline
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumnStatus, setDragOverColumnStatus] = useState(null);

  const handlePipelineDragStart = (e, taskId) => {
    e.dataTransfer.setData('text/plain', String(taskId));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTaskId(taskId);
  };

  const handlePipelineDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumnStatus(null);
  };

  const handlePipelineDragOver = (e, status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumnStatus !== status) {
      setDragOverColumnStatus(status);
    }
  };

  const handlePipelineDragLeave = (e, status) => {
    e.preventDefault();
    if (e.currentTarget && e.currentTarget.contains(e.relatedTarget)) {
      return;
    }
    if (dragOverColumnStatus === status) {
      setDragOverColumnStatus(null);
    }
  };

  const handlePipelineDrop = (e, targetStatus) => {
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
      onUpdateTaskStatus(taskId, 'incomplete', 'Incomplete / Blocked by Managing Director');
    } else if (targetStatus === 'pending' && task.status === 'completed') {
      if (onReopenTask) {
        onReopenTask(task, 'Reopened from Pipeline drag & drop');
      } else {
        onUpdateTaskStatus(taskId, 'pending');
      }
    } else {
      onUpdateTaskStatus(taskId, targetStatus);
    }
  };

  // Check if task belongs to active pipeline date filter
  const isPipelineTaskForDate = (t) => {
    if (!t) return false;

    // 1. All Dates
    if (pipelineDateFilterMode === 'all') return true;

    // 2. Date Range Mode
    if (pipelineDateFilterMode === 'range') {
      const start = pipelineDateRangeStart || '1970-01-01';
      const end = pipelineDateRangeEnd || '2099-12-31';
      const minDate = start <= end ? start : end;
      const maxDate = start <= end ? end : start;

      if (t.task_date && t.task_date >= minDate && t.task_date <= maxDate) return true;

      if (t.completed_at) {
        const compD = parseUtcDate(t.completed_at);
        if (compD && !isNaN(compD.getTime())) {
          const compDateStr = getLocalDateString(compD);
          if (compDateStr >= minDate && compDateStr <= maxDate) return true;
        }
      }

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

      if (t.status !== 'completed' && t.task_date && t.task_date <= maxDate) return true;

      const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
      const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
      const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;
      if (hasNoDeadline && t.status !== 'completed' && taskStartDate <= maxDate) return true;

      return false;
    }

    // 3. Single Date Mode (selectedDate)
    const targetDate = selectedDate || getLocalDateString();
    let completedOnSelectedDate = false;
    if (t.completed_at) {
      const compD = parseUtcDate(t.completed_at);
      if (compD && !isNaN(compD.getTime()) && getLocalDateString(compD) === targetDate) {
        completedOnSelectedDate = true;
      }
    }
    const hasLogsOnDate = (t.time_logs || []).some(log => {
      if (!log.start_time) return false;
      const logD = parseUtcDate(log.start_time);
      return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === targetDate;
    });

    const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
    const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
    const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;

    if (hasNoDeadline && t.status !== 'completed') {
      if (targetDate >= taskStartDate) return true;
    }

    return (
      t.task_date === targetDate ||
      completedOnSelectedDate ||
      hasLogsOnDate ||
      (t.task_date <= targetDate && t.status !== 'completed')
    );
  };

  // Pipeline deadline counts for urgency filter options
  const pipelineUrgentTasks = useMemo(() => {
    return (tasks || []).filter(t => {
      if (!t || t.status === 'completed' || isBreakTask(t)) return false;
      const dlInfo = getTaskDeadlineInfo(t);
      if (!dlInfo) return false;
      return dlInfo.isOverdue || (dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000);
    });
  }, [tasks]);

  const pipelineOverdueTasks = useMemo(() => {
    return (tasks || []).filter(t => {
      if (!t || t.status === 'completed' || isBreakTask(t)) return false;
      const dlInfo = getTaskDeadlineInfo(t);
      return dlInfo && dlInfo.isOverdue;
    });
  }, [tasks]);

  const pipelineApproachingTasks = useMemo(() => {
    return (tasks || []).filter(t => {
      if (!t || t.status === 'completed' || isBreakTask(t)) return false;
      const dlInfo = getTaskDeadlineInfo(t);
      return dlInfo && !dlInfo.isOverdue && dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000;
    });
  }, [tasks]);

  // Filtered tasks for Pipeline Kanban
  const pipelineFilteredTasks = useMemo(() => {
    return (tasks || []).filter(t => {
      if (!t || isBreakTask(t)) return false;
      if (!isPipelineTaskForDate(t)) return false;

      if (pipelineDeptFilter !== 'all') {
        const taskDesigner = (designers || []).find(d => Number(d.id) === Number(t.user_id));
        if (!taskDesigner || getDesignerDepartment(taskDesigner) !== pipelineDeptFilter) return false;
      }

      if (pipelineDesignerFilter !== 'all' && Number(t.user_id) !== Number(pipelineDesignerFilter)) return false;
      if (pipelineManagerFilter !== 'all') {
        if (pipelineManagerFilter === 'unassigned') {
          if (t.assigned_by_id) return false;
        } else if (String(t.assigned_by_id) !== String(pipelineManagerFilter)) {
          return false;
        }
      }

      if (pipelineDeadlineFilter !== 'all') {
        const dlInfo = getTaskDeadlineInfo(t);
        if (!dlInfo) return false;
        if (t.status === 'completed') return false;
        if (pipelineDeadlineFilter === 'overdue' && !dlInfo.isOverdue) return false;
        if (pipelineDeadlineFilter === 'approaching' && !(dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000)) return false;
        if (pipelineDeadlineFilter === 'urgent' && !(dlInfo.isOverdue || (dlInfo.diffMs > 0 && dlInfo.diffMs <= 2.5 * 3600 * 1000))) return false;
      }

      if (pipelineSearchQuery.trim()) {
        const q = pipelineSearchQuery.toLowerCase();
        const matchTitle = (t.title || '').toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchDesigner = (t.user_name || '').toLowerCase().includes(q);
        const matchManager = (t.assigned_by_name || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchDesigner && !matchManager) return false;
      }

      return true;
    });
  }, [
    tasks, designers, pipelineDateFilterMode, pipelineDateRangeStart, pipelineDateRangeEnd,
    selectedDate, pipelineDeptFilter, pipelineDesignerFilter, pipelineManagerFilter,
    pipelineDeadlineFilter, pipelineSearchQuery
  ]);

  const pipelinePendingTasks = useMemo(() => pipelineFilteredTasks.filter(t => t.status === 'pending'), [pipelineFilteredTasks]);
  const pipelineCompletedTasks = useMemo(() => pipelineFilteredTasks.filter(t => t.status === 'completed'), [pipelineFilteredTasks]);
  const pipelineIncompleteTasks = useMemo(() => pipelineFilteredTasks.filter(t => t.status === 'incomplete'), [pipelineFilteredTasks]);

  const renderPipelineDateFilter = () => (
    <div className={`flex flex-wrap items-center gap-2 border px-3 py-1.5 rounded-xl transition-all shadow-xs ${
      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
    }`}>
      <div className="flex items-center space-x-1.5 shrink-0">
        <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
        <select
          value={pipelineDateFilterMode}
          onChange={(e) => setPipelineDateFilterMode(e.target.value)}
          className={`bg-transparent text-xs font-bold focus:outline-none cursor-pointer pr-1 border-r ${
            isLight ? 'text-slate-800 border-slate-300' : 'text-[#e6edf3] border-[#30363d]'
          }`}
          title="Pipeline Date Filter Mode"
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
      {pipelineDateFilterMode === 'single' && (
        <div className="flex items-center space-x-2 shrink-0">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate && setSelectedDate(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="Pick date"
          />
          {selectedDate !== getLocalDateString() && (
            <button
              type="button"
              onClick={() => setSelectedDate && setSelectedDate(getLocalDateString())}
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
              title="Jump to Today"
            >
              Today
            </button>
          )}
        </div>
      )}

      {/* 2. Date Range Mode */}
      {pipelineDateFilterMode === 'range' && (
        <div className="flex items-center space-x-1.5 shrink-0">
          <input
            type="date"
            value={pipelineDateRangeStart}
            onChange={(e) => setPipelineDateRangeStart(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="From Date"
          />
          <span className="text-xs text-slate-400 font-bold px-0.5">to</span>
          <input
            type="date"
            value={pipelineDateRangeEnd}
            onChange={(e) => setPipelineDateRangeEnd(e.target.value)}
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
            title="To Date"
          />
          <button
            type="button"
            onClick={() => {
              const todayStr = getLocalDateString();
              setPipelineDateRangeStart(todayStr);
              setPipelineDateRangeEnd(todayStr);
            }}
            className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline border-l pl-2 border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
            title="Set Range to Today"
          >
            Today
          </button>
        </div>
      )}

      {/* 3. All Dates (All Time) Mode */}
      {pipelineDateFilterMode === 'all' && (
        <div className="flex items-center space-x-2 shrink-0">
          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            All Time
          </span>
          <button
            type="button"
            onClick={() => {
              setPipelineDateFilterMode('single');
              if (setSelectedDate) setSelectedDate(getLocalDateString());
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


  // Lock background scrolling when analytics pop-up modal is open
  useScrollLock(!!analyticsModalConfig);

  // 1-sec Ticker interval for live active timers on director screen
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Reset modal pagination to page 1 whenever filters change
  useEffect(() => {
    setModalMatrixPage(1);
    setModalLedgerPage(1);
  }, [modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, modalReportMode]);

  const openAnalyticsModal = (title, subtitle, filter = {}, badgeColor = 'blue') => {
    setModalSearchTerm('');
    setModalMatrixPage(1);
    setModalLedgerPage(1);
    setModalDesignerId(filter.designerId ? String(filter.designerId) : 'all');
    setAnalyticsModalConfig({ title, subtitle, filter, badgeColor });
    const isDailyReport = filter.isDailyReport || filter.sortWorkHours || (title && title.toLowerCase().includes('daily report') && !title.toLowerCase().includes('tasks audit'));
    if (isDailyReport) {
      setModalReportMode('daily-report');
      // Today's Work Report strictly defaults to today
      setModalDateScope(filter.dateScope || 'today');
      setModalSelectedDate(getLocalDateString());
    } else {
      setModalReportMode('table');
      // Default dateScope from filter if specified (e.g. 'today' for Today's Tasks), otherwise 'all'
      setModalDateScope(filter.dateScope || 'all');
      if (filter.dateScope === 'today') {
        setModalSelectedDate(getLocalDateString());
      }
    }
  };

  const closeAnalyticsModal = () => {
    setAnalyticsModalConfig(null);
    setModalSearchTerm('');
    setModalDesignerId('all');
    setModalDateScope('today');
    setModalSelectedDate(getLocalDateString());
  };

  const [reportBreakTasks, setReportBreakTasks] = useState([]);

  useEffect(() => {
    if (analyticsModalConfig && modalReportMode === 'daily-report') {
      fetch('/api/tasks?include_breaks=true')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setReportBreakTasks(data);
        })
        .catch(err => console.error('Error fetching report break tasks:', err));
    }
  }, [analyticsModalConfig, modalReportMode]);

  // Close analytics pop-up modal on Escape key press (registered in universal LIFO escape stack)
  useEscapeKey(closeAnalyticsModal, !!analyticsModalConfig);

  // Wheel boundary handler so scrolling inside analytics pop-up never scrolls underlying director dashboard
  const handleAnalyticsModalWheel = (e) => {
    e.stopPropagation();
    const el = e.currentTarget.querySelector('.overflow-y-auto');
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const isAtTop = scrollTop <= 0;
    const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1;
    if ((isAtTop && e.deltaY < 0) || (isAtBottom && e.deltaY > 0)) {
      e.preventDefault();
    }
  };

  const availableDatesWithWork = useMemo(() => {
    const dateMap = new Map();
    tasks.forEach((t) => {
      if (isBreakTask(t)) return;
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

  const modalTasks = React.useMemo(() => {
    if (!analyticsModalConfig || !analyticsModalConfig.filter) return [];
    const f = analyticsModalConfig.filter;

    const effectiveTasks = (modalReportMode === 'daily-report' && reportBreakTasks.length > 0)
      ? reportBreakTasks
      : tasks;

    const list = effectiveTasks.filter((t) => {
      // Exclude breaks and non-task activities unless viewing the daily report
      if (modalReportMode !== 'daily-report' && isBreakTask(t)) return false;
      // Date filter: matches if task has work logged on targetDate, is scheduled for targetDate, completed on targetDate, or carried over from prior dates
      if (f.isOverdue) {
        const dlInfo = getTaskDeadlineInfo(t);
        if (!dlInfo || !dlInfo.isOverdue || t.status === 'completed') return false;
      } else if (targetDateForModal) {
        if (!isTaskForDate(t, targetDateForModal)) return false;
      }
      // Status and priority filters apply to specific KPI audit modals, but NOT when viewing the holistic Daily Report
      if (modalReportMode !== 'daily-report') {
        if (f.excludeCompleted && t.status === 'completed') return false;
        if (!f.isOverdue && f.status && t.status !== f.status) return false;
        if (f.priority) {
          if (f.priority === 'high') {
            if (t.priority !== 'high' && t.is_midday !== 1) return false;
          } else {
            if (t.priority !== f.priority) return false;
          }
        }
        if (f.hasLoggedHours) {
          const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
          if (activeSecs <= 0) return false;
        }
      }
      if (f.managerId !== undefined) {
        if (f.managerId === 'unassigned') {
          if (t.assigned_by_id) return false;
        } else if (String(t.assigned_by_id) !== String(f.managerId)) {
          return false;
        }
      }
      if (modalDesignerId !== 'all') {
        if (String(t.user_id) !== String(modalDesignerId)) return false;
      } else if (modalReportMode !== 'daily-report' && f.designerId !== undefined && String(t.user_id) !== String(f.designerId)) {
        return false;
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

    // If viewing all dates, arrange date-wise descending first, then by active duration descending
    if (modalDateScope === 'all') {
      return [...list].sort((a, b) => {
        const dateA = a.task_date || (a.created_at ? a.created_at.split(' ')[0] : '');
        const dateB = b.task_date || (b.created_at ? b.created_at.split(' ')[0] : '');
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return getTaskActiveSeconds(b) - getTaskActiveSeconds(a);
      });
    }

    // If viewing working hours audit or leaderboard for a single date, rank from highest logged time to lowest
    if (f.isOverdue) {
      return [...list].sort((a, b) => {
        const infoA = getTaskDeadlineInfo(a);
        const infoB = getTaskDeadlineInfo(b);
        return (infoA?.diffMs || 0) - (infoB?.diffMs || 0);
      });
    }

    if (f.hasLoggedHours || f.sortWorkHours || analyticsModalConfig.badgeColor === 'amber') {
      return [...list].sort((a, b) => {
        const secA = targetDateForModal ? getTaskActiveSecondsForDate(a, targetDateForModal) : getTaskActiveSeconds(a);
        const secB = targetDateForModal ? getTaskActiveSecondsForDate(b, targetDateForModal) : getTaskActiveSeconds(b);
        return secB - secA;
      });
    }

    return list;
  }, [analyticsModalConfig, tasks, modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, targetDateForModal, tick]);

  // Chronological Timesheet Ledger flat rows (matching Image 2 mockup)
  const timesheetLedgerRows = React.useMemo(() => {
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
          const startMs = parseUtcDate(s.start_time)?.getTime() || new Date(s.start_time).getTime();
          const sDur = (isLive && s.start_time)
            ? Math.max(s.duration_seconds || 0, Math.floor((Date.now() - startMs) / 1000))
            : (s.duration_seconds || 0);
          const sDate = s.start_time ? formatIndianReportDate(s.start_time) : formatReportDate(t.task_date);
          rows.push({
            id: s.id || `${t.id}-${sIdx + 1}`,
            taskId: t.id,
            date: sDate,
            rawDate: s.start_time,
            designerName,
            clientName: isBreakActivity(s.activity_type, t.title) ? 'Lunch Break (Meal Intermission)' : (t.client_name || t.client || t.title),
            category: deptLabel,
            activityType: isBreakActivity(s.activity_type, t.title) ? 'Lunch Break' : (s.activity_type || (t.title.toLowerCase().includes('site visit') ? 'Site Visit' : t.title.toLowerCase().includes('workshop') ? 'Workshop' : t.title.toLowerCase().includes('meeting') ? 'Boss Meeting' : '2D Drawing')),
            startTime: formatTime12h(s.start_time),
            endTime: isLive ? 'Live Working' : (s.end_time ? formatTime12h(s.end_time) : 'Paused'),
            durationStr: formatDurationExact(sDur),
            durationSecs: sDur,
            status: isLive ? 'Live Working' : (s.end_time ? (isBreakActivity(s.activity_type, t.title) ? 'Break Concluded' : (t.status === 'completed' ? 'Delivered' : 'Paused')) : 'Paused')
          });
        });
      } else {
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
  }, [modalTasks, targetDateForModal, designers, tick]);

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

    // In Daily Report mode when viewing all designers, preload all active designers from roster
    if (modalReportMode === 'daily-report' && modalDesignerId === 'all') {
      (designers || []).filter(d => !d.role || d.role.toLowerCase() === 'designer').forEach(d => {
        const dId = String(d.id);
        map.set(dId, {
          designerId: dId,
          designerName: d.name,
          specialization: d.specialization || d.department || 'Graphic Designer',
          tasks: [],
          totalActiveSeconds: 0,
          completedCount: 0,
          pendingCount: 0,
        });
      });
    }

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
      // Do not count meal/tea breaks as delivered projects
      if (!isBreakTask(task)) {
        if (task.status === 'completed') {
          entry.completedCount += 1;
        } else {
          entry.pendingCount += 1;
        }
      }
    });

    // Sort tasks within each designer: tasks with logged time first (descending), then by id
    map.forEach((entry) => {
      entry.tasks.sort((a, b) => {
        const secA = dateScope ? getTaskActiveSecondsForDate(a, dateScope) : getTaskActiveSeconds(a);
        const secB = dateScope ? getTaskActiveSecondsForDate(b, dateScope) : getTaskActiveSeconds(b);
        if (secB !== secA) return secB - secA;
        return (b.id || 0) - (a.id || 0);
      });
    });

    // Sort designers: active designers first (by active seconds desc, then tasks count desc), followed alphabetically by name
    return Array.from(map.values()).sort((a, b) => {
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
        // Do not count meal/tea breaks as delivered projects
        if (!isBreakTask(task)) {
          if (task.status === 'completed') {
            group.completedCount += 1;
          } else {
            group.pendingCount += 1;
          }
        }
      });
    });

    // Sort dates descending (latest date first)
    const sorted = Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    // For each date, build grouped designers with seconds scoped to that date
    return sorted.map((dGroup) => ({
      ...dGroup,
      groupedDesigners: buildGroupedDesigners(dGroup.tasks, dGroup.date),
    }));
  }, [modalTasks, tick]);

  const reportWorkersLogged = useMemo(() => {
    return groupedDesigners.filter(d => d.totalActiveSeconds > 0 || d.tasks.length > 0).length;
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
  }, [modalTasks, targetDateForModal, tick]);

  const handleExportDailyReportExcel = () => {
    const scopeName = modalDateScope === 'all'
      ? 'All_Dates_DateWise'
      : (modalDateScope === 'today' ? 'Today' : (modalDateScope === 'yesterday' ? 'Yesterday' : (modalSelectedDate || 'Custom_Date')));
    const reportDateFormatted = activeDateScopeLabel;
    const nowFormatted = formatIndianTime(new Date(), true);

    // MODE 1: TIMESHEET LEDGER VIEW
    if (modalReportMode === 'timesheet-ledger') {
      const totalLedgerSecs = timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0);
      const designerTag = modalDesignerId !== 'all' ? `_${(designers.find(d => Number(d.id) === Number(modalDesignerId))?.name || 'Designer').replace(/\s+/g, '_')}` : '';

      const summaryBlock = [
        ['DESIGN TIME TRACKER - TIMESHEET LEDGER AUDIT REPORT'],
        ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
        ['Total Sessions Logged:', timesheetLedgerRows.length, '', 'Cumulative Total Duration:', `${formatDurationExact(totalLedgerSecs)} (${formatHours(totalLedgerSecs)})`],
        [] // Blank spacing row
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
        '',
        '',
        '',
        'CUMULATIVE TOTAL TIME:',
        '',
        '',
        '',
        '',
        formatDurationExact(totalLedgerSecs),
        `${timesheetLedgerRows.length} sessions`
      ];

      const filename = `Design_Timesheet_Ledger${designerTag}_${scopeName}.xlsx`;
      exportAoaToExcel(filename, 'Timesheet Ledger', [...summaryBlock, headers, ...dataRows, footerRow]);
      return;
    }

    // MODE 2: MATRIX TABLE VIEW
    if (modalReportMode === 'table') {
      const summaryBlock = [
        ['DESIGN TIME TRACKER - MATRIX DISPATCH OVERVIEW'],
        ['Report Period:', reportDateFormatted, '', 'Generated At (IST):', nowFormatted],
        ['Total Dispatches Displayed:', modalTasks.length, '', 'Cumulative Work Duration:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`],
        []
      ];

      const headers = [
        '# ID',
        'Task Title',
        'Designer Name',
        'Specialization',
        'Department',
        'Priority',
        'Scheduled Date',
        'Start Time (IST)',
        'End Time (IST)',
        'Duration',
        'Status',
        'Description / Notes'
      ];

      const dataRows = modalTasks.map((t, idx) => {
        const designerObj = designers.find(d => String(d.id) === String(t.user_id));
        const dept = getDesignerDepartment(designerObj || { specialization: t.user_specialization });
        const deptLabel = dept === 'interior' ? 'Interior & Exterior' : 'Signage';
        const activeSecs = targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t);
        const sessions = getTaskSessionsForDate(t, targetDateForModal);
        
        let startTime = 'N/A';
        let endTime = 'N/A';
        let statusStr = 'Queued';

        if (sessions.length > 0) {
          startTime = formatTime12h(sessions[0].start_time);
          const lastSession = sessions[sessions.length - 1];
          if (!lastSession.end_time && t.timer_status === 'running') {
            endTime = 'Live Working';
            statusStr = 'Live Working';
          } else if (lastSession.end_time) {
            endTime = formatTime12h(lastSession.end_time);
            statusStr = t.status === 'completed' ? 'Delivered' : (t.timer_status === 'paused' ? 'Paused' : 'Paused');
          } else {
            endTime = 'Paused';
            statusStr = 'Paused';
          }
        } else {
          if (t.first_started_at) startTime = formatTime12h(t.first_started_at);
          if (t.status === 'completed' && t.completed_at) {
            endTime = formatTime12h(t.completed_at);
            statusStr = 'Delivered';
          } else if (t.timer_status === 'running') {
            endTime = 'Live Working';
            statusStr = 'Live Working';
          } else if (t.timer_status === 'paused') {
            endTime = 'Paused';
            statusStr = 'Paused';
          } else if (t.status === 'incomplete') {
            endTime = 'Incomplete';
            statusStr = `Incomplete${t.reason ? ' (' + t.reason + ')' : ''}`;
          } else if (t.status === 'completed') {
            endTime = 'Completed';
            statusStr = 'Delivered';
          } else {
            endTime = 'Queued';
            statusStr = 'Queued';
          }
        }

        if (t.status === 'completed') statusStr = 'Delivered';
        else if (t.status === 'incomplete') statusStr = `Incomplete${t.reason ? ' (' + t.reason + ')' : ''}`;

        return [
          t.id || (idx + 1),
          t.title || '',
          t.user_name || 'Unassigned',
          t.user_specialization || 'Graphic Designer',
          deptLabel,
          (t.priority || 'medium').toUpperCase(),
          t.task_date || '',
          startTime,
          endTime,
          activeSecs > 0 ? formatDurationExact(activeSecs) : '0h 00m 00s',
          statusStr,
          (t.description || '').replace(/\r?\n/g, ' ')
        ];
      });

      const footerRow = [
        '',
        'TOTAL CUMULATIVE TIME:',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        formatDurationExact(reportTotalSeconds),
        `${modalTasks.length} tasks`,
        ''
      ];

      const filename = `Design_Time_Tracker_Matrix_${scopeName}.xlsx`;
      exportAoaToExcel(filename, 'Matrix Overview', [...summaryBlock, headers, ...dataRows, footerRow]);
      return;
    }

    // MODE 3: DAILY REPORT VIEW (Default & Matches User Screenshot Table)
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
        const isBreak = isBreakActivity(entry.activityType, entry.taskTitle);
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
    } else if (modalReportMode === 'daily-report') {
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
                <div style="font-size: 13px; font-weight: 900; color: #1e40af;">${group.designerName}</div>
                <div style="font-size: 10px; color: #64748b; font-weight: normal; margin-top: 2px;">${group.specialization}</div>
                <div style="margin-top: 6px; padding: 3px 6px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 4px; font-family: monospace; font-size: 11px; font-weight: bold; color: #1e40af; width: fit-content;">
                  Logged: ${formatDurationExact(group.totalActiveSeconds)}
                </div>
                <div style="font-size: 9px; color: #64748b; margin-top: 4px;">
                  ${entries.length} sessions &bull; ${group.completedCount} delivered
                </div>
              </td>
            ` : '';

            const isBreak = isBreakActivity(entry.activityType, entry.taskTitle);
            const liveStr = isBreak
              ? (entry.isLive ? '<span style="color: #d97706; font-weight: bold;">On Lunch Break</span>' : entry.endTime)
              : (entry.isLive ? '<span style="color: #16a34a; font-weight: bold;">Live Working</span>' : entry.endTime);

            html += `
              <tr style="${eIdx === entries.length - 1 ? 'border-bottom: 2px solid #cbd5e1;' : 'border-bottom: 1px solid #e2e8f0;'}">
                ${designerCell}
                <td style="padding: 8px;">
                  <div style="font-weight: 800; font-size: 11.5px; color: #0f172a;">${isBreak ? '🍽️ Lunch Break' : entry.taskTitle}</div>
                  ${!isBreak && entry.clientName ? `<div style="font-size: 10px; color: #2563eb; font-weight: bold; margin-top: 1px;">Client: ${entry.clientName}</div>` : ''}
                  <div style="margin-top: 3px; font-size: 9px;">
                    ${isBreak ? `
                      <span style="background: #fef3c7; padding: 1px 5px; border-radius: 3px; border: 1px solid #fde68a; color: #92400e; font-weight: bold; margin-right: 4px;">🍽️ Meal Break</span>
                      <span style="color: #64748b; font-weight: bold;">${entry.isLive ? 'On Lunch Break' : 'Break Concluded'}</span>
                    ` : `
                      ${entry.totalSessionsForTask > 1 ? `<span style="background: #f1f5f9; padding: 1px 4px; border-radius: 3px; border: 1px solid #cbd5e1; font-weight: bold; margin-right: 4px;">Session #${entry.sessionIndex}</span>` : ''}
                      ${entry.activityType ? `<span style="background: #eff6ff; padding: 1px 5px; border-radius: 3px; border: 1px solid #bfdbfe; color: #1e40af; font-weight: bold; margin-right: 4px;">${entry.activityType}</span>` : ''}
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
            <tr style="background: #f0fdf4; font-weight: bold; border-bottom: 2px solid #2563eb;">
              <td colspan="2" style="padding: 6px 8px; font-size: 10.5px; color: #1e3a8a;">
                Subtotal &bull; ${group.designerName} (${entries.length} sessions &bull; ${group.completedCount} delivered)
              </td>
              <td colspan="2" style="text-align: right; padding: 6px 8px; font-size: 10px; text-transform: uppercase; color: #1e40af;">
                Total Time:
              </td>
              <td style="padding: 6px 8px; font-family: monospace; font-weight: 900; font-size: 12px; text-align: right; color: #1e40af;">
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
              <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <strong style="color: #1e3a8a; font-size: 13px;">📅 ${dGroup.dateFormatted || formatReportDate(dGroup.date)}</strong>
                <span style="font-size: 11px; color: #1e40af; font-weight: bold;">
                  Total: ${formatDurationExact(dGroup.totalActiveSeconds)} • ${dGroup.groupedDesigners.length} Designers • ${dGroup.completedCount} Delivered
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
                <td style="padding: 10px 8px; font-size: 11px; color: #64748b;">${reportWorkersLogged} Designers Logged • ${modalTasks.length} Dispatches</td>
                <td colspan="2" style="text-align: right; padding: 10px 8px; font-size: 11px; text-transform: uppercase;">Cumulative Work Time:</td>
                <td style="padding: 10px 8px; text-align: right; font-family: monospace; font-size: 14px; color: #1e40af; white-space: nowrap;">${formatDurationExact(reportTotalSeconds)}</td>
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
    } else {
      let tableRowsHtml = '';
      if (modalTasks.length === 0) {
        tableRowsHtml = '<tr><td colspan="6" style="text-align: center; padding: 24px;">No records match this filter.</td></tr>';
      } else {
        modalTasks.forEach(t => {
          const activeSecs = getTaskActiveSeconds(t);
          tableRowsHtml += `
            <tr>
              <td>
                <div class="task-title">${t.title || 'Untitled Task'}</div>
                ${t.description ? `<div class="task-desc">${t.description}</div>` : ''}
              </td>
              <td>${t.assigned_by_name || 'Front Office'}</td>
              <td>${t.user_name || 'Unassigned'}</td>
              <td>${t.task_date || 'N/A'}</td>
              <td>${t.status === 'completed' ? 'Delivered' : t.status === 'incomplete' ? 'Incomplete' : 'In Progress'}</td>
              <td class="duration-cell">${activeSecs > 0 ? formatDurationExact(activeSecs) : '0s'}</td>
            </tr>
          `;
        });
      }

      bodyContent = `
        <div class="header-banner">
          <h1>${analyticsModalConfig ? analyticsModalConfig.title : 'Dispatch Matrix Report'}</h1>
          <div class="date-line">Date: ${reportDateFormatted} &bull; Total: ${modalTasks.length} Dispatches</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Task Title & Details</th>
              <th>Assigned By</th>
              <th>Assigned To</th>
              <th>Scheduled Date</th>
              <th>Status</th>
              <th>Active Hours</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      `;
    }

    const printHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Design Time Tracker Daily Report - ${reportDateFormatted}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            margin: 0;
            padding: 0;
            color: #0f172a;
            background: #ffffff;
            font-size: 11px;
          }
          .header-banner {
            background: #1e3a8a !important;
            color: #ffffff !important;
            padding: 16px 20px;
            border-radius: 8px;
            text-align: center;
            margin-bottom: 16px;
          }
          .header-banner h1 {
            margin: 0 0 4px 0;
            font-size: 20px;
            font-weight: 900;
            letter-spacing: -0.5px;
            color: #ffffff !important;
          }
          .header-banner .date-line {
            font-size: 12px;
            font-weight: 600;
            color: #bfdbfe !important;
          }
          .kpi-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            margin-bottom: 18px;
          }
          .kpi-card {
            border: 1px solid #cbd5e1;
            border-top: 4px solid #3b82f6;
            border-radius: 8px;
            padding: 10px 12px;
            text-align: center;
            background: #f8fafc !important;
          }
          .kpi-card.blue { border-top-color: #2563eb !important; }
          .kpi-card.green { border-top-color: #10b981 !important; }
          .kpi-card.red { border-top-color: #ef4444 !important; }
          .kpi-card.amber { border-top-color: #f59e0b !important; }
          .kpi-label {
            font-size: 9.5px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #64748b;
            margin-bottom: 4px;
          }
          .kpi-value {
            font-size: 24px;
            font-weight: 900;
            line-height: 1.1;
          }
          .kpi-card.blue .kpi-value { color: #1d4ed8; }
          .kpi-card.green .kpi-value { color: #047857; }
          .kpi-card.red .kpi-value { color: #b91c1c; }
          .kpi-card.amber .kpi-value { color: #b45309; }
          .kpi-sub {
            font-size: 9px;
            color: #64748b;
            margin-top: 3px;
          }
          .section-header {
            font-size: 13px;
            font-weight: 900;
            color: #1e3a8a;
            margin: 0 0 10px 0;
            padding-bottom: 5px;
            border-bottom: 2px solid #2563eb;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10.5px;
          }
          thead {
            display: table-header-group;
          }
          tr {
            page-break-inside: avoid;
          }
          th {
            background: #f1f5f9 !important;
            color: #1e3a8a !important;
            font-weight: 800;
            text-align: left;
            padding: 8px 10px;
            border: 1px solid #cbd5e1;
            font-size: 10px;
            text-transform: uppercase;
          }
          td {
            padding: 7px 10px;
            border: 1px solid #cbd5e1;
            vertical-align: middle;
          }
          td.designer-cell {
            background: #f8fafc !important;
            font-weight: 800;
            color: #1d4ed8;
            vertical-align: top;
          }
          .designer-sub {
            font-size: 9px;
            color: #64748b;
            font-weight: 500;
            margin-top: 1px;
          }
          .designer-time {
            display: inline-block;
            margin-top: 4px;
            padding: 2px 6px;
            background: #fef3c7 !important;
            border: 1px solid #fde68a;
            border-radius: 4px;
            color: #92400e !important;
            font-weight: 700;
            font-family: monospace;
            font-size: 9.5px;
          }
          .task-title {
            font-weight: 800;
            color: #0f172a;
            font-size: 11px;
          }
          .task-desc {
            font-size: 9.5px;
            color: #64748b;
            margin-top: 1px;
          }
          .badge {
            display: inline-block;
            font-size: 8.5px;
            font-weight: 800;
            padding: 1px 5px;
            border-radius: 4px;
            margin-right: 4px;
            margin-top: 2px;
            border: 1px solid transparent;
          }
          .badge-urgent { background: #fef3c7 !important; color: #92400e !important; border-color: #fde68a; }
          .badge-high { background: #ffe4e6 !important; color: #be123c !important; border-color: #fecdd3; }
          .badge-medium { background: #eff6ff !important; color: #1d4ed8 !important; border-color: #bfdbfe; }
          .badge-low { background: #ecfdf5 !important; color: #047857 !important; border-color: #a7f3d0; }
          .badge-delivered { background: #dcfce7 !important; color: #15803d !important; border-color: #bbf7d0; }
          .time-cell {
            font-family: monospace;
            font-weight: 600;
            white-space: nowrap;
            font-size: 10px;
          }
          .duration-cell {
            font-family: monospace;
            font-weight: 800;
            white-space: nowrap;
            color: #0f172a;
          }
          .report-footer {
            margin-top: 16px;
            padding-top: 8px;
            border-top: 1px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            font-size: 9px;
            color: #94a3b8;
          }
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
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2000);
    }, 350);
  };

  const navigateToMatrix = (filters = {}) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', 'matrix');
      ['status', 'priority', 'manager', 'designer', 'deadline', 'search'].forEach((key) => {
        if (filters[key] === undefined) {
          next.delete(key);
        } else if (filters[key] === 'all' || filters[key] === '' || filters[key] === null) {
          next.delete(key);
        } else {
          next.set(key, String(filters[key]));
        }
      });
      return next;
    }, { replace: true });
  };

  const setActiveTab = (tabName, extraParams = {}) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tabName);
      Object.entries(extraParams).forEach(([k, v]) => {
        if (v === null || v === undefined || v === 'all' || v === '') {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      });
      return next;
    }, { replace: true });
  };

  const setSelectedStatusFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('status');
      else next.set('status', val);
      return next;
    }, { replace: true });
  };

  const setSelectedPriorityFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('priority');
      else next.set('priority', val);
      return next;
    }, { replace: true });
  };

  const setSelectedManagerFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('manager');
      else next.set('manager', val);
      return next;
    }, { replace: true });
  };

  const setSelectedDesignerFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('designer');
      else next.set('designer', val);
      return next;
    }, { replace: true });
  };

  const setSelectedDateFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('dateScope');
      else next.set('dateScope', val);
      return next;
    }, { replace: true });
  };

  const setSelectedDeadlineFilter = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (val === 'all' || !val) next.delete('deadline');
      else next.set('deadline', val);
      return next;
    }, { replace: true });
  };

  const setSearchTerm = (val) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!val) next.delete('search');
      else next.set('search', val);
      return next;
    }, { replace: true });
  };

  // Calculate High-level Executive KPI Metrics (Breaks are non-task meal intermissions)
  const todayStr = getLocalDateString();
  const todayTasks = tasks.filter(t => !isBreakTask(t) && isTaskForDate(t, todayStr));
  const todayTasksCount = todayTasks.length;
  const totalTasksCount = tasks.filter(t => !isBreakTask(t)).length;
  const completedTasksCount = tasks.filter((t) => !isBreakTask(t) && t.status === 'completed').length;
  const todayCompletedCount = todayTasks.filter((t) => t.status === 'completed').length;
  const pendingTasksCount = tasks.filter((t) => !isBreakTask(t) && t.status === 'pending').length;
  const incompleteTasksCount = tasks.filter((t) => !isBreakTask(t) && t.status === 'incomplete').length;
  const urgentTasksCount = tasks.filter((t) => !isBreakTask(t) && (t.is_midday === 1 || t.priority === 'high') && t.status !== 'completed').length;
  const overallCompletionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  const totalOrganizationActiveSeconds = useMemo(() => {
    let sum = 0;
    designers.forEach((d) => {
      const uTasks = getUserAssociatedTasks(tasks, d.id);
      sum += getPersonDeduplicatedActiveSeconds(uTasks, { userId: d.id });
    });
    return sum;
  }, [tasks, designers, tick]);

  const todayOrganizationActiveSeconds = useMemo(() => {
    const todayStr = getLocalDateString();
    let sum = 0;
    designers.forEach((d) => {
      const uTasks = getUserAssociatedTasks(tasks, d.id);
      sum += getPersonDeduplicatedActiveSeconds(uTasks, { startDate: todayStr, endDate: todayStr, userId: d.id });
    });
    return sum;
  }, [tasks, designers, tick]);

  // Filter Tasks for the "Who Assigned What to Whom" Audit Matrix
  const filteredTasks = useMemo(() => {
    const list = tasks.filter((t) => {
      // Exclude breaks from the task assignment audit matrix
      if (isBreakTask(t)) return false;
      // Manager filter (by assigned_by_id or assigned_by_name)
      if (selectedManagerFilter !== 'all') {
        if (selectedManagerFilter === 'unassigned') {
          if (t.assigned_by_id) return false;
        } else {
          if (String(t.assigned_by_id) !== String(selectedManagerFilter)) return false;
        }
      }

      // Designer filter
      if (selectedDesignerFilter !== 'all') {
        if (String(t.user_id) !== String(selectedDesignerFilter)) return false;
      }

      // Status filter
      if (selectedStatusFilter !== 'all') {
        if (t.status !== selectedStatusFilter) return false;
      }

      // Priority filter
      if (selectedPriorityFilter !== 'all') {
        if (t.priority !== selectedPriorityFilter) return false;
      }

      // Scheduled Date filter
      if (selectedDateFilter !== 'all') {
        const tDate = t.task_date || '';
        if (!tDate) return false;

        if (/^\d{4}-\d{2}-\d{2}$/.test(selectedDateFilter)) {
          if (tDate !== selectedDateFilter) return false;
        } else {
          const now = new Date();
          const todayStr = now.toISOString().split('T')[0];

          if (selectedDateFilter === 'today') {
            if (tDate !== todayStr) return false;
          } else if (selectedDateFilter === 'yesterday') {
            const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
            const yStr = y.toISOString().split('T')[0];
            if (tDate !== yStr) return false;
          } else if (selectedDateFilter === 'tomorrow') {
            const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            const tomStr = tom.toISOString().split('T')[0];
            if (tDate !== tomStr) return false;
          } else if (selectedDateFilter === 'this_week') {
            const day = now.getDay();
            const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
            const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (6 - day));
            const startStr = startOfWeek.toISOString().split('T')[0];
            const endStr = endOfWeek.toISOString().split('T')[0];
            if (tDate < startStr || tDate > endStr) return false;
          } else if (selectedDateFilter === 'this_month') {
            const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            if (!tDate.startsWith(currentYearMonth)) return false;
          }
        }
      }

      // Deadline filter
      if (selectedDeadlineFilter !== 'all') {
        if (selectedDeadlineFilter === 'standard') {
          if (t.deadline_at) return false;
        } else {
          const dlInfo = getTaskDeadlineInfo(t);
          if (!dlInfo) return false;
          const isCompleted = t.status === 'completed';

          if (selectedDeadlineFilter === 'overdue') {
            if (!dlInfo.isOverdue || isCompleted) return false;
          } else {
            if (isCompleted) return false;
            const d = dlInfo.deadlineDate;
            if (!d || isNaN(d.getTime())) return false;
            const now = new Date();

            if (selectedDeadlineFilter === 'today') {
              if (d.toDateString() !== now.toDateString()) return false;
            } else if (selectedDeadlineFilter === 'tomorrow') {
              const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
              if (d.toDateString() !== tomorrow.toDateString()) return false;
            } else if (selectedDeadlineFilter === 'upcoming') {
              const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
              if (d.getTime() < now.getTime() || d.getTime() > nextWeek.getTime()) return false;
            }
          }
        }
      }

      // Search term (title, description, designer name, manager name)
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchTitle = (t.title || '').toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchDesigner = (t.user_name || '').toLowerCase().includes(q);
        const matchManager = (t.assigned_by_name || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchDesigner && !matchManager) return false;
      }

      return true;
    });

    if (selectedDeadlineFilter === 'overdue') {
      return [...list].sort((a, b) => {
        const infoA = getTaskDeadlineInfo(a);
        const infoB = getTaskDeadlineInfo(b);
        return (infoA?.diffMs || 0) - (infoB?.diffMs || 0);
      });
    }

    return list;
  }, [tasks, selectedManagerFilter, selectedDesignerFilter, selectedStatusFilter, selectedPriorityFilter, selectedDeadlineFilter, selectedDateFilter, searchTerm]);

  // Matrix Pagination Calculations (30 / 50 / 100 / All tasks per page)
  const matrixTotalTasksCount = filteredTasks.length;
  const isPageAll = matrixPageSize === 'all';
  const effectivePageSize = isPageAll ? (matrixTotalTasksCount || 1) : Number(matrixPageSize);
  const totalPages = isPageAll ? 1 : Math.ceil(matrixTotalTasksCount / effectivePageSize) || 1;
  const validCurrentPage = Math.min(Math.max(1, matrixCurrentPage), totalPages);

  const paginatedTasks = useMemo(() => {
    if (isPageAll) return filteredTasks;
    const start = (validCurrentPage - 1) * effectivePageSize;
    return filteredTasks.slice(start, start + effectivePageSize);
  }, [filteredTasks, validCurrentPage, effectivePageSize, isPageAll]);

  const startTaskIndex = matrixTotalTasksCount === 0 ? 0 : (validCurrentPage - 1) * effectivePageSize + 1;
  const endTaskIndex = isPageAll ? matrixTotalTasksCount : Math.min(validCurrentPage * effectivePageSize, matrixTotalTasksCount);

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
          const startMs = parseUtcDate(s.start_time)?.getTime() || new Date(s.start_time).getTime();
          const sDur = (isLive && s.start_time)
            ? Math.max(s.duration_seconds || 0, Math.floor((Date.now() - startMs) / 1000))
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
        const hasLoggedHoursOnly = Boolean(analyticsModalConfig?.filter?.hasLoggedHours);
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
            const isBreak = isBreakActivity(entry.activityType, entry.taskTitle);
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
                  {entry.task && (
                    <button
                      type="button"
                      onClick={() => setSelectedDetailsTask(entry.task)}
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

  return (
    <div class="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6">
      
      {/* Managing Director Executive Header Banner */}
      <div class={`p-3.5 sm:p-4 lg:p-5 rounded-2xl sm:rounded-3xl border shadow-lg relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div class={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div class={`absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div class="space-y-1 sm:space-y-1.5">
            <div class="flex items-center space-x-2.5">
              <div class={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                isLight
                  ? 'bg-amber-50 text-amber-600 border-amber-200/80 shadow-2xs'
                  : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-400/30 text-amber-400'
              }`}>
                <Building2 class="w-4 h-4" />
              </div>
              <div class={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-sm ${
                isLight
                  ? 'bg-amber-50/80 border-amber-200/80 text-amber-700 shadow-2xs'
                  : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}>
                <Sparkles class="w-3 h-3 mr-1 text-amber-500" />
                <span>Designer Section</span>
              </div>
            </div>

            <h1 class={`text-base sm:text-lg lg:text-xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              Executive Operations & Work Oversight
            </h1>
            <p class={`text-[11px] sm:text-xs max-w-2xl lg:max-w-3xl font-normal leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              Complete organization-wide visibility into Management Staff task allocations, designer workload execution, real-time hours, and peer work delegation audit trails.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-auto">
            <button
              onClick={() => navigate('/management/reports')}
              title="View operational reports forwarded by the 4 Tier-1 Executives"
              class={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer ios-btn-spring ${
                isLight
                  ? 'border-amber-300 bg-amber-50/80 hover:bg-amber-100/90 text-amber-900 shadow-2xs'
                  : 'border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
              }`}
            >
              <FileText class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Tier-1 Reports</span>
              <span class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-500 text-white shadow-xs">
                4
              </span>
            </button>

            <button
              onClick={onOpenAddDesignerModal}
              class={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer ios-btn-spring ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs'
                  : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <UserPlus class="w-3.5 h-3.5" />
              <span>Add Profile</span>
            </button>

            <button
              onClick={() => onOpenTaskModal()}
              class="px-3.5 sm:px-4 py-1.5 sm:py-2 btn-premium-primary text-white text-xs font-extrabold rounded-xl shadow-md shadow-amber-500/25 flex items-center justify-center space-x-1.5 transition cursor-pointer ios-btn-spring"
            >
              <Plus class="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Assign Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Executive Key Performance Indicators (KPI) Cards - Enterprise Luxury Polish */}
      <div class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        
        {/* Total Tasks Dispatched */}
        <div 
          onClick={() => {
            if (activeTab === 'matrix') {
              setSelectedDateFilter('all');
              setSelectedStatusFilter('all');
              setSelectedPriorityFilter('all');
              setSelectedDeadlineFilter('all');
            }
            openAnalyticsModal("Organization Tasks Audit", `Audit of all ${totalTasksCount} tasks (${todayTasksCount} today & carried over)`, { dateScope: 'all' }, 'amber');
          }}
          title={`Click to view all tasks (${totalTasksCount} total, ${todayTasksCount} today & carried over)`}
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          } ${
            activeTab === 'matrix' && selectedStatusFilter === 'all' && selectedPriorityFilter === 'all' && selectedManagerFilter === 'all' && selectedDesignerFilter === 'all'
              ? 'ring-2 ring-amber-500/50 border-amber-500/80 shadow-lg shadow-amber-500/10'
              : ''
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Total Tasks</span>
            <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Layers class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{totalTasksCount}</div>
          <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
            <span class="font-bold text-amber-600 dark:text-amber-400 font-mono">{todayTasksCount}</span> today & carried over
          </div>
        </div>

        {/* Active Management Staffs */}
        <div 
          onClick={() => setIsManagementStaffsModalOpen(true)}
          title="Click to view all Management Staffs in a pop-up window"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Management Staffs</span>
            <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <ShieldCheck class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{managers.length}</div>
          <div class="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1">Management Staffs</div>
        </div>

        {/* Designer Count */}
        <div 
          onClick={() => setActiveTab('roster')}
          title="Click to view Designers Roster & Live Status"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Designers</span>
            <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{designers.length}</div>
          <div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">Active Designers</div>
        </div>

        {/* Completion Rate % */}
        <div 
          onClick={() => {
            if (activeTab === 'matrix') {
              setSelectedStatusFilter('completed');
            }
            openAnalyticsModal('Completed Tasks Breakdown', 'Org-wide completed tasks overview', { status: 'completed' }, 'emerald');
          }}
          title="Click to view completed tasks breakdown"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          } ${
            activeTab === 'matrix' && selectedStatusFilter === 'completed' 
              ? 'ring-2 ring-emerald-500/50 border-emerald-500/80 shadow-lg shadow-emerald-500/10' 
              : ''
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Completed</span>
            <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">{overallCompletionRate}%</div>
          <div class="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full mt-2.5 overflow-hidden">
            <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500" style={{ width: `${overallCompletionRate}%` }} />
          </div>
          <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
            <span>{completedTasksCount} of {totalTasksCount} done</span>
            <span class="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">({todayCompletedCount} today)</span>
          </div>
        </div>

        {/* Total Logged Hours */}
        <div 
          onClick={() => openAnalyticsModal('Design Time Tracker Daily Report', 'Daily time tracking and designer daily tasks report', { sortWorkHours: true }, 'amber')}
          title="Click to view Design Time Tracker Daily Report"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group col-span-2 sm:col-span-2 md:col-span-2 lg:col-span-2 xl:col-span-1 ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Productivity Time</span>
            <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock class="w-4 h-4" />
            </div>
          </div>
          <div class="text-2xl md:text-3xl font-heading font-black font-mono tracking-tight text-amber-600 dark:text-amber-400">{formatDurationExact(todayOrganizationActiveSeconds)}</div>
          <div class="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 flex items-center justify-between">
            <span>Today's Hours</span>
            <span class="text-[10px] text-slate-400 font-mono font-medium">({formatHours(todayOrganizationActiveSeconds)})</span>
          </div>
        </div>

        {/* Mid-Day Urgent Job Alerts */}
        <div 
          onClick={() => openAnalyticsModal('Active High Priority & Urgent Tasks', 'Emergency mid-day pushes & high priority task dispatches (Active / Pending)', { priority: 'high', excludeCompleted: true }, 'rose')}
          title="Click to view pop-up details of urgent & high priority tasks"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          } ${
            activeTab === 'matrix' && selectedPriorityFilter === 'high' 
              ? 'ring-2 ring-rose-500/50 border-rose-500/80 shadow-lg shadow-rose-500/10' 
              : ''
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Urgent Push</span>
            <div class="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-rose-600 dark:text-rose-400">{urgentTasksCount}</div>
          <div class="text-[11px] font-bold text-rose-500 mt-1">
            {urgentTasksCount > 0 ? 'Emergency / High' : 'All Urgent Completed'}
          </div>
        </div>

        {/* Overdue Works KPI Card */}
        <div 
          onClick={() => {
            openAnalyticsModal(
              'Overdue Deliverables Audit',
              'Org-wide task dispatches past target delivery deadline requiring executive action',
              { isOverdue: true },
              'rose'
            );
            setModalReportMode('table');
            setModalDateScope('all');
          }}
          title="Click to view comprehensive executive audit of overdue tasks"
          class={`p-4 rounded-[22px] border transition-all duration-200 cursor-pointer relative overflow-hidden group ios-card-interactive ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#161b22]/95 border-[#30363d]'
          } ${
            activeTab === 'matrix' && selectedDeadlineFilter === 'overdue'
              ? 'ring-2 ring-rose-500/50 border-rose-500/80 shadow-lg shadow-rose-500/10' 
              : ''
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">Overdue Works</span>
            <div class={`w-8 h-8 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
              overdueTasksOrgWide.length > 0
                ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/30'
                : 'bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400'
            }`}>
              <AlertTriangle class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black font-mono tracking-tight text-rose-600 dark:text-rose-400">
            {overdueTasksOrgWide.length}
          </div>
          <div class="text-[11px] font-bold text-rose-500 mt-1 flex items-center justify-between">
            <span>{overdueTasksOrgWide.length > 0 ? 'Action Required' : 'All On Track'}</span>
            {overdueTasksOrgWide.length > 0 && (
              <span class="text-[10px] bg-rose-500/10 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 rounded font-mono font-bold border border-rose-500/20">
                Past Deadline
              </span>
            )}
          </div>
        </div>

      </div>

      {/* EXECUTIVE OVERDUE & CRITICAL DEADLINE ALERT BANNER (CAROUSEL) */}
      {overdueTasksOrgWide.length > 0 && (() => {
        const safeIndex = overdueCarouselIndex < overdueTasksOrgWide.length ? overdueCarouselIndex : 0;

        const handlePrev = (e) => {
          e.stopPropagation();
          setSlideDirection('prev');
          setOverdueCarouselIndex(prev => (prev - 1 + overdueTasksOrgWide.length) % overdueTasksOrgWide.length);
        };

        const handleNext = (e) => {
          e.stopPropagation();
          setSlideDirection('next');
          setOverdueCarouselIndex(prev => (prev + 1) % overdueTasksOrgWide.length);
        };

        return (
          <div 
            onMouseEnter={() => setIsOverdueCarouselPaused(true)}
            onMouseLeave={() => setIsOverdueCarouselPaused(false)}
            class="space-y-2.5"
          >
            {/* Header row: Outside of carousel with Audit All Overdue Works button */}
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <div class="flex items-center space-x-2.5">
                <div class="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/25 animate-pulse">
                  <AlertTriangle class="w-4 h-4" />
                </div>
                <div class="flex items-center space-x-2 flex-wrap">
                  <span class="text-xs font-black tracking-wider uppercase font-heading text-rose-700 dark:text-rose-400">
                    EXECUTIVE OVERDUE DELIVERABLES ALERT
                  </span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-black font-mono bg-rose-600 text-white shadow-sm">
                    {overdueTasksOrgWide.length} {overdueTasksOrgWide.length === 1 ? 'Task Overdue' : 'Tasks Overdue'}
                  </span>
                  {overdueTasksOrgWide.length > 1 && (
                    <span class={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono border ${
                      isLight ? 'bg-white text-rose-700 border-rose-200' : 'bg-[#21262d] text-rose-300 border-rose-800/40'
                    }`}>
                      {safeIndex + 1} of {overdueTasksOrgWide.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Outside of carousel button: Audit All Overdue Works */}
              <button
                type="button"
                onClick={() => {
                  openAnalyticsModal(
                    'Overdue Deliverables Audit',
                    'All organization tasks past delivery deadline requiring executive action',
                    { isOverdue: true },
                    'rose'
                  );
                  setModalReportMode('table');
                  setModalDateScope('all');
                }}
                class="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md shadow-rose-600/30 active:scale-95 cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Eye class="w-3.5 h-3.5" />
                <span>Audit All Overdue Works</span>
              </button>
            </div>

            {/* Sliding Carousel Card Container */}
            <div 
              className={`rounded-2xl border transition-all duration-300 overflow-hidden shadow-lg relative ${
                isLight 
                  ? 'bg-gradient-to-r from-rose-50/90 via-rose-50/40 to-white border-rose-300/80 shadow-rose-100/60'
                  : 'bg-gradient-to-r from-rose-950/40 via-slate-900 to-[#161b22] border-rose-700/50 shadow-black/40'
              }`}
            >
              {/* Active Deliverable Card with Directional Slide Transition & Consistent Height */}
              <div className="overflow-hidden relative w-full min-h-[96px] sm:min-h-[84px] flex flex-col justify-center">
                {(() => {
                  const currentItem = overdueTasksOrgWide[safeIndex] || overdueTasksOrgWide[0];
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
                            } group-hover:text-rose-600`}>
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
                              <span className="text-slate-400 font-medium">Assigned By:</span>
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
                          <div className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-black bg-rose-600 text-white shadow-sm shadow-rose-600/20 animate-pulse">
                            <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
                            <span>{info.countdownText}</span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            Target: <strong className="text-slate-700 dark:text-slate-200">{info.formattedDeadline}</strong>
                          </span>
                          <span className="text-[10px] font-bold text-rose-500 group-hover:underline flex items-center space-x-1 pt-0.5">
                            <Eye className="w-3 h-3" />
                            <span>View Task Popup &rarr;</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Bottom Control Bar: Matching < ● ● ● ▬ ● > or Smart Progress Bar */}
              {overdueTasksOrgWide.length > 1 && (
                <div className={`px-6 py-2.5 border-t flex items-center justify-center gap-3 sm:gap-4 select-none ${
                  isLight ? 'bg-rose-50/60 border-rose-200/70' : 'bg-[#161b22]/70 border-rose-900/30'
                }`}>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className={`p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer active:scale-90 shadow-2xs hover:shadow-xs flex items-center justify-center focus:outline-none focus:ring-0 focus-visible:outline-none outline-none select-none ${
                      isLight 
                        ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200/80 shadow-slate-200/50' 
                        : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
                    }`}
                    title="Previous Task"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Modern Instagram-Style Dynamic Carousel Indicator Track */}
                  <div className="relative h-6 flex items-center justify-center select-none px-2">
                    <div className="flex items-center space-x-2">
                      {(() => {
                        const total = overdueTasksOrgWide.length;
                        const maxDots = Math.min(total, 9);
                        const half = Math.floor(maxDots / 2);
                        let startIdx = safeIndex - half;
                        if (startIdx < 0) {
                          startIdx = 0;
                        } else if (startIdx + maxDots > total) {
                          startIdx = Math.max(0, total - maxDots);
                        }

                        const visibleDots = [];
                        for (let i = 0; i < maxDots; i++) {
                          visibleDots.push(startIdx + i);
                        }

                        return visibleDots.map((dotIdx) => {
                          const isCurrent = dotIdx === safeIndex;
                          const dist = Math.abs(dotIdx - safeIndex);
                          const isEdge = (dotIdx === startIdx && startIdx > 0) || (dotIdx === startIdx + maxDots - 1 && startIdx + maxDots < total);

                          return (
                            <button
                              key={dotIdx}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSlideDirection(dotIdx < safeIndex ? 'prev' : 'next');
                                setOverdueCarouselIndex(dotIdx);
                              }}
                              className={`shrink-0 rounded-full transition-all duration-300 cursor-pointer focus:outline-none focus:ring-0 focus-visible:outline-none outline-none select-none ${
                                isCurrent
                                  ? 'w-7 h-2 bg-rose-600 shadow-sm shadow-rose-500/40 ring-2 ring-rose-400/30'
                                  : isEdge
                                  ? 'w-1 h-1 bg-rose-300/60 dark:bg-rose-800/50 opacity-50 hover:opacity-100'
                                  : dist === 1
                                  ? 'w-2 h-2 bg-rose-400 dark:bg-rose-500 hover:bg-rose-500'
                                  : dist === 2
                                  ? 'w-2 h-2 bg-rose-300 dark:bg-rose-600/80 hover:bg-rose-400'
                                  : dist === 3
                                  ? 'w-1.5 h-1.5 bg-rose-300/80 dark:bg-rose-700/70 hover:bg-rose-400'
                                  : 'w-1.5 h-1.5 bg-rose-200/80 dark:bg-rose-800/60 opacity-60 hover:opacity-100'
                              }`}
                              title={`Jump to Task ${dotIdx + 1}`}
                            />
                          );
                        });
                      })()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className={`p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer active:scale-90 shadow-2xs hover:shadow-xs flex items-center justify-center focus:outline-none focus:ring-0 focus-visible:outline-none outline-none select-none ${
                      isLight 
                        ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200/80 shadow-slate-200/50' 
                        : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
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

      {/* Navigation Tabs for Executive Sub-Views (Luxury Segmented Track) */}
      <div className="segmented-pill-track flex items-center gap-1.5 overflow-x-auto p-1.5 pr-4 rounded-2xl w-full max-w-full">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'analytics'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
        >
          <TrendingUp className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Visual Analytics<span className="hidden md:inline"> & Charts</span></span>
        </button>

        <button
          onClick={() => setActiveTab('roster')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'roster'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
        >
          <Users className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Designers</span>
          <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'roster' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
          }`}>
            {designers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('matrix')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'matrix'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0 text-blue-500" />
          <span>Tasks Allocated</span>
          <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'matrix' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
          }`}>
            {filteredTasks.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('pipeline')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'pipeline'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Pipeline</span>
          <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'pipeline' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
          }`}>
            {pipelineFilteredTasks.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('transfers')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'transfers'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
          title={unacceptedTransfersCount > 0 ? `${unacceptedTransfersCount} unaccepted transfer request(s) awaiting authorization` : 'Work Transfer Audits'}
        >
          <ArrowRightLeft className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Work Transfers<span className="hidden sm:inline"> Audits</span></span>
          <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono transition-all ${
            unacceptedTransfersCount > 0
              ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/40 ring-2 ring-amber-400/50 animate-pulse'
              : activeTab === 'transfers'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 font-extrabold'
                : isLight
                  ? 'bg-slate-200/80 text-slate-700 font-extrabold'
                  : 'bg-white/10 text-[#c9d1d9] font-extrabold'
          }`}>
            {unacceptedTransfersCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('time-report')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'time-report'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
          title="Staff Time Analytics & Shift Utilization"
        >
          <Clock className="w-4 h-4 shrink-0 text-cyan-500" />
          <span>Staff Time<span className="hidden md:inline"> Analytics</span></span>
          {runningTimersCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500 text-white font-black animate-pulse">
              {runningTimersCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('leaderboard')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'leaderboard'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
          title="Designer Productivity Leaderboard & Standings"
        >
          <Trophy className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Leaderboard<span className="hidden md:inline"> & Standings</span></span>
        </button>

        <button
          onClick={() => setActiveTab('complaints')}
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
            activeTab === 'complaints'
              ? 'ios-tab-active'
              : 'ios-tab-inactive'
          }`}
          title="Complaints Register & Resolution Tracking"
        >
          <Wrench className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Complaints Register</span>
        </button>
      </div>

      {/* VIEW 0: EXECUTIVE VISUAL ANALYTICS & CHARTS DASHBOARD */}
      {activeTab === 'analytics' && (
        <div class="space-y-6 animate-fade-slide">
          

          {/* Row 1: Donut Charts (Status Breakdown & Priority Breakdown) */}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Donut Chart 1: Task Completion Status Breakdown */}
            <div class={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-4">
                <div>
                  <h4 class="font-extrabold text-sm">Task Status Breakdown</h4>
                  <p class="text-xs text-slate-400">Distribution of all org tasks (click slice/legend for pop-up details)</p>
                </div>
                <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20">
                  {totalTasksCount} Total Tasks
                </span>
              </div>

              <InteractiveDonutChart
                isLight={isLight}
                centerValue={`${overallCompletionRate}%`}
                centerSubtext="Completed"
                items={[
                  { 
                    label: 'Completed', 
                    shortLabel: 'Completed',
                    count: completedTasksCount, 
                    color: '#10b981', 
                    onClick: () => openAnalyticsModal('Completed Tasks Breakdown', 'Detailed listing of all completed org task dispatches', { status: 'completed' }, 'emerald') 
                  },
                  { 
                    label: 'In Progress / Pending', 
                    shortLabel: 'Pending',
                    count: pendingTasksCount, 
                    color: '#3b82f6', 
                    onClick: () => openAnalyticsModal('In Progress Tasks Breakdown', 'Detailed listing of all active tasks currently in progress', { status: 'pending' }, 'blue') 
                  },
                  { 
                    label: 'Incomplete / Backlog', 
                    shortLabel: 'Incomplete',
                    count: incompleteTasksCount, 
                    color: '#f43f5e', 
                    onClick: () => openAnalyticsModal('Incomplete / Backlog Tasks Audit', 'Detailed listing of incomplete or overdue task dispatches', { status: 'incomplete' }, 'rose') 
                  }
                ]}
              />
            </div>

            {/* Donut Chart 2: Priority & Urgency Distribution */}
            <div class={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-4">
                <div>
                  <h4 class="font-extrabold text-sm">Priority & Urgency Distribution</h4>
                  <p class="text-xs text-slate-400">Task criticality and mid-day requests (click slice/legend for details)</p>
                </div>
                <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20">
                  {urgentTasksCount} Urgent
                </span>
              </div>

              {(() => {
                const highCount = urgentTasksCount;
                const medCount = tasks.filter(t => !isBreakTask(t) && t.priority === 'medium' && t.is_midday !== 1).length;
                const lowCount = tasks.filter(t => !isBreakTask(t) && t.priority === 'low' && t.is_midday !== 1).length;

                return (
                  <InteractiveDonutChart
                    isLight={isLight}
                    centerValue={highCount}
                    centerSubtext="Urgent"
                    items={[
                      { 
                        label: 'Active High / Urgent', 
                        shortLabel: 'Urgent',
                        count: highCount, 
                        color: '#f43f5e', 
                        onClick: () => openAnalyticsModal('Active High Priority & Urgent Tasks Audit', 'Emergency mid-day pushes and high priority dispatches (Active / Pending)', { priority: 'high', excludeCompleted: true }, 'rose') 
                      },
                      { 
                        label: 'Medium Priority', 
                        shortLabel: 'Medium',
                        count: medCount, 
                        color: '#3b82f6', 
                        onClick: () => openAnalyticsModal('Medium Priority Tasks Audit', 'Standard delivery priority task dispatches', { priority: 'medium' }, 'blue') 
                      },
                      { 
                        label: 'Low Priority', 
                        shortLabel: 'Low',
                        count: lowCount, 
                        color: '#10b981', 
                        onClick: () => openAnalyticsModal('Low Priority Tasks Audit', 'Low urgency task dispatches', { priority: 'low' }, 'emerald') 
                      }
                    ]}
                  />
                );
              })()}
            </div>

          </div>

          {/* Row 2: Designer Workload & Logged Hours Visual Rankings */}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Designer Workload Distribution */}
            <div class={`p-5 sm:p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-4">
                <div class="flex items-center space-x-2.5">
                  <div class={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-2xs shrink-0 ${
                    isLight ? 'bg-blue-50 text-blue-600 border-blue-200/80' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                  }`}>
                    <Layers class="w-4 h-4" />
                  </div>
                  <div>
                    <h4 class="font-extrabold text-sm tracking-tight">Designer Workload Distribution</h4>
                    <p class="text-[11px] text-slate-400">Total assigned volume & completion progress</p>
                  </div>
                </div>
                <div class="flex items-center space-x-2">
                  <span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-mono">
                    {totalTasksCount} Total
                  </span>
                  <button
                    onClick={() => setActiveTab('roster')}
                    class="text-xs font-extrabold text-blue-500 hover:text-blue-400 flex items-center space-x-1 cursor-pointer transition hover:underline"
                  >
                    <span>Staff Roster</span>
                    <ChevronRight class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {(() => {
                const workloadList = designers.map((d) => {
                  const dTasks = tasks.filter(t => !isBreakTask(t) && Number(t.user_id) === Number(d.id));
                  const dCount = dTasks.length;
                  const dDone = dTasks.filter(t => t.status === 'completed').length;
                  const dPending = dTasks.filter(t => t.status === 'pending' || !t.status).length;
                  const dIncomplete = dTasks.filter(t => t.status === 'incomplete').length;
                  const rate = dCount > 0 ? Math.round((dDone / dCount) * 100) : 0;
                  const isSignage = getDesignerDepartment(d) === 'signage';
                  return { ...d, dTasks, dCount, dDone, dPending, dIncomplete, rate, isSignage };
                }).sort((a, b) => b.dCount - a.dCount || b.rate - a.rate);

                return (
                  <div class="space-y-2">
                    {workloadList.map((d) => {
                      const doneWidth = d.dCount > 0 ? (d.dDone / d.dCount) * 100 : 0;
                      const pendingWidth = d.dCount > 0 ? (d.dPending / d.dCount) * 100 : 0;
                      const incompleteWidth = d.dCount > 0 ? (d.dIncomplete / d.dCount) * 100 : 0;

                      return (
                        <div 
                          key={d.id} 
                          onClick={() => openAnalyticsModal(`Assigned Workload — ${d.name}`, `Tasks currently assigned to ${d.name} (${d.specialization || 'Graphic Designer'})`, { designerId: d.id }, 'blue')}
                          title={`Click to view pop-up details of tasks assigned to ${d.name}`}
                          class={`group p-2.5 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                            isLight 
                              ? 'bg-slate-50/70 hover:bg-white border-slate-200/80 hover:border-blue-300 hover:shadow-xs' 
                              : 'bg-[#0d1117]/60 hover:bg-[#1c2128] border-[#30363d]/60 hover:border-blue-500/40 hover:shadow-md'
                          }`}
                        >
                          {/* Designer Identity with Department Pill */}
                          <div class="flex items-center space-x-2.5 min-w-[130px] sm:min-w-[155px] shrink-0">
                            <div class={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 border shadow-2xs transition-transform group-hover:scale-105 ${
                              d.isSignage 
                                ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-600 dark:text-amber-400' 
                                : 'bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border-indigo-500/30 text-indigo-600 dark:text-indigo-400'
                            }`}>
                              {d.name.charAt(0).toUpperCase()}
                            </div>
                            <div class="min-w-0">
                              <div class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-500 transition-colors">
                                {d.name}
                              </div>
                              <div class="text-[10px] text-slate-400 truncate max-w-[115px] font-medium">
                                {d.specialization || (d.isSignage ? 'Signage Designer' : 'Interior Designer')}
                              </div>
                            </div>
                          </div>

                          {/* Progress Track with Volume & Rate */}
                          <div class="flex-1 min-w-0 px-1 sm:px-2">
                            <div class="flex items-center justify-between text-[11px] mb-1">
                              <span class="text-slate-400 font-mono text-[10px]">
                                Volume: <strong class="text-slate-700 dark:text-slate-200">{d.dCount}</strong> tasks
                              </span>
                              <span class="font-bold text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                                {d.rate}% completed
                              </span>
                            </div>
                            <div class={`w-full h-2.5 rounded-full overflow-hidden flex ${
                              isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                            }`}>
                              {doneWidth > 0 && (
                                <div 
                                  class="bg-emerald-500 h-full transition-all duration-500 rounded-l-full" 
                                  style={{ width: `${doneWidth}%` }} 
                                  title={`${d.dDone} Completed`}
                                />
                              )}
                              {pendingWidth > 0 && (
                                <div 
                                  class="bg-blue-500 h-full transition-all duration-500" 
                                  style={{ width: `${pendingWidth}%` }} 
                                  title={`${d.dPending} Pending / In Progress`}
                                />
                              )}
                              {incompleteWidth > 0 && (
                                <div 
                                  class="bg-rose-500 h-full transition-all duration-500 rounded-r-full" 
                                  style={{ width: `${incompleteWidth}%` }} 
                                  title={`${d.dIncomplete} Incomplete`}
                                />
                              )}
                            </div>
                          </div>

                          {/* Task Count Badge & Action Icon */}
                          <div class="flex items-center space-x-2 shrink-0">
                            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-200/60 dark:bg-[#21262d] text-slate-700 dark:text-slate-300 border border-slate-300/40 dark:border-slate-700/60">
                              <strong class="text-emerald-600 dark:text-emerald-400 mr-0.5">{d.dDone}</strong>/{d.dCount}
                            </span>
                            <ChevronRight class="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Logged Hours Leaderboard */}
            <div class={`p-5 sm:p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-4">
                <div class="flex items-center space-x-2.5">
                  <div class={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-2xs shrink-0 ${
                    isLight ? 'bg-amber-50 text-amber-600 border-amber-200/80' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}>
                    <Trophy class="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <h4 class="font-extrabold text-sm tracking-tight">Active Work Hours Leaderboard</h4>
                    <p class="text-[11px] text-slate-400">Total verified cumulative active hours on tasks</p>
                  </div>
                </div>
                <span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                  {formatHours(totalOrganizationActiveSeconds)} Total
                </span>
              </div>

              {(() => {
                const designerHours = designers.map(d => {
                  const dTasks = getUserAssociatedTasks(tasks, d.id);
                  const seconds = getPersonDeduplicatedActiveSeconds(dTasks, { userId: d.id });
                  const isSignage = getDesignerDepartment(d) === 'signage';
                  return { ...d, seconds, isSignage };
                }).sort((a, b) => b.seconds - a.seconds);

                const maxSecs = Math.max(...designerHours.map(d => d.seconds), 3600);

                return (
                  <div class="space-y-2">
                    {designerHours.map((d, index) => {
                      const barPercent = Math.round((d.seconds / maxSecs) * 100);

                      return (
                        <div 
                          key={d.id} 
                          onClick={() => openAnalyticsModal(`Work Hours Audit — ${d.name}`, `Tasks and active time logged by ${d.name} (${formatHours(d.seconds)} • ${formatDurationExact(d.seconds)})`, { designerId: d.id, sortWorkHours: true }, 'amber')}
                          title={`Click to view pop-up details of work hours logged by ${d.name}`}
                          class={`group p-2.5 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                            isLight 
                              ? 'bg-slate-50/70 hover:bg-white border-slate-200/80 hover:border-amber-300 hover:shadow-xs' 
                              : 'bg-[#0d1117]/60 hover:bg-[#1c2128] border-[#30363d]/60 hover:border-amber-500/40 hover:shadow-md'
                          } ${index === 0 ? 'ring-1 ring-amber-500/30' : ''}`}
                        >
                          {/* Rank Badge + Name */}
                          <div class="flex items-center space-x-2.5 min-w-[130px] sm:min-w-[155px] shrink-0">
                            <span class={`w-5 h-5 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 shadow-2xs ${
                              index === 0 ? 'bg-amber-500 text-slate-950 font-black ring-1 ring-amber-400' :
                              index === 1 ? 'bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white font-bold' :
                              index === 2 ? 'bg-amber-700 text-white font-bold' :
                              'bg-slate-200 dark:bg-[#21262d] text-slate-600 dark:text-slate-400 font-semibold'
                            }`}>
                              {index + 1}
                            </span>

                            <div class="min-w-0">
                              <div class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-amber-500 transition-colors">
                                {d.name}
                              </div>
                              <div class="text-[10px] text-slate-400 truncate max-w-[115px] font-medium">
                                {d.specialization || (d.isSignage ? 'Signage Designer' : 'Interior Designer')}
                              </div>
                            </div>
                          </div>

                          {/* Performance Gradient Bar */}
                          <div class="flex-1 min-w-0 px-1 sm:px-2">
                            <div class="flex items-center justify-between text-[11px] mb-1">
                              <span class="text-slate-400 font-mono text-[10px]">
                                Logged Duration
                              </span>
                              <span class="text-[10px] font-mono text-slate-400 font-medium">
                                {formatDurationExact(d.seconds)}
                              </span>
                            </div>
                            <div class={`w-full h-2.5 rounded-full overflow-hidden ${
                              isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                            }`}>
                              <div 
                                class={`h-full rounded-full transition-all duration-500 ${
                                  index === 0 
                                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 shadow-sm shadow-amber-500/40' 
                                    : index < 3 
                                    ? 'bg-gradient-to-r from-amber-400 to-amber-500' 
                                    : 'bg-amber-500/80'
                                }`}
                                style={{ width: `${barPercent}%` }}
                              />
                            </div>
                          </div>

                          {/* Hours Pill & Arrow */}
                          <div class="flex items-center space-x-2 shrink-0">
                            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              {formatHours(d.seconds)}
                            </span>
                            <ChevronRight class="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

          </div>

          {/* Row 3: Task Dispatchers & Assignment Output Productivity */}
          <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            {(() => {
              const dispatcherData = allDispatchers.map((m) => {
                const mTasks = tasks.filter(t => !isBreakTask(t) && String(t.assigned_by_id) === String(m.id));
                const mTotal = mTasks.length;
                const mCompleted = mTasks.filter(t => t.status === 'completed').length;
                const mPending = mTasks.filter(t => t.status === 'pending').length;
                const mIncomplete = mTasks.filter(t => t.status === 'incomplete').length;
                const mRate = mTotal > 0 ? Math.round((mCompleted / mTotal) * 100) : 0;
                return { 
                  ...m, 
                  mTasks, 
                  mTotal, 
                  mCompleted, 
                  mPending, 
                  mIncomplete, 
                  mRate, 
                  isSeniorDesigner: m.category === 'designer' || m.role === 'senior_designer',
                  isDirector: m.role === 'director',
                  isManagement: m.category === 'management' || m.role === 'manager' || m.role === 'management'
                };
              });

              // Also include unassigned / direct self-logged tasks so total matches organization non-break tasks exactly
              const unassignedTasks = tasks.filter(t => !isBreakTask(t) && !t.assigned_by_id);
              if (unassignedTasks.length > 0) {
                const uCompleted = unassignedTasks.filter(t => t.status === 'completed').length;
                const uPending = unassignedTasks.filter(t => t.status === 'pending').length;
                const uIncomplete = unassignedTasks.filter(t => t.status === 'incomplete').length;
                const uRate = Math.round((uCompleted / unassignedTasks.length) * 100);
                dispatcherData.push({
                  id: 'unassigned',
                  name: 'Direct / Self-Logged Works',
                  role: 'self',
                  specialization: 'Designer Direct Activity (Visits, Meetings, Workshop)',
                  category: 'direct',
                  isDirect: true,
                  mTasks: unassignedTasks,
                  mTotal: unassignedTasks.length,
                  mCompleted: uCompleted,
                  mPending: uPending,
                  mIncomplete: uIncomplete,
                  mRate: uRate
                });
              }

              dispatcherData.sort((a, b) => b.mTotal - a.mTotal || b.mRate - a.mRate);

              const totalDispatchedTasks = dispatcherData.reduce((acc, d) => acc + d.mTotal, 0);
              const totalCompletedDispatchedTasks = dispatcherData.reduce((acc, d) => acc + d.mCompleted, 0);
              const totalPendingDispatchedTasks = dispatcherData.reduce((acc, d) => acc + d.mPending, 0);
              const activeCount = dispatcherData.filter(d => d.mTotal > 0).length;
              const orgAvgResolutionRate = totalDispatchedTasks > 0 ? Math.round((totalCompletedDispatchedTasks / totalDispatchedTasks) * 100) : 0;

              const filteredDispatchers = dispatcherFilterTab === 'active' 
                ? dispatcherData.filter(d => d.mTotal > 0)
                : dispatcherData;

              return (
                <div class="space-y-4">
                  {/* Header Row */}
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/60 dark:border-[#30363d]/60">
                    <div class="flex items-center space-x-3">
                      <div class={`w-9 h-9 rounded-xl flex items-center justify-center border shadow-2xs shrink-0 ${
                        isLight ? 'bg-amber-50 text-amber-600 border-amber-200/80' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>
                        <Briefcase class="w-4.5 h-4.5 text-amber-500" />
                      </div>
                      <div>
                        <h4 class="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white">
                          Task Dispatchers & Assignment Output Productivity
                        </h4>
                        <p class="text-[11px] sm:text-xs text-slate-400">
                          Comprehensive assignment throughput, resolution velocity & completion audit across all dispatching managers & senior designers
                        </p>
                      </div>
                    </div>

                    {/* Controls: Filter Tabs, View Switcher & Link */}
                    <div class="flex flex-wrap items-center gap-2">
                      {/* Filter: All vs Active */}
                      <div class={`inline-flex p-0.5 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <button
                          type="button"
                          onClick={() => setDispatcherFilterTab('all')}
                          class={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                            dispatcherFilterTab === 'all'
                              ? isLight ? 'bg-white text-slate-900 shadow-2xs font-black' : 'bg-[#161b22] text-white shadow-2xs font-black'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          All Dispatchers ({dispatcherData.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setDispatcherFilterTab('active')}
                          class={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                            dispatcherFilterTab === 'active'
                              ? isLight ? 'bg-white text-slate-900 shadow-2xs font-black' : 'bg-[#161b22] text-white shadow-2xs font-black'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          Active ({activeCount})
                        </button>
                      </div>

                      {/* View Mode: Grid vs Table */}
                      <div class={`inline-flex p-0.5 rounded-xl border text-xs font-bold ${
                        isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <button
                          type="button"
                          onClick={() => setDispatcherViewMode('grid')}
                          class={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            dispatcherViewMode === 'grid'
                              ? isLight ? 'bg-white text-slate-900 shadow-2xs' : 'bg-[#161b22] text-white shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                          title="Cards Grid View"
                        >
                          <LayoutList class="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDispatcherViewMode('table')}
                          class={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            dispatcherViewMode === 'table'
                              ? isLight ? 'bg-white text-slate-900 shadow-2xs' : 'bg-[#161b22] text-white shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                          title="Compact Table View"
                        >
                          <Table class="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => setActiveTab('managers')}
                        class="text-xs font-extrabold text-amber-500 hover:text-amber-400 flex items-center space-x-1 pl-1 cursor-pointer transition hover:underline"
                      >
                        <span>Manage Staff</span>
                        <ChevronRight class="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Top Executive Overview KPI Ribbon */}
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div class={`p-3 rounded-xl border ${isLight ? 'bg-slate-50/70 border-slate-200/80' : 'bg-[#0d1117]/60 border-[#30363d]/60'}`}>
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Total Dispatches</div>
                      <div class="text-xl font-heading font-black font-mono text-slate-900 dark:text-white mt-0.5">{totalDispatchedTasks}</div>
                    </div>
                    <div class={`p-3 rounded-xl border ${isLight ? 'bg-slate-50/70 border-slate-200/80' : 'bg-[#0d1117]/60 border-[#30363d]/60'}`}>
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Completed Output</div>
                      <div class="text-xl font-heading font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">{totalCompletedDispatchedTasks}</div>
                    </div>
                    <div class={`p-3 rounded-xl border ${isLight ? 'bg-slate-50/70 border-slate-200/80' : 'bg-[#0d1117]/60 border-[#30363d]/60'}`}>
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-blue-500">In Progress / Pending</div>
                      <div class="text-xl font-heading font-black font-mono text-blue-500 mt-0.5">{totalPendingDispatchedTasks}</div>
                    </div>
                    <div class={`p-3 rounded-xl border ${isLight ? 'bg-slate-50/70 border-slate-200/80' : 'bg-[#0d1117]/60 border-[#30363d]/60'}`}>
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-500">Avg Resolution</div>
                      <div class="text-xl font-heading font-black font-mono text-amber-500 mt-0.5">{orgAvgResolutionRate}%</div>
                    </div>
                  </div>

                  {/* View Mode 1: Responsive Executive Card Grid */}
                  {dispatcherViewMode === 'grid' && (
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
                      {filteredDispatchers.map((m) => {
                        const completedWidth = m.mTotal > 0 ? (m.mCompleted / m.mTotal) * 100 : 0;
                        const pendingWidth = m.mTotal > 0 ? (m.mPending / m.mTotal) * 100 : 0;
                        const incompleteWidth = m.mTotal > 0 ? (m.mIncomplete / m.mTotal) * 100 : 0;

                        return (
                          <div
                            key={m.id}
                            onClick={() => openAnalyticsModal(`Dispatched Tasks — ${m.name}`, `Tasks dispatched by ${m.name} (${m.specialization || 'Management Staff'})`, { managerId: m.id }, 'amber')}
                            title={`Click to view pop-up details of tasks dispatched by ${m.name}`}
                            class={`group p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 ios-card-interactive ${
                              isLight
                                ? 'bg-slate-50/60 hover:bg-white border-slate-200/80 hover:border-amber-400/80 hover:shadow-md'
                                : 'bg-[#0d1117]/60 hover:bg-[#161b22] border-[#30363d]/60 hover:border-amber-500/50 hover:shadow-md'
                            } ${m.mTotal === 0 ? 'opacity-65 hover:opacity-100' : ''}`}
                          >
                            <div>
                              {/* Top Card Identity */}
                              <div class="flex items-start justify-between gap-2 mb-2">
                                <div class="flex items-center space-x-2.5 min-w-0">
                                  <div className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 border shadow-2xs transition-transform group-hover:scale-105 ${
                                    m.isDirect
                                      ? 'bg-purple-500/20 border-purple-500/30 text-purple-600 dark:text-purple-400'
                                      : m.isDirector
                                      ? 'bg-rose-500/20 border-rose-500/30 text-rose-600 dark:text-rose-400'
                                      : m.isSeniorDesigner
                                      ? 'bg-blue-500/20 border-blue-500/30 text-blue-600 dark:text-blue-400'
                                      : 'bg-gradient-to-br from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                  }`}>
                                    {m.isDirect ? <User className="w-4 h-4" /> : m.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div class="min-w-0">
                                    <div class="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate group-hover:text-amber-500 transition-colors">
                                      {m.name}
                                    </div>
                                    <div class="text-[10px] text-slate-400 font-medium truncate max-w-[125px]">
                                      {m.specialization || 'Management Staff'}
                                    </div>
                                  </div>
                                </div>

                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border uppercase tracking-wider shrink-0 ${
                                  m.isDirect
                                    ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                                    : m.isDirector
                                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                                    : m.isSeniorDesigner
                                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                }`}>
                                  {m.isDirect ? 'Direct Log' : m.isDirector ? 'Director' : m.isSeniorDesigner ? 'Senior Designer' : 'Management'}
                                </span>
                              </div>

                              {/* Metric Numbers */}
                              <div class="flex items-baseline justify-between mt-3 mb-1">
                                <div class="flex items-baseline space-x-1.5">
                                  <span class="text-2xl font-heading font-black font-mono tracking-tight text-slate-900 dark:text-white">
                                    {m.mTotal}
                                  </span>
                                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                    {m.mTotal === 1 ? 'Dispatch' : 'Dispatches'}
                                  </span>
                                </div>
                                <span class={`text-xs font-mono font-black px-2 py-0.5 rounded-md border ${
                                  m.mRate >= 80
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                    : m.mRate > 0
                                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                    : 'bg-slate-200/50 dark:bg-[#21262d] text-slate-500 border-slate-300/40 dark:border-slate-700/60'
                                }`}>
                                  {m.mRate}% Done
                                </span>
                              </div>

                              {/* Mini Segmented Progress Track */}
                              <div class={`w-full h-2 rounded-full overflow-hidden flex my-2 ${
                                isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                              }`}>
                                {completedWidth > 0 && (
                                  <div 
                                    class="bg-emerald-500 h-full transition-all duration-500 rounded-l-full" 
                                    style={{ width: `${completedWidth}%` }} 
                                    title={`${m.mCompleted} Completed`}
                                  />
                                )}
                                {pendingWidth > 0 && (
                                  <div 
                                    class="bg-blue-500 h-full transition-all duration-500" 
                                    style={{ width: `${pendingWidth}%` }} 
                                    title={`${m.mPending} Pending`}
                                  />
                                )}
                                {incompleteWidth > 0 && (
                                  <div 
                                    class="bg-rose-500 h-full transition-all duration-500 rounded-r-full" 
                                    style={{ width: `${incompleteWidth}%` }} 
                                    title={`${m.mIncomplete} Incomplete`}
                                  />
                                )}
                              </div>
                            </div>

                            {/* Footer Status Breakdown Chips */}
                            <div class="pt-2 border-t border-slate-200/60 dark:border-[#30363d]/60 flex items-center justify-between text-[11px] font-mono">
                              {m.mTotal > 0 ? (
                                <div class="flex items-center space-x-1.5 flex-wrap gap-y-1">
                                  <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                    ✓ {m.mCompleted} Done
                                  </span>
                                  <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                    ⏳ {m.mPending} Active
                                  </span>
                                  {m.mIncomplete > 0 && (
                                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                      ✕ {m.mIncomplete}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span class="text-[10px] font-medium text-slate-400 italic">
                                  Standby • 0 dispatches
                                </span>
                              )}
                              <ChevronRight class="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all shrink-0 ml-auto" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* View Mode 2: Executive Data Table */}
                  {dispatcherViewMode === 'table' && (
                    <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#30363d]">
                      <table class="w-full text-left text-xs">
                        <thead class={`border-b text-[10px] font-black uppercase tracking-wider ${
                          isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
                        }`}>
                          <tr>
                            <th class="py-3 px-4">Task Dispatcher</th>
                            <th class="py-3 px-3">Role Tier</th>
                            <th class="py-3 px-3 text-center">Total Dispatched</th>
                            <th class="py-3 px-3">Resolution Progress</th>
                            <th class="py-3 px-3 text-center">Completed</th>
                            <th class="py-3 px-3 text-center">In Progress</th>
                            <th class="py-3 px-3 text-center">Completion Rate</th>
                            <th class="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-200 dark:divide-[#30363d]">
                          {filteredDispatchers.map((m) => {
                            const completedWidth = m.mTotal > 0 ? (m.mCompleted / m.mTotal) * 100 : 0;
                            const pendingWidth = m.mTotal > 0 ? (m.mPending / m.mTotal) * 100 : 0;
                            const incompleteWidth = m.mTotal > 0 ? (m.mIncomplete / m.mTotal) * 100 : 0;

                            return (
                              <tr
                                key={m.id}
                                onClick={() => openAnalyticsModal(`Dispatched Tasks — ${m.name}`, `Tasks dispatched by ${m.name} (${m.specialization || 'Management Staff'})`, { managerId: m.id }, 'amber')}
                                class={`transition-colors cursor-pointer ${
                                  isLight ? 'hover:bg-slate-50/90' : 'hover:bg-[#161b22]'
                                }`}
                              >
                                <td class="py-3 px-4">
                                  <div class="flex items-center space-x-2.5">
                                    <div class="w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 border bg-amber-500/10 text-amber-600 border-amber-500/20">
                                      {m.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <div class="font-bold text-slate-900 dark:text-white">{m.name}</div>
                                      <div class="text-[10px] text-slate-400 font-medium">{m.specialization || 'Management Staff'}</div>
                                    </div>
                                  </div>
                                </td>
                                <td class="py-3 px-3">
                                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                    m.isDirect
                                      ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                                      : m.isDirector
                                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                                      : m.isSeniorDesigner
                                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                  }`}>
                                    {m.isDirect ? 'Direct Log' : m.isDirector ? 'Director' : m.isSeniorDesigner ? 'Senior Designer' : 'Management'}
                                  </span>
                                </td>
                                <td class="py-3 px-3 text-center font-mono font-black text-sm text-slate-900 dark:text-white">
                                  {m.mTotal}
                                </td>
                                <td class="py-3 px-3 min-w-[140px]">
                                  <div class={`w-full h-2.5 rounded-full overflow-hidden flex ${
                                    isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                                  }`}>
                                    {completedWidth > 0 && (
                                      <div class="bg-emerald-500 h-full" style={{ width: `${completedWidth}%` }} />
                                    )}
                                    {pendingWidth > 0 && (
                                      <div class="bg-blue-500 h-full" style={{ width: `${pendingWidth}%` }} />
                                    )}
                                    {incompleteWidth > 0 && (
                                      <div class="bg-rose-500 h-full" style={{ width: `${incompleteWidth}%` }} />
                                    )}
                                  </div>
                                </td>
                                <td class="py-3 px-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                  {m.mCompleted}
                                </td>
                                <td class="py-3 px-3 text-center font-mono font-bold text-blue-500">
                                  {m.mPending}
                                </td>
                                <td class="py-3 px-3 text-center font-mono font-black">
                                  <span class={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                    m.mRate >= 80 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                                    m.mRate > 0 ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' :
                                    'text-slate-400'
                                  }`}>
                                    {m.mRate}%
                                  </span>
                                </td>
                                <td class="py-3 px-4 text-right">
                                  <ChevronRight class="w-4 h-4 text-slate-400 group-hover:text-amber-500 transition-all inline" />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Bottom Legend */}
                  <div class="flex items-center justify-end space-x-4 pt-3 border-t border-slate-200/60 dark:border-[#30363d]/60 text-[11px] font-bold text-slate-400">
                    <div class="flex items-center space-x-1.5">
                      <span class="w-2.5 h-2.5 rounded bg-emerald-500"></span>
                      <span>Completed</span>
                    </div>
                    <div class="flex items-center space-x-1.5">
                      <span class="w-2.5 h-2.5 rounded bg-blue-500"></span>
                      <span>Pending / In Progress</span>
                    </div>
                    <div class="flex items-center space-x-1.5">
                      <span class="w-2.5 h-2.5 rounded bg-rose-500"></span>
                      <span>Incomplete</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

        </div>
      )}

      {/* VIEW 1: TASK DISPATCH MATRIX ("Who Assigned What to Whom") */}
      {activeTab === 'matrix' && (
        <div class="space-y-4 animate-fade-slide">
          
          {/* Contextual Executive Toolbar Filter Bar */}
          <div class={`p-3.5 sm:p-4 rounded-2xl border flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="w-full xl:w-auto xl:flex-1 relative min-w-0">
              <Search class={`w-4 h-4 absolute left-3.5 top-3.5 ${isLight ? 'text-slate-400' : 'text-[#8b949e]'}`} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search tasks by title, assigned manager, designer name, or instructions..."
                class={`w-full pl-10 pr-4 py-2.5 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              />
            </div>

            <div class="flex items-center flex-wrap gap-2 sm:gap-2.5 w-full xl:w-auto">
              
              {/* Filter by Assigner (Front Office Manager & Senior Designers) */}
              <div class="flex items-center space-x-1.5">
                <span class={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Assigner:</span>
                <select
                  value={selectedManagerFilter}
                  onChange={(e) => setSelectedManagerFilter(e.target.value)}
                  class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Dispatchers & Seniors</option>
                  <optgroup label="Management & Front Office">
                    {allDispatchers
                      .filter(m => m.role !== 'senior_designer')
                      .map((m) => (
                        <option key={`mgr-dir-${m.id}`} value={m.id}>
                          {m.name} ({m.specialization || 'Manager'})
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Senior Designers (Task Assigners)">
                    {allDispatchers
                      .filter(m => m.role === 'senior_designer' || m.category === 'designer')
                      .map((m) => (
                        <option key={`sen-dir-${m.id}`} value={m.id}>
                          {m.name} ({m.specialization || 'Senior Designer'})
                        </option>
                      ))}
                  </optgroup>
                  <option value="unassigned">Direct / Self-Logged Works</option>
                </select>
              </div>

              {/* Filter by Assignee (Designer) */}
              <div class="flex items-center space-x-1.5">
                <span class={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Assignee:</span>
                <select
                  value={selectedDesignerFilter}
                  onChange={(e) => setSelectedDesignerFilter(e.target.value)}
                  class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Designers</option>
                  <optgroup label="Signage Designers">
                    {designers
                      .filter(d => getDesignerDepartment(d) === 'signage')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Interior & Exterior Designers">
                    {designers
                      .filter(d => getDesignerDepartment(d) === 'interior')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </optgroup>
                </select>
              </div>

              {/* Filter by Status */}
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending / In Progress</option>
                <option value="completed">Completed</option>
                <option value="incomplete">Incomplete / Backlog</option>
              </select>

              {/* Filter by Deadline Urgency */}
              <div class="flex items-center space-x-1.5">
                <span class={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Deadline:</span>
                <select
                  value={selectedDeadlineFilter}
                  onChange={(e) => setSelectedDeadlineFilter(e.target.value)}
                  class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Deadlines</option>
                  <option value="overdue">Overdue Tasks</option>
                  <option value="today">Due Today</option>
                  <option value="tomorrow">Due Tomorrow</option>
                  <option value="upcoming">Next 7 Days</option>
                  <option value="standard">Standard Delivery (No Deadline)</option>
                </select>
              </div>

              {/* Filter by Scheduled Date */}
              <div class="flex items-center space-x-1.5">
                <span class={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Scheduled Date:</span>
                <select
                  value={/^\d{4}-\d{2}-\d{2}$/.test(selectedDateFilter) ? 'custom' : selectedDateFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'custom') {
                      const today = new Date().toISOString().split('T')[0];
                      setCustomScheduledDate(today);
                      setSelectedDateFilter(today);
                    } else {
                      setCustomScheduledDate('');
                      setSelectedDateFilter(val);
                    }
                  }}
                  class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition cursor-pointer ${
                    selectedDateFilter !== 'all'
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold'
                      : isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Scheduled Dates</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="tomorrow">Tomorrow</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="custom">📅 Specific Date...</option>
                </select>
                {(selectedDateFilter === 'custom' || /^\d{4}-\d{2}-\d{2}$/.test(selectedDateFilter)) && (
                  <input
                    type="date"
                    value={customScheduledDate || (/^\d{4}-\d{2}-\d{2}$/.test(selectedDateFilter) ? selectedDateFilter : '')}
                    onChange={(e) => {
                      setCustomScheduledDate(e.target.value);
                      if (e.target.value) {
                        setSelectedDateFilter(e.target.value);
                      }
                    }}
                    class={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none transition ${
                      isLight ? 'bg-white border-amber-400 text-slate-900' : 'bg-[#21262d] border-amber-500/60 text-white'
                    }`}
                  />
                )}
              </div>

              {/* Reset Filter Button */}
              {(selectedManagerFilter !== 'all' || selectedDesignerFilter !== 'all' || selectedStatusFilter !== 'all' || selectedDeadlineFilter !== 'all' || selectedPriorityFilter !== 'all' || selectedDateFilter !== 'all' || searchTerm) && (
                <button
                  onClick={() => {
                    setSelectedManagerFilter('all');
                    setSelectedDesignerFilter('all');
                    setSelectedStatusFilter('all');
                    setSelectedDeadlineFilter('all');
                    setSelectedPriorityFilter('all');
                    setSelectedDateFilter('all');
                    setCustomScheduledDate('');
                    setSearchTerm('');
                  }}
                  class={`px-3 py-2 text-xs font-bold rounded-xl transition border ${
                    isLight ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200' : 'bg-[#21262d] text-[#8b949e] border-[#30363d] hover:bg-[#30363d]'
                  }`}
                >
                  Clear Filters
                </button>
              )}

            </div>
          </div>

          {/* Structured Task Dispatch Matrix Table */}
          <div class="glass-panel border rounded-2xl overflow-hidden shadow-sm">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class={`border-b text-[11px] font-extrabold uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md ${
                    isLight ? 'bg-slate-50/90 border-slate-200/80 text-slate-600' : 'bg-[#1c2333]/90 border-white/10 text-[#8b949e]'
                  }`}>
                    <th class="py-3.5 px-4">Task Details & Specifications</th>
                    <th class="py-3.5 px-4">Assigned By (Manager)</th>
                    <th class="py-3.5 px-4">Assigned To (Designer)</th>
                    <th class="py-3.5 px-4">Scheduled Date</th>
                    <th class="py-3.5 px-4">Work Deadline</th>
                    <th class="py-3.5 px-4">Status & Time</th>
                    <th class="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                  {paginatedTasks.length === 0 ? (
                    <tr>
                      <td colSpan={7} class="py-12 text-center text-slate-400 font-medium">
                        No task dispatch records found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedTasks.map((t) => {
                      const assignerName = t.assigned_by_name || 'Front Office Dispatch';
                      const assignerRole = t.assigned_by_role || 'Front Office Manager';

                      return (
                        <tr key={t.id} class={`transition hover:bg-blue-500/5 ${
                          isLight ? 'text-slate-800' : 'text-[#e6edf3]'
                        }`}>
                          {/* Title & Details */}
                          <td class="py-3.5 px-4 max-w-xs">
                            <div class="font-extrabold text-sm mb-0.5">{t.title}</div>
                            {t.description && (
                              <p class="text-[11px] text-slate-400 line-clamp-1">{t.description}</p>
                            )}
                            <div class="flex items-center space-x-1.5 mt-1.5">
                              {t.is_midday === 1 && (
                                <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                                  <Zap class="w-3 h-3 mr-1 text-amber-500" />
                                  <span>Urgent Mid-day</span>
                                </span>
                              )}
                              <span class={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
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

                          {/* Assigned By (Manager) */}
                          <td class="py-3.5 px-4 font-semibold">
                            <div class="flex items-center space-x-2">
                              <div class="h-8 w-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                                <ShieldCheck class="w-4 h-4" />
                              </div>
                              <div>
                                <span class="font-bold block text-xs">{assignerName}</span>
                                <span class="text-[10px] text-slate-400 block">{assignerRole}</span>
                              </div>
                            </div>
                          </td>

                          {/* Assigned To (Designer) */}
                          <td class="py-3.5 px-4 font-semibold">
                            <div class="flex items-center space-x-2">
                              <div class="h-8 w-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                                <Users class="w-4 h-4" />
                              </div>
                              <div>
                                <span class="font-bold block text-xs">{t.user_name}</span>
                                <span class="text-[10px] text-slate-400 block">{t.user_specialization || 'Designer'}</span>
                              </div>
                            </div>
                          </td>

                          {/* Scheduled Date */}
                          <td class="py-3.5 px-4 font-semibold whitespace-nowrap">
                            <span class={`px-2.5 py-1 rounded-lg border text-xs font-extrabold inline-flex items-center ${
                              isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-[#c9d1d9]'
                            }`}>
                              <Calendar class="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                              <span>{t.task_date}</span>
                            </span>
                          </td>

                          {/* Work Deadline */}
                          <td class="py-3.5 px-4 font-semibold whitespace-nowrap">
                            {renderPracticalDeadlineBadge(t, isLight)}
                          </td>

                          {/* Status & Logged Time */}
                          <td class="py-3.5 px-4 font-semibold whitespace-nowrap">
                            {(() => {
                              const activeSecs = getTaskActiveSeconds(t);
                              return (
                                <div class="flex flex-col space-y-1">
                                  <div class="flex items-center space-x-1.5">
                                    <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-block text-center border ${
                                      t.status === 'completed'
                                        ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                        : t.status === 'incomplete'
                                        ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                        : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                    }`}>
                                      {t.status === 'completed' ? 'Completed' : t.status === 'incomplete' ? 'Incomplete' : 'In Progress'}
                                    </span>
                                    {t.timer_status === 'running' && (
                                      <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-500 text-white animate-pulse">
                                        Live
                                      </span>
                                    )}
                                  </div>

                                  <div class={`flex items-center space-x-1 font-mono text-[11px] ${
                                    activeSecs > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-400 font-medium'
                                  }`}>
                                    <Clock class="w-3 h-3 text-amber-500 shrink-0" />
                                    <span>{activeSecs > 0 ? formatDurationExact(activeSecs) : '0s'}</span>
                                    {activeSecs > 0 && (
                                      <span class="text-[10px] text-slate-400 font-normal">({formatHours(activeSecs)})</span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </td>

                          {/* Quick Actions */}
                          <td class="py-3.5 px-4 text-right whitespace-nowrap">
                            <div class="flex items-center justify-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedDetailsTask(t)}
                                class={`p-1.5 rounded-lg border transition ${
                                  isLight
                                    ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                    : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                                }`}
                                title="View Task Details"
                              >
                                <Eye class="w-3.5 h-3.5 text-blue-500" />
                              </button>
                              {onOpenTaskModal && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTaskModal(null, t)}
                                  class={`p-1.5 rounded-lg border transition ${
                                    isLight
                                      ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                      : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300 border-[#30363d]'
                                  }`}
                                  title="Edit Task & Adjust Deadline"
                                >
                                  <Edit class="w-3.5 h-3.5 text-amber-500" />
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

            {/* Pagination Controls Bar */}
            {matrixTotalTasksCount > 0 && (
              <div className={`p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#1c2333]/60 border-white/10'
              }`}>
                {/* Count & Range Info */}
                <div className="flex items-center gap-2">
                  <span className={`font-semibold ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                    Showing <span className="font-bold text-slate-900 dark:text-white">{startTaskIndex}-{endTaskIndex}</span> of <span className="font-bold text-amber-600 dark:text-amber-400">{matrixTotalTasksCount}</span> tasks
                  </span>
                  {!isPageAll && totalPages > 1 && (
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      isLight ? 'bg-white border border-slate-200 text-slate-700' : 'bg-[#21262d] text-slate-300'
                    }`}>
                      Page {validCurrentPage} of {totalPages}
                    </span>
                  )}
                </div>

                {/* Per-Page Selector & Navigation Controls */}
                <div className="flex items-center flex-wrap gap-3">
                  {/* Tasks Per Page Selector */}
                  <div className="flex items-center space-x-1.5">
                    <span className={`text-[11px] font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Per Page:</span>
                    <select
                      value={matrixPageSize}
                      onChange={(e) => {
                        const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                        setMatrixPageSize(val);
                        setMatrixCurrentPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none transition cursor-pointer ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                      }`}
                    >
                      <option value={30}>30 tasks</option>
                      <option value={50}>50 tasks</option>
                      <option value={100}>100 tasks</option>
                      <option value="all">All ({matrixTotalTasksCount})</option>
                    </select>
                  </div>

                  {/* Page Navigation Buttons */}
                  {!isPageAll && totalPages > 1 && (
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        disabled={validCurrentPage <= 1}
                        onClick={() => setMatrixCurrentPage(1)}
                        className={`px-2.5 py-1.5 rounded-xl font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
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
                        disabled={validCurrentPage <= 1}
                        onClick={() => setMatrixCurrentPage(p => Math.max(1, p - 1))}
                        className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          isLight 
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' 
                            : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                        }`}
                        title="Previous Page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {/* Numeric Page Buttons */}
                      {(() => {
                        const pages = [];
                        const windowSize = 5;
                        let start = Math.max(1, validCurrentPage - 2);
                        let end = Math.min(totalPages, start + windowSize - 1);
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
                            onClick={() => setMatrixCurrentPage(num)}
                            className={`w-8 h-8 rounded-xl font-black text-xs border transition cursor-pointer ${
                              num === validCurrentPage
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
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
                        disabled={validCurrentPage >= totalPages}
                        onClick={() => setMatrixCurrentPage(p => Math.min(totalPages, p + 1))}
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
                        disabled={validCurrentPage >= totalPages}
                        onClick={() => setMatrixCurrentPage(totalPages)}
                        className={`px-2.5 py-1.5 rounded-xl font-bold border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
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

      
      {/* VIEW: EXECUTIVE TASK PIPELINE KANBAN (Full Parity with General Manager Profile) */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6 animate-fade-slide">
          {/* Pipeline Filter Toolbar */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div className="flex flex-wrap items-center gap-3">
              {/* Date Selector */}
              {renderPipelineDateFilter()}

              {/* Department Filter */}
              <select
                value={pipelineDeptFilter}
                onChange={(e) => {
                  setPipelineDeptFilter(e.target.value);
                  setPipelineDesignerFilter('all');
                }}
                className={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Departments</option>
                <option value="signage">Signage Department</option>
                <option value="interior">Interior & Exterior</option>
              </select>

              {/* Designer Filter */}
              <select
                value={pipelineDesignerFilter}
                onChange={(e) => setPipelineDesignerFilter(e.target.value)}
                className={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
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
                value={pipelineManagerFilter}
                onChange={(e) => setPipelineManagerFilter(e.target.value)}
                className={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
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
                value={pipelineDeadlineFilter}
                onChange={(e) => setPipelineDeadlineFilter(e.target.value)}
                className={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none transition ${
                  pipelineDeadlineFilter !== 'all'
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold ring-1 ring-rose-400/40'
                    : isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              >
                <option value="all">All Deadlines</option>
                <option value="urgent">All Urgent ({pipelineUrgentTasks.length})</option>
                <option value="overdue">Overdue Only ({pipelineOverdueTasks.length})</option>
                <option value="approaching">Due &lt; 2.5h ({pipelineApproachingTasks.length})</option>
              </select>
            </div>

            {/* Search Box */}
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search pipeline tasks..."
                value={pipelineSearchQuery}
                onChange={(e) => setPipelineSearchQuery(e.target.value)}
                className={`w-full pl-9 pr-4 py-1.5 rounded-xl border text-xs focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                }`}
              />
            </div>
          </div>

          {/* Kanban Columns (Pending, Completed, Incomplete / Blocked) - Compact & Space-Efficient */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
            {/* PENDING COLUMN */}
            <div 
              onDragOver={(e) => handlePipelineDragOver(e, 'pending')}
              onDragLeave={(e) => handlePipelineDragLeave(e, 'pending')}
              onDrop={(e) => handlePipelineDrop(e, 'pending')}
              className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
                dragOverColumnStatus === 'pending'
                  ? 'ring-2 ring-amber-500/80 border-amber-400 bg-amber-500/10 shadow-lg'
                  : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
                <span className="font-bold text-amber-600 dark:text-amber-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                  <span>Pending ({pipelinePendingTasks.length})</span>
                  {dragOverColumnStatus === 'pending' && (
                    <span className="text-[10px] font-semibold text-amber-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                  )}
                </span>
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              </div>
              <div className="space-y-2 min-h-[140px]">
                {pipelinePendingTasks.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                    Drop tasks here to mark as Pending
                  </div>
                ) : (
                  pipelinePendingTasks.map(task => (
                    <div 
                      key={task.id} 
                      draggable={true}
                      onDragStart={(e) => handlePipelineDragStart(e, task.id)}
                      onDragEnd={handlePipelineDragEnd}
                      onClick={() => setSelectedDetailsTask(task)}
                      className={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition cursor-grab active:cursor-grabbing ${
                        draggedTaskId === task.id ? 'opacity-40 border-amber-500 ring-2 ring-amber-500/50' : ''
                      } ${isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#21262d] border-[#30363d] hover:border-amber-500/60'}`}
                    >
                      {/* Top Header: Designer Name + Badges in a single row */}
                      <div className="flex items-center justify-between gap-1.5 text-xs font-bold">
                        <span className="text-blue-600 dark:text-blue-400 truncate max-w-[150px]">{task.user_name}</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          {task.deadline_at && getPipelineDeadlineBadge(task, isLight)}
                          {getPipelinePriorityBadge(task.priority, isLight)}
                        </div>
                      </div>
                      
                      {/* Task Title */}
                      <h4 className={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>
                        {task.title}
                      </h4>
                      
                      {/* Assigner Info */}
                      {task.assigned_by_name && (
                        <div className="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                          <span className="opacity-75">By:</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400 truncate">{task.assigned_by_name}</span>
                          {task.assigned_by_role && (
                            <span className="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                          )}
                        </div>
                      )}
                      
                      {/* Reason Alert (if present) */}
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
                      
                      {/* Bottom Footer: Active Timer + Action Button */}
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                        <span className="font-mono text-blue-500 font-bold flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-blue-500" /> {formatPipelineSeconds(getTaskActiveSeconds(task))}
                        </span>
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            onUpdateTaskStatus(task.id, 'completed'); 
                          }} 
                          className="px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-[#121d17] dark:text-emerald-300 rounded-md font-bold hover:bg-emerald-600 hover:text-white transition text-[10px]"
                        >
                          Complete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* COMPLETED COLUMN */}
            <div 
              onDragOver={(e) => handlePipelineDragOver(e, 'completed')}
              onDragLeave={(e) => handlePipelineDragLeave(e, 'completed')}
              onDrop={(e) => handlePipelineDrop(e, 'completed')}
              className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
                dragOverColumnStatus === 'completed'
                  ? 'ring-2 ring-emerald-500/80 border-emerald-400 bg-emerald-500/10 shadow-lg'
                  : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                  <span>Completed ({pipelineCompletedTasks.length})</span>
                  {dragOverColumnStatus === 'completed' && (
                    <span className="text-[10px] font-semibold text-emerald-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                  )}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </div>
              <div className="space-y-2 min-h-[140px]">
                {pipelineCompletedTasks.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                    Drop tasks here to mark as Completed
                  </div>
                ) : (
                  pipelineCompletedTasks.map(task => (
                    <div 
                      key={task.id} 
                      draggable={true}
                      onDragStart={(e) => handlePipelineDragStart(e, task.id)}
                      onDragEnd={handlePipelineDragEnd}
                      onClick={() => setSelectedDetailsTask(task)}
                      className={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition cursor-grab active:cursor-grabbing ${
                        draggedTaskId === task.id ? 'opacity-40 border-emerald-500 ring-2 ring-emerald-500/50' : ''
                      } ${isLight ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400' : 'bg-[#121d17] border-emerald-800/40 hover:border-emerald-600'}`}
                    >
                      {/* Top Header: Designer Name + Badges in a single row */}
                      <div className="flex items-center justify-between gap-1.5 text-xs font-bold">
                        <span className="text-emerald-700 dark:text-emerald-300 truncate max-w-[150px]">{task.user_name}</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          {task.deadline_at && getPipelineDeadlineBadge(task, isLight)}
                          {getPipelinePriorityBadge(task.priority, isLight)}
                        </div>
                      </div>
                      
                      {/* Task Title */}
                      <h4 className={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>
                        {task.title}
                      </h4>
                      
                      {/* Assigner Info */}
                      {task.assigned_by_name && (
                        <div className="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                          <span className="opacity-75">By:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 truncate">{task.assigned_by_name}</span>
                          {task.assigned_by_role && (
                            <span className="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                          )}
                        </div>
                      )}
                      
                      {/* Bottom Footer: Active Timer + Actions */}
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                        <span className="font-mono text-emerald-500 font-bold flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-emerald-500" /> {formatPipelineSeconds(getTaskActiveSeconds(task))}
                        </span>
                        <div className="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          {onReopenTask && (
                            <button
                              type="button"
                              onClick={() => onReopenTask(task, 'Reopened from Pipeline completed list')}
                              className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-slate-950 transition active:scale-95 cursor-pointer flex items-center space-x-1"
                              title="Reopen completed task for continuation"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>Reopen</span>
                            </button>
                          )}
                          <span className="font-bold text-emerald-600 text-[10px]">Finished</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* INCOMPLETE / BLOCKED COLUMN */}
            <div 
              onDragOver={(e) => handlePipelineDragOver(e, 'incomplete')}
              onDragLeave={(e) => handlePipelineDragLeave(e, 'incomplete')}
              onDrop={(e) => handlePipelineDrop(e, 'incomplete')}
              className={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 ${
                dragOverColumnStatus === 'incomplete'
                  ? 'ring-2 ring-rose-500/80 border-rose-400 bg-rose-500/10 shadow-lg'
                  : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200 dark:border-[#30363d]">
                <span className="font-bold text-rose-600 dark:text-rose-400 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                  <span>Incomplete / Blocked ({pipelineIncompleteTasks.length})</span>
                  {dragOverColumnStatus === 'incomplete' && (
                    <span className="text-[10px] font-semibold text-rose-500 animate-pulse pointer-events-none select-none">(Drop here)</span>
                  )}
                </span>
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
              </div>
              <div className="space-y-2 min-h-[140px]">
                {pipelineIncompleteTasks.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-slate-400 border border-dashed rounded-xl border-slate-300 dark:border-slate-700 pointer-events-none select-none">
                    Drop tasks here to mark as Incomplete/Blocked
                  </div>
                ) : (
                  pipelineIncompleteTasks.map(task => (
                    <div 
                      key={task.id} 
                      draggable={true}
                      onDragStart={(e) => handlePipelineDragStart(e, task.id)}
                      onDragEnd={handlePipelineDragEnd}
                      onClick={() => setSelectedDetailsTask(task)}
                      className={`p-3 rounded-xl border shadow-xs space-y-1.5 card-interactive transition cursor-grab active:cursor-grabbing ${
                        draggedTaskId === task.id ? 'opacity-40 border-rose-500 ring-2 ring-rose-500/50' : ''
                      } ${isLight ? 'bg-rose-50/50 border-rose-200 hover:border-rose-400' : 'bg-[#231517] border-rose-800/40 hover:border-rose-600'}`}
                    >
                      {/* Top Header: Designer Name + Badges in a single row */}
                      <div className="flex items-center justify-between gap-1.5 text-xs font-bold">
                        <span className="text-rose-700 dark:text-rose-300 truncate max-w-[150px]">{task.user_name}</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          {task.deadline_at && getPipelineDeadlineBadge(task, isLight)}
                          {getPipelinePriorityBadge(task.priority, isLight)}
                        </div>
                      </div>
                      
                      {/* Task Title */}
                      <h4 className={`font-bold text-xs sm:text-[13px] leading-tight line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`} title={task.title}>
                        {task.title}
                      </h4>
                      
                      {/* Assigner Info */}
                      {task.assigned_by_name && (
                        <div className="flex items-center space-x-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                          <span className="opacity-75">By:</span>
                          <span className="font-bold text-rose-600 dark:text-rose-400 truncate">{task.assigned_by_name}</span>
                          {task.assigned_by_role && (
                            <span className="text-[9px] opacity-75 truncate">({task.assigned_by_role})</span>
                          )}
                        </div>
                      )}
                      
                      {/* Blocked Reason */}
                      {task.reason && (
                        <p className="text-[10px] text-rose-600 dark:text-rose-300 italic font-medium line-clamp-2 leading-tight">
                          "{task.reason}"
                        </p>
                      )}
                      
                      {/* Bottom Footer: Active Timer + Actions */}
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800/60 text-[10px] text-slate-400 dark:text-[#8b949e] font-medium">
                        <span className="font-mono text-rose-500 font-bold flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-rose-500" /> {formatPipelineSeconds(getTaskActiveSeconds(task))}
                        </span>
                        <div className="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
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
                          <span className="font-bold text-rose-600 text-[10px]">Blocked</span>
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

      {/* VIEW: CORPORATE USERS & STAFF DIRECTORY (Consolidated from Management Staffs & Designers) */}
      {(activeTab === 'users' || activeTab === 'managers') && (
        <UsersDirectory
          allEmployees={allEmployees}
          designers={designers}
          managers={managers}
          employees={employees}
          tasks={tasks}
          currentUser={currentUser}
          onOpenAddDesignerModal={onOpenAddDesignerModal}
          onOpenEditDesignerModal={onOpenEditDesignerModal}
          onOpenEditManagerModal={onOpenEditManagerModal}
          onOpenProfileModal={(emp) => setSelectedEmployeeForProfile(emp)}
          onAllocateWork={(emp) => {
            setTargetEmployeeForAllocate(emp);
            setIsGlobalAllocateModalOpen(true);
          }}
          initialCategory={userCategoryFilter || (activeTab === 'managers' ? 'management' : activeTab === 'roster' ? 'designer' : 'all')}
          theme={theme}
        />
      )}

      {/* LEGACY MANAGERS VIEW */}
      {false && activeTab === 'managers' && (() => {
        const projectManagers = managers.filter(m => m.role === 'management' || (m.specialization && m.specialization.toLowerCase().includes('project')));
        const frontOfficeManagersList = managers.filter(m => !(m.role === 'management' || (m.specialization && m.specialization.toLowerCase().includes('project'))));

        return (
          <div class="space-y-6 animate-fade-slide">
            {/* SECTION 1: EXECUTIVE PROJECT MANAGEMENT (MANAGEMENT TIER) */}
            <div class={`p-6 rounded-3xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'}`}>
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-slate-950 uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                      <Briefcase class="w-3.5 h-3.5" /> Executive Project Management (Management Section)
                    </span>
                    <span class="text-xs text-amber-600 dark:text-amber-400 font-bold">
                      Top Tier • Above Front Office
                    </span>
                  </div>
                  <h3 class={`font-extrabold text-lg mt-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Executive & Operations Management
                  </h3>
                  <p class="text-xs text-slate-400">
                    Presiding over Front Office task dispatching, design project lifecycles, and operational delivery pipelines.
                  </p>
                </div>
                <button
                  onClick={onOpenAddDesignerModal}
                  class="px-4 py-2.5 btn-premium-primary text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-1.5 transition active:scale-95 shrink-0 self-start sm:self-auto cursor-pointer"
                >
                  <UserPlus class="w-4 h-4" />
                  <span>Add Profile</span>
                </button>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {projectManagers.length === 0 ? (
                  <div class="col-span-full p-8 text-center text-xs text-slate-400 font-semibold border border-dashed rounded-2xl border-slate-300 dark:border-slate-700">
                    No Executive Management staff registered.
                  </div>
                ) : (
                  projectManagers.map((m) => {
                    const managerDispatches = tasks.filter((t) => !isBreakTask(t) && String(t.assigned_by_id) === String(m.id));
                    const completedDispatches = managerDispatches.filter((t) => t.status === 'completed').length;
                    const managerCompletionRate = managerDispatches.length > 0
                      ? Math.round((completedDispatches / managerDispatches.length) * 100)
                      : 0;

                    return (
                      <div key={m.id} class={`p-5 rounded-2xl border transition-all hover:border-amber-500/60 hover:shadow-lg flex flex-col justify-between h-full ${
                        isLight ? 'bg-gradient-to-br from-white via-amber-50/15 to-white border-amber-200' : 'bg-gradient-to-br from-[#161b22] via-[#241a0d]/40 to-[#161b22] border-amber-900/50'
                      }`}>
                        <div class="flex items-start justify-between mb-3">
                          <div class="flex items-center space-x-3">
                            <div class="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                              <Briefcase class="w-6 h-6" />
                            </div>
                            <div>
                              <div class="flex items-center space-x-2">
                                <h4 class="font-extrabold text-sm">{m.name}</h4>
                                <span class="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  Management
                                </span>
                              </div>
                              <p class="text-[11px] text-amber-600 dark:text-amber-400 font-extrabold mt-0.5">{m.specialization || 'Management Lead'}</p>
                              <div class="text-[11px] text-slate-400 font-medium flex items-center space-x-1 mt-1">
                                <Mail class="w-3 h-3" />
                                <span>{m.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <div class="flex items-center space-x-1.5 shrink-0">
                            {onOpenTaskModal && (
                              <button
                                onClick={() => onOpenTaskModal(m.id)}
                                class="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold transition flex items-center space-x-1 active:scale-95 cursor-pointer"
                                title={`Assign task directly to ${m.name}`}
                              >
                                <Plus class="w-3.5 h-3.5" />
                                <span>Assign Task</span>
                              </button>
                            )}
                            <button
                              onClick={() => onOpenEditManagerModal && onOpenEditManagerModal(m)}
                              class="px-2.5 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow transition flex items-center space-x-1 shrink-0 active:scale-95 cursor-pointer"
                              title="Edit Profile"
                            >
                              <Edit3 class="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>

                        {/* Front Office Oversight Badge */}
                        <div class={`p-2.5 rounded-xl border text-xs font-semibold mb-3 flex items-center justify-between ${
                          isLight ? 'bg-amber-50/70 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-800/40 text-amber-200'
                        }`}>
                          <div class="flex items-center space-x-1.5">
                            <ShieldCheck class="w-4 h-4 text-amber-500" />
                            <span>Front Office Oversight</span>
                          </div>
                          <span class="text-[11px] font-bold text-amber-600 dark:text-amber-300">
                            Supervising {frontOfficeManagersList.length} FO Managers
                          </span>
                        </div>

                        <div class="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-200 dark:border-[#30363d]">
                          <div>
                            <span class="text-slate-400 block text-[10px] font-bold uppercase">Dispatched Tasks</span>
                            <span class="font-extrabold text-base">{managerDispatches.length}</span>
                          </div>
                          <div>
                            <span class="text-slate-400 block text-[10px] font-bold uppercase">Completion Rate</span>
                            <span class="font-extrabold text-base text-emerald-600 dark:text-emerald-400">{managerCompletionRate}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* SECTION 2: MANAGEMENT STAFFS TEAM */}
            <div class={`p-6 rounded-3xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'}`}>
              <div class="flex items-center justify-between mb-6 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-slate-950 uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                      <ShieldCheck class="w-3.5 h-3.5" /> Management Staffs Team
                    </span>
                    <span class="text-xs text-amber-600 dark:text-amber-400 font-bold">
                      Task Dispatch & Operations Section
                    </span>
                  </div>
                  <h3 class={`font-extrabold text-lg mt-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Management Staffs & Task Dispatchers
                  </h3>
                  <p class="text-xs text-slate-400">
                    Track dispatches, shift completion rates, and client order assignments for each Management Staff member.
                  </p>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {frontOfficeManagersList.length === 0 ? (
                  <div class="col-span-full p-8 text-center text-xs text-slate-400 font-semibold border border-dashed rounded-2xl border-slate-300 dark:border-slate-700">
                    No Management Staff registered.
                  </div>
                ) : (
                  frontOfficeManagersList.map((m) => {
                    const managerDispatches = tasks.filter((t) => !isBreakTask(t) && String(t.assigned_by_id) === String(m.id));
                    const completedDispatches = managerDispatches.filter((t) => t.status === 'completed').length;
                    const managerCompletionRate = managerDispatches.length > 0
                      ? Math.round((completedDispatches / managerDispatches.length) * 100)
                      : 0;

                    return (
                      <div key={m.id} class={`p-5 rounded-2xl border transition-all hover:border-amber-500/50 hover:shadow-md flex flex-col justify-between h-full ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <div class="flex items-start justify-between mb-3">
                          <div class="flex items-center space-x-3">
                            <div class="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                              <ShieldCheck class="w-5 h-5" />
                            </div>
                            <div>
                              <h4 class="font-bold text-sm">{m.name}</h4>
                              <p class="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{m.specialization || 'Front Office Manager'}</p>
                              <div class="text-[11px] text-slate-400 font-medium flex items-center space-x-1 mt-1">
                                <Mail class="w-3 h-3" />
                                <span>{m.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => onOpenEditManagerModal && onOpenEditManagerModal(m)}
                            class="px-2.5 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow transition flex items-center space-x-1 shrink-0 active:scale-95 cursor-pointer"
                            title="Edit Manager Profile"
                          >
                            <Edit3 class="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>

                        <div class="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-200 dark:border-[#30363d]">
                          <div>
                            <span class="text-slate-400 block text-[10px] font-bold uppercase">Dispatched Tasks</span>
                            <span class="font-extrabold text-base">{managerDispatches.length}</span>
                          </div>
                          <div>
                            <span class="text-slate-400 block text-[10px] font-bold uppercase">Completion Rate</span>
                            <span class="font-extrabold text-base text-emerald-600 dark:text-emerald-400">{managerCompletionRate}%</span>
                          </div>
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

      {/* VIEW: DESIGNERS ROSTER (For Managing Director & General Manager) */}
      {activeTab === 'roster' && (
        <DesignersRosterView
          designers={designers}
          tasks={tasks}
          currentUser={currentUser}
          onOpenTaskModal={onOpenTaskModal}
          onDeleteTask={onDeleteTask}
          onOpenEditDesignerModal={onOpenEditDesignerModal}
          onSelectTask={(task) => setSelectedDetailsTask(task)}
          onOpenTimeTrackerReport={(designerId) => {
            openAnalyticsModal(
              "Today's Work Report",
              "Daily time tracking report",
              { designerId: String(designerId), sortWorkHours: true },
              'amber'
            );
          }}
          theme={theme}
          initialSelectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      )}

      {/* VIEW 4: TASK WORK TRANSFER & DELEGATION AUDIT LOG */}
      {activeTab === 'transfers' && (
        <div className="p-6 rounded-3xl glass-panel animate-fade-slide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-heading font-black text-lg mb-0.5">Work Transfer & Peer Delegation Audit Trail</h3>
              <p className="text-xs text-slate-400">Complete audit history of task transfers requested between staff members and manager approval statuses.</p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold rounded-xl">
                {taskTransfers.length} Total Records
              </span>
            </div>
          </div>

          {/* Action Required Alert Banner for Pending / Unaccepted Transfers */}
          {unacceptedTransfersCount > 0 && (
            <div className="mb-6 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center space-x-3">
                <span className="flex h-3 w-3 relative shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                </span>
                <div>
                  <h4 className="text-xs font-heading font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider">Action Required: Unaccepted Transfer Requests</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    You have <strong className="font-black text-amber-600 dark:text-amber-300">{unacceptedTransfersCount}</strong> work transfer request{unacceptedTransfersCount > 1 ? 's' : ''} awaiting management authorization.
                  </p>
                </div>
              </div>
              {transferStatusFilter !== 'pending' && (
                <button
                  onClick={() => setTransferStatusFilter('pending')}
                  className="px-3.5 py-1.5 text-xs font-heading font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-sm shrink-0 self-start sm:self-auto"
                >
                  View Pending Only ({unacceptedTransfersCount})
                </button>
              )}
            </div>
          )}

          {/* Transfer Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              onClick={() => setTransferStatusFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-heading font-bold transition flex items-center space-x-1.5 ${
                transferStatusFilter === 'all'
                  ? 'btn-premium-primary text-white shadow-sm'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <span>All Requests</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-black/20 text-white">
                {taskTransfers.length}
              </span>
            </button>

            <button
              onClick={() => setTransferStatusFilter('pending')}
              className={`px-3 py-1.5 rounded-xl text-xs font-heading font-bold transition flex items-center space-x-1.5 ${
                transferStatusFilter === 'pending'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <span>Unaccepted / Pending</span>
              {unacceptedTransfersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-amber-600 text-white animate-pulse">
                  {unacceptedTransfersCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setTransferStatusFilter('accepted')}
              className={`px-3 py-1.5 rounded-xl text-xs font-heading font-bold transition flex items-center space-x-1.5 ${
                transferStatusFilter === 'accepted'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <span>Permitted</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-black/20 text-white">
                {acceptedTransfersCount}
              </span>
            </button>

            <button
              onClick={() => setTransferStatusFilter('declined')}
              className={`px-3 py-1.5 rounded-xl text-xs font-heading font-bold transition flex items-center space-x-1.5 ${
                transferStatusFilter === 'declined'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-[#8b949e] hover:bg-[#30363d]'
              }`}
            >
              <span>Declined</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-black/20 text-white">
                {declinedTransfersCount}
              </span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#30363d]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className={`border-b text-[11px] font-heading font-extrabold uppercase tracking-wider ${
                  isLight ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-[#21262d] text-[#8b949e] border-[#30363d]'
                }`}>
                  <th className="py-3.5 px-4">Task / Project</th>
                  <th className="py-3.5 px-4">From Designer</th>
                  <th className="py-3.5 px-4">To Designer</th>
                  <th className="py-3.5 px-4">Transfer Reason</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                {processedTransfersList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      {transferStatusFilter === 'pending'
                        ? 'No unaccepted transfer requests found. All requests have been authorized or reviewed.'
                        : transferStatusFilter === 'accepted'
                        ? 'No permitted work transfer records found.'
                        : transferStatusFilter === 'declined'
                        ? 'No declined work transfer records found.'
                        : 'No work transfer audit records found.'}
                    </td>
                  </tr>
                ) : (
                  processedTransfersList.map((tr) => {
                    const matchingTask = tasks.find(t => t.id === tr.task_id);
                    const priority = (matchingTask?.priority || tr.task_priority || 'medium').toLowerCase();
                    const isMidday = matchingTask?.is_midday === 1 || tr.task_is_midday === 1;

                    return (
                      <tr 
                        key={tr.id} 
                        className={`transition hover:bg-amber-500/5 ${
                          isLight ? 'text-slate-800' : 'text-[#e6edf3]'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-bold">
                          <div 
                            onClick={() => setSelectedTransferAudit(tr)}
                            className="font-extrabold text-xs cursor-pointer hover:text-amber-600 dark:hover:text-amber-400 transition flex items-center space-x-1.5"
                            title="Click to view full project & transfer audit details"
                          >
                            <span>{tr.task_title || `Task #${tr.task_id}`}</span>
                            <Eye className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          </div>
                          <div className="flex items-center space-x-1.5 mt-1">
                            {isMidday && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center">
                                <Zap className="w-2.5 h-2.5 mr-0.5 text-amber-500" />
                                <span>Urgent Mid-day</span>
                              </span>
                            )}
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                              priority === 'high'
                                ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                : priority === 'low'
                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            }`}>
                              {priority}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div className="h-7 w-7 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                              <User className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="font-bold block text-xs">{tr.from_user_name}</span>
                              <span className="text-[10px] text-slate-400 block">{tr.from_user_specialization || 'Graphic Designer'}</span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div className="h-7 w-7 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
                              <User className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="font-bold block text-xs">{tr.to_user_name}</span>
                              <span className="text-[10px] text-slate-400 block">{tr.to_user_specialization || 'Graphic Designer'}</span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 italic text-slate-500 dark:text-slate-400 max-w-xs truncate font-medium">
                          "{tr.reason}"
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div>
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border inline-flex items-center space-x-1 ${
                              tr.status === 'accepted'
                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                : tr.status === 'declined'
                                ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                            }`}>
                              {tr.status === 'accepted' ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 mr-1" />
                              ) : tr.status === 'declined' ? (
                                <XCircle className="w-3 h-3 text-rose-500 mr-1" />
                              ) : (
                                <Clock className="w-3 h-3 text-amber-500 mr-1" />
                              )}
                              <span>{tr.status === 'accepted' ? 'Permitted' : tr.status === 'declined' ? 'Declined' : 'Pending Permission'}</span>
                            </span>
                            {tr.approved_by_name && (
                              <div className="text-[9px] text-slate-400 font-medium mt-0.5">By {tr.approved_by_name}</div>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1.5 ml-auto">
                            {tr.status === 'pending' && onRespondTransfer && (
                              <>
                                <button
                                  onClick={() => onRespondTransfer(tr.id, 'accept')}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition inline-flex items-center space-x-1 active:scale-95"
                                  title="Permit and authorize this work transfer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Permit</span>
                                </button>
                                <button
                                  onClick={() => onRespondTransfer(tr.id, 'decline')}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition inline-flex items-center space-x-1 active:scale-95"
                                  title="Decline transfer request"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Decline</span>
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => setSelectedTransferAudit(tr)}
                              className="px-3.5 py-1.5 rounded-xl btn-premium-primary text-white text-xs font-bold shadow-sm transition flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                              title="View complete project & transfer audit details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Details</span>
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
        </div>
      )}

      {/* VIEW 5: STAFF TIME ANALYTICS & SHIFT UTILIZATION */}
      {activeTab === 'time-report' && (
        <div className="animate-fade-slide">
          <StaffTimeAnalytics 
            designers={designers} 
            tasks={tasks} 
            theme={theme} 
            currentUser={currentUser}
            onDeleteTask={onDeleteTask}
            onOpenTimeTrackerModal={() => {
              openAnalyticsModal(
                'Design Time Tracker Daily Report',
                'Daily time tracking and designer daily tasks report',
                { sortWorkHours: true },
                'amber'
              );
              setModalReportMode('daily-report');
              setModalDateScope('today');
              setModalSelectedDate(getLocalDateString());
            }}
          />
        </div>
      )}

      {/* VIEW 6: DESIGNER PRODUCTIVITY LEADERBOARD & PODIUM */}
      {activeTab === 'leaderboard' && (
        <div className="animate-fade-slide">
          <DesignerLeaderboard
            currentDesigner={currentUser}
            designers={designers}
            tasks={tasks}
            theme={theme}
            onSelectDesigner={(designer) => {
              if (designer) {
                openAnalyticsModal(
                  `Work Hours Audit — ${designer.name}`,
                  `Tasks and active time logged by ${designer.name}`,
                  { designerId: designer.id, sortWorkHours: true },
                  'amber'
                );
              }
            }}
          />
        </div>
      )}

      {/* VIEW 7: COMPANY-WIDE SCHEDULE & MASTER MONTHLY CALENDAR */}
      {activeTab === 'schedule' && (
        <div className="animate-fade-slide">
          <CompanyScheduleCalendar
            currentUser={currentUser}
            theme={theme}
            onAssignTask={onOpenTaskModal}
          />
        </div>
      )}

      {/* VIEW 8: COMPLAINTS REGISTER & RESOLUTION TRACKING */}
      {activeTab === 'complaints' && (
        <ComplaintsRegister
          currentUser={currentUser}
          theme={theme}
          onOpenTaskModal={onOpenTaskModal}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      )}

      {/* ANALYTICS DETAILS POP-UP MODAL SCREEN */}
      {analyticsModalConfig && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop-overlay animate-backdrop-fade p-2 sm:p-4 md:p-6 overscroll-contain modal-scroll-lock" 
          onClick={closeAnalyticsModal}
          onWheel={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <div 
            className={`w-full max-w-6xl xl:max-w-7xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all duration-200 transform overscroll-contain modal-scroll-lock ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
            }`}
            onClick={(e) => e.stopPropagation()}
            onWheel={handleAnalyticsModalWheel}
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
                    : analyticsModalConfig.badgeColor === 'emerald'
                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                    : analyticsModalConfig.badgeColor === 'purple'
                    ? 'bg-purple-500/10 text-purple-500 border-purple-500/20'
                    : analyticsModalConfig.badgeColor === 'rose'
                    ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                    : 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                }`}>
                  {modalReportMode === 'daily-report' ? (
                    <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  ) : modalReportMode === 'timesheet-ledger' ? (
                    <Table className="w-5 h-5 text-amber-500" />
                  ) : (
                    <BarChart3 className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                    <h3 className={`font-heading font-black text-lg md:text-xl tracking-tight truncate ${
                      isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                    }`}>
                      {modalReportMode === 'daily-report' || modalReportMode === 'timesheet-ledger' || modalReportMode === 'table'
                        ? 'Design Time Tracker Daily Report' 
                        : analyticsModalConfig.title}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border shrink-0 ${
                      modalReportMode === 'timesheet-ledger'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                        : analyticsModalConfig.badgeColor === 'emerald'
                        ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                        : analyticsModalConfig.badgeColor === 'purple'
                        ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
                        : analyticsModalConfig.badgeColor === 'rose'
                        ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                        : analyticsModalConfig.badgeColor === 'amber'
                        ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                        : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                    }`}>
                      {modalReportMode === 'timesheet-ledger'
                        ? `${timesheetLedgerRows.length} Sessions Logged`
                        : `${modalTasks.length} ${analyticsModalConfig.filter?.hasLoggedHours ? 'Active Tasks' : 'Dispatches'}`}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5 font-normal flex items-center space-x-2 text-slate-500 dark:text-[#8b949e]">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    <span>Report Period: <strong className="text-slate-800 dark:text-slate-200 underline decoration-amber-400/60 decoration-2 underline-offset-2">{activeDateScopeLabel}</strong></span>
                  </p>
                </div>
              </div>

              {/* Header Right Actions */}
              <div className="flex items-center space-x-2 shrink-0 justify-end no-print">
                {/* Mode Switcher */}
                <div className={`flex items-center p-1 rounded-xl border shadow-inner ${
                  isLight ? 'bg-slate-200/90 border-slate-300' : 'bg-[#0d1117] border-[#30363d]'
                }`}>
                  <button
                    type="button"
                    onClick={() => {
                      setModalReportMode('daily-report');
                      setModalDateScope('today');
                      setModalSelectedDate(getLocalDateString());
                      setModalDesignerId('all');
                      setAnalyticsModalConfig(prev => ({
                        ...prev,
                        title: 'Design Time Tracker Daily Report',
                        subtitle: 'Daily time tracking and designer daily tasks report',
                        filter: { sortWorkHours: true },
                        badgeColor: 'amber'
                      }));
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                      modalReportMode === 'daily-report'
                        ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                        : isLight 
                        ? 'text-slate-700 hover:text-slate-950 hover:bg-white/60' 
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    <span>Daily Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalReportMode('timesheet-ledger')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                      modalReportMode === 'timesheet-ledger'
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 active:scale-95 shadow-sm border ${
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
                  onClick={closeAnalyticsModal}
                  className={`p-2 rounded-xl border transition active:scale-95 ${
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
                        ? 'bg-white border-slate-300 text-slate-900 focus:border-blue-600 placeholder-slate-400'
                        : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500 placeholder-slate-500'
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

                {/* Single Designer Selector Filter */}
                <div className="flex items-center space-x-1 shrink-0">
                  <Users className={`w-3.5 h-3.5 hidden sm:inline ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
                  <select
                    value={modalDesignerId}
                    onChange={(e) => setModalDesignerId(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold focus:outline-none transition cursor-pointer max-w-[175px] truncate ${
                      modalDesignerId !== 'all'
                        ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/80 dark:text-blue-200'
                        : isLight ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] hover:bg-[#30363d]'
                    }`}
                    title="Filter by designer"
                  >
                    <option value="all">👥 All Designers ({designers.filter(d => !d.role || d.role.toLowerCase() === 'designer').length})</option>
                    {designers.filter(d => !d.role || d.role.toLowerCase() === 'designer').map(d => (
                      <option key={d.id} value={d.id}>👤 {d.name} ({d.specialization || d.department || 'Designer'})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right Cluster: Date Scope Navigation Pills + Custom Date Picker + Amber Queue/Logged Time Segmented Control */}
              <div className="flex items-center flex-wrap gap-2 justify-end">
                {/* Date Scope Navigation Pills (hidden when filtering overdue, since overdue tasks span all past deadlines) */}
                {!analyticsModalConfig.filter?.isOverdue && (
                  <>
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
                          ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                          : isLight ? 'bg-white border-slate-300 text-slate-700 hover:border-slate-400' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] hover:border-slate-500'
                      }`}
                      title={modalDateScope === 'custom' ? `Filtering by custom date: ${modalSelectedDate}` : "Pick custom date"}
                    />
                  </>
                )}

                {/* Queue / Logged Time Segmented Toggle */}
                {analyticsModalConfig.badgeColor === 'amber' && (
                  <div className={`inline-flex items-center p-0.5 rounded-xl border ${
                    isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setAnalyticsModalConfig(prev => ({ ...prev, filter: { ...prev.filter, hasLoggedHours: false } }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        !analyticsModalConfig.filter?.hasLoggedHours
                          ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                          : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                      }`}
                      title="View all queued, pending, and carried-over tasks"
                    >
                      All Queue ({tasks.filter(t => !isBreakTask(t) && isTaskForDate(t, targetDateForModal)).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsModalConfig(prev => ({ ...prev, filter: { ...prev.filter, hasLoggedHours: true } }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        analyticsModalConfig.filter?.hasLoggedHours
                          ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                          : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                      }`}
                      title="Filter strictly to tasks with active stopwatch seconds logged"
                    >
                      With Logged Time ({tasks.filter(t => !isBreakTask(t) && isTaskForDate(t, targetDateForModal) && (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)) > 0).length})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Body: Daily Report vs Matrix Table */}
            {modalReportMode === 'daily-report' ? (
              /* DAILY TIME TRACKER REPORT VIEW (Matching User Mockup & Better Styled) */
              <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock px-4 md:px-6 py-4 space-y-4">
                {/* 4 Summary KPI Cards with Color Accent Top Borders */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  {/* Card 1: Workers Logged (Blue top accent) */}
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

                  {/* Card 2: Tasks Completed (Emerald top accent) */}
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

                  {/* Card 3: Tasks Pending (Rose top accent) */}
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

                  {/* Card 4: Total Time Logged (Amber top accent) */}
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

                {/* Content Render: All Dates (Date-Wise Grouped) vs Single Date */}
                {modalDateScope === 'all' ? (
                  /* ALL DATES: DATE-WISE ARRANGED SECTIONS */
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
                          {/* Date Section Header Banner */}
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

                          {/* Grouped Table for this Date */}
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
                              {dGroup.groupedDesigners.length > 0 && (
                                <tfoot className="sticky bottom-0 z-10 shadow-md">
                                  <tr className={`border-t-2 font-heading font-black text-xs uppercase ${
                                    isLight ? 'bg-slate-100/95 border-slate-300 text-slate-800 backdrop-blur-sm' : 'bg-[#21262d]/95 border-[#30363d] text-slate-200 backdrop-blur-sm'
                                  }`}>
                                    <td colSpan={2} className="py-3 px-4">
                                      <span className="text-amber-600 dark:text-amber-400 font-extrabold">DATE TOTAL ({dGroup.dateFormatted || dGroup.date}):</span>
                                      <span className="text-slate-500 dark:text-slate-400 ml-2 normal-case font-semibold text-[11px]">
                                        {dGroup.groupedDesigners.length} designers &bull; {dGroup.completedCount} delivered
                                      </span>
                                    </td>
                                    <td colSpan={2} className="py-3 px-3 text-right tracking-wider text-[11px] text-slate-400">
                                      Day Active Time:
                                    </td>
                                    <td className="py-3 px-3 font-mono font-black text-sm text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                      {formatDurationExact(dGroup.totalActiveSeconds)}
                                    </td>
                                    <td className="no-print"></td>
                                  </tr>
                                </tfoot>
                              )}
                            </table>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  /* SINGLE DATE VIEW (e.g. TODAY, YESTERDAY, OR PICKED DATE) */
                  modalTasks.length === 0 ? (
                    /* Strict empty state with quick jumps to active dates */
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
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 shadow-sm active:scale-95 ${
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
                    /* Single date has tasks */
                    <div className="space-y-4">
                      {/* Section Title matching user's mockup */}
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

                      {/* Grouped Designers Table with rowspans */}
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
                            {groupedDesigners.length > 0 && (
                              <tfoot className="sticky bottom-0 z-10 shadow-md">
                                <tr className={`border-t-2 font-heading font-black text-xs uppercase ${
                                  isLight ? 'bg-slate-100/95 border-slate-300 text-slate-800 backdrop-blur-sm' : 'bg-[#21262d]/95 border-[#30363d] text-slate-200 backdrop-blur-sm'
                                }`}>
                                  <td colSpan={2} className="py-3.5 px-4">
                                    <span className="text-amber-600 dark:text-amber-400 font-extrabold">GRAND TOTAL:</span>
                                    <span className="text-slate-500 dark:text-slate-400 ml-2 normal-case font-semibold text-[11px]">
                                      {reportWorkersLogged} designers on shift &bull; {modalTasks.length} dispatches
                                    </span>
                                  </td>
                                  <td colSpan={2} className="py-3.5 px-3 text-right tracking-wider text-[11px] text-slate-400">
                                    Cumulative Work Time:
                                  </td>
                                  <td className="py-3.5 px-3 font-mono font-black text-sm text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                    {formatDurationExact(reportTotalSeconds)}
                                  </td>
                                  <td className="no-print"></td>
                                </tr>
                              </tfoot>
                            )}
                          </table>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            ) : modalReportMode === 'timesheet-ledger' ? (
              /* TIMESHEET LEDGER TABLE VIEW (Matching Image 1 Design System) */
              <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock px-4 md:px-6 py-4 space-y-4">
                {/* 4 Summary KPI Cards with Color Accent Top Borders */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  {/* Card 1: Total Sessions (Blue top accent) */}
                  <div className={`p-4 rounded-2xl border border-t-4 border-t-blue-500 shadow-sm transition ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}>
                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                      Total Sessions
                    </div>
                    <div className="text-3xl md:text-4xl font-heading font-black text-blue-600 dark:text-blue-400 tracking-tight">
                      {timesheetLedgerRows.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">Start & pause intervals</div>
                  </div>

                  {/* Card 2: Logged Designers (Emerald top accent) */}
                  <div className={`p-4 rounded-2xl border border-t-4 border-t-emerald-500 shadow-sm transition ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}>
                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                      Logged Designers
                    </div>
                    <div className="text-3xl md:text-4xl font-heading font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                      {new Set(timesheetLedgerRows.map(r => r.designerName)).size}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">
                      {modalDesignerId !== 'all' ? 'Single designer filtered' : 'Active team members'}
                    </div>
                  </div>

                  {/* Card 3: Breaks & Meetings (Rose top accent) */}
                  {(() => {
                    const breakRows = timesheetLedgerRows.filter(r => 
                      (r.activityType || '').toLowerCase().includes('break') || 
                      (r.activityType || '').toLowerCase().includes('lunch') || 
                      (r.activityType || '').toLowerCase().includes('tea') || 
                      (r.activityType || '').toLowerCase().includes('meeting')
                    );
                    const totalBreakSecs = breakRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0);
                    return (
                      <div className={`p-4 rounded-2xl border border-t-4 border-t-rose-500 shadow-sm transition ${
                        isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
                          Breaks & Meetings
                        </div>
                        <div className="text-2xl md:text-3xl font-heading font-black text-rose-600 dark:text-rose-400 tracking-tight flex items-center gap-1.5">
                          <Coffee className="w-6 h-6 text-rose-500 inline" />
                          <span>{formatDurationExact(totalBreakSecs)}</span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-400 mt-1">
                          {breakRows.length} break & meeting sessions
                        </div>
                      </div>
                    );
                  })()}

                  {/* Card 4: Cumulative Duration (Amber top accent) */}
                  <div className={`p-4 rounded-2xl border border-t-4 border-t-amber-500 shadow-sm transition ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                  }`}>
                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-[#8b949e] mb-1.5">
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

                {/* Filter info banner if single designer selected */}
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

                {/* Section Title Banner matching Image 1 */}
                <div className="pt-1">
                  <div className="flex items-center justify-between pb-2 border-b-2 border-amber-500/30">
                    <div className="flex items-center space-x-2">
                      <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-amber-950 dark:text-amber-200">
                        Timesheet Sessions Ledger
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        isLight ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
                      }`}>
                        {timesheetLedgerRows.length} Logged Sessions • {new Set(timesheetLedgerRows.map(r => r.designerName)).size} Designers
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-medium hidden sm:block">
                      Chronological intervals • Active timers refresh every second
                    </div>
                  </div>
                </div>

                {/* Spreadsheet Table Container */}
                <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                }`}>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full min-w-[1060px] text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 shadow-sm">
                        <tr className={`border-b text-[11px] font-heading font-black uppercase tracking-wider ${
                          isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
                        }`}>
                          <th className="py-3 px-3 w-12 text-center"># ID</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">Date</th>
                          <th className="py-3 px-3 w-36 whitespace-nowrap">Designer</th>
                          <th className="py-3 px-4 min-w-[170px]">Client / Project Name</th>
                          <th className="py-3 px-3 w-24 whitespace-nowrap">Department</th>
                          <th className="py-3 px-3 w-32 whitespace-nowrap">Activity / Work Type</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">Start Time</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">End Time</th>
                          <th className="py-3 px-3 w-24 whitespace-nowrap font-mono">Duration</th>
                          <th className="py-3 px-3 w-28 text-center whitespace-nowrap">Status</th>
                          <th className="py-3 px-4 w-28 text-center pr-4 whitespace-nowrap no-print">Action</th>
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
                            const isLive = r.status === 'Live Working';
                            const isDelivered = r.status === 'Delivered';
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
                                  <span className="text-blue-700 dark:text-blue-300 font-heading">
                                    {r.designerName}
                                  </span>
                                </td>
                                <td className="py-3 px-4 min-w-[170px]">
                                  <div className="font-extrabold text-xs leading-snug line-clamp-1">{r.clientName}</div>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                                    r.category === 'Interior'
                                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                      : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20'
                                  }`}>
                                    {r.category}
                                  </span>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center space-x-1">
                                    <span>{r.activityType}</span>
                                  </span>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                                  {r.startTime}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap font-mono font-bold text-xs">
                                  {isLive ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500 text-white animate-pulse">
                                      ● Live Working
                                    </span>
                                  ) : (
                                    <span className={r.endTime === 'Paused' ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}>
                                      {r.endTime}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap font-mono font-black text-xs text-amber-600 dark:text-amber-400">
                                  {r.durationStr}
                                </td>
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                    isLive
                                      ? 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40'
                                      : isDelivered
                                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                      : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                  }`}>
                                    {r.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-center pr-4 whitespace-nowrap no-print">
                                  {r.taskId ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const targetT = tasks.find(t => t.id === r.taskId);
                                        if (targetT) setSelectedDetailsTask(targetT);
                                      }}
                                      className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xs transition flex items-center justify-center space-x-1 shrink-0 mx-auto active:scale-95 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-slate-950" />
                                      <span>View</span>
                                    </button>
                                  ) : (
                                    <span className="text-slate-400 text-[10px] italic">Non-task</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {timesheetLedgerRows.length > 0 && (
                        <tfoot>
                          <tr className={`border-t-2 font-heading font-black text-xs uppercase ${
                            isLight ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                          }`}>
                            <td colSpan={8} className="py-3.5 px-4 text-right tracking-wider">
                              Cumulative Total Time:
                            </td>
                            <td className="py-3.5 px-3 font-mono font-black text-sm text-amber-500 whitespace-nowrap">
                              {formatDurationExact(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))}
                            </td>
                            <td colSpan={2} className="py-3.5 px-4 text-slate-400 font-mono text-[11px] normal-case pr-4 text-center">
                              ({formatHours(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))})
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
              /* DETAILED MATRIX TABLE VIEW (Matching Image 1 Design System) */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock px-4 md:px-6 py-4 space-y-4">
                {/* 4 Summary KPI Cards with Color Accent Top Borders */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  {/* Card 1: Total Dispatches */}
                  <div className={`p-4 rounded-2xl border shadow-xs transition ${
                    isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
                  }`}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Total Dispatches
                      </span>
                      <span className="w-2 h-2 rounded-full bg-blue-500/70 shrink-0" />
                    </div>
                    <div className="text-3xl md:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                      {modalTasks.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">
                      {new Set(modalTasks.map(t => t.user_id)).size} active designers
                    </div>
                  </div>

                  {/* Card 2: Tasks Completed */}
                  <div className={`p-4 rounded-2xl border shadow-xs transition ${
                    isLight ? 'bg-white border-slate-200/90' : 'bg-[#161b22] border-white/[0.08]'
                  }`}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Delivered on Shift
                      </span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500/70 shrink-0" />
                    </div>
                    <div className="text-3xl md:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                      {modalTasks.filter(t => t.status === 'completed').length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">Delivered on shift</div>
                  </div>

                  {/* Card 3: Tasks Pending */}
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
                      {modalTasks.filter(t => t.status !== 'completed').length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1">In progress &amp; queued</div>
                  </div>

                  {/* Card 4: Total Time Logged */}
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
                      {formatDurationExact(modalTasks.reduce((sum, t) => sum + (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)), 0))}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 mt-1 font-mono">
                      {formatHours(modalTasks.reduce((sum, t) => sum + (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)), 0))} cumulative
                    </div>
                  </div>
                </div>

                {/* Filter info banner if single designer selected */}
                {modalDesignerId !== 'all' && (
                  <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    isLight ? 'bg-blue-50/80 border-blue-200 text-blue-900' : 'bg-blue-950/40 border-blue-800 text-blue-200'
                  }`}>
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      <span>Viewing Task Dispatches specifically for: <span className="underline decoration-blue-500 font-extrabold">{designers.find(d => String(d.id) === String(modalDesignerId))?.name || 'Selected Designer'}</span></span>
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

                {/* Section Title Banner matching Image 1 */}
                <div className="pt-1">
                  <div className="flex items-center justify-between pb-2 border-b-2 border-amber-500/30">
                    <div className="flex items-center space-x-2">
                      <h4 className="font-heading font-black text-base md:text-lg tracking-tight text-amber-950 dark:text-amber-200">
                        Task Dispatches Matrix
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        isLight ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
                      }`}>
                        {modalTasks.length} Dispatches • {new Set(modalTasks.map(t => t.user_id)).size} Designers
                        {!isMatrixPageAll && modalMatrixTotalPages > 1 && (
                          <span> • Page {safeModalMatrixPage} of {modalMatrixTotalPages}</span>
                        )}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-medium hidden sm:block">
                      Active timers refresh every second
                    </div>
                  </div>
                </div>

                {/* Matrix Table Container */}
                <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                }`}>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full min-w-[980px] text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 shadow-sm">
                        <tr className={`border-b text-[11px] font-heading font-extrabold uppercase tracking-wider ${
                          isLight ? 'bg-slate-50/95 border-slate-200 text-slate-600 backdrop-blur-sm' : 'bg-[#21262d]/95 border-[#30363d] text-[#8b949e] backdrop-blur-sm'
                        }`}>
                          <th className="py-3.5 px-4 min-w-[200px]">Task Title & Details</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Assigned By (Manager)</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Assigned To (Designer)</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Scheduled Date</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Work Deadline</th>
                          <th className="py-3.5 px-3 whitespace-nowrap">Status & Active Hours</th>
                          <th className="py-3.5 px-4 w-32 text-center pr-4 whitespace-nowrap no-print">Action</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-[#30363d]'}`}>
                        {modalTasks.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                              No task dispatch records match this filter.
                            </td>
                          </tr>
                        ) : (
                          paginatedModalTasks.map((t) => {
                            const assignerName = t.assigned_by_name || 'Front Office Dispatch';
                            const assignerRole = t.assigned_by_role || 'Front Office Manager';

                            return (
                              <tr key={t.id} className={`transition hover:bg-amber-500/5 ${
                                isLight ? 'text-slate-800' : 'text-[#e6edf3]'
                              }`}>
                                <td className="py-3 px-4 min-w-[200px]">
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
                                      <span className="font-bold block text-xs">{t.user_name}</span>
                                      <span className="text-[10px] text-slate-400 block">{t.user_specialization || 'Designer'}</span>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3 px-3 font-semibold whitespace-nowrap">
                                  <span className="inline-flex items-center text-xs font-bold">
                                    <Calendar className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                                    <span>{t.task_date}</span>
                                  </span>
                                </td>

                                <td className="py-3 px-3 font-semibold whitespace-nowrap">
                                  {renderPracticalDeadlineBadge(t, isLight)}
                                </td>

                                <td className="py-3 px-3 font-semibold whitespace-nowrap">
                                  {(() => {
                                    const activeSecs = getTaskActiveSeconds(t);
                                    return (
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
                                    );
                                  })()}
                                </td>

                                <td className="py-3 px-4 text-center pr-4 whitespace-nowrap no-print">
                                  <button
                                    onClick={() => setSelectedDetailsTask(t)}
                                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xs transition flex items-center justify-center space-x-1.5 shrink-0 mx-auto active:scale-95 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-slate-950" />
                                    <span>View Task</span>
                                  </button>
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
                  onClick={closeAnalyticsModal}
                  className="px-4 py-2 btn-premium-primary text-white text-xs font-bold rounded-xl shadow transition active:scale-95 cursor-pointer"
                >
                  Close Window
                </button>
              </div>
            </div>

          </div>
        </div>,
        document.body
      )}

      {/* Task Details Modal Overlay */}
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
            setIsAnalyticsModalOpen(false);
            if (onOpenTaskModal) onOpenTaskModal(task.user_id, task);
          }}
          theme={theme}
        />
      )}

      {/* Work Transfer Audit Details Modal */}
      {selectedTransferAudit && (
        <WorkTransferDetailsModal
          transfer={selectedTransferAudit}
          task={tasks.find(t => t.id === selectedTransferAudit.task_id)}
          currentUser={currentUser}
          onRespondTransfer={onRespondTransfer}
          onClose={() => setSelectedTransferAudit(null)}
          onOpenTaskDetails={(taskObj) => {
            setSelectedTransferAudit(null);
            setSelectedDetailsTask(taskObj);
          }}
          theme={theme}
        />
      )}

      {/* Employee Profile & Work Reports Modal */}
      {selectedEmployeeForProfile && (
        <EmployeeProfileModal
          isOpen={!!selectedEmployeeForProfile}
          employee={selectedEmployeeForProfile}
          allEmployees={allEmployees.length > 0 ? allEmployees : [...designers, ...managers, ...employees]}
          currentUser={currentUser}
          onClose={() => {
            setSelectedEmployeeForProfile(null);
            fetchWorkReportsSummary();
          }}
          theme={theme}
        />
      )}

      {/* Global Allocate Work Report Task Modal */}
      {isGlobalAllocateModalOpen && (
        <WorkReportModal
          isOpen={isGlobalAllocateModalOpen}
          mode="allocate"
          targetEmployee={targetEmployeeForAllocate}
          allEmployees={allEmployees.length > 0 ? allEmployees : [...designers, ...managers, ...employees]}
          currentUser={currentUser}
          onClose={() => {
            setIsGlobalAllocateModalOpen(false);
            setTargetEmployeeForAllocate(null);
          }}
          onSuccess={() => {
            fetchWorkReportsSummary();
            setIsGlobalAllocateModalOpen(false);
            setTargetEmployeeForAllocate(null);
          }}
          theme={theme}
        />
      )}

      {/* Management Staffs Pop-up Modal */}
      {isManagementStaffsModalOpen && (
        <ManagementStaffsModal
          isOpen={isManagementStaffsModalOpen}
          onClose={() => setIsManagementStaffsModalOpen(false)}
          managers={managers}
          tasks={tasks}
          onOpenProfileModal={(manager) => {
            setSelectedEmployeeForProfile(manager);
          }}
          onOpenEditManagerModal={onOpenEditManagerModal}
          theme={theme}
        />
      )}

    </div>
  );
}

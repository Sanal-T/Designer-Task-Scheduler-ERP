import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { 
  Building2, Users, User, ShieldCheck, CheckCircle2, Clock, AlertTriangle, 
  Search, Filter, Plus, UserPlus, RefreshCw, Eye, ArrowRightLeft, 
  BarChart3, Layers, FileText, ChevronLeft, ChevronRight, Sparkles, TrendingUp, Mail, Edit3, Edit,
  X, ExternalLink, Zap, Calendar, XCircle, Briefcase, Printer, Download, Table, LayoutList,
  Palette, Ruler, Coffee, FileSpreadsheet
} from 'lucide-react';
import TaskDetailsModal from './TaskDetailsModal';
import WorkTransferDetailsModal from './WorkTransferDetailsModal';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { formatIndianTime, formatIndianReportDate, formatDurationBrief, getTaskDeadlineInfo } from '../utils/timeUtils';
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
        <span>Standard Delivery</span>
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
  onRespondTransfer,
  onExportCsv
}) {
  const isLight = theme === 'light';

  // Task Details Modal State
  const [selectedDetailsTask, setSelectedDetailsTask] = React.useState(null);

  // Multi-Page URL Navigation & SearchParams State (Preserves exact section on F5 Refresh!)
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || (searchParams.get('deadline') === 'overdue' ? 'matrix' : 'analytics'); // 'analytics' | 'matrix' | 'managers' | 'roster' | 'transfers'
  const selectedStatusFilter = searchParams.get('status') || 'all';
  const selectedPriorityFilter = searchParams.get('priority') || 'all';
  const selectedManagerFilter = searchParams.get('manager') || 'all';
  const selectedDesignerFilter = searchParams.get('designer') || 'all';
  const selectedDeadlineFilter = searchParams.get('deadline') || 'all';
  const searchTerm = searchParams.get('search') || '';

  // Analytics Pop-up Details Modal State
  const [analyticsModalConfig, setAnalyticsModalConfig] = React.useState(null);
  const [modalSearchTerm, setModalSearchTerm] = React.useState('');
  const [modalReportMode, setModalReportMode] = useState('daily-report'); // 'daily-report' | 'timesheet-ledger' | 'table'
  const [modalDesignerId, setModalDesignerId] = useState('all'); // 'all' or designer user id
  const [modalDateScope, setModalDateScope] = useState('today'); // 'today' | 'yesterday' | 'custom' | 'all'
  const [modalSelectedDate, setModalSelectedDate] = useState(() => getLocalDateString());
  const [selectedTransferAudit, setSelectedTransferAudit] = useState(null);
  const [transferStatusFilter, setTransferStatusFilter] = useState('all'); // 'all' | 'pending' | 'accepted' | 'declined'
  const [, setTick] = useState(0);

  // Org-wide Overdue & Deadline Monitoring
  const allActiveTasksWithDeadlines = useMemo(() => {
    return (tasks || [])
      .filter(t => t && t.status !== 'completed')
      .map(t => ({ task: t, info: getTaskDeadlineInfo(t) }))
      .filter(item => item.info);
  }, [tasks]);

  const overdueTasksOrgWide = useMemo(() => {
    return allActiveTasksWithDeadlines
      .filter(item => item.info.isOverdue)
      .sort((a, b) => a.info.diffMs - b.info.diffMs);
  }, [allActiveTasksWithDeadlines]);

  // Overdue Works Carousel State
  const [overdueCarouselIndex, setOverdueCarouselIndex] = useState(0);
  const [isOverdueCarouselPaused, setIsOverdueCarouselPaused] = useState(false);

  // Auto-advance carousel every 4.5 seconds (pauses on hover)
  useEffect(() => {
    if (isOverdueCarouselPaused || overdueTasksOrgWide.length <= 1) return;
    const timer = setInterval(() => {
      setOverdueCarouselIndex(prev => (prev + 1) % overdueTasksOrgWide.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isOverdueCarouselPaused, overdueTasksOrgWide.length]);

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

  // Lock background scrolling when analytics pop-up modal is open
  useScrollLock(!!analyticsModalConfig);

  // 1-sec Ticker interval for live active timers on director screen
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const openAnalyticsModal = (title, subtitle, filter = {}, badgeColor = 'blue') => {
    setModalSearchTerm('');
    setModalDesignerId(filter.designerId ? String(filter.designerId) : 'all');
    setAnalyticsModalConfig({ title, subtitle, filter, badgeColor });
    if (badgeColor === 'amber' || filter.hasLoggedHours || filter.sortWorkHours) {
      setModalReportMode('daily-report');
      // Today's Work Report strictly defaults to today
      setModalDateScope('today');
      setModalSelectedDate(getLocalDateString());
    } else {
      setModalReportMode('table');
      // For general breakdown modals, default to all dispatches
      setModalDateScope('all');
    }
  };

  const closeAnalyticsModal = () => {
    setAnalyticsModalConfig(null);
    setModalSearchTerm('');
    setModalDesignerId('all');
  };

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

    const list = tasks.filter((t) => {
      // Date filter: matches if task has work logged on targetDate, is scheduled for targetDate, completed on targetDate, or carried over from prior dates
      if (f.isOverdue) {
        const dlInfo = getTaskDeadlineInfo(t);
        if (!dlInfo || !dlInfo.isOverdue || t.status === 'completed') return false;
      } else if (targetDateForModal) {
        if (!isTaskForDate(t, targetDateForModal)) return false;
      }

      if (!f.isOverdue && f.status && t.status !== f.status) return false;
      if (f.priority) {
        if (f.priority === 'high') {
          if (t.priority !== 'high' && t.is_midday !== 1) return false;
        } else {
          if (t.priority !== f.priority) return false;
        }
      }
      if (f.managerId !== undefined && String(t.assigned_by_id) !== String(f.managerId)) return false;
      if (modalDesignerId !== 'all') {
        if (String(t.user_id) !== String(modalDesignerId)) return false;
      } else if (f.designerId !== undefined && String(t.user_id) !== String(f.designerId)) {
        return false;
      }

      // Filter by hasLoggedHours: only tasks with recorded active time on this target date (or overall)
      if (f.hasLoggedHours) {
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
  }, [analyticsModalConfig, tasks, modalSearchTerm, modalDesignerId, modalDateScope, modalSelectedDate, targetDateForModal]);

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

    // Sort tasks within each designer: tasks with logged time first (descending), then by id
    map.forEach((entry) => {
      entry.tasks.sort((a, b) => {
        const secA = dateScope ? getTaskActiveSecondsForDate(a, dateScope) : getTaskActiveSeconds(a);
        const secB = dateScope ? getTaskActiveSecondsForDate(b, dateScope) : getTaskActiveSeconds(b);
        if (secB !== secA) return secB - secA;
        return (b.id || 0) - (a.id || 0);
      });
    });

    // Sort designers by total active seconds descending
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

    // Sort dates descending (latest date first)
    const sorted = Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    // For each date, build grouped designers with seconds scoped to that date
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
      [
        'Workers Logged:', reportWorkersLogged,
        'Tasks Completed:', reportTasksCompleted,
        'Tasks Pending:', reportTasksPending,
        'Total Time Logged:', `${formatDurationExact(reportTotalSeconds)} (${formatHours(reportTotalSeconds)})`
      ],
      [] // Blank spacing row
    ];

    const headers = [
      '#',
      'Date (IST)',
      'Designer Name',
      'Specialization / Department',
      'Task / Client Name',
      'Description / Scope',
      'Priority & Tags',
      'Status',
      'Start Time (IST)',
      'End Time (IST)',
      'Duration',
      'Start & Pause Timestamps (Detailed Work & Break Sessions)'
    ];

    const rows = [];
    const dateGroupsToExport = modalDateScope === 'all'
      ? dateWiseGroups
      : [{
          date: targetDateForModal,
          groupedDesigners
        }];

    let rowNumber = 1;
    dateGroupsToExport.forEach(dGroup => {
      dGroup.groupedDesigners.forEach(group => {
        const dObj = designers.find(d => String(d.id) === String(group.designerId));
        const dept = getDesignerDepartment(dObj || { specialization: group.specialization });
        const deptLabel = dept === 'interior' ? 'Interior & Exterior' : 'Signage';

        group.tasks.forEach(t => {
          const sessionsForDate = getTaskSessionsForDate(t, dGroup.date);
          const activeSecs = dGroup.date ? getTaskActiveSecondsForDate(t, dGroup.date) : getTaskActiveSeconds(t);
          const carriedOver = isTaskCarriedOver(t, dGroup.date);

          let startTime = 'N/A';
          let endTime = 'N/A';
          let statusDisplay = 'Queued';

          if (sessionsForDate.length > 0) {
            startTime = formatTime12h(sessionsForDate[0].start_time);
            const lastSession = sessionsForDate[sessionsForDate.length - 1];
            if (!lastSession.end_time && t.timer_status === 'running') {
              endTime = 'Live Working';
              statusDisplay = 'Live Working';
            } else if (lastSession.end_time) {
              endTime = formatTime12h(lastSession.end_time);
              statusDisplay = t.status === 'completed' ? 'Delivered' : (t.timer_status === 'paused' ? 'Paused' : 'Paused');
            } else {
              endTime = 'Paused';
              statusDisplay = 'Paused';
            }
          } else {
            if (t.first_started_at && !carriedOver) {
              startTime = formatTime12h(t.first_started_at);
            }
            if (t.status === 'completed' && t.completed_at) {
              endTime = formatTime12h(t.completed_at);
              statusDisplay = 'Delivered';
            } else if (t.timer_status === 'running') {
              endTime = 'Live Working';
              statusDisplay = 'Live Working';
            } else if (t.timer_status === 'paused') {
              endTime = 'Paused';
              statusDisplay = 'Paused';
            } else if (t.status === 'incomplete') {
              endTime = 'Incomplete';
              statusDisplay = `Incomplete${t.reason ? ' (' + t.reason + ')' : ''}`;
            } else if (t.status === 'completed') {
              endTime = 'Completed';
              statusDisplay = 'Delivered';
            } else if (carriedOver) {
              endTime = 'Carried Over';
              statusDisplay = `Carried Over (${formatReportDate(t.task_date)})`;
            } else {
              endTime = 'Queued';
              statusDisplay = 'Queued';
            }
          }

          if (t.status === 'completed') {
            statusDisplay = 'Delivered';
          } else if (t.status === 'incomplete') {
            statusDisplay = `Incomplete${t.reason ? ' (' + t.reason + ')' : ''}`;
          }

          const durationStr = activeSecs > 0 ? formatDurationExact(activeSecs) : '0h 00m 00s';

          // Tags matching card on screen
          const tagsList = [];
          if (t.priority) tagsList.push(`${t.priority.toUpperCase()} PRIORITY`);
          if (t.is_midday === 1) tagsList.push('Urgent Mid-day');
          if (carriedOver) tagsList.push(`Carried Over (${formatReportDate(t.task_date)})`);
          const tagsStr = tagsList.join(' • ');

          // Granular session breakdown matching on-screen timestamp badges
          const sessionBreakdownStr = sessionsForDate.length > 0
            ? sessionsForDate.map((s, idx) => {
                const isLive = !s.end_time && t.timer_status === 'running';
                const sDur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                const pauseTime = isLive ? 'Live Working' : (s.end_time ? `Paused at ${formatTime12h(s.end_time)}` : 'Paused');
                const actLabel = s.activity_type ? ` [${s.activity_type}]` : '';
                return `#${idx + 1}${actLabel}: ${formatTime12h(s.start_time)} -> ${pauseTime} (${formatDurationExact(sDur)})`;
              }).join(' | ')
            : 'No granular sessions logged';

          const recordDate = dGroup.date ? formatReportDate(dGroup.date) : (t.task_date ? formatReportDate(t.task_date) : 'N/A');

          rows.push([
            rowNumber++,
            recordDate,
            group.designerName || '',
            `${group.specialization || 'Graphic Designer'} (${deptLabel})`,
            t.title || '',
            (t.description || '').replace(/\r?\n/g, ' '),
            tagsStr,
            statusDisplay,
            startTime,
            endTime,
            durationStr,
            sessionBreakdownStr
          ]);
        });
      });
    });

    const footerRow = [
      '',
      '',
      'TOTAL TIME LOGGED:',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      formatDurationExact(reportTotalSeconds),
      `${reportTasksCompleted} Completed • ${reportTasksPending} Pending • ${reportWorkersLogged} Active Designers Logged`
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
      let sectionsHtml = '';

      if (modalDateScope === 'all') {
        if (dateWiseGroups.length === 0) {
          sectionsHtml = `
            <div style="text-align: center; padding: 32px; color: #94a3b8; font-weight: 500;">
              No designer task records found across all dates.
            </div>
          `;
        } else {
          dateWiseGroups.forEach(dGroup => {
            let tableRowsHtml = '';
            dGroup.groupedDesigners.forEach(group => {
              group.tasks.forEach((task, tIndex) => {
                const sessionsForDate = getTaskSessionsForDate(task, dGroup.date);
                const activeSecs = getTaskActiveSecondsForDate(task, dGroup.date);
                let startTime = 'N/A';
                let endTimeDisplay = 'N/A';

                if (sessionsForDate.length > 0) {
                  startTime = formatTime12h(sessionsForDate[0].start_time);
                  const lastSession = sessionsForDate[sessionsForDate.length - 1];
                  if (!lastSession.end_time && task.timer_status === 'running') {
                    endTimeDisplay = 'Live Working';
                  } else if (lastSession.end_time) {
                    endTimeDisplay = formatTime12h(lastSession.end_time);
                  } else {
                    endTimeDisplay = 'Paused';
                  }
                } else {
                  if (task.first_started_at) startTime = formatTime12h(task.first_started_at);
                  if (task.status === 'completed' && task.completed_at) {
                    endTimeDisplay = formatTime12h(task.completed_at);
                  } else if (task.timer_status === 'running') {
                    endTimeDisplay = 'Live Working';
                  } else if (task.timer_status === 'paused') {
                    endTimeDisplay = 'Paused';
                  } else if (task.status === 'completed') {
                    endTimeDisplay = 'Completed';
                  }
                }

                const durationStr = activeSecs > 0 ? formatDurationExact(activeSecs) : '0m 00s';

                let badgesHtml = '';
                if (task.is_midday === 1) badgesHtml += '<span class="badge badge-urgent">URGENT MID-DAY</span>';
                if (task.priority === 'high') badgesHtml += '<span class="badge badge-high">HIGH</span>';
                else if (task.priority === 'low') badgesHtml += '<span class="badge badge-low">LOW</span>';
                else badgesHtml += '<span class="badge badge-medium">MEDIUM</span>';
                if (task.status === 'completed') badgesHtml += '<span class="badge badge-delivered">DELIVERED</span>';

                let sessionsPrintHtml = '';
                if (sessionsForDate.length > 0) {
                  sessionsPrintHtml = `
                    <div style="margin-top: 4px; padding-top: 3px; border-top: 1px dashed #cbd5e1; font-size: 10px; font-family: monospace; color: #475569;">
                      <span style="font-family: sans-serif; font-weight: bold; color: #1e40af; font-size: 9px; text-transform: uppercase;">Work Sessions & Pauses (${sessionsForDate.length}):</span><br/>
                      ${sessionsForDate.map((s, sIdx) => {
                        const isLive = !s.end_time && task.timer_status === 'running';
                        const sDur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                        const pauseStr = isLive ? '<span style="color: #16a34a; font-weight: bold;">Live Working</span>' : (s.end_time ? `Paused at <strong>${formatTime12h(s.end_time)}</strong>` : 'Paused');
                        return `<span style="display: inline-block; margin-right: 6px; margin-top: 2px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">#${sIdx + 1}: <strong>${formatTime12h(s.start_time)}</strong> &rarr; ${pauseStr} <span style="color: #2563eb; font-weight: bold;">(${formatDurationExact(sDur)})</span></span>`;
                      }).join(' ')}
                    </div>
                  `;
                }

                const designerCellHtml = tIndex === 0 ? `
                  <td rowspan="${group.tasks.length}" class="designer-cell">
                    <div style="font-weight: 800; color: #1e40af; font-size: 13px;">${group.designerName}</div>
                    <div class="designer-sub">${group.specialization}</div>
                    <div class="designer-time">Logged: ${formatDurationExact(group.totalActiveSeconds)}</div>
                    <div class="designer-sub" style="margin-top: 3px;">${group.completedCount} of ${group.tasks.length} completed</div>
                  </td>
                ` : '';

                tableRowsHtml += `
                  <tr>
                    ${designerCellHtml}
                    <td>
                      <div class="task-title">${task.title || 'Untitled Task'}</div>
                      ${task.description ? `<div class="task-desc">${task.description}</div>` : ''}
                      <div style="margin-top: 3px;">${badgesHtml}</div>
                      ${sessionsPrintHtml}
                    </td>
                    <td class="time-cell">${startTime}</td>
                    <td class="time-cell">${endTimeDisplay}</td>
                    <td class="duration-cell">${durationStr}</td>
                  </tr>
                `;
              });
            });

            sectionsHtml += `
              <div style="margin-top: 18px; margin-bottom: 8px; page-break-inside: avoid;">
                <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                  <strong style="color: #1e3a8a; font-size: 13px;">📅 ${dGroup.dateFormatted || formatReportDate(dGroup.date)}</strong>
                  <span style="font-size: 11px; color: #1e40af; font-weight: bold;">
                    Total: ${formatDurationExact(dGroup.totalActiveSeconds)} • ${dGroup.groupedDesigners.length} Designers • ${dGroup.completedCount} Completed
                  </span>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th style="width: 140px;">Designer Name</th>
                      <th>Task / Client Name</th>
                      <th style="width: 90px;">Start Time</th>
                      <th style="width: 90px;">End Time</th>
                      <th style="width: 95px;">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${tableRowsHtml}
                  </tbody>
                </table>
              </div>
            `;
          });
        }
      } else {
        // Single-date view
        let tableRowsHtml = '';
        if (groupedDesigners.length === 0) {
          tableRowsHtml = `
            <tr>
              <td colspan="5" style="text-align: center; padding: 24px; color: #94a3b8; font-weight: 500;">
                No designer task records found for ${reportDateFormatted}.
              </td>
            </tr>
          `;
        } else {
          groupedDesigners.forEach(group => {
            group.tasks.forEach((task, tIndex) => {
              const sessionsForDate = getTaskSessionsForDate(task, targetDateForModal);
              const activeSecs = targetDateForModal
                ? getTaskActiveSecondsForDate(task, targetDateForModal)
                : getTaskActiveSeconds(task);

              let startTime = 'N/A';
              let endTimeDisplay = 'N/A';

              if (sessionsForDate.length > 0) {
                startTime = formatTime12h(sessionsForDate[0].start_time);
                const lastSession = sessionsForDate[sessionsForDate.length - 1];
                if (!lastSession.end_time && task.timer_status === 'running') {
                  endTimeDisplay = 'Live Working';
                } else if (lastSession.end_time) {
                  endTimeDisplay = formatTime12h(lastSession.end_time);
                } else {
                  endTimeDisplay = 'Paused';
                }
              } else {
                if (task.first_started_at) startTime = formatTime12h(task.first_started_at);
                if (task.status === 'completed' && task.completed_at) {
                  endTimeDisplay = formatTime12h(task.completed_at);
                } else if (task.timer_status === 'running') {
                  endTimeDisplay = 'Live Working';
                } else if (task.timer_status === 'paused') {
                  endTimeDisplay = 'Paused';
                } else if (task.status === 'completed') {
                  endTimeDisplay = 'Completed';
                }
              }

              const durationStr = activeSecs > 0 ? formatDurationExact(activeSecs) : '0m 00s';

              let badgesHtml = '';
              if (task.is_midday === 1) badgesHtml += '<span class="badge badge-urgent">URGENT MID-DAY</span>';
              if (task.priority === 'high') badgesHtml += '<span class="badge badge-high">HIGH</span>';
              else if (task.priority === 'low') badgesHtml += '<span class="badge badge-low">LOW</span>';
              else badgesHtml += '<span class="badge badge-medium">MEDIUM</span>';
              if (task.status === 'completed') badgesHtml += '<span class="badge badge-delivered">DELIVERED</span>';

              let sessionsPrintHtml = '';
              if (sessionsForDate.length > 0) {
                sessionsPrintHtml = `
                  <div style="margin-top: 4px; padding-top: 3px; border-top: 1px dashed #cbd5e1; font-size: 10px; font-family: monospace; color: #475569;">
                    <span style="font-family: sans-serif; font-weight: bold; color: #1e40af; font-size: 9px; text-transform: uppercase;">Work Sessions & Pauses (${sessionsForDate.length}):</span><br/>
                    ${sessionsForDate.map((s, sIdx) => {
                      const isLive = !s.end_time && task.timer_status === 'running';
                      const sDur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                      const pauseStr = isLive ? '<span style="color: #16a34a; font-weight: bold;">Live Working</span>' : (s.end_time ? `Paused at <strong>${formatTime12h(s.end_time)}</strong>` : 'Paused');
                      return `<span style="display: inline-block; margin-right: 6px; margin-top: 2px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">#${sIdx + 1}: <strong>${formatTime12h(s.start_time)}</strong> &rarr; ${pauseStr} <span style="color: #2563eb; font-weight: bold;">(${formatDurationExact(sDur)})</span></span>`;
                    }).join(' ')}
                  </div>
                `;
              }

              const designerCellHtml = tIndex === 0 ? `
                <td rowspan="${group.tasks.length}" class="designer-cell">
                  <div style="font-weight: 800; color: #1e40af; font-size: 13px;">${group.designerName}</div>
                  <div class="designer-sub">${group.specialization}</div>
                  <div class="designer-time">Logged: ${formatDurationExact(group.totalActiveSeconds)}</div>
                  <div class="designer-sub" style="margin-top: 3px;">${group.completedCount} of ${group.tasks.length} completed</div>
                </td>
              ` : '';

              tableRowsHtml += `
                <tr>
                  ${designerCellHtml}
                  <td>
                    <div class="task-title">${task.title || 'Untitled Task'}</div>
                    ${task.description ? `<div class="task-desc">${task.description}</div>` : ''}
                    <div style="margin-top: 3px;">${badgesHtml}</div>
                    ${sessionsPrintHtml}
                  </td>
                  <td class="time-cell">${startTime}</td>
                  <td class="time-cell">${endTimeDisplay}</td>
                  <td class="duration-cell">${durationStr}</td>
                </tr>
              `;
            });
          });
        }

        sectionsHtml = `
          <div class="section-header" style="margin-top: 14px;">
            <span>Designers Detailed Tasks (${groupedDesigners.length} Designers - ${modalTasks.length} Dispatches)</span>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 140px;">Designer Name</th>
                <th>Task / Client Name</th>
                <th style="width: 90px;">Start Time</th>
                <th style="width: 90px;">End Time</th>
                <th style="width: 95px;">Duration</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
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

        ${sectionsHtml}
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

  // Calculate High-level Executive KPI Metrics
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const pendingTasksCount = tasks.filter((t) => t.status === 'pending').length;
  const incompleteTasksCount = tasks.filter((t) => t.status === 'incomplete').length;
  const urgentTasksCount = tasks.filter((t) => t.is_midday === 1 || t.priority === 'high').length;

  const overallCompletionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
  const totalOrganizationActiveSeconds = tasks.reduce((sum, t) => sum + getTaskActiveSeconds(t), 0);
  const todayOrganizationActiveSeconds = tasks.reduce((sum, t) => sum + getTaskActiveSecondsForDate(t, getLocalDateString()), 0);

  // Filter Tasks for the "Who Assigned What to Whom" Audit Matrix
  const filteredTasks = useMemo(() => {
    const list = tasks.filter((t) => {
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
  }, [tasks, selectedManagerFilter, selectedDesignerFilter, selectedStatusFilter, selectedPriorityFilter, selectedDeadlineFilter, searchTerm]);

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
            key={task.id} 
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
              <button
                onClick={() => setSelectedDetailsTask(task)}
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition flex items-center space-x-1.5 shrink-0 ml-auto active:scale-95"
                title="View task details"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View</span>
              </button>
            </td>
          </tr>
        );
      });
    });
  };

  return (
    <div class="w-full px-6 lg:px-8 pt-6 pb-12 space-y-6">
      
      {/* Managing Director Executive Header Banner */}
      <div class={`p-6 sm:p-8 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-blue-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-blue-400/10' : 'bg-blue-500/15'
        }`} />
        <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-indigo-400/10' : 'bg-indigo-500/10'
        }`} />

        <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div class="space-y-2.5">
            <div class="flex items-center space-x-3">
              <div class={`h-10 w-10 rounded-2xl border flex items-center justify-center shrink-0 shadow-inner ${
                isLight
                  ? 'bg-blue-50 text-blue-600 border-blue-200/80 shadow-sm'
                  : 'bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border-blue-400/30 text-blue-400'
              }`}>
                <Building2 class="w-5 h-5" />
              </div>
              <div class={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold border backdrop-blur-sm ${
                isLight
                  ? 'bg-blue-50/80 border-blue-200/80 text-blue-700 shadow-sm'
                  : 'bg-blue-500/15 border-blue-400/30 text-blue-300'
              }`}>
                <Sparkles class="w-3.5 h-3.5 mr-1.5" />
                <span>Managing Director Portal</span>
              </div>
            </div>

            <h1 class={`text-2xl sm:text-3xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              Executive Operations & Dispatch Oversight
            </h1>
            <p class={`text-xs sm:text-sm max-w-2xl font-normal leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              Complete organization-wide visibility into Front Office Manager task dispatches, designer workload execution, real-time hours, and peer work delegation audit trails.
            </p>
          </div>

          <div class="flex items-center flex-wrap gap-3 shrink-0">
            <button
              onClick={onOpenAddDesignerModal}
              class={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center space-x-2 backdrop-blur-md active:scale-95 shadow-sm ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 shadow-sm'
                  : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <UserPlus class="w-4 h-4" />
              <span>Add Profile</span>
            </button>

            <button
              onClick={() => onOpenTaskModal()}
              class="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-blue-600/30 flex items-center space-x-2 transition active:scale-95"
            >
              <Plus class="w-4 h-4" />
              <span>Dispatch Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Executive Key Performance Indicators (KPI) Cards - Enterprise Polish */}
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        
        {/* Total Tasks Dispatched */}
        <div 
          onClick={() => openAnalyticsModal('All Organization Tasks Audit', 'Org-wide task dispatches overview', {}, 'blue')}
          title="Click to view pop-up details of all organization tasks"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'matrix' && selectedStatusFilter === 'all' && selectedPriorityFilter === 'all' && selectedManagerFilter === 'all' && selectedDesignerFilter === 'all'
              ? 'border-blue-500 bg-blue-500/5 ring-2 ring-blue-500/30'
              : isLight ? 'bg-white border-slate-200/90 hover:border-blue-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-blue-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Total Tasks</span>
            <div class="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Layers class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight">{totalTasksCount}</div>
          <div class="text-[11px] font-medium text-slate-400 mt-1">Org-wide dispatches</div>
        </div>

        {/* Active Front Office Managers */}
        <div 
          onClick={() => setActiveTab('managers')}
          title="Click to view Front Office Managers Roster & edit profiles"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'managers' 
              ? 'border-purple-500 bg-purple-500/5 ring-2 ring-purple-500/30' 
              : isLight ? 'bg-white border-slate-200/90 hover:border-purple-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-purple-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Managers</span>
            <div class="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <ShieldCheck class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight">{managers.length}</div>
          <div class="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-1">Front Office Leads</div>
        </div>

        {/* Designer Count */}
        <div 
          onClick={() => setActiveTab('roster')}
          title="Click to view Designers & edit profiles"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'roster' 
              ? 'border-emerald-500 bg-emerald-500/5 ring-2 ring-emerald-500/30' 
              : isLight ? 'bg-white border-slate-200/90 hover:border-emerald-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-emerald-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Designers</span>
            <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight">{designers.length}</div>
          <div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">Active Designers</div>
        </div>

        {/* Completion Rate % */}
        <div 
          onClick={() => openAnalyticsModal('Completed Tasks Breakdown', 'Org-wide completed tasks overview', { status: 'completed' }, 'emerald')}
          title="Click to view pop-up details of completed tasks"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'matrix' && selectedStatusFilter === 'completed' 
              ? 'border-emerald-500 bg-emerald-500/5 ring-2 ring-emerald-500/30' 
              : isLight ? 'bg-white border-slate-200/90 hover:border-emerald-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-emerald-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Completion %</span>
            <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight">{overallCompletionRate}%</div>
          <div class="w-full bg-slate-100 dark:bg-[#30363d] h-2 rounded-full mt-2.5 overflow-hidden">
            <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500" style={{ width: `${overallCompletionRate}%` }} />
          </div>
        </div>

        {/* Total Logged Hours */}
        <div 
          onClick={() => openAnalyticsModal('Design Time Tracker Daily Report', 'Daily time tracking and designer daily tasks report', { sortWorkHours: true }, 'amber')}
          title="Click to view Design Time Tracker Daily Report"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            isLight ? 'bg-white border-slate-200/90 hover:border-amber-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Total Logged</span>
            <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock class="w-4 h-4" />
            </div>
          </div>
          <div class="text-2xl md:text-3xl font-heading font-black tracking-tight text-amber-600 dark:text-amber-400">{formatDurationExact(todayOrganizationActiveSeconds)}</div>
          <div class="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 flex items-center justify-between">
            <span>Today's Hours</span>
            <span class="text-[10px] text-slate-400 font-mono font-medium">({formatHours(todayOrganizationActiveSeconds)})</span>
          </div>
        </div>

        {/* Mid-Day Urgent Job Alerts */}
        <div 
          onClick={() => openAnalyticsModal('High Priority & Urgent Tasks', 'Emergency mid-day pushes & high priority task dispatches', { priority: 'high' }, 'rose')}
          title="Click to view pop-up details of urgent & high priority tasks"
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'matrix' && selectedPriorityFilter === 'high' 
              ? 'border-rose-500 bg-rose-500/5 ring-2 ring-rose-500/30' 
              : isLight ? 'bg-white border-slate-200/90 hover:border-rose-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-rose-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8b949e]">Urgent Push</span>
            <div class="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight text-rose-600 dark:text-rose-400">{urgentTasksCount}</div>
          <div class="text-[11px] font-bold text-rose-500 mt-1">Emergency / High</div>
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
          class={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer card-interactive relative overflow-hidden ${
            activeTab === 'matrix' && selectedDeadlineFilter === 'overdue'
              ? 'border-rose-500 bg-rose-500/5 ring-2 ring-rose-500/30' 
              : isLight ? 'bg-white border-slate-200/90 hover:border-rose-400 hover:shadow-lg' : 'bg-[#161b22] border-[#30363d] hover:border-rose-500 hover:shadow-xl'
          }`}
        >
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Overdue Works</span>
            <div class={`w-8 h-8 rounded-xl flex items-center justify-center ${
              overdueTasksOrgWide.length > 0
                ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/30'
                : 'bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400'
            }`}>
              <AlertTriangle class="w-4 h-4" />
            </div>
          </div>
          <div class="text-3xl font-heading font-black tracking-tight text-rose-600 dark:text-rose-400">
            {overdueTasksOrgWide.length}
          </div>
          <div class="text-[11px] font-bold text-rose-500 mt-1 flex items-center justify-between">
            <span>{overdueTasksOrgWide.length > 0 ? 'Action Required' : 'All On Track'}</span>
            {overdueTasksOrgWide.length > 0 && (
              <span class="text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 px-1.5 py-0.5 rounded font-mono font-bold">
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
          setOverdueCarouselIndex(prev => (prev - 1 + overdueTasksOrgWide.length) % overdueTasksOrgWide.length);
        };

        const handleNext = (e) => {
          e.stopPropagation();
          setOverdueCarouselIndex(prev => (prev + 1) % overdueTasksOrgWide.length);
        };

        return (
          <div class="space-y-2.5">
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
              onMouseEnter={() => setIsOverdueCarouselPaused(true)}
              onMouseLeave={() => setIsOverdueCarouselPaused(false)}
              class={`rounded-2xl border transition-all duration-300 overflow-hidden shadow-lg relative ${
                isLight 
                  ? 'bg-gradient-to-r from-rose-50/90 via-rose-50/40 to-white border-rose-300/80 shadow-rose-100/60'
                  : 'bg-gradient-to-r from-rose-950/40 via-slate-900 to-[#161b22] border-rose-700/50 shadow-black/40'
              }`}
            >
              {/* Horizontal Sliding Track (The whole carousel card moves!) */}
              <div 
                class="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${safeIndex * 100}%)` }}
              >
                {overdueTasksOrgWide.map((item, idx) => {
                  const task = item.task;
                  const info = item.info;

                  return (
                    <div 
                      key={task.id || idx}
                      onClick={() => setSelectedDetailsTask(task)}
                      class="min-w-full w-full shrink-0 px-6 py-5 cursor-pointer group"
                      title="Click to view full task details"
                    >
                      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div class="min-w-0 flex-1 space-y-2">
                          <div class="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span class="text-sm sm:text-base font-heading font-extrabold text-slate-900 dark:text-white truncate group-hover:text-rose-600 transition-colors">
                              {task.title}
                            </span>
                            {task.is_midday === 1 && (
                              <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0 flex items-center">
                                <Zap class="w-3 h-3 mr-0.5" />
                                Urgent Mid-day
                              </span>
                            )}
                            <span class={`px-2 py-0.5 rounded text-[10px] font-extrabold border shrink-0 ${
                              task.priority === 'high' 
                                ? 'bg-rose-500/10 text-rose-600 border-rose-500/20' 
                                : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            }`}>
                              {(task.priority || 'medium').toUpperCase()} PRIORITY
                            </span>
                          </div>

                          <div class="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                            <div class="flex items-center space-x-1.5">
                              <span class="text-slate-400 font-medium">Assigned To:</span>
                              <strong class="text-blue-600 dark:text-blue-400 font-extrabold flex items-center space-x-1">
                                <Users class="w-3.5 h-3.5" />
                                <span>{task.user_name || 'Designer'}</span>
                              </strong>
                              <span class="text-[11px] text-slate-400">({task.user_specialization || 'Designer'})</span>
                            </div>
                            <span class="text-slate-300 dark:text-slate-600 hidden sm:inline">&bull;</span>
                            <div class="flex items-center space-x-1.5">
                              <span class="text-slate-400 font-medium">Dispatched By:</span>
                              <strong class="text-purple-600 dark:text-purple-400 font-extrabold flex items-center space-x-1">
                                <ShieldCheck class="w-3.5 h-3.5" />
                                <span>{task.assigned_by_name || 'Manager'}</span>
                              </strong>
                            </div>
                          </div>
                        </div>

                        <div class="flex flex-col items-start md:items-end justify-center shrink-0 space-y-1">
                          <div class="inline-flex items-center px-3 py-1 rounded-xl text-xs font-black bg-rose-600 text-white shadow-sm shadow-rose-600/20 animate-pulse">
                            <AlertTriangle class="w-3.5 h-3.5 mr-1.5" />
                            <span>{info.countdownText}</span>
                          </div>
                          <span class="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            Target: <strong class="text-slate-700 dark:text-slate-200">{info.formattedDeadline}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Control Bar: Matching user's image with < ● ● ● ▬ ● > */}
              {overdueTasksOrgWide.length > 1 && (
                <div class={`px-6 py-3 border-t flex items-center justify-center gap-3 ${
                  isLight ? 'bg-rose-50/60 border-rose-200/70' : 'bg-[#161b22]/70 border-rose-900/30'
                }`}>
                  <button
                    type="button"
                    onClick={handlePrev}
                    class={`p-2 rounded-2xl border transition-all cursor-pointer active:scale-90 shadow-sm ${
                      isLight 
                        ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200' 
                        : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
                    }`}
                    title="Previous Overdue Deliverable"
                  >
                    <ChevronLeft class="w-4 h-4" />
                  </button>

                  <div class="flex items-center space-x-1.5 px-2">
                    {overdueTasksOrgWide.map((_, dotIdx) => (
                      <button
                        key={dotIdx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOverdueCarouselIndex(dotIdx);
                        }}
                        class={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                          dotIdx === safeIndex 
                            ? 'w-6 bg-rose-600 shadow-sm shadow-rose-500/30' 
                            : isLight 
                            ? 'w-2 bg-rose-200 hover:bg-rose-300' 
                            : 'w-2 bg-rose-900/60 hover:bg-rose-700'
                        }`}
                        title={`Jump to Overdue Task ${dotIdx + 1}`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    class={`p-2 rounded-2xl border transition-all cursor-pointer active:scale-90 shadow-sm ${
                      isLight 
                        ? 'bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-rose-200' 
                        : 'bg-[#21262d] hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-rose-800/40'
                    }`}
                    title="Next Overdue Deliverable"
                  >
                    <ChevronRight class="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Navigation Tabs for Executive Sub-Views */}
      <div class={`p-1.5 rounded-2xl border flex items-center space-x-1.5 overflow-x-auto ${
        isLight ? 'bg-slate-100/80 border-slate-200/80' : 'bg-[#161b22]/90 border-[#30363d]'
      }`}>
        <button
          onClick={() => setActiveTab('analytics')}
          class={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'analytics'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-blue-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
        >
          <TrendingUp class="w-4 h-4" />
          <span>Executive Visual Analytics & Charts</span>
        </button>

        <button
          onClick={() => setActiveTab('matrix', { deadline: 'all' })}
          class={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'matrix' && selectedDeadlineFilter !== 'overdue'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-blue-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
        >
          <BarChart3 class="w-4 h-4" />
          <span>{"Task Dispatch Matrix (\"Who → Whom\")"}</span>
          <span class={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'matrix' && selectedDeadlineFilter !== 'overdue' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
          }`}>
            {filteredTasks.length}
          </span>
        </button>

        <button
          onClick={() => {
            const isCurrentlyOverdue = activeTab === 'matrix' && selectedDeadlineFilter === 'overdue';
            if (isCurrentlyOverdue) {
              setActiveTab('matrix', { deadline: 'all' });
            } else {
              setActiveTab('matrix', { deadline: 'overdue', status: 'all', priority: 'all', manager: 'all', designer: 'all' });
            }
          }}
          class={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'matrix' && selectedDeadlineFilter === 'overdue'
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/25 ring-1 ring-rose-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
          title="Click to toggle filter for all overdue works across the organization"
        >
          <AlertTriangle class={`w-4 h-4 ${overdueTasksOrgWide.length > 0 ? 'text-rose-500' : ''}`} />
          <span>Overdue Works</span>
          {overdueTasksOrgWide.length > 0 && (
            <span class="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-rose-500 text-white animate-pulse">
              {overdueTasksOrgWide.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('managers')}
          class={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'managers'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-blue-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
        >
          <ShieldCheck class="w-4 h-4" />
          <span>Front Office Managers</span>
          <span class={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'managers' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
          }`}>
            {managers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('roster')}
          class={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'roster'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-blue-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
        >
          <Users class="w-4 h-4" />
          <span>Designers</span>
          <span class={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
            activeTab === 'roster' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
          }`}>
            {designers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('transfers')}
          className={`px-4 py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'transfers'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-blue-400/40'
              : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
          title={unacceptedTransfersCount > 0 ? `${unacceptedTransfersCount} unaccepted transfer request(s) awaiting authorization` : 'Work Transfer Audits'}
        >
          <ArrowRightLeft className="w-4 h-4" />
          <span>Work Transfer Audits</span>
          <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono transition-all ${
            unacceptedTransfersCount > 0
              ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/40 ring-2 ring-amber-400/50 animate-pulse'
              : activeTab === 'transfers'
                ? 'bg-white/20 text-white font-extrabold'
                : isLight
                  ? 'bg-slate-200 text-slate-700 font-extrabold'
                  : 'bg-[#30363d] text-[#c9d1d9] font-extrabold'
          }`}>
            {unacceptedTransfersCount}
          </span>
        </button>
      </div>

      {/* VIEW 0: EXECUTIVE VISUAL ANALYTICS & CHARTS DASHBOARD */}
      {activeTab === 'analytics' && (
        <div class="space-y-6">
          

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
                const highCount = tasks.filter(t => t.priority === 'high' || t.is_midday === 1).length;
                const medCount = tasks.filter(t => t.priority === 'medium' && t.is_midday !== 1).length;
                const lowCount = tasks.filter(t => t.priority === 'low' && t.is_midday !== 1).length;

                return (
                  <InteractiveDonutChart
                    isLight={isLight}
                    centerValue={highCount}
                    centerSubtext="Urgent"
                    items={[
                      { 
                        label: 'High / Mid-day Urgent', 
                        shortLabel: 'Urgent',
                        count: highCount, 
                        color: '#f43f5e', 
                        onClick: () => openAnalyticsModal('High Priority & Urgent Tasks Audit', 'Emergency mid-day pushes and high priority dispatches', { priority: 'high' }, 'rose') 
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

          {/* Row 2: Front Office Manager Productivity Bar Chart */}
          <div class={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div class="flex items-center justify-between mb-6">
              <div>
                <h4 class="font-extrabold text-sm">Front Office Manager Task Dispatch & Output Productivity</h4>
                <p class="text-xs text-slate-400">Tasks dispatched by each manager split by completion status (click manager for details)</p>
              </div>
              <button
                onClick={() => setActiveTab('managers')}
                class="text-xs font-extrabold text-purple-500 hover:text-purple-400 flex items-center space-x-1"
              >
                <span>Manage Front Office Team</span>
                <ChevronRight class="w-3.5 h-3.5" />
              </button>
            </div>

            <div class="space-y-4">
              {managers.length === 0 ? (
                <div class="text-center py-6 text-slate-400 text-xs font-medium">No managers registered yet.</div>
              ) : (
                managers.map((m) => {
                  const mTasks = tasks.filter(t => String(t.assigned_by_id) === String(m.id));
                  const mTotal = mTasks.length;
                  const mCompleted = mTasks.filter(t => t.status === 'completed').length;
                  const mPending = mTasks.filter(t => t.status === 'pending').length;
                  const mIncomplete = mTasks.filter(t => t.status === 'incomplete').length;
                  const mRate = mTotal > 0 ? Math.round((mCompleted / mTotal) * 100) : 0;

                  const completedWidth = mTotal > 0 ? (mCompleted / mTotal) * 100 : 0;
                  const pendingWidth = mTotal > 0 ? (mPending / mTotal) * 100 : 0;
                  const incompleteWidth = mTotal > 0 ? (mIncomplete / mTotal) * 100 : 0;

                  return (
                    <div 
                      key={m.id} 
                      onClick={() => openAnalyticsModal(`Dispatched Tasks — ${m.name}`, `Tasks dispatched by ${m.name} (${m.specialization || 'Front Office Lead'})`, { managerId: m.id }, 'purple')}
                      title={`Click to view pop-up details of tasks dispatched by ${m.name}`}
                      class="p-2.5 rounded-xl transition hover:bg-purple-500/10 cursor-pointer space-y-1.5"
                    >
                      <div class="flex items-center justify-between text-xs">
                        <div class="flex items-center space-x-2">
                          <span class="font-extrabold">{m.name}</span>
                          <span class="text-[10px] text-slate-400 font-medium">({m.specialization || 'Front Office Lead'})</span>
                        </div>
                        <div class="flex items-center space-x-3 text-slate-400 font-medium">
                          <span>Dispatched: <strong class="text-slate-800 dark:text-slate-200">{mTotal}</strong></span>
                          <span>Completion: <strong class="text-emerald-500">{mRate}%</strong></span>
                        </div>
                      </div>

                      <div class={`w-full h-3.5 rounded-xl overflow-hidden flex relative transition-colors ${
                        isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                      }`}>
                        {completedWidth > 0 && (
                          <div 
                            style={{ width: `${completedWidth}%` }} 
                            class="bg-emerald-500 h-full transition-all duration-500" 
                            title={`${mCompleted} Completed (${Math.round(completedWidth)}%)`} 
                          />
                        )}
                        {pendingWidth > 0 && (
                          <div 
                            style={{ width: `${pendingWidth}%` }} 
                            class="bg-blue-500 h-full transition-all duration-500" 
                            title={`${mPending} Pending (${Math.round(pendingWidth)}%)`} 
                          />
                        )}
                        {incompleteWidth > 0 && (
                          <div 
                            style={{ width: `${incompleteWidth}%` }} 
                            class="bg-rose-500 h-full transition-all duration-500" 
                            title={`${mIncomplete} Incomplete (${Math.round(incompleteWidth)}%)`} 
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div class="flex items-center justify-end space-x-4 mt-6 text-[11px] font-bold text-slate-400 pt-3 border-t border-slate-200 dark:border-[#30363d]">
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

          {/* Row 3: Designer Workload & Logged Hours Visual Rankings */}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Designer Workload Distribution */}
            <div class={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-6">
                <div>
                  <h4 class="font-extrabold text-sm">Designer Task Workload Distribution</h4>
                  <p class="text-xs text-slate-400">Total assigned tasks per designer (click designer for details)</p>
                </div>
                <button
                  onClick={() => setActiveTab('roster')}
                  class="text-xs font-extrabold text-blue-500 hover:text-blue-400 flex items-center space-x-1"
                >
                  <span>Staff Roster</span>
                  <ChevronRight class="w-3.5 h-3.5" />
                </button>
              </div>

              {(() => {
                const maxTasks = Math.max(...designers.map(d => tasks.filter(t => Number(t.user_id) === Number(d.id)).length), 1);
                
                return (
                  <div class="space-y-3">
                    {designers.map((d) => {
                      const dTasks = tasks.filter(t => Number(t.user_id) === Number(d.id));
                      const dCount = dTasks.length;
                      const dDone = dTasks.filter(t => t.status === 'completed').length;
                      const dPending = dTasks.filter(t => t.status === 'pending' || !t.status).length;
                      const dIncomplete = dTasks.filter(t => t.status === 'incomplete').length;
                      const barPercent = Math.round((dCount / maxTasks) * 100);

                      const doneWidth = dCount > 0 ? (dDone / dCount) * 100 : 0;
                      const pendingWidth = dCount > 0 ? (dPending / dCount) * 100 : 0;
                      const incompleteWidth = dCount > 0 ? (dIncomplete / dCount) * 100 : 0;

                      return (
                        <div 
                          key={d.id} 
                          onClick={() => openAnalyticsModal(`Assigned Workload — ${d.name}`, `Tasks currently assigned to ${d.name} (${d.specialization || 'Graphic Designer'})`, { designerId: d.id }, 'blue')}
                          title={`Click to view pop-up details of tasks assigned to ${d.name}`}
                          class="p-2 rounded-xl transition hover:bg-blue-500/10 cursor-pointer space-y-1"
                        >
                          <div class="flex items-center justify-between text-xs font-semibold">
                            <span>{d.name}</span>
                            <span class="text-slate-400 text-[11px]">
                              <strong class="text-emerald-600 dark:text-emerald-400">{dDone}</strong>/{dCount} completed
                            </span>
                          </div>
                          <div class={`w-full h-3 rounded-full overflow-hidden transition-colors ${
                            isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                          }`}>
                            {dCount > 0 ? (
                              <div class="h-full rounded-full overflow-hidden flex transition-all duration-500" style={{ width: `${barPercent}%` }}>
                                {doneWidth > 0 && (
                                  <div 
                                    class="bg-emerald-500 h-full transition-all duration-500" 
                                    style={{ width: `${doneWidth}%` }}
                                    title={`${dDone} Completed`}
                                  />
                                )}
                                {pendingWidth > 0 && (
                                  <div 
                                    class="bg-blue-500 h-full transition-all duration-500" 
                                    style={{ width: `${pendingWidth}%` }}
                                    title={`${dPending} Pending / In Progress`}
                                  />
                                )}
                                {incompleteWidth > 0 && (
                                  <div 
                                    class="bg-rose-500 h-full transition-all duration-500" 
                                    style={{ width: `${incompleteWidth}%` }}
                                    title={`${dIncomplete} Incomplete / Blocked`}
                                  />
                                )}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Logged Hours Leaderboard */}
            <div class={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-6">
                <div>
                  <h4 class="font-extrabold text-sm">Designer Active Work Hours Leaderboard</h4>
                  <p class="text-xs text-slate-400">Total cumulative hours logged on dispatches (click designer for details)</p>
                </div>
                <Clock class="w-4 h-4 text-amber-500" />
              </div>

              {(() => {
                const designerHours = designers.map(d => {
                  const dTasks = tasks.filter(t => Number(t.user_id) === Number(d.id));
                  const seconds = dTasks.reduce((acc, t) => acc + getTaskActiveSeconds(t), 0);
                  return { ...d, seconds };
                }).sort((a, b) => b.seconds - a.seconds);

                const maxSecs = Math.max(...designerHours.map(d => d.seconds), 3600);

                return (
                  <div class="space-y-3">
                    {designerHours.map((d, index) => {
                      const barPercent = Math.round((d.seconds / maxSecs) * 100);

                      return (
                        <div 
                          key={d.id} 
                          onClick={() => openAnalyticsModal(`Work Hours Audit — ${d.name}`, `Tasks and active time logged by ${d.name} (${formatHours(d.seconds)} • ${formatDurationExact(d.seconds)})`, { designerId: d.id, sortWorkHours: true }, 'amber')}
                          title={`Click to view pop-up details of work hours logged by ${d.name}`}
                          class="p-2 rounded-xl transition hover:bg-amber-500/10 cursor-pointer space-y-1"
                        >
                          <div class="flex items-center justify-between text-xs font-semibold">
                            <div class="flex items-center space-x-2">
                              <span class={`w-4 h-4 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                                index === 0 ? 'bg-amber-500 text-slate-950' : index === 1 ? 'bg-slate-300 text-slate-900' : index === 2 ? 'bg-amber-700 text-white' : 'bg-slate-700 text-slate-300'
                              }`}>
                                {index + 1}
                              </span>
                              <span>{d.name}</span>
                            </div>
                            <div class="text-right">
                              <span class="font-extrabold text-amber-600 dark:text-amber-400 block text-xs">
                                {formatHours(d.seconds)}
                              </span>
                              <span class="text-[10px] text-slate-400 font-mono block">
                                {formatDurationExact(d.seconds)}
                              </span>
                            </div>
                          </div>
                          <div class={`w-full h-3 rounded-full overflow-hidden transition-colors ${
                            isLight ? 'bg-slate-200/80 border border-slate-300/40' : 'bg-[#21262d] border border-[#30363d]/70'
                          }`}>
                            <div 
                              class="bg-amber-500 h-full rounded-full transition-all duration-500" 
                              style={{ width: `${barPercent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

          </div>

        </div>
      )}

      {/* VIEW 1: TASK DISPATCH MATRIX ("Who Assigned What to Whom") */}
      {activeTab === 'matrix' && (
        <div class="space-y-4">
          
          {/* Contextual Executive Toolbar Filter Bar */}
          <div class={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex-1 relative">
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

            <div class="flex items-center flex-wrap gap-2.5 shrink-0">
              
              {/* Filter by Assigner (Front Office Manager) */}
              <div class="flex items-center space-x-1.5">
                <span class={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Assigner:</span>
                <select
                  value={selectedManagerFilter}
                  onChange={(e) => setSelectedManagerFilter(e.target.value)}
                  class={`px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none transition ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Managers</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.specialization || 'Manager'})
                    </option>
                  ))}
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
                  <optgroup label="🎨 Signage Designers">
                    {designers
                      .filter(d => getDesignerDepartment(d) === 'signage')
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="📐 Interior & Exterior Designers">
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
                  <option value="overdue">⚠️ Overdue Tasks</option>
                  <option value="today">⚡ Due Today</option>
                  <option value="tomorrow">📅 Due Tomorrow</option>
                  <option value="upcoming">🗓️ Next 7 Days</option>
                  <option value="standard">Standard Delivery (No Deadline)</option>
                </select>
              </div>

              {/* Reset Filter Button */}
              {(selectedManagerFilter !== 'all' || selectedDesignerFilter !== 'all' || selectedStatusFilter !== 'all' || selectedDeadlineFilter !== 'all' || searchTerm) && (
                <button
                  onClick={() => {
                    setSelectedManagerFilter('all');
                    setSelectedDesignerFilter('all');
                    setSelectedStatusFilter('all');
                    setSelectedDeadlineFilter('all');
                    setSelectedPriorityFilter('all');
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
          <div class={`border rounded-2xl overflow-hidden shadow-sm ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class={`border-b text-[11px] font-extrabold uppercase tracking-wider ${
                    isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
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
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={7} class="py-12 text-center text-slate-400 font-medium">
                        No task dispatch records found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((t) => {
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
                              <div class="h-8 w-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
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
          </div>

        </div>
      )}

      {/* VIEW 2: EXECUTIVE MANAGEMENT & FRONT OFFICE MANAGERS */}
      {activeTab === 'managers' && (() => {
        const projectManagers = managers.filter(m => m.role === 'management' || (m.specialization && m.specialization.toLowerCase().includes('project')));
        const frontOfficeManagersList = managers.filter(m => !(m.role === 'management' || (m.specialization && m.specialization.toLowerCase().includes('project'))));

        return (
          <div class="space-y-6">
            {/* SECTION 1: EXECUTIVE PROJECT MANAGEMENT (MANAGEMENT TIER) */}
            <div class={`p-6 rounded-3xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'}`}>
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-purple-600 text-white uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                      <Briefcase class="w-3.5 h-3.5" /> Executive Project Management (Management Section)
                    </span>
                    <span class="text-xs text-purple-600 dark:text-purple-400 font-bold">
                      Top Tier • Above Front Office
                    </span>
                  </div>
                  <h3 class={`font-extrabold text-lg mt-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Executive Project Managers
                  </h3>
                  <p class="text-xs text-slate-400">
                    Presiding over Front Office task dispatching, design project lifecycles, and operational delivery pipelines.
                  </p>
                </div>
                <button
                  onClick={onOpenAddDesignerModal}
                  class="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-1.5 transition active:scale-95 shrink-0 self-start sm:self-auto"
                >
                  <UserPlus class="w-4 h-4" />
                  <span>Add Profile</span>
                </button>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {projectManagers.length === 0 ? (
                  <div class="col-span-full p-8 text-center text-xs text-slate-400 font-semibold border border-dashed rounded-2xl border-slate-300 dark:border-slate-700">
                    No Executive Project Managers registered.
                  </div>
                ) : (
                  projectManagers.map((m) => {
                    const managerDispatches = tasks.filter((t) => String(t.assigned_by_id) === String(m.id));
                    const completedDispatches = managerDispatches.filter((t) => t.status === 'completed').length;
                    const managerCompletionRate = managerDispatches.length > 0
                      ? Math.round((completedDispatches / managerDispatches.length) * 100)
                      : 0;

                    return (
                      <div key={m.id} class={`p-5 rounded-2xl border transition-all hover:border-purple-500/60 hover:shadow-lg ${
                        isLight ? 'bg-gradient-to-br from-white via-purple-50/15 to-white border-purple-200' : 'bg-gradient-to-br from-[#161b22] via-[#1c152a] to-[#161b22] border-purple-900/50'
                      }`}>
                        <div class="flex items-start justify-between mb-3">
                          <div class="flex items-center space-x-3">
                            <div class="h-12 w-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                              <Briefcase class="w-6 h-6" />
                            </div>
                            <div>
                              <div class="flex items-center space-x-2">
                                <h4 class="font-extrabold text-sm">{m.name}</h4>
                                <span class="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                  Management
                                </span>
                              </div>
                              <p class="text-[11px] text-purple-600 dark:text-purple-400 font-extrabold mt-0.5">{m.specialization || 'Project Manager'}</p>
                              <div class="text-[11px] text-slate-400 font-medium flex items-center space-x-1 mt-1">
                                <Mail class="w-3 h-3" />
                                <span>{m.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => onOpenEditManagerModal && onOpenEditManagerModal(m)}
                            class="px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow transition flex items-center space-x-1 shrink-0 active:scale-95"
                            title="Edit Profile"
                          >
                            <Edit3 class="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>

                        {/* Front Office Oversight Badge */}
                        <div class={`p-2.5 rounded-xl border text-xs font-semibold mb-3 flex items-center justify-between ${
                          isLight ? 'bg-purple-50/70 border-purple-200 text-purple-900' : 'bg-purple-950/40 border-purple-800/40 text-purple-200'
                        }`}>
                          <div class="flex items-center space-x-1.5">
                            <ShieldCheck class="w-4 h-4 text-purple-500" />
                            <span>Front Office Oversight</span>
                          </div>
                          <span class="text-[11px] font-bold text-purple-600 dark:text-purple-300">
                            Supervising {frontOfficeManagersList.length} FO Managers
                          </span>
                        </div>

                        <div class="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-200 dark:border-[#30363d]">
                          <div>
                            <span class="text-slate-400 block text-[10px] font-bold uppercase">Dispatched Tasks</span>
                            <span class="font-extrabold text-base text-blue-600 dark:text-blue-400">{managerDispatches.length}</span>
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

            {/* SECTION 2: FRONT OFFICE MANAGERS TEAM */}
            <div class={`p-6 rounded-3xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-[#30363d] shadow-md'}`}>
              <div class="flex items-center justify-between mb-6 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-600 text-white uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                      <ShieldCheck class="w-3.5 h-3.5" /> Front Office Managers Team
                    </span>
                    <span class="text-xs text-blue-600 dark:text-blue-400 font-bold">
                      Task Dispatch & Reception Section
                    </span>
                  </div>
                  <h3 class={`font-extrabold text-lg mt-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Front Office Task Dispatchers
                  </h3>
                  <p class="text-xs text-slate-400">
                    Track dispatches, shift completion rates, and client order assignments for each Front Office Manager.
                  </p>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {frontOfficeManagersList.length === 0 ? (
                  <div class="col-span-full p-8 text-center text-xs text-slate-400 font-semibold border border-dashed rounded-2xl border-slate-300 dark:border-slate-700">
                    No Front Office Managers registered.
                  </div>
                ) : (
                  frontOfficeManagersList.map((m) => {
                    const managerDispatches = tasks.filter((t) => String(t.assigned_by_id) === String(m.id));
                    const completedDispatches = managerDispatches.filter((t) => t.status === 'completed').length;
                    const managerCompletionRate = managerDispatches.length > 0
                      ? Math.round((completedDispatches / managerDispatches.length) * 100)
                      : 0;

                    return (
                      <div key={m.id} class={`p-5 rounded-2xl border transition-all hover:border-blue-500/50 hover:shadow-md ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                      }`}>
                        <div class="flex items-start justify-between mb-3">
                          <div class="flex items-center space-x-3">
                            <div class="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                              <ShieldCheck class="w-5 h-5" />
                            </div>
                            <div>
                              <h4 class="font-bold text-sm">{m.name}</h4>
                              <p class="text-[11px] text-blue-600 dark:text-blue-400 font-medium">{m.specialization || 'Front Office Manager'}</p>
                              <div class="text-[11px] text-slate-400 font-medium flex items-center space-x-1 mt-1">
                                <Mail class="w-3 h-3" />
                                <span>{m.email || 'No email set'}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => onOpenEditManagerModal && onOpenEditManagerModal(m)}
                            class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition flex items-center space-x-1 shrink-0 active:scale-95"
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

      {/* VIEW 3: DESIGNERS & LIVE WORK HOURS */}
      {activeTab === 'roster' && (() => {
        const signageDesigners = designers.filter(d => getDesignerDepartment(d) === 'signage');
        const interiorDesigners = designers.filter(d => getDesignerDepartment(d) === 'interior');

        const renderDesignerCard = (d) => {
          const designerTasks = tasks.filter((t) => Number(t.user_id) === Number(d.id));
          const designerCompleted = designerTasks.filter((t) => t.status === 'completed').length;
          const totalActiveSeconds = designerTasks.reduce((acc, t) => acc + getTaskActiveSeconds(t), 0);
          const deptKey = getDesignerDepartment(d);

          return (
            <div key={d.id} class={`p-4 rounded-2xl border transition-all hover:border-blue-500/50 hover:shadow-md ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <div class="flex items-start justify-between mb-2">
                <div>
                  <div class="flex items-center space-x-1.5">
                    <span class="font-extrabold text-sm block">{d.name}</span>
                    <span class={`px-2 py-0.2 rounded-full text-[9px] font-extrabold ${
                      deptKey === 'interior' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                    }`}>
                      {deptKey === 'interior' ? 'Int & Ext' : 'Signage'}
                    </span>
                  </div>
                  <p class="text-xs text-slate-400 font-medium">{d.specialization}</p>
                  <div class="text-[11px] text-blue-600 dark:text-blue-400 font-semibold flex items-center space-x-1 mt-1">
                    <Mail class="w-3 h-3" />
                    <span>{d.email || 'No email set'}</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenEditDesignerModal && onOpenEditDesignerModal(d)}
                  class="px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition flex items-center space-x-1 shrink-0 active:scale-95"
                  title="Edit Designer Profile & Email Address"
                >
                  <Edit3 class="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div class="flex items-center justify-between text-xs pt-3 mt-3 border-t border-slate-200 dark:border-[#30363d]">
                <span>Tasks: <strong>{designerCompleted}/{designerTasks.length}</strong></span>
                <span>Hours: <strong class="text-amber-600 dark:text-amber-400">{formatHours(totalActiveSeconds)} ({formatDurationExact(totalActiveSeconds)})</strong></span>
              </div>
            </div>
          );
        };

        return (
          <div class={`p-6 rounded-2xl border space-y-8 ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div class="flex items-center justify-between mb-2">
              <div>
                <h3 class="font-extrabold text-lg">Studio Designers by Department</h3>
                <p class="text-xs text-slate-400">Designers organized across Signage and Interior & Exterior departments.</p>
              </div>
              <button
                onClick={onOpenAddDesignerModal}
                class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-1.5 transition active:scale-95"
              >
                <UserPlus class="w-4 h-4" />
                <span>Add Profile</span>
              </button>
            </div>

            {/* Department 1: Signage Designers */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-500 text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Palette class="w-3.5 h-3.5" /> Signage Designers
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({signageDesigners.length} Designers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {signageDesigners.map(renderDesignerCard)}
              </div>
            </div>

            {/* Department 2: Interior & Exterior Designers */}
            <div class="space-y-4">
              <div class="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-[#30363d]">
                <div class="flex items-center space-x-2">
                  <span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500 text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                    <Ruler class="w-3.5 h-3.5" /> Interior & Exterior Designers
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    ({interiorDesigners.length} Designers)
                  </span>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {interiorDesigners.map(renderDesignerCard)}
              </div>
            </div>
          </div>
        );
      })()}

      {/* VIEW 4: TASK WORK TRANSFER & DELEGATION AUDIT LOG */}
      {activeTab === 'transfers' && (
        <div className={`p-6 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-heading font-black text-lg mb-0.5">Work Transfer & Peer Delegation Audit Trail</h3>
              <p className="text-xs text-slate-400">Complete audit history of task transfers requested between staff members and manager approval statuses.</p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-xs font-bold rounded-xl">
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
                  ? 'bg-purple-600 text-white shadow-sm'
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
                        className={`transition hover:bg-purple-500/5 ${
                          isLight ? 'text-slate-800' : 'text-[#e6edf3]'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-bold">
                          <div 
                            onClick={() => setSelectedTransferAudit(tr)}
                            className="font-extrabold text-xs cursor-pointer hover:text-purple-600 transition flex items-center space-x-1.5"
                            title="Click to view full project & transfer audit details"
                          >
                            <span>{tr.task_title || `Task #${tr.task_id}`}</span>
                            <Eye className="w-3.5 h-3.5 text-purple-500 shrink-0" />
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
                            <div className="h-7 w-7 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 font-extrabold text-xs">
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
                              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-sm transition flex items-center space-x-1.5 active:scale-95"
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

      {/* ANALYTICS DETAILS POP-UP MODAL SCREEN */}
      {analyticsModalConfig && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md animate-fadeIn p-2 sm:p-4 md:p-6 overscroll-contain modal-scroll-lock" 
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
                    <h3 className={`font-heading font-black text-lg md:text-xl tracking-tight ${
                      isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                    }`}>
                      {modalReportMode === 'daily-report' 
                        ? 'Design Time Tracker Daily Report' 
                        : modalReportMode === 'timesheet-ledger'
                        ? 'Design Time Tracker - Timesheet Ledger'
                        : analyticsModalConfig.title}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${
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
                    {analyticsModalConfig.badgeColor === 'amber' && modalReportMode === 'table' && (() => {
                      const modalTotalSeconds = modalTasks.reduce((sum, t) => sum + getTaskActiveSeconds(t), 0);
                      return (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1">
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>Total: <strong>{formatDurationExact(modalTotalSeconds)}</strong> ({formatHours(modalTotalSeconds)})</span>
                        </span>
                      );
                    })()}
                  </div>
                  <p className="text-xs mt-0.5 font-normal flex items-center space-x-2 text-slate-500 dark:text-[#8b949e]">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    <span>Report Period: <strong className="text-slate-800 dark:text-slate-200 underline decoration-amber-400/60 decoration-2 underline-offset-2">{activeDateScopeLabel}</strong></span>
                  </p>
                </div>
              </div>

              {/* Header Right Actions */}
              <div className="flex items-center space-x-2 w-full md:w-auto justify-end flex-wrap gap-y-2 no-print">
                {/* Mode Switcher */}
                <div className={`flex items-center p-1 rounded-xl border shadow-inner ${
                  isLight ? 'bg-slate-200/90 border-slate-300' : 'bg-[#0d1117] border-[#30363d]'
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

              {/* Single Designer Selector Filter */}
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
                  <option value="all">👥 All Designers ({designers.filter(d => !d.role || d.role.toLowerCase() === 'designer').length})</option>
                  {designers.filter(d => !d.role || d.role.toLowerCase() === 'designer').map(d => (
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
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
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
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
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
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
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

                {analyticsModalConfig.badgeColor === 'amber' && (
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => setAnalyticsModalConfig(prev => ({ ...prev, filter: { ...prev.filter, hasLoggedHours: false } }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        !analyticsModalConfig.filter?.hasLoggedHours
                          ? 'bg-amber-500 text-slate-950 font-extrabold border-amber-600 shadow-sm'
                          : isLight ? 'bg-white text-slate-600 hover:bg-slate-100 border-slate-300' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d] border-[#30363d]'
                      }`}
                      title="View all queued, pending, and carried-over tasks for this date"
                    >
                      All Queue & Carried Over ({tasks.filter(t => isTaskForDate(t, targetDateForModal)).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsModalConfig(prev => ({ ...prev, filter: { ...prev.filter, hasLoggedHours: true } }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        analyticsModalConfig.filter?.hasLoggedHours
                          ? 'bg-amber-500 text-slate-950 font-extrabold border-amber-600 shadow-sm'
                          : isLight ? 'bg-white text-slate-600 hover:bg-slate-100 border-slate-300' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d] border-[#30363d]'
                      }`}
                      title="Filter strictly to tasks with active stopwatch seconds logged on this date"
                    >
                      Only With Logged Time ({tasks.filter(t => isTaskForDate(t, targetDateForModal) && (targetDateForModal ? getTaskActiveSecondsForDate(t, targetDateForModal) : getTaskActiveSeconds(t)) > 0).length})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Quick-Jump Work Dates Row (Shows dates that have recorded work hours) */}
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
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow transition inline-flex items-center space-x-2 active:scale-95"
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
                          </table>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            ) : modalReportMode === 'timesheet-ledger' ? (
              /* TIMESHEET LEDGER TABLE VIEW (Matching Image 2 Mockup) */
              <div id="daily-time-tracker-report-print" className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock px-4 md:px-6 py-4 space-y-4">
                {/* 4 Summary KPI Cards */}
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

                {/* Spreadsheet Table Container matching Image 2 */}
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
                          timesheetLedgerRows.map((r, rIdx) => {
                            const isLive = r.status === 'Live Working';
                            const isDelivered = r.status === 'Delivered';
                            return (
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
                                <td className="py-3 px-3 text-right whitespace-nowrap no-print">
                                  {r.taskId && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const targetT = tasks.find(t => t.id === r.taskId);
                                        if (targetT) setSelectedDetailsTask(targetT);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow transition flex items-center space-x-1 shrink-0 ml-auto active:scale-95 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>View</span>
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
                          <tr className={`border-t-2 font-heading font-black text-xs uppercase ${
                            isLight ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                          }`}>
                            <td colSpan={8} className="py-3.5 px-4 text-right tracking-wider">
                              Cumulative Total Time:
                            </td>
                            <td className="py-3.5 px-3 font-mono font-black text-sm text-amber-500 whitespace-nowrap">
                              {formatDurationExact(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))}
                            </td>
                            <td colSpan={2} className="py-3.5 px-3 text-slate-400 font-mono text-[11px] normal-case">
                              ({formatHours(timesheetLedgerRows.reduce((sum, r) => sum + (r.durationSecs || 0), 0))})
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              /* DETAILED MATRIX TABLE VIEW */
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain modal-scroll-lock px-4 md:px-6 py-3">
                <div className={`border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                }`}>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 z-10 shadow-sm">
                        <tr className={`border-b text-[11px] font-heading font-extrabold uppercase tracking-wider ${
                          isLight ? 'bg-slate-50/95 border-slate-200 text-slate-600 backdrop-blur-sm' : 'bg-[#21262d]/95 border-[#30363d] text-[#8b949e] backdrop-blur-sm'
                        }`}>
                          <th className="py-3 px-4">Task Title & Details</th>
                          <th className="py-3 px-3">Assigned By (Manager)</th>
                          <th className="py-3 px-3">Assigned To (Designer)</th>
                          <th className="py-3 px-3">Scheduled Date</th>
                          <th className="py-3 px-3">Work Deadline</th>
                          <th className="py-3 px-3">Status & Active Hours</th>
                          <th className="py-3 px-4 text-right">Action</th>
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
                          modalTasks.map((t) => {
                            const assignerName = t.assigned_by_name || 'Front Office Dispatch';
                            const assignerRole = t.assigned_by_role || 'Front Office Manager';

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
                                    );
                                  })()}
                                </td>

                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <button
                                    onClick={() => setSelectedDetailsTask(t)}
                                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition flex items-center space-x-1.5 shrink-0 ml-auto active:scale-95"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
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
                  onClick={closeAnalyticsModal}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow transition active:scale-95 cursor-pointer"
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
          onEditTask={(task) => {
            setSelectedDetailsTask(null);
            if (onOpenTaskModal) onOpenTaskModal(null, task);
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

    </div>
  );
}

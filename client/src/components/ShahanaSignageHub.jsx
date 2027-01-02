import React, { useMemo, useState } from 'react';
import {
  CheckCircle2, Clock, RotateCcw, AlertCircle, Layers, PackageCheck,
  Printer, CalendarDays, Plus, Search, Eye, FileText, Users, FolderKanban,
  Filter, X, Play, Pause, Sparkles, ArrowUpRight, BarChart3
} from 'lucide-react';
import {
  formatDurationBrief,
  formatIndianReportDate,
  formatIndianTime,
  getIndianDateString,
  parseUtcDate
} from '../utils/timeUtils';
import ProjectReports from './ProjectReports';

const SHIFT_ACTIVITY_TITLES = new Set(['Lunch Break', 'Client Meeting', 'Boss Meeting', 'Workshop', 'Site Visit']);
const SIGNAGE_TEAM_IDS = new Set([6, 7, 8, 9, 10, 11]);

/**
 * Returns the effective rework count for a task, accounting for historical reopens.
 */
export function getTaskReworkCount(task) {
  if (!task) return 0;
  const stored = Number(task.rework_count) || 0;
  const wasReopened = Boolean(task.reason && String(task.reason).startsWith('Reopened on'));
  return Math.max(stored, wasReopened ? 1 : 0);
}

/**
 * Classifies a task's Design stage into 'completed', 'not_attended', or 'ongoing'.
 */
export function getTaskDesignStage(task) {
  if (!task) return 'not_attended';
  if (task.status === 'completed') return 'completed';
  const logs = Array.isArray(task.time_logs) ? task.time_logs : [];
  const activeSecs = Number(task.total_active_seconds) || 0;
  if (task.timer_status === 'idle' && logs.length === 0 && activeSecs === 0) {
    return 'not_attended';
  }
  return 'ongoing';
}

function getInitials(name) {
  if (!name) return 'SD';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatLastUpdated(task) {
  const raw = task?.updated_at || task?.created_at || task?.task_date;
  if (!raw) return '—';
  const datePart = getIndianDateString(parseUtcDate(raw) || raw);
  const formattedDate = formatIndianReportDate(datePart) || datePart;
  const formattedTime = formatIndianTime(raw, false);
  return formattedTime && formattedTime !== 'N/A'
    ? `${formattedDate} · ${formattedTime}`
    : formattedDate;
}

function getSelectTone(value, isLight) {
  switch (value) {
    case 'ongoing':
      return isLight
        ? 'bg-blue-50 border-blue-300 text-blue-800'
        : 'bg-blue-500/15 border-blue-500/40 text-blue-300';
    case 'pending':
    case 'details_pending':
      return isLight
        ? 'bg-amber-50 border-amber-300 text-amber-800'
        : 'bg-amber-500/15 border-amber-500/40 text-amber-300';
    case 'completed':
    case 'details_ready':
    case 'received':
      return isLight
        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300';
    case 'sent':
      return isLight
        ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
        : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300';
    default:
      return isLight
        ? 'bg-slate-50 border-slate-200 text-slate-500'
        : 'bg-[#0d1117] border-[#30363d] text-slate-400';
  }
}

const FILTER_LABELS = {
  design_ongoing: 'Designs: Ongoing',
  design_completed: 'Designs: Completed',
  design_reworking: 'Designs: Reworking',
  design_not_attended: 'Designs: Not Attended',
  mat_ongoing: 'Material Estimation: Ongoing',
  mat_pending: 'Material Estimation: Pending',
  mat_completed: 'Material Estimation: Completed',
  prod_details_pending: 'Production: Details Pending',
  prod_details_ready: 'Production: Details Ready',
  print_sent: 'Print & Outsourcing: Sent',
  print_received: 'Print & Outsourcing: Received',
  print_collection: 'Print & Outsourcing: Collection Scheduled'
};

export default function ShahanaSignageHub({
  standalonePage = false,
  designer,
  designers = [],
  tasks = [],
  theme,
  onOpenTaskModal,
  onViewTaskDetails,
  onReopenTask,
  onOpenReports
}) {
  const isLight = theme === 'light';

  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'assigned_by_me' | 'mine'
  const [designerFilter, setDesignerFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingTaskIds, setSavingTaskIds] = useState({});
  const [saveError, setSaveError] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [reportInitialBy, setReportInitialBy] = useState('project');

  const handleOpenReportMode = (byMode) => {
    if (onOpenReports) {
      onOpenReports(byMode);
      return;
    }
    setReportInitialBy(byMode === 'designer' ? 'designer' : 'project');
    setShowReportsModal(true);
  };

  const signageDesigners = useMemo(() => {
    return (Array.isArray(designers) ? designers : [])
      .filter((d) => {
        if (SIGNAGE_TEAM_IDS.has(Number(d.id))) return true;
        const dept = (d.department || '').toLowerCase();
        const spec = (d.specialization || '').toLowerCase();
        return dept.includes('signage') || spec.includes('signage') || spec.includes('graphic');
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [designers]);

  const signageDesignerIdSet = useMemo(() => {
    const ids = new Set(SIGNAGE_TEAM_IDS);
    signageDesigners.forEach((d) => ids.add(Number(d.id)));
    return ids;
  }, [signageDesigners]);

  const designerNameMap = useMemo(() => {
    const map = new Map();
    (Array.isArray(designers) ? designers : []).forEach((d) => {
      map.set(Number(d.id), d.name);
    });
    return map;
  }, [designers]);

  // All Signage-relevant work items (Shahana's own, assigned by Shahana, or Signage team tasks)
  const allSignageTasks = useMemo(() => {
    const shahanaId = Number(designer?.id || 10);
    return (Array.isArray(tasks) ? tasks : []).filter((t) => {
      if (!t || t.is_break || SHIFT_ACTIVITY_TITLES.has(t.title)) return false;
      const uid = Number(t.user_id);
      const assignedBy = Number(t.assigned_by_id);
      const delegatedBy = Number(t.delegated_by_id);
      return (
        uid === shahanaId ||
        assignedBy === shahanaId ||
        delegatedBy === shahanaId ||
        signageDesignerIdSet.has(uid)
      );
    });
  }, [tasks, designer?.id, signageDesignerIdSet]);

  const scopedTasks = useMemo(() => {
    const shahanaId = Number(designer?.id || 10);
    let list = allSignageTasks;

    if (scopeFilter === 'assigned_by_me') {
      list = list.filter((t) => Number(t.assigned_by_id) === shahanaId || Number(t.delegated_by_id) === shahanaId);
    } else if (scopeFilter === 'mine') {
      list = list.filter((t) => Number(t.user_id) === shahanaId);
    }

    if (designerFilter !== 'all') {
      list = list.filter((t) => Number(t.user_id) === Number(designerFilter));
    }

    return list;
  }, [allSignageTasks, scopeFilter, designerFilter, designer?.id]);

  // Summary metrics across Designs, Material Estimation, Production, and Print & Outsourcing
  const metrics = useMemo(() => {
    let designOngoing = 0;
    let designCompleted = 0;
    let designReworkingTasks = 0;
    let designReworkingTotal = 0;
    let designNotAttended = 0;
    let latestNotAttendedUpdate = null;

    let matOngoing = 0;
    let matPending = 0;
    let matCompleted = 0;

    let prodDetailsPending = 0;
    let prodDetailsReady = 0;
    let printSent = 0;
    let printReceived = 0;
    let printCollectionDates = 0;
    let nextCollectionDate = null;

    for (const task of scopedTasks) {
      const stage = getTaskDesignStage(task);
      if (stage === 'ongoing') designOngoing += 1;
      else if (stage === 'completed') designCompleted += 1;
      else {
        designNotAttended += 1;
        const ts = task.updated_at || task.created_at;
        if (ts && (!latestNotAttendedUpdate || String(ts) > String(latestNotAttendedUpdate))) {
          latestNotAttendedUpdate = ts;
        }
      }

      const rw = getTaskReworkCount(task);
      if (rw > 0) {
        designReworkingTasks += 1;
        designReworkingTotal += rw;
      }

      if (task.material_estimation_status === 'ongoing') matOngoing += 1;
      else if (task.material_estimation_status === 'pending') matPending += 1;
      else if (task.material_estimation_status === 'completed') matCompleted += 1;

      if (task.production_details_status === 'details_pending') prodDetailsPending += 1;
      else if (task.production_details_status === 'details_ready') prodDetailsReady += 1;

      if (task.print_outsourcing_status === 'sent') printSent += 1;
      else if (task.print_outsourcing_status === 'received') printReceived += 1;

      if (task.print_collection_date) {
        printCollectionDates += 1;
        if (!nextCollectionDate || String(task.print_collection_date) > String(nextCollectionDate)) {
          nextCollectionDate = task.print_collection_date;
        }
      }
    }

    const totalTasks = scopedTasks.length || 1;
    const designCompletionPct = Math.round((designCompleted / totalTasks) * 100);
    const matTotal = matOngoing + matPending + matCompleted;
    const matCompletionPct = matTotal > 0 ? Math.round((matCompleted / matTotal) * 100) : 0;
    const prodTotal = prodDetailsPending + prodDetailsReady;
    const prodReadyPct = prodTotal > 0 ? Math.round((prodDetailsReady / prodTotal) * 100) : 0;
    const printTotal = printSent + printReceived;
    const printFulfilledPct = printTotal > 0 ? Math.round((printReceived / printTotal) * 100) : 0;

    return {
      designOngoing,
      designCompleted,
      designReworkingTasks,
      designReworkingTotal,
      designNotAttended,
      latestNotAttendedUpdate,
      designCompletionPct,
      matOngoing,
      matPending,
      matCompleted,
      matCompletionPct,
      prodDetailsPending,
      prodDetailsReady,
      prodReadyPct,
      printSent,
      printReceived,
      printCollectionDates,
      nextCollectionDate,
      printFulfilledPct
    };
  }, [scopedTasks]);

  const filteredTasks = useMemo(() => {
    let list = scopedTasks;

    if (stageFilter !== 'all') {
      list = list.filter((t) => {
        switch (stageFilter) {
          case 'design_ongoing':
            return getTaskDesignStage(t) === 'ongoing';
          case 'design_completed':
            return getTaskDesignStage(t) === 'completed';
          case 'design_reworking':
            return getTaskReworkCount(t) > 0;
          case 'design_not_attended':
            return getTaskDesignStage(t) === 'not_attended';
          case 'mat_ongoing':
            return t.material_estimation_status === 'ongoing';
          case 'mat_pending':
            return t.material_estimation_status === 'pending';
          case 'mat_completed':
            return t.material_estimation_status === 'completed';
          case 'prod_details_pending':
            return t.production_details_status === 'details_pending';
          case 'prod_details_ready':
            return t.production_details_status === 'details_ready';
          case 'print_sent':
            return t.print_outsourcing_status === 'sent';
          case 'print_received':
            return t.print_outsourcing_status === 'received';
          case 'print_collection':
            return Boolean(t.print_collection_date);
          default:
            return true;
        }
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((t) => {
        const assignee = (t.user_name || designerNameMap.get(Number(t.user_id)) || '').toLowerCase();
        return (
          (t.title || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          assignee.includes(q) ||
          String(t.id).includes(q)
        );
      });
    }

    return list;
  }, [scopedTasks, stageFilter, searchQuery, designerNameMap]);

  const displayedTasks = useMemo(() => {
    return filteredTasks.slice(0, visibleLimit);
  }, [filteredTasks, visibleLimit]);

  const toggleStageFilter = (key) => {
    setStageFilter((prev) => (prev === key ? 'all' : key));
    setVisibleLimit(40);
  };

  const updateTaskWorkflow = async (taskId, payload) => {
    setSaveError('');
    setSavingTaskIds((prev) => ({ ...prev, [taskId]: true }));
    try {
      const res = await fetch(`/api/tasks/${taskId}/workflow`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setSaveError(errData.error || `Unable to save changes for Work #${taskId}`);
      }
    } catch (err) {
      setSaveError(err.message || `Unable to save changes for Work #${taskId}`);
    } finally {
      setSavingTaskIds((prev) => ({ ...prev, [taskId]: false }));
    }
  };

  const cardSurface = isLight
    ? 'bg-white/95 border-slate-200/90 shadow-sm'
    : 'bg-[#161b22]/95 border-white/[0.08] shadow-black/30';

  const rowBtn = (filterKey, activeClasses) => {
    const isActive = stageFilter === filterKey;
    return `w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer group ${
      isActive
        ? activeClasses
        : isLight
          ? 'bg-slate-50/70 border-slate-200/70 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
          : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.07] hover:border-white/[0.15]'
    }`;
  };

  return (
    <div className={standalonePage ? 'w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-5 animate-fade-slide' : 'space-y-5 animate-fade-slide'}>
      {/* Executive Command Header */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-xl relative overflow-hidden ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 border-slate-200/90 text-slate-900'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] border-[#30363d] text-white'
      }`}>
        <div className={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'}`} />
        <div className={`absolute -bottom-24 -left-24 w-72 h-72 rounded-full blur-3xl pointer-events-none ${isLight ? 'bg-cyan-400/10' : 'bg-cyan-500/10'}`} />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                isLight
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}>
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Signage Operations Control</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{scopedTasks.length} Active Projects</span>
              </span>
            </div>

            <h1 className={`text-xl sm:text-2xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Signage Production &amp; Design Pipeline
            </h1>
            <p className={`text-xs max-w-2xl leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Centralized visibility over design execution, client revisions, material estimation, production readiness, and print fulfillment.
            </p>
          </div>

          {/* Executive Actions: Task Assignment & Reports (Designerwise / Projectwise) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenTaskModal && (
              <button
                type="button"
                onClick={() => onOpenTaskModal()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Assign Task</span>
              </button>
            )}

            <div className={`flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-white/[0.05] border-white/[0.1]'
            }`}>
              <span className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 hidden sm:inline-flex items-center gap-1">
                <BarChart3 className="w-3 h-3 text-amber-500" /> Reports
              </span>
              <button
                type="button"
                onClick={() => handleOpenReportMode('designer')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  isLight
                    ? 'hover:bg-white text-slate-700 hover:text-slate-950'
                    : 'hover:bg-white/10 text-slate-200 hover:text-white'
                }`}
                title="Open Designerwise Reports (Daily & Monthly)"
              >
                <Users className="w-3.5 h-3.5 text-amber-500" />
                <span>Designerwise</span>
                <span className="text-[10px] font-medium opacity-60 hidden md:inline">Daily · Monthly</span>
              </button>
              <div className="w-px h-4 bg-slate-300 dark:bg-white/10 mx-0.5" />
              <button
                type="button"
                onClick={() => handleOpenReportMode('project')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  isLight
                    ? 'hover:bg-white text-slate-700 hover:text-slate-950'
                    : 'hover:bg-white/10 text-slate-200 hover:text-white'
                }`}
                title="Open Projectwise Reports (Daily & Monthly)"
              >
                <FolderKanban className="w-3.5 h-3.5 text-cyan-500" />
                <span>Projectwise</span>
                <span className="text-[10px] font-medium opacity-60 hidden md:inline">Daily · Monthly</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Stage Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Designs */}
        <div className={`p-4 rounded-3xl border flex flex-col justify-between space-y-3.5 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Designs</h2>
                  <p className="text-[10px] text-slate-400 font-medium">{metrics.designCompletionPct}% completion rate</p>
                </div>
              </div>
              <span className="text-xs font-mono font-black text-amber-500">{scopedTasks.length}</span>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => toggleStageFilter('design_ongoing')}
                className={rowBtn('design_ongoing', 'bg-blue-500/15 border-blue-500 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30')}
              >
                <span className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-blue-500" /> Ongoing</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.designOngoing}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('design_completed')}
                className={rowBtn('design_completed', 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30')}
              >
                <span className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Completed</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.designCompleted}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('design_reworking')}
                className={rowBtn('design_reworking', 'bg-orange-500/15 border-orange-500 text-orange-700 dark:text-orange-300 ring-1 ring-orange-500/30')}
              >
                <span className="flex items-center gap-2"><RotateCcw className="w-3.5 h-3.5 text-orange-500" /> Reworking</span>
                <span className="font-mono font-black text-xs tabular-nums">
                  {metrics.designReworkingTasks} <span className="opacity-70 font-semibold">({metrics.designReworkingTotal} cycles)</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('design_not_attended')}
                className={rowBtn('design_not_attended', 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/30')}
              >
                <span className="flex flex-col items-start text-left">
                  <span className="flex items-center gap-2"><AlertCircle className="w-3.5 h-3.5 text-rose-500" /> Not Attended</span>
                  <span className="text-[10px] font-medium text-slate-400 pl-5">
                    Updated: {metrics.latestNotAttendedUpdate ? formatIndianReportDate(getIndianDateString(parseUtcDate(metrics.latestNotAttendedUpdate) || metrics.latestNotAttendedUpdate)) : '—'}
                  </span>
                </span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.designNotAttended}</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${metrics.designCompletionPct}%` }} />
          </div>
        </div>

        {/* 2. Material Estimation */}
        <div className={`p-4 rounded-3xl border flex flex-col justify-between space-y-3.5 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/25 text-purple-500 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Material Estimation</h2>
                  <p className="text-[10px] text-slate-400 font-medium">{metrics.matCompletionPct}% finalized</p>
                </div>
              </div>
              <span className="text-xs font-mono font-black text-purple-500">{metrics.matOngoing + metrics.matPending + metrics.matCompleted}</span>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => toggleStageFilter('mat_ongoing')}
                className={rowBtn('mat_ongoing', 'bg-blue-500/15 border-blue-500 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30')}
              >
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-500" /> Ongoing</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.matOngoing}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('mat_pending')}
                className={rowBtn('mat_pending', 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30')}
              >
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-500" /> Pending</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.matPending}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('mat_completed')}
                className={rowBtn('mat_completed', 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30')}
              >
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.matCompleted}</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${metrics.matCompletionPct}%` }} />
          </div>
        </div>

        {/* 3. Production */}
        <div className={`p-4 rounded-3xl border flex flex-col justify-between space-y-3.5 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/25 text-teal-500 flex items-center justify-center">
                  <PackageCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Production</h2>
                  <p className="text-[10px] text-slate-400 font-medium">{metrics.prodReadyPct}% handoff ready</p>
                </div>
              </div>
              <span className="text-xs font-mono font-black text-teal-500">{metrics.prodDetailsPending + metrics.prodDetailsReady}</span>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => toggleStageFilter('prod_details_pending')}
                className={rowBtn('prod_details_pending', 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30')}
              >
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-500" /> Details Pending</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.prodDetailsPending}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('prod_details_ready')}
                className={rowBtn('prod_details_ready', 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30')}
              >
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Details Ready</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.prodDetailsReady}</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-teal-500 rounded-full transition-all duration-500" style={{ width: `${metrics.prodReadyPct}%` }} />
          </div>
        </div>

        {/* 4. Print & Outsourcing */}
        <div className={`p-4 rounded-3xl border flex flex-col justify-between space-y-3.5 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/25 text-cyan-500 flex items-center justify-center">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`font-heading font-black text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>Print &amp; Outsourcing</h2>
                  <p className="text-[10px] text-slate-400 font-medium">{metrics.printFulfilledPct}% received back</p>
                </div>
              </div>
              <span className="text-xs font-mono font-black text-cyan-500">{metrics.printSent + metrics.printReceived}</span>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => toggleStageFilter('print_sent')}
                className={rowBtn('print_sent', 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-300 ring-1 ring-cyan-500/30')}
              >
                <span className="flex items-center gap-2"><ArrowUpRight className="w-3.5 h-3.5 text-cyan-500" /> Sent</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.printSent}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('print_received')}
                className={rowBtn('print_received', 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30')}
              >
                <span className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Received</span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.printReceived}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStageFilter('print_collection')}
                className={rowBtn('print_collection', 'bg-indigo-500/15 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30')}
              >
                <span className="flex flex-col items-start text-left">
                  <span className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-indigo-500" /> Date of Collection</span>
                  {metrics.nextCollectionDate && (
                    <span className="text-[10px] font-medium text-slate-400 pl-5">
                      Latest: {formatIndianReportDate(metrics.nextCollectionDate)}
                    </span>
                  )}
                </span>
                <span className="font-mono font-black text-sm tabular-nums">{metrics.printCollectionDates}</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${metrics.printFulfilledPct}%` }} />
          </div>
        </div>
      </div>

      {/* Operations Ledger */}
      <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className={`p-1 rounded-xl border flex items-center gap-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              {[
                { key: 'all', label: 'All Projects' },
                { key: 'assigned_by_me', label: 'Assigned by Me' },
                { key: 'mine', label: 'My Assignments' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => { setScopeFilter(opt.key); setVisibleLimit(40); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    scopeFilter === opt.key
                      ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                      : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={designerFilter}
              onChange={(e) => { setDesignerFilter(e.target.value); setVisibleLimit(40); }}
              className={`rounded-xl border px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-[#0d1117] border-[#30363d] text-slate-200'
              }`}
              aria-label="Filter by designer"
            >
              <option value="all">All Signage Designers</option>
              {signageDesigners.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>

            {stageFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <Filter className="w-3.5 h-3.5" />
                <span>{FILTER_LABELS[stageFilter] || stageFilter} ({filteredTasks.length})</span>
              </span>
            )}

            {(stageFilter !== 'all' || designerFilter !== 'all' || scopeFilter !== 'all' || searchQuery.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setStageFilter('all');
                  setDesignerFilter('all');
                  setScopeFilter('all');
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project, task ID, or designer..."
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                  : 'bg-[#0d1117] border-[#30363d] text-white placeholder-slate-500'
              }`}
            />
          </div>
        </div>

        {saveError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-400">
            {saveError}
          </div>
        )}

        {displayedTasks.length === 0 ? (
          <div className="p-12 text-center border border-dashed rounded-2xl border-slate-300 dark:border-slate-700 space-y-2">
            <Layers className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
            <div className={`text-sm font-bold ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
              No matching signage work items
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust your stage filter or search query to view other records.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/[0.08]">
            <table className="w-full min-w-[1060px] text-left text-xs">
              <thead className={isLight ? 'bg-slate-50/90 text-slate-500 border-b border-slate-200' : 'bg-[#0d1117]/90 text-slate-400 border-b border-white/[0.08]'}>
                <tr className="text-[11px] uppercase tracking-wider">
                  <th className="p-3.5 font-extrabold">Project &amp; Designer</th>
                  <th className="p-3.5 font-extrabold">Design Status</th>
                  <th className="p-3.5 font-extrabold">Reworking</th>
                  <th className="p-3.5 font-extrabold w-40">Material Estimation</th>
                  <th className="p-3.5 font-extrabold w-40">Production</th>
                  <th className="p-3.5 font-extrabold w-52">Print &amp; Outsourcing</th>
                  <th className="p-3.5 font-extrabold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {displayedTasks.map((task) => {
                  const designStage = getTaskDesignStage(task);
                  const reworkCount = getTaskReworkCount(task);
                  const assigneeName = task.user_name || designerNameMap.get(Number(task.user_id)) || `User #${task.user_id}`;
                  const isSaving = Boolean(savingTaskIds[task.id]);

                  return (
                    <tr
                      key={task.id}
                      className={isLight ? 'hover:bg-amber-50/35 transition-colors' : 'hover:bg-white/[0.025] transition-colors'}
                    >
                      {/* Project & Designer */}
                      <td className="p-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-300 font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                            {getInitials(assigneeName)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onViewTaskDetails && onViewTaskDetails(task)}
                              className={`font-extrabold text-left hover:text-amber-500 transition cursor-pointer leading-snug ${
                                isLight ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </button>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-500/10 text-slate-500 dark:text-slate-400">
                                #{task.id}
                              </span>
                              <span className="font-bold text-amber-700 dark:text-amber-300">{assigneeName}</span>
                              <span>·</span>
                              <span>{formatIndianReportDate(task.task_date) || task.task_date}</span>
                              {Number(task.total_active_seconds) > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                                    {formatDurationBrief(task.total_active_seconds)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Design Status */}
                      <td className="p-3.5 align-top space-y-1.5">
                        {designStage === 'completed' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Completed
                          </span>
                        ) : designStage === 'ongoing' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                            {task.timer_status === 'running' ? <Play className="w-3 h-3 fill-current" /> : <Pause className="w-3 h-3" />}
                            Ongoing {task.timer_status === 'running' ? '· Live' : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                            <AlertCircle className="w-3 h-3" /> Not Attended
                          </span>
                        )}
                        <div className="text-[10px] text-slate-400">
                          Updated {formatLastUpdated(task)}
                        </div>
                      </td>

                      {/* Reworking */}
                      <td className="p-3.5 align-top">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50/70 dark:bg-white/[0.03] p-0.5">
                          <button
                            type="button"
                            disabled={isSaving || reworkCount <= 0}
                            onClick={() => updateTaskWorkflow(task.id, { rework_delta: -1 })}
                            className="w-6 h-6 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 font-bold cursor-pointer disabled:opacity-30 transition"
                            title="Decrease rework count"
                          >
                            -
                          </button>
                          <span className={`px-2 font-mono font-black text-[11px] tabular-nums ${
                            reworkCount > 0 ? 'text-orange-600 dark:text-orange-300' : 'text-slate-400'
                          }`}>
                            {reworkCount}×
                          </span>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => updateTaskWorkflow(task.id, { rework_delta: 1 })}
                            className="w-6 h-6 rounded-lg hover:bg-orange-500/20 text-orange-600 dark:text-orange-300 font-bold cursor-pointer disabled:opacity-40 transition"
                            title="Record rework (+1)"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Material Estimation */}
                      <td className="p-3.5 align-top">
                        <select
                          aria-label={`Material estimation for task ${task.id}`}
                          disabled={isSaving}
                          value={task.material_estimation_status || ''}
                          onChange={(e) => updateTaskWorkflow(task.id, { material_estimation_status: e.target.value })}
                          className={`w-full rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer ${getSelectTone(task.material_estimation_status, isLight)}`}
                        >
                          <option value="">— Pending Review —</option>
                          <option value="ongoing">Ongoing</option>
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>

                      {/* Production */}
                      <td className="p-3.5 align-top">
                        <select
                          aria-label={`Production details for task ${task.id}`}
                          disabled={isSaving}
                          value={task.production_details_status || ''}
                          onChange={(e) => updateTaskWorkflow(task.id, { production_details_status: e.target.value })}
                          className={`w-full rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer ${getSelectTone(task.production_details_status, isLight)}`}
                        >
                          <option value="">— Select Stage —</option>
                          <option value="details_pending">Details Pending</option>
                          <option value="details_ready">Details Ready</option>
                        </select>
                      </td>

                      {/* Print & Outsourcing + Date of Collection */}
                      <td className="p-3.5 align-top space-y-1.5">
                        <select
                          aria-label={`Print and outsourcing for task ${task.id}`}
                          disabled={isSaving}
                          value={task.print_outsourcing_status || ''}
                          onChange={(e) => updateTaskWorkflow(task.id, { print_outsourcing_status: e.target.value })}
                          className={`w-full rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer ${getSelectTone(task.print_outsourcing_status, isLight)}`}
                        >
                          <option value="">— Not Dispatched —</option>
                          <option value="sent">Sent</option>
                          <option value="received">Received</option>
                        </select>

                        <label className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1 text-[10px] font-semibold ${
                          task.print_collection_date
                            ? isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-800' : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                            : isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                        }`}>
                          <span className="shrink-0 flex items-center gap-1">
                            <CalendarDays className="w-3 h-3" />
                            <span>Collection</span>
                          </span>
                          <input
                            type="date"
                            aria-label={`Date of collection for task ${task.id}`}
                            disabled={isSaving}
                            value={task.print_collection_date || ''}
                            onChange={(e) => updateTaskWorkflow(task.id, { print_collection_date: e.target.value })}
                            className="bg-transparent text-right font-mono text-[10px] font-bold focus:outline-none cursor-pointer"
                          />
                        </label>
                      </td>

                      {/* Actions */}
                      <td className="p-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewTaskDetails && onViewTaskDetails(task)}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                              isLight
                                ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                                : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.1] text-slate-200'
                            }`}
                            title="Inspect full work status & logs"
                          >
                            <Eye className="w-3.5 h-3.5 text-amber-500" />
                            <span>Inspect</span>
                          </button>

                          {task.status === 'completed' && onReopenTask && (
                            <button
                              type="button"
                              onClick={() => onReopenTask(task)}
                              className="px-2.5 py-1.5 rounded-xl border border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                              title="Reopen project for rework"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Rework</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredTasks.length > visibleLimit && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 40)}
              className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                isLight ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800' : 'bg-[#0d1117] hover:bg-[#21262d] border-[#30363d] text-slate-200'
              }`}
            >
              Show More ({filteredTasks.length - visibleLimit} remaining)
            </button>
          </div>
        )}
      </div>

      {showReportsModal && (
        <ProjectReports
          tasks={tasks}
          designers={designers}
          initialBy={reportInitialBy}
          theme={theme}
          onClose={() => setShowReportsModal(false)}
        />
      )}
    </div>
  );
}

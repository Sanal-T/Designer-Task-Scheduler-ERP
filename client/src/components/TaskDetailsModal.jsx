import React, { useState, useEffect } from 'react';
import { 
  FileText, Calendar, Clock, CheckCircle2, AlertTriangle, 
  User, Tag, Share2, History, Play, Pause, X, ChevronRight, Sparkles, Edit3, Trash2, RefreshCw, RotateCcw
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import FuseButton from './FuseButton';
import { getTaskDeadlineInfo, formatIndianTime, formatDurationExact } from '../utils/timeUtils';
import { canReopenCompletedTask, canDeleteTask } from './DesignerPopup';

export default function TaskDetailsModal({ 
  task, 
  transferRequest = null, 
  onClose, 
  onRespondTransfer, 
  currentUser = null,
  onUpdateTaskStatus,
  onReopenTask,
  onEditTask,
  onDeleteTask,
  theme 
}) {
  const [taskLogs, setTaskLogs] = useState(() => (task && task.time_logs ? task.time_logs : []));
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showReopenPrompt, setShowReopenPrompt] = useState(false);
  const [reopenReasonInput, setReopenReasonInput] = useState('Client requested edits / continuation');
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);

  const isLight = theme === 'light';
  const isManagementStaff = currentUser && ['manager', 'management', 'director', 'developer', 'admin'].includes(currentUser.role?.toLowerCase());

  // George Thomas (Senior Interior & Exterior Designer) authorization for Interior & Exterior transfers
  const isGeorgeThomas = Boolean(
    currentUser && (
      Number(currentUser.id) === 13 ||
      (currentUser.name || '').toLowerCase().includes('george')
    )
  );

  const isInteriorTransfer = Boolean(
    transferRequest && (
      [12, 13, 14, 15].includes(Number(transferRequest.from_user_id)) ||
      [12, 13, 14, 15].includes(Number(transferRequest.to_user_id)) ||
      (transferRequest.from_dept && transferRequest.from_dept.toLowerCase().includes('interior')) ||
      (transferRequest.to_dept && transferRequest.to_dept.toLowerCase().includes('interior')) ||
      (transferRequest.from_spec && transferRequest.from_spec.toLowerCase().includes('interior')) ||
      (transferRequest.to_spec && transferRequest.to_spec.toLowerCase().includes('interior')) ||
      (task?.department && task.department.toLowerCase().includes('interior')) ||
      (task?.user_specialization && task.user_specialization.toLowerCase().includes('interior'))
    )
  );

  const canApproveTransfer = isManagementStaff || (isGeorgeThomas && isInteriorTransfer);

  const canReopen = canReopenCompletedTask(currentUser, task);
  const canUserDelete = canDeleteTask(currentUser);

  // Strict check: Time & duration editing is authorized exclusively for Developer (M S Arjun)
  const isArjun = Boolean(
    currentUser && (
      currentUser.name === 'M S Arjun' ||
      currentUser.email === 'arjunmstdpa@gmail.com' ||
      currentUser.role === 'developer' ||
      Number(currentUser.id) === 18
    )
  );

  const toDatetimeLocal = (isoOrDateStr) => {
    if (!isoOrDateStr) return '';
    const d = new Date(isoOrDateStr.includes('T') ? isoOrDateStr : isoOrDateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    const Y = d.getFullYear();
    const M = String(d.getMonth() + 1).padStart(2, '0');
    const D = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${Y}-${M}-${D}T${h}:${m}`;
  };

  const [currentActiveSecs, setCurrentActiveSecs] = useState(() => task?.total_active_seconds || 0);
  const [showDurationEditor, setShowDurationEditor] = useState(false);
  const [adjustMode, setAdjustMode] = useState('time'); // 'time' or 'duration'
  const [selectedSessionLogId, setSelectedSessionLogId] = useState('');
  const [sessionStartTime, setSessionStartTime] = useState('');
  const [sessionEndTime, setSessionEndTime] = useState('');
  const [editingInlineLogId, setEditingInlineLogId] = useState(null);
  const [inlineStartTime, setInlineStartTime] = useState('');
  const [inlineEndTime, setInlineEndTime] = useState('');

  const [editHours, setEditHours] = useState(() => Math.floor((task?.total_active_seconds || 0) / 3600));
  const [editMinutes, setEditMinutes] = useState(() => Math.floor(((task?.total_active_seconds || 0) % 3600) / 60));
  const [editReason, setEditReason] = useState('');
  const [savingDuration, setSavingDuration] = useState(false);
  const [durationSuccessMsg, setDurationSuccessMsg] = useState('');

  // Synchronize target session when logs load or editor opens
  useEffect(() => {
    if (taskLogs && taskLogs.length > 0) {
      // Prioritize the runaway / longest session or latest session
      const sorted = [...taskLogs].sort((a, b) => (b.duration_seconds || 0) - (a.duration_seconds || 0));
      const targetLog = sorted[0] || taskLogs[taskLogs.length - 1];
      if (targetLog && (!selectedSessionLogId || !taskLogs.some(l => String(l.id) === String(selectedSessionLogId)))) {
        setSelectedSessionLogId(String(targetLog.id));
        setSessionStartTime(toDatetimeLocal(targetLog.start_time));
        setSessionEndTime(toDatetimeLocal(targetLog.end_time || targetLog.start_time));
      }
    }
  }, [taskLogs, showDurationEditor]);

  const handleSelectSession = (logIdStr) => {
    setSelectedSessionLogId(logIdStr);
    const log = taskLogs.find(l => String(l.id) === String(logIdStr));
    if (log) {
      setSessionStartTime(toDatetimeLocal(log.start_time));
      setSessionEndTime(toDatetimeLocal(log.end_time || log.start_time));
    }
  };

  useEffect(() => {
    if (task) {
      setCurrentActiveSecs(task.total_active_seconds || 0);
      setEditHours(Math.floor((task.total_active_seconds || 0) / 3600));
      setEditMinutes(Math.floor(((task.total_active_seconds || 0) % 3600) / 60));
    }
  }, [task]);

  const handleSaveDuration = async () => {
    if (!task) return;
    const h = Math.max(0, parseInt(editHours, 10) || 0);
    const m = Math.max(0, parseInt(editMinutes, 10) || 0);
    const totalSecs = (h * 3600) + (m * 60);

    setSavingDuration(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/duration`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser?.name || 'M S Arjun',
          'x-user-role': currentUser?.role || 'developer'
        },
        body: JSON.stringify({
          total_active_seconds: totalSecs,
          reason: editReason.trim(),
          editor_name: currentUser?.name || 'M S Arjun',
          editor_role: currentUser?.role || 'developer'
        })
      });
      const data = await res.json();
      setSavingDuration(false);
      if (res.ok && data.success) {
        setCurrentActiveSecs(totalSecs);
        setDurationSuccessMsg(`Saved: ${h}h ${m}m (${formatSeconds(totalSecs)})`);
        setTimeout(() => {
          setDurationSuccessMsg('');
          setShowDurationEditor(false);
        }, 1500);
        // Refresh session logs
        fetch(`/api/tasks/${task.id}/logs`)
          .then(r => r.json())
          .then(logs => setTaskLogs(logs || []));
      } else {
        alert(data.error || 'Failed to update duration');
      }
    } catch (err) {
      setSavingDuration(false);
      alert('Network error while updating duration');
    }
  };

  const handleSaveClockTime = async () => {
    if (!selectedSessionLogId) {
      alert('Please select a session to adjust');
      return;
    }
    if (!sessionStartTime || !sessionEndTime) {
      alert('Please provide both Start Time and End Time');
      return;
    }
    const startMs = new Date(sessionStartTime).getTime();
    const endMs = new Date(sessionEndTime).getTime();
    if (isNaN(startMs) || isNaN(endMs)) {
      alert('Invalid date or time format');
      return;
    }
    if (endMs < startMs) {
      alert('End / Pause time cannot be earlier than start time');
      return;
    }

    setSavingDuration(true);
    try {
      const res = await fetch(`/api/tasks/logs/${selectedSessionLogId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser?.name || 'M S Arjun',
          'x-user-role': currentUser?.role || 'developer'
        },
        body: JSON.stringify({
          start_time: new Date(sessionStartTime).toISOString(),
          end_time: new Date(sessionEndTime).toISOString(),
          notes: editReason.trim() ? editReason.trim() : undefined,
          editor_name: currentUser?.name || 'M S Arjun',
          editor_role: currentUser?.role || 'developer'
        })
      });
      const data = await res.json();
      setSavingDuration(false);
      if (res.ok && data.success) {
        setDurationSuccessMsg('Session clock times updated successfully!');
        setTimeout(() => {
          setDurationSuccessMsg('');
          setShowDurationEditor(false);
        }, 1500);
        // Refresh session logs
        fetch(`/api/tasks/${task.id}/logs`)
          .then(r => r.json())
          .then(logs => setTaskLogs(logs || []));
        if (data.task) {
          setCurrentActiveSecs(data.task.total_active_seconds || 0);
        }
      } else {
        alert(data.error || 'Failed to update session times');
      }
    } catch (err) {
      setSavingDuration(false);
      alert('Network error while updating session times');
    }
  };

  const handleSaveInlineSession = async (logId) => {
    if (!inlineStartTime || !inlineEndTime) {
      alert('Please provide both start and end time');
      return;
    }
    const startMs = new Date(inlineStartTime).getTime();
    const endMs = new Date(inlineEndTime).getTime();
    if (endMs < startMs) {
      alert('End time cannot be earlier than start time');
      return;
    }
    setSavingDuration(true);
    try {
      const res = await fetch(`/api/tasks/logs/${logId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser?.name || 'M S Arjun',
          'x-user-role': currentUser?.role || 'developer'
        },
        body: JSON.stringify({
          start_time: new Date(inlineStartTime).toISOString(),
          end_time: new Date(inlineEndTime).toISOString(),
          editor_name: currentUser?.name || 'M S Arjun',
          editor_role: currentUser?.role || 'developer'
        })
      });
      const data = await res.json();
      setSavingDuration(false);
      if (res.ok && data.success) {
        setEditingInlineLogId(null);
        fetch(`/api/tasks/${task.id}/logs`)
          .then(r => r.json())
          .then(logs => setTaskLogs(logs || []));
        if (data.task) {
          setCurrentActiveSecs(data.task.total_active_seconds || 0);
        }
      } else {
        alert(data.error || 'Failed to update session');
      }
    } catch (err) {
      setSavingDuration(false);
      alert('Network error');
    }
  };

  const handleDeleteLog = async (logId) => {
    if (!window.confirm('Delete this session log? Task total active time will be automatically recalculated.')) return;
    try {
      const res = await fetch(`/api/tasks/logs/${logId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-name': currentUser?.name || 'M S Arjun',
          'x-user-role': currentUser?.role || 'developer'
        },
        body: JSON.stringify({
          editor_name: currentUser?.name || 'M S Arjun',
          editor_role: currentUser?.role || 'developer'
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTaskLogs(prev => prev.filter(l => l.id !== logId));
        if (data.task) {
          setCurrentActiveSecs(data.task.total_active_seconds || 0);
        }
      } else {
        alert(data.error || 'Failed to delete session log');
      }
    } catch (err) {
      alert('Error connecting to server to delete session');
    }
  };

  useEffect(() => {
    if (task?.time_logs && task.time_logs.length > 0) {
      setTaskLogs(task.time_logs);
    }
  }, [task]);

  useEffect(() => {
    if (task && showLogs && (!task.time_logs || task.time_logs.length === 0)) {
      setLoadingLogs(true);
      fetch(`/api/tasks/${task.id}/logs`)
        .then((res) => res.json())
        .then((data) => {
          setTaskLogs(data || []);
          setLoadingLogs(false);
        })
        .catch((err) => {
          console.error('Failed to fetch task logs:', err);
          setLoadingLogs(false);
        });
    }
  }, [task, showLogs]);

  if (!task && !transferRequest) return null;

  const displayTitle = task?.title || transferRequest?.task_title || 'Task Details';
  const displayDescription = task?.description || transferRequest?.task_description || 'No specific description provided for this work item.';
  const displayPriority = task?.priority || transferRequest?.task_priority || 'medium';
  const displayStatus = task?.status || transferRequest?.task_status || 'pending';
  const displayDate = task?.task_date || transferRequest?.task_date || '';
  const userName = task?.user_name || transferRequest?.from_user_name || '';

  const formatSeconds = (sec = 0) => {
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatClockTime = (dateStr) => {
    return formatIndianTime(dateStr, true);
  };

  const priorityBadgeClass = {
    high: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    low: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  }[displayPriority] || 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';

  const formatDeadline = (deadlineStr) => {
    if (!deadlineStr) return 'No Deadline Set';
    const d = new Date(deadlineStr.includes('T') ? deadlineStr : deadlineStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return deadlineStr;
    
    const year = d.getFullYear();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = monthNames[d.getMonth()];
    const date = String(d.getDate()).padStart(2, '0');
    
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    
    const formattedHours = String(hours).padStart(2, '0');
    return `${date}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;
  };

  const formatDisplayDate = (dStr) => {
    if (!dStr) return 'Unscheduled';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const mIdx = parseInt(parts[1], 10) - 1;
      const mName = monthNames[mIdx] || parts[1];
      return `${parts[2]}-${mName}-${parts[0]}`;
    }
    return dStr;
  };

  const dlInfo = getTaskDeadlineInfo(task);
  const isOverdue = dlInfo ? dlInfo.isOverdue && task?.status !== 'completed' : false;

  return (
    <AnimatedModal isOpen={true} onClose={onClose} maxWidth="max-w-2xl" theme={theme} zIndex="z-[10001]">
      <div class="space-y-5 p-1">
        
        {/* 1. Header Section */}
        <div class="border-b pb-4 border-slate-200 dark:border-[#30363d] pr-12 space-y-2">
          <div class="flex items-center flex-wrap gap-2">
            <span class="text-[10px] font-mono font-extrabold text-slate-400 uppercase tracking-widest">TASK DETAILS</span>
            <span class="text-slate-300 dark:text-slate-600 font-bold">&bull;</span>
            
            <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border tracking-wider leading-none flex items-center ${priorityBadgeClass}`}>
              {displayPriority} Priority
            </span>

            {task?.is_midday === 1 && (
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-amber-950 uppercase tracking-wider leading-none flex items-center space-x-1 shadow-sm">
                <Sparkles class="w-3 h-3" />
                <span>Mid-Day Push</span>
              </span>
            )}

            <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border tracking-wider leading-none flex items-center ${
              displayStatus === 'completed'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : displayStatus === 'incomplete'
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
            }`}>
              {displayStatus}
            </span>
          </div>

          <h2 class={`text-xl font-black tracking-tight leading-snug ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
            {displayTitle}
          </h2>
        </div>

        {/* 2. Work Description Card */}
        <div class={`p-4 rounded-2xl border space-y-1.5 ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}>
          <div class="flex items-center space-x-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <FileText class="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Work Description & Requirements</span>
          </div>
          <p class="text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-wrap">
            {displayDescription}
          </p>
        </div>

        {/* 3. Work Delegation Context Card (Linear/SaaS Style) */}
        {transferRequest && (
          <div class={`p-4 rounded-2xl border space-y-2 ${
            isLight ? 'bg-amber-50/80 border-amber-200 text-amber-950' : 'bg-amber-950/30 border-amber-800/50 text-amber-200'
          }`}>
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="flex items-center space-x-1.5 text-amber-600 dark:text-amber-400">
                <Share2 class="w-4 h-4" />
                <span>Work Transfer Request</span>
              </span>
              <span class="text-[11px] text-slate-400 font-normal">
                {formatClockTime(transferRequest.created_at)}
              </span>
            </div>
            
            <div class="text-xs font-medium text-slate-700 dark:text-slate-300">
              <strong class="text-slate-900 dark:text-white">{transferRequest.from_user_name}</strong> requested to delegate this task to <strong class="text-slate-900 dark:text-white">{transferRequest.to_user_name}</strong>.
            </div>

            <div class={`p-3 rounded-xl border text-xs italic ${
              isLight ? 'bg-white/90 border-amber-100 text-amber-900 shadow-sm' : 'bg-[#0d1117] border-amber-900/40 text-amber-200 shadow-inner'
            }`}>
              <span class="font-bold not-italic text-amber-600 dark:text-amber-400">Delegation Reason: </span>
              "{transferRequest.reason}"
            </div>
          </div>
        )}

        {/* 4. Key Metrics Grid (Spacious 2-column layout - zero truncation or awkward wrapping) */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Assigned Designer */}
          <div class={`p-4 rounded-2xl border space-y-1.5 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Assigned Designer
            </span>
            <div class="font-extrabold text-slate-900 dark:text-white flex items-center space-x-2 text-sm">
              <div class="h-6 w-6 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold text-xs flex items-center justify-center border border-amber-500/20 shrink-0">
                {userName ? userName.charAt(0) : 'D'}
              </div>
              <span class="truncate">{userName || 'Unassigned'}</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800 space-y-0.5">
              {task?.assigned_by_name && task?.delegated_by_name && task.assigned_by_name.toLowerCase() !== task.delegated_by_name.toLowerCase() ? (
                <>
                  <div>
                    Project Manager: <strong class="text-slate-700 dark:text-slate-300">{task.assigned_by_name}</strong>
                    {task.assigned_by_role && <span class="text-[10px] opacity-75"> ({task.assigned_by_role})</span>}
                  </div>
                  <div class="text-amber-700 dark:text-amber-400 font-medium">
                    Delegated via Senior: <strong>{task.delegated_by_name}</strong>
                    {task.delegated_by_role && <span class="text-[10px] opacity-75"> ({task.delegated_by_role})</span>}
                  </div>
                </>
              ) : task?.delegated_by_name ? (
                <div>
                  Delegated by: <strong class="text-slate-700 dark:text-slate-300">{task.delegated_by_name}</strong>
                  {task.delegated_by_role && <span class="text-[10px] opacity-75"> ({task.delegated_by_role})</span>}
                </div>
              ) : (
                <div>
                  Dispatched by: <strong class="text-slate-700 dark:text-slate-300">{task?.assigned_by_name || 'Front Office Operations'}</strong>
                  {task?.assigned_by_role && <span class="text-[10px] opacity-75"> ({task.assigned_by_role})</span>}
                </div>
              )}
            </div>
          </div>

          {/* Work Deadline & Overdue Status */}
          <div class={`p-4 rounded-2xl border space-y-1.5 ${
            isOverdue
              ? 'bg-rose-500/10 border-rose-500/30'
              : dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical'
                ? 'bg-amber-500/10 border-amber-500/30'
                : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex items-center justify-between">
              <span class={`text-[10px] font-extrabold uppercase tracking-wider ${
                isOverdue ? 'text-rose-500 font-extrabold' : (dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical') ? 'text-amber-500 font-extrabold' : 'text-slate-400'
              }`}>
                Work Deadline
              </span>
              {dlInfo && (
                <span class={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-sm ${
                  isOverdue
                    ? 'bg-rose-500 text-white'
                    : (dlInfo.urgency === 'warning' || dlInfo.urgency === 'critical')
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                }`}>
                  {isOverdue && <AlertTriangle class="w-2.5 h-2.5" />}
                  <span>{dlInfo.countdownText}</span>
                </span>
              )}
            </div>
            <div class={`font-extrabold flex items-center space-x-2 font-mono text-sm whitespace-nowrap ${
              isOverdue ? 'text-rose-600 dark:text-rose-400' : (dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical') ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
            }`}>
              <Clock class={`w-4 h-4 shrink-0 ${isOverdue ? 'text-rose-500 animate-pulse' : (dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical') ? 'text-amber-500' : 'text-amber-500'}`} />
              <span>{dlInfo ? dlInfo.formattedDeadline : 'No Deadline Set'}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
              Shift Target: <strong class="text-slate-700 dark:text-slate-300 font-mono">{formatDisplayDate(displayDate)}</strong>
            </p>
          </div>

          {/* Scheduled Date */}
          <div class={`p-4 rounded-2xl border space-y-1.5 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Scheduled Shift Date
            </span>
            <div class="font-extrabold text-slate-900 dark:text-white flex items-center space-x-2 text-sm font-mono whitespace-nowrap">
              <Calendar class="w-4 h-4 text-amber-500 shrink-0" />
              <span>{formatDisplayDate(displayDate)}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
              Work Queue Execution Target
            </p>
          </div>

          {/* Active Work Time */}
          <div class={`p-4 rounded-2xl border space-y-1.5 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Active Work Hours
              </span>
              {isArjun && (
                <button
                  type="button"
                  onClick={() => setShowDurationEditor(!showDurationEditor)}
                  class="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500 text-amber-950 hover:bg-amber-400 transition flex items-center space-x-1 shadow-xs"
                  title="Adjust task work time & duration (Developer Exclusive Control)"
                >
                  <Edit3 class="w-2.5 h-2.5" />
                  <span>Adjust Time</span>
                </button>
              )}
            </div>
            <div class="font-mono font-extrabold text-amber-600 dark:text-amber-400 flex items-center space-x-2 text-sm whitespace-nowrap">
              <Clock class="w-4 h-4 text-amber-500 shrink-0" />
              <span>{formatSeconds(currentActiveSecs)}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
              Exact cumulative production time
            </p>
          </div>
        </div>

        {/* DEVELOPER (DEVELOPER EXCLUSIVE CONTROL) Adjustment Panel */}
        {isArjun && showDurationEditor && (
          <div class={`p-4 rounded-2xl border space-y-3.5 transition-all ${
            isLight ? 'bg-amber-50/80 border-amber-300 text-amber-950 shadow-sm' : 'bg-[#1e1910] border-amber-600/40 text-amber-200 shadow-md'
          }`}>
            <div class="flex items-center justify-between border-b pb-2 border-amber-200 dark:border-amber-800/60">
              <div class="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                <Sparkles class="w-4 h-4 text-amber-500 shrink-0" />
                <span>DEVELOPER (DEVELOPER EXCLUSIVE CONTROL)</span>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[9px] font-mono font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                Developer Authority
              </span>
            </div>

            {/* Mode Tabs: Adjust Clock Times vs Adjust Total Duration */}
            <div class="flex items-center space-x-2 pb-1">
              <button
                type="button"
                onClick={() => setAdjustMode('time')}
                class={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                  adjustMode === 'time'
                    ? 'bg-amber-500 text-amber-950 font-black shadow-xs'
                    : isLight ? 'bg-white border border-amber-200 text-slate-700 hover:bg-amber-100' : 'bg-[#161b22] border border-[#30363d] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Clock class="w-3.5 h-3.5" />
                <span>Adjust Clock Times (Start & End)</span>
              </button>

              <button
                type="button"
                onClick={() => setAdjustMode('duration')}
                class={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                  adjustMode === 'duration'
                    ? 'bg-amber-500 text-amber-950 font-black shadow-xs'
                    : isLight ? 'bg-white border border-amber-200 text-slate-700 hover:bg-amber-100' : 'bg-[#161b22] border border-[#30363d] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Sparkles class="w-3.5 h-3.5" />
                <span>Adjust Total Duration (Hours & Mins)</span>
              </button>
            </div>

            {/* 1. CLOCK TIMES ADJUSTMENT MODE */}
            {adjustMode === 'time' && (
              <div class="space-y-3 pt-0.5">
                <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  Directly adjust the exact <strong>Start Time</strong> and <strong>End / Pause Time</strong> of a work session (e.g. adjust a runaway timer that ended the next morning back to 6:00 PM).
                </p>

                {taskLogs.length > 1 && (
                  <div>
                    <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Select Work Session To Adjust
                    </label>
                    <select
                      value={selectedSessionLogId}
                      onChange={(e) => handleSelectSession(e.target.value)}
                      class={`w-full px-3 py-1.5 rounded-xl border text-xs font-bold font-mono ${
                        isLight ? 'bg-white border-amber-200 text-slate-900' : 'bg-[#0d1117] border-[#30363d] text-white'
                      }`}
                    >
                      {taskLogs.map((l, idx) => (
                        <option key={l.id} value={l.id}>
                          Session #{idx + 1}: {formatClockTime(l.start_time)} → {l.end_time ? formatClockTime(l.end_time) : 'Live Working'} ({formatSeconds(l.duration_seconds || 0)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Session Start Time
                    </label>
                    <input
                      type="datetime-local"
                      value={sessionStartTime}
                      onChange={(e) => setSessionStartTime(e.target.value)}
                      class={`w-full px-3 py-1.5 rounded-xl border text-xs font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Session End / Pause Time
                    </label>
                    <input
                      type="datetime-local"
                      value={sessionEndTime}
                      onChange={(e) => setSessionEndTime(e.target.value)}
                      class={`w-full px-3 py-1.5 rounded-xl border text-xs font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                </div>

                {/* Quick End Time Presets */}
                <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span class="text-[10px] font-bold text-slate-400 mr-1">End Time Presets:</span>
                  {[
                    { label: '5:00 PM', time: '17:00' },
                    { label: '5:30 PM', time: '17:30' },
                    { label: '6:00 PM (Shift End)', time: '18:00' },
                    { label: '6:30 PM', time: '18:30' },
                    { label: '7:00 PM', time: '19:00' },
                    { label: '8:00 PM', time: '20:00' }
                  ].map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const datePart = sessionStartTime ? sessionStartTime.split('T')[0] : (task.task_date || todayStr);
                        setSessionEndTime(`${datePart}T${p.time}`);
                      }}
                      class="px-2 py-0.5 rounded-lg text-[10px] font-bold border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#161b22] text-amber-900 dark:text-amber-200 hover:bg-amber-100 transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Computed Preview */}
                {sessionStartTime && sessionEndTime && (
                  <div class="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/20 flex items-center justify-between">
                    <span>Resulting Session Duration:</span>
                    <span class="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                      {(() => {
                        const diff = Math.max(0, Math.floor((new Date(sessionEndTime).getTime() - new Date(sessionStartTime).getTime()) / 1000));
                        return isNaN(diff) ? 'Invalid' : formatSeconds(diff);
                      })()}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 2. TOTAL DURATION ADJUSTMENT MODE */}
            {adjustMode === 'duration' && (
              <div class="space-y-3 pt-0.5">
                <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  Directly set the cumulative hours & minutes. Leaderboard and time reports will recalculate immediately.
                </p>

                {/* Quick Presets */}
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] font-bold text-slate-400 mr-1">Presets:</span>
                  {[
                    { label: 'Reset (0h)', h: 0, m: 0 },
                    { label: '30m', h: 0, m: 30 },
                    { label: '1 Hour', h: 1, m: 0 },
                    { label: '2 Hours', h: 2, m: 0 },
                    { label: '3 Hours', h: 3, m: 0 },
                    { label: '4 Hours', h: 4, m: 0 },
                    { label: '6 Hours', h: 6, m: 0 },
                    { label: '8 Hours (Full Shift)', h: 8, m: 0 }
                  ].map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setEditHours(p.h);
                        setEditMinutes(p.m);
                      }}
                      class={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                        Number(editHours) === p.h && Number(editMinutes) === p.m
                          ? 'bg-amber-500 text-amber-950 border-amber-600 font-extrabold shadow-sm'
                          : isLight
                            ? 'bg-white border-amber-200 text-amber-900 hover:bg-amber-100'
                            : 'bg-[#161b22] border-[#30363d] text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Input fields */}
                <div class="grid grid-cols-2 gap-2.5">
                  <div>
                    <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Hours (HH)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={editHours}
                      onChange={(e) => setEditHours(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      class={`w-full px-3 py-1.5 rounded-xl border text-sm font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Minutes (MM)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={editMinutes}
                      onChange={(e) => setEditMinutes(Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)))}
                      class={`w-full px-3 py-1.5 rounded-xl border text-sm font-mono font-bold ${
                        isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                      }`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Audit Reason Input */}
            <div>
              <label class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Audit Reason / Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Corrected evening shutdown time to 6:00 PM"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                class={`w-full px-3 py-1.5 rounded-xl border text-xs font-medium ${
                  isLight ? 'bg-white border-amber-200 text-slate-900 focus:ring-amber-500' : 'bg-[#0d1117] border-[#30363d] text-white focus:ring-amber-400'
                }`}
              />
            </div>

            {/* Actions Bar */}
            <div class="flex items-center justify-between pt-1 border-t border-amber-200/80 dark:border-amber-800/40">
              <div class="text-xs font-mono font-bold">
                {durationSuccessMsg ? (
                  <span class="text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-1">
                    <CheckCircle2 class="w-3.5 h-3.5" />
                    <span>{durationSuccessMsg}</span>
                  </span>
                ) : adjustMode === 'duration' ? (
                  <span class="text-amber-700 dark:text-amber-300">Target Duration: {editHours}h {editMinutes}m</span>
                ) : (
                  <span class="text-amber-700 dark:text-amber-300">Target Session #{taskLogs.findIndex(l => String(l.id) === String(selectedSessionLogId)) + 1 || 1}</span>
                )}
              </div>
              <div class="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowDurationEditor(false)}
                  class="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingDuration}
                  onClick={adjustMode === 'time' ? handleSaveClockTime : handleSaveDuration}
                  class="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-amber-950 rounded-xl text-xs font-black shadow-sm flex items-center space-x-1.5 transition active:scale-95 disabled:opacity-50"
                >
                  {savingDuration ? <RefreshCw class="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 class="w-3.5 h-3.5" />}
                  <span>{savingDuration ? 'Updating...' : 'Save & Sync Leaderboard'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Session Timeline Log Drawer */}
        {task && (
          <div class="space-y-2 pt-1">
            <button
              onClick={() => setShowLogs(!showLogs)}
              class={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border transition flex items-center justify-between ${
                isLight 
                  ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200' 
                  : 'bg-[#21262d] border-[#30363d] text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div class="flex items-center space-x-2">
                <History class="w-4 h-4 text-amber-500" />
                <span>Work Session Timeline ({showLogs ? 'Hide' : 'Show Breakdown'})</span>
              </div>
              <ChevronRight class={`w-4 h-4 transition-transform ${showLogs ? 'rotate-90' : ''}`} />
            </button>

            {showLogs && (
              <div class="space-y-2 pt-1">
                {loadingLogs ? (
                  <div class="py-4 text-center text-xs font-bold text-amber-500">Loading sessions...</div>
                ) : taskLogs.length === 0 ? (
                  <div class="py-4 text-center text-xs text-slate-400 font-medium">No sessions logged yet.</div>
                ) : (
                  <div class="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {taskLogs.map((log, idx) => (
                      <div key={log.id} class={`p-2.5 rounded-xl border text-xs font-mono space-y-2 ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                      }`}>
                        <div class="flex items-center justify-between">
                          <div>
                            <div class="flex items-center space-x-2">
                              <span class="font-sans text-[10px] font-bold text-slate-400">Session #{idx + 1}</span>
                              {log.user_name && (
                                <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-sans">
                                  {log.user_name}
                                </span>
                              )}
                              {log.activity_type && (
                                <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  {log.activity_type}
                                </span>
                              )}
                            </div>
                            <span class="font-extrabold text-slate-900 dark:text-white">
                              {formatClockTime(log.start_time)} &rarr; {log.end_time ? `Paused at ${formatClockTime(log.end_time)}` : 'Live Working'}
                            </span>
                          </div>
                          <div class="flex items-center space-x-1.5">
                            <span class="font-extrabold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                              {formatSeconds(log.duration_seconds || 0)}
                            </span>
                            {isArjun && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingInlineLogId === log.id) {
                                      setEditingInlineLogId(null);
                                    } else {
                                      setEditingInlineLogId(log.id);
                                      setInlineStartTime(toDatetimeLocal(log.start_time));
                                      setInlineEndTime(toDatetimeLocal(log.end_time || log.start_time));
                                    }
                                  }}
                                  class="p-1 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 transition"
                                  title="Edit session start and end time"
                                >
                                  <Edit3 class="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLog(log.id)}
                                  class="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                                  title="Delete session log"
                                >
                                  <Trash2 class="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Inline Session Time Editor */}
                        {isArjun && editingInlineLogId === log.id && (
                          <div class="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-[#1e1910] space-y-2 mt-1">
                            <div class="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center justify-between">
                              <span>Edit Session #{idx + 1} Exact Clock Time</span>
                              <span class="font-mono text-[10px]">
                                Duration: {(() => {
                                  const diff = Math.max(0, Math.floor((new Date(inlineEndTime).getTime() - new Date(inlineStartTime).getTime()) / 1000));
                                  return isNaN(diff) ? 'Invalid' : formatSeconds(diff);
                                })()}
                              </span>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label class="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 block mb-0.5">Start Time</label>
                                <input
                                  type="datetime-local"
                                  value={inlineStartTime}
                                  onChange={(e) => setInlineStartTime(e.target.value)}
                                  class="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] font-mono font-bold"
                                />
                              </div>
                              <div>
                                <label class="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 block mb-0.5">End / Pause Time</label>
                                <input
                                  type="datetime-local"
                                  value={inlineEndTime}
                                  onChange={(e) => setInlineEndTime(e.target.value)}
                                  class="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] font-mono font-bold"
                                />
                              </div>
                            </div>

                            {/* Presets */}
                            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span class="text-[10px] text-slate-400 font-bold">End Presets:</span>
                              {[
                                { label: '5:00 PM', time: '17:00' },
                                { label: '5:30 PM', time: '17:30' },
                                { label: '6:00 PM', time: '18:00' },
                                { label: '6:30 PM', time: '18:30' },
                                { label: '7:00 PM', time: '19:00' }
                              ].map((p, pIdx) => (
                                <button
                                  key={pIdx}
                                  type="button"
                                  onClick={() => {
                                    const datePart = inlineStartTime ? inlineStartTime.split('T')[0] : (log.start_time ? log.start_time.split(' ')[0].split('T')[0] : '');
                                    setInlineEndTime(`${datePart}T${p.time}`);
                                  }}
                                  class="px-2 py-0.5 rounded text-[10px] font-bold border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#161b22] text-amber-900 dark:text-amber-200 hover:bg-amber-100"
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>

                            <div class="flex items-center justify-end space-x-2 pt-1 border-t border-amber-200 dark:border-amber-800/40">
                              <button
                                type="button"
                                onClick={() => setEditingInlineLogId(null)}
                                class="px-2.5 py-1 rounded-lg text-xs font-bold border text-slate-500 hover:bg-black/5"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingDuration}
                                onClick={() => handleSaveInlineSession(log.id)}
                                class="px-3.5 py-1 rounded-lg text-xs font-black bg-amber-500 hover:bg-amber-400 text-amber-950 flex items-center space-x-1"
                              >
                                {savingDuration ? <RefreshCw class="w-3 h-3 animate-spin" /> : <CheckCircle2 class="w-3 h-3" />}
                                <span>Save Session Time</span>
                              </button>
                            </div>
                          </div>
                        )}

                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 6. Professional Balanced Footer Bar */}
        <div class="pt-4 border-t border-slate-200 dark:border-[#30363d] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div class="hidden sm:flex text-[11px] font-mono text-slate-400 items-center space-x-1">
            <span>Press <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 border rounded text-[10px]">ESC</kbd> to dismiss</span>
          </div>

          <div class="flex items-center justify-end flex-wrap gap-2 w-full sm:w-auto">
            {transferRequest?.status === 'pending' ? (
              canApproveTransfer && onRespondTransfer ? (
                <>
                  <button
                    onClick={() => {
                      onRespondTransfer(
                        transferRequest.id, 
                        'decline', 
                        isGeorgeThomas && !isManagementStaff ? 'Declined by Senior Designer George Thomas' : null, 
                        currentUser?.id, 
                        currentUser?.role
                      );
                      onClose();
                    }}
                    class="px-4 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition active:scale-95"
                  >
                    Decline Request
                  </button>

                  <button
                    onClick={() => {
                      onRespondTransfer(
                        transferRequest.id, 
                        'accept', 
                        isGeorgeThomas && !isManagementStaff ? 'Approved by Senior Designer George Thomas' : null, 
                        currentUser?.id, 
                        currentUser?.role
                      );
                      onClose();
                    }}
                    class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center space-x-1.5"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>{isGeorgeThomas && !isManagementStaff ? 'Approve & Reassign (Senior)' : 'Permit & Reassign Task'}</span>
                  </button>
                </>
              ) : (
                <div class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1.5">
                  <Clock class="w-3.5 h-3.5 text-amber-500" />
                  <span>Awaiting Front Office / Senior Approval</span>
                </div>
              )
            ) : (
              <div class="flex items-center justify-end flex-wrap gap-2 w-full sm:w-auto">
                {task && (displayStatus === 'completed' || displayStatus === 'incomplete' || task.status === 'completed' || task.status === 'incomplete') && canReopen && onReopenTask && (
                  showReopenPrompt ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 w-full sm:w-auto">
                      <input
                        type="text"
                        value={reopenReasonInput}
                        onChange={(e) => setReopenReasonInput(e.target.value)}
                        placeholder="Reason for reopening (sent to management)..."
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border focus:outline-none focus:ring-1 focus:ring-amber-500 min-w-[220px] ${
                          isLight
                            ? 'bg-white border-amber-300 text-slate-800'
                            : 'bg-[#161b22] border-amber-600/50 text-white'
                        }`}
                        autoFocus
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isSubmittingReopen}
                          onClick={async () => {
                            setIsSubmittingReopen(true);
                            try {
                              const finalReason = reopenReasonInput.trim() || 'Client requested edits / continuation';
                              await onReopenTask(task, finalReason);
                              onClose();
                            } finally {
                              setIsSubmittingReopen(false);
                            }
                          }}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1 cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          <RotateCcw className={`w-3.5 h-3.5 ${isSubmittingReopen ? 'animate-spin' : ''}`} />
                          <span>{isSubmittingReopen ? 'Reopening...' : 'Confirm Reopen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReopenPrompt(false)}
                          className={`px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowReopenPrompt(true)}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center space-x-1.5 cursor-pointer"
                      title="Reopen completed task as continuation for client edits / revisions"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reopen Task (Continuation)</span>
                    </button>
                  )
                )}

                {task && onEditTask && (
                  <button
                    onClick={() => {
                      onClose();
                      onEditTask(task);
                    }}
                    class="px-4 py-2 btn-premium-primary text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center space-x-1.5 cursor-pointer"
                    title="Edit task specifications, priority, deadline, or assigned designer"
                  >
                    <Edit3 class="w-4 h-4" />
                    <span>Edit Task</span>
                  </button>
                )}

                {task && onDeleteTask && canUserDelete && (
                  <FuseButton
                    preset="delete"
                    size="sm"
                    label="Delete Task"
                    undoLabel="Undo Delete"
                    doneLabel="Deleting..."
                    color={isLight ? '#e11d48' : '#fb7185'}
                    background={isLight ? '#fff1f2' : 'rgba(225, 29, 72, 0.15)'}
                    fuseColor="#f43f5e"
                    radius={12}
                    undoWindow={3500}
                    commitOn="fuseEnd"
                    onCommit={() => {
                      onClose();
                      onDeleteTask(task.id);
                    }}
                  />
                )}

                <button
                  onClick={onClose}
                  class={`px-5 py-2 rounded-xl text-xs font-extrabold transition shadow-sm active:scale-95 cursor-pointer ${
                    isLight
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-white hover:bg-slate-100 text-slate-900'
                  }`}
                >
                  Close Window
                </button>
              </div>
            )}
          </div>
        </div>

      </div>
    </AnimatedModal>
  );
}

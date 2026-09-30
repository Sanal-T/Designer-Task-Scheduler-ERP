import React, { useState, useEffect } from 'react';
import { 
  FileText, Calendar, Clock, CheckCircle2, AlertTriangle, 
  User, Tag, Share2, History, Play, Pause, X, ChevronRight, Sparkles, Edit3 
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import { getTaskDeadlineInfo } from '../utils/timeUtils';

export default function TaskDetailsModal({ 
  task, 
  transferRequest = null, 
  onClose, 
  onRespondTransfer, 
  currentUser = null,
  onUpdateTaskStatus,
  onEditTask,
  theme 
}) {
  const [taskLogs, setTaskLogs] = useState(() => (task && task.time_logs ? task.time_logs : []));
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

  const isLight = theme === 'light';
  const isManagementStaff = currentUser && ['manager', 'management', 'director', 'developer'].includes(currentUser.role?.toLowerCase());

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
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    } catch {
      return dateStr;
    }
  };

  const priorityBadgeClass = {
    high: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    low: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  }[displayPriority] || 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';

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
    <AnimatedModal isOpen={true} onClose={onClose} maxWidth="max-w-2xl" theme={theme}>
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
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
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
          <div class="flex items-center space-x-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <FileText class="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>Work Description & Requirements</span>
          </div>
          <p class="text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-wrap">
            {displayDescription}
          </p>
        </div>

        {/* 3. Work Delegation Context Card (Linear/SaaS Style) */}
        {transferRequest && (
          <div class={`p-4 rounded-2xl border space-y-2 ${
            isLight ? 'bg-purple-50/80 border-purple-200 text-purple-950' : 'bg-purple-950/30 border-purple-800/50 text-purple-200'
          }`}>
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="flex items-center space-x-1.5 text-purple-600 dark:text-purple-400">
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
              isLight ? 'bg-white/90 border-purple-100 text-purple-900 shadow-sm' : 'bg-[#0d1117] border-purple-900/40 text-purple-200 shadow-inner'
            }`}>
              <span class="font-bold not-italic text-purple-600 dark:text-purple-400">Delegation Reason: </span>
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
              <div class="h-6 w-6 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold text-xs flex items-center justify-center border border-blue-500/20 shrink-0">
                {userName ? userName.charAt(0) : 'D'}
              </div>
              <span class="truncate">{userName || 'Unassigned'}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
              Dispatched by: <strong class="text-slate-700 dark:text-slate-300">{task?.assigned_by_name || 'Front Office Operations'}</strong>
            </p>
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
                      : 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                }`}>
                  {isOverdue && <AlertTriangle class="w-2.5 h-2.5" />}
                  <span>{dlInfo.countdownText}</span>
                </span>
              )}
            </div>
            <div class={`font-extrabold flex items-center space-x-2 font-mono text-sm whitespace-nowrap ${
              isOverdue ? 'text-rose-600 dark:text-rose-400' : (dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical') ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
            }`}>
              <Clock class={`w-4 h-4 shrink-0 ${isOverdue ? 'text-rose-500 animate-pulse' : (dlInfo?.urgency === 'warning' || dlInfo?.urgency === 'critical') ? 'text-amber-500' : 'text-blue-500'}`} />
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
              <Calendar class="w-4 h-4 text-purple-500 shrink-0" />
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
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Active Work Hours
            </span>
            <div class="font-mono font-extrabold text-blue-600 dark:text-blue-400 flex items-center space-x-2 text-sm whitespace-nowrap">
              <Clock class="w-4 h-4 text-blue-500 shrink-0" />
              <span>{formatSeconds(task?.total_active_seconds || 0)}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800">
              Exact cumulative production time
            </p>
          </div>
        </div>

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
                <History class="w-4 h-4 text-purple-500" />
                <span>Work Session Timeline ({showLogs ? 'Hide' : 'Show Breakdown'})</span>
              </div>
              <ChevronRight class={`w-4 h-4 transition-transform ${showLogs ? 'rotate-90' : ''}`} />
            </button>

            {showLogs && (
              <div class="space-y-2 pt-1">
                {loadingLogs ? (
                  <div class="py-4 text-center text-xs font-bold text-purple-500">Loading sessions...</div>
                ) : taskLogs.length === 0 ? (
                  <div class="py-4 text-center text-xs text-slate-400 font-medium">No sessions logged yet.</div>
                ) : (
                  <div class="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {taskLogs.map((log, idx) => (
                      <div key={log.id} class={`p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                      }`}>
                        <div>
                          <div class="flex items-center space-x-2">
                            <span class="font-sans text-[10px] font-bold text-slate-400">Session #{idx + 1}</span>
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
                        <span class="font-extrabold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-lg border border-purple-500/20">
                          {formatSeconds(log.duration_seconds || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 6. Professional Balanced Footer Bar */}
        <div class="pt-4 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between">
          <div class="text-[11px] font-mono text-slate-400 flex items-center space-x-1">
            <span>Press <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 border rounded text-[10px]">ESC</kbd> to dismiss</span>
          </div>

          <div class="flex items-center space-x-2">
            {transferRequest?.status === 'pending' ? (
              isManagementStaff && onRespondTransfer ? (
                <>
                  <button
                    onClick={() => {
                      onRespondTransfer(transferRequest.id, 'decline');
                      onClose();
                    }}
                    class="px-4 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition active:scale-95"
                  >
                    Decline Request
                  </button>

                  <button
                    onClick={() => {
                      onRespondTransfer(transferRequest.id, 'accept');
                      onClose();
                    }}
                    class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center space-x-1.5"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>Permit & Reassign Task</span>
                  </button>
                </>
              ) : (
                <div class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1.5">
                  <Clock class="w-3.5 h-3.5 text-amber-500" />
                  <span>Awaiting Front Office / Management Permission</span>
                </div>
              )
            ) : (
              <div class="flex items-center space-x-2">
                {task && onEditTask && (
                  <button
                    onClick={() => {
                      onClose();
                      onEditTask(task);
                    }}
                    class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 flex items-center space-x-1.5"
                    title="Edit task specifications, priority, deadline, or assigned designer"
                  >
                    <Edit3 class="w-4 h-4" />
                    <span>Edit Task</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  class={`px-5 py-2 rounded-xl text-xs font-extrabold transition shadow-sm active:scale-95 ${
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

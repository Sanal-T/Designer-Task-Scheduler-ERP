import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  CheckCircle2, Clock, AlertTriangle, AlertCircle, Calendar, 
  CheckSquare, Bell, Flame, Trophy, Play, Pause, Square, Coffee, History, RotateCcw, RotateCw, Users, Send, Share2, Eye, FileText, Edit3
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import TaskDetailsModal from './TaskDetailsModal';

export default function DesignerPopup({ 
  designer, designers = [], tasks, taskTransfers = [], onUpdateTaskStatus, onRequestTransfer, onRespondTransfer, onOpenReportModal, onEditTask, onOpenTaskModal, newMiddayTaskAlert, theme, onUndo, onRedo, canUndo, canRedo, onOpenHistory, historyCount = 0 
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'today'; // 'today', 'upcoming', 'completed', 'transfers'

  const setActiveTab = (tabName) => {
    setSearchParams({ tab: tabName }, { replace: true });
  };
  const [, setTick] = useState(0);

  // Task Details Modal State
  const [selectedDetailsTask, setSelectedDetailsTask] = useState(null);
  const [selectedDetailsTransfer, setSelectedDetailsTransfer] = useState(null);

  // Transfer Modal State
  const [transferModalTask, setTransferModalTask] = useState(null);
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [transferError, setTransferError] = useState('');
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);

  const isLight = theme === 'light';
  const todayStr = new Date().toISOString().split('T')[0];

  // Live stopwatch ticker interval (1 sec)
  useEffect(() => {
    const timer = setInterval(() => {
      setTick(t => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const designerTasks = tasks.filter(t => t.user_id === designer.id);

  // Today / Active Workstation: include tasks scheduled for today OR uncompleted tasks carried over from past dates
  const todayTasks = designerTasks.filter(t => 
    t.task_date === todayStr || (t.task_date <= todayStr && t.status !== 'completed')
  );
  const pendingToday = todayTasks.filter(t => t.status !== 'completed');
  const completedToday = todayTasks.filter(t => t.status === 'completed');

  const upcomingTasks = designerTasks.filter(t => t.task_date > todayStr && t.status !== 'completed');
  const pastCompleted = designerTasks.filter(t => t.status === 'completed');

  const completionPct = todayTasks.length > 0 ? Math.round((completedToday.length / todayTasks.length) * 100) : 0;

  const displayedTasks = activeTab === 'today' 
    ? todayTasks 
    : (activeTab === 'upcoming' ? upcomingTasks : pastCompleted);

  // Filter pending incoming transfer requests targeting this designer
  const incomingTransfers = taskTransfers.filter(
    tr => tr.to_user_id === designer.id && tr.status === 'pending'
  );

  const handleSendTransfer = async (e) => {
    e.preventDefault();
    if (!transferTargetUserId || !transferReason.trim()) {
      setTransferError('Please select a colleague and enter a transfer reason.');
      return;
    }
    setTransferError('');
    setIsSubmittingTransfer(true);
    const res = await onRequestTransfer(transferModalTask.id, Number(transferTargetUserId), transferReason);
    setIsSubmittingTransfer(false);
    if (res.success) {
      setTransferModalTask(null);
      setTransferTargetUserId('');
      setTransferReason('');
      setTransferError('');
    } else if (res.error) {
      setTransferError(res.error);
    }
  };

  // Parse UTC ISO strings safely without local timezone double-offset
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

  // Time Formatting Helpers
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

  const formatClockTime = (isoString) => {
    if (!isoString) return '--:--';
    const d = parseUtcDate(isoString);
    if (!d || isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const formatDeadline = (deadlineStr) => {
    if (!deadlineStr) return null;
    const d = new Date(deadlineStr.includes('T') ? deadlineStr : deadlineStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return null;
    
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

  const getDeadlineBadge = (task) => {
    if (!task || !task.deadline_at) return null;
    const formatted = formatDeadline(task.deadline_at);
    if (!formatted) return null;
    
    const d = new Date(task.deadline_at.includes('T') ? task.deadline_at : task.deadline_at.replace(' ', 'T'));
    const isOverdue = task.status !== 'completed' && !isNaN(d.getTime()) && Date.now() > d.getTime();

    return (
      <span class={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold flex items-center space-x-1 ${
        isOverdue
          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 animate-pulse'
          : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
      }`}>
        <Clock class="w-3 h-3 shrink-0" />
        <span>{isOverdue ? `Overdue: ${formatted}` : `Due: ${formatted}`}</span>
      </span>
    );
  };

  // Calculate current active seconds (including running delta)
  const getTaskActiveSeconds = (task) => {
    let total = task.total_active_seconds || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      const startD = parseUtcDate(task.updated_at);
      if (startD && !isNaN(startD.getTime())) {
        const startMs = startD.getTime();
        const currentMs = Date.now();
        const delta = Math.floor((currentMs - startMs) / 1000);
        if (delta > 0) total += delta;
      }
    }
    return total;
  };

  // Handle Timer Actions (Start, Pause, Stop)
  const handleTimerAction = async (taskId, action) => {
    try {
      await fetch(`/api/tasks/${taskId}/timer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
    } catch (err) {
      console.error(`Error updating task timer action [${action}]:`, err);
    }
  };

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'high':
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-rose-50 text-rose-700 border-rose-200' 
              : 'bg-rose-950/40 text-rose-400 border-rose-800/60'
          }`}>
            <Flame class="w-3.5 h-3.5 text-rose-500" />
            <span>High Priority</span>
          </span>
        );
      case 'medium':
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-amber-50 text-amber-700 border-amber-200' 
              : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
          }`}>
            <span>Medium Priority</span>
          </span>
        );
      default:
        return (
          <span class={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            isLight 
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-emerald-950/40 text-emerald-400 border-emerald-800/60'
          }`}>
            <span>Low Priority</span>
          </span>
        );
    }
  };

  return (
    <div class="w-full px-6 lg:px-8 pt-6 pb-12 space-y-6">
      
      {/* Midday New Task Push Notification Banner */}
      {newMiddayTaskAlert && (
        <div class="bg-amber-500 rounded-2xl p-4 text-amber-950 shadow-lg flex items-center justify-between animate-bounce border border-amber-600">
          <div class="flex items-center space-x-3">
            <div class="p-2 bg-amber-600 text-white rounded-xl">
              <Bell class="w-5 h-5" />
            </div>
            <div>
              <h4 class="font-extrabold text-sm">New Mid-Day Task Assigned!</h4>
              <p class="text-xs font-medium text-amber-900">
                The Front Office Manager has just pushed a new task to your workstation.
              </p>
            </div>
          </div>
          <span class="px-3 py-1 bg-amber-950 text-amber-100 text-xs font-extrabold rounded-lg uppercase tracking-wider">
            Urgent Update
          </span>
        </div>
      )}

      {/* Pending Incoming Work Transfer Requests Banner */}
      {incomingTransfers.length > 0 && (
        <div class="space-y-3">
          {incomingTransfers.map((req) => (
            <div 
              key={req.id} 
              class={`p-5 rounded-2xl border transition-all shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                isLight 
                  ? 'bg-gradient-to-r from-purple-50/80 via-white to-indigo-50/40 border-purple-200' 
                  : 'bg-gradient-to-r from-purple-950/40 via-[#161b22] to-slate-900 border-purple-800/40'
              }`}
            >
              <div 
                onClick={() => setSelectedDetailsTransfer(req)}
                class="space-y-2 flex-1 cursor-pointer group/transfer"
                title="Click anywhere on card to view task details & transfer modal"
              >
                <div class="flex items-center space-x-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-600 text-white uppercase tracking-wider flex items-center space-x-1 shadow-sm">
                    <Share2 class="w-3 h-3" />
                    <span>Work Transfer Request</span>
                  </span>
                  <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                    From <strong class="text-purple-600 dark:text-purple-400">{req.from_user_name}</strong>
                  </span>
                </div>
                
                <div>
                  <h4 
                    class={`text-lg font-extrabold transition inline-flex items-center space-x-2 ${
                      isLight ? 'text-slate-900 group-hover/transfer:text-purple-600' : 'text-white group-hover/transfer:text-purple-400'
                    }`}
                  >
                    <span>{req.task_title}</span>
                  </h4>

                  {req.task_description && (
                    <p class={`text-xs mt-1 font-medium leading-relaxed line-clamp-2 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                      <strong class="font-bold text-slate-700 dark:text-slate-200">Description: </strong>
                      {req.task_description}
                    </p>
                  )}
                </div>

                <div class={`text-xs font-medium italic px-3 py-1.5 rounded-xl border inline-flex items-center space-x-1 ${
                  isLight ? 'bg-white/80 border-purple-100 text-purple-900' : 'bg-purple-950/30 border-purple-800/30 text-purple-200'
                }`}>
                  <span class="font-bold not-italic text-purple-600 dark:text-purple-400">Reason:</span>
                  <span>"{req.reason}"</span>
                </div>
              </div>

              <div class="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-purple-200 dark:border-purple-800/40">
                <button
                  onClick={() => setSelectedDetailsTransfer(req)}
                  class={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 ${
                    isLight ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200' : 'bg-[#21262d] text-slate-200 hover:bg-slate-800 border border-[#30363d]'
                  }`}
                >
                  <Eye class="w-3.5 h-3.5 text-purple-500" />
                  <span>Review Details</span>
                </button>

                <button
                  onClick={() => onRespondTransfer(req.id, 'accept')}
                  class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-sm active:scale-95 flex items-center space-x-1.5"
                >
                  <CheckCircle2 class="w-4 h-4" />
                  <span>Accept Task</span>
                </button>

                <button
                  onClick={() => onRespondTransfer(req.id, 'decline')}
                  class="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow-sm active:scale-95 flex items-center space-x-1.5"
                >
                  <AlertTriangle class="w-3.5 h-3.5" />
                  <span>Decline</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Designer Hero Header */}
      <div class={`relative overflow-hidden rounded-3xl p-6 lg:p-8 border shadow-lg transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-blue-50/20 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#0d1117] to-[#161b22] text-[#e6edf3] border-[#30363d] shadow-black/40'
      }`}>
        <div class="absolute -right-20 -top-20 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div class="absolute -left-20 -bottom-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <div class={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-heading font-bold mb-3 border backdrop-blur-md ${
              isLight
                ? 'bg-blue-50/80 text-blue-700 border-blue-200/80 shadow-sm'
                : 'bg-blue-950/40 text-blue-300 border-blue-800/40 shadow-sm'
            }`}>
              <Calendar class="w-3.5 h-3.5 text-blue-500" />
              <span>Designer Workstation & Work Time Tracker</span>
            </div>
            <h2 class={`text-2xl lg:text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Welcome back, <span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-400 dark:to-indigo-400">{designer?.name}</span>
            </h2>
            <p class={`text-xs sm:text-sm mt-1 font-medium flex items-center gap-2 ${isLight ? 'text-slate-500' : 'text-slate-300'}`}>
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </p>
          </div>

          {/* Progress Pill Counter */}
          <div class={`flex items-center gap-4 border px-5 py-3.5 rounded-2xl shrink-0 shadow-sm ${
            isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/80 border-[#30363d]'
          }`}>
            <div>
              <div class={`text-xs font-heading font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Today's Progress</div>
              <div class={`text-2xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>{completionPct}% Complete</div>
              <div class={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{completedToday.length} of {todayTasks.length} tasks done</div>
            </div>
            <div class="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center font-heading font-black text-xs text-blue-600 dark:text-blue-400 shadow-inner">
              {completionPct === 100 ? <Trophy class="w-6 h-6 text-amber-500" /> : `${completionPct}%`}
            </div>
          </div>
        </div>
      </div>

      {/* High-Impact Live Working Task HUD Banner */}
      {(() => {
        const runningTask = designerTasks.find(t => t.timer_status === 'running');
        if (!runningTask) return null;
        const runningSec = getTaskActiveSeconds(runningTask);
        return (
          <div class={`p-6 rounded-3xl border transition-all flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl ${
            isLight
              ? 'bg-white border-emerald-300/80 text-slate-900 shadow-emerald-500/10'
              : 'bg-gradient-to-r from-emerald-950/80 via-[#0d1117] to-emerald-950/60 border-emerald-500/60 text-white shadow-2xl glow-emerald animate-live-pulse'
          }`}>
            <div 
              onClick={() => setSelectedDetailsTask(runningTask)}
              class="flex items-center space-x-4 cursor-pointer group/hud"
              title="Click to view task details & session breakdown"
            >
              <div class="relative flex items-center justify-center shrink-0">
                <div class={`w-14 h-14 rounded-2xl border flex items-center justify-center animate-pulse ${
                  isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                }`}>
                  <Clock class="w-7 h-7" />
                </div>
                <span class="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-900 dot-online"></span>
              </div>
              <div>
                <div class="flex items-center space-x-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white uppercase tracking-wider animate-pulse flex items-center space-x-1">
                    <span>● LIVE WORKING SESSION</span>
                  </span>
                  <span class="text-xs text-emerald-600 dark:text-emerald-400 font-mono font-extrabold">IN PROGRESS</span>
                </div>
                <h3 class={`text-lg font-extrabold mt-1 tracking-tight transition ${
                  isLight ? 'text-slate-900 group-hover/hud:text-emerald-700' : 'text-white group-hover/hud:text-emerald-300'
                }`}>{runningTask.title}</h3>
                {runningTask.description && (
                  <p class={`text-xs font-medium line-clamp-1 mt-0.5 max-w-xl ${
                    isLight ? 'text-slate-600' : 'text-slate-300'
                  }`}>{runningTask.description}</p>
                )}
              </div>
            </div>

            <div class="flex items-center space-x-6 shrink-0">
              <div class="text-right">
                <div class={`text-[10px] uppercase font-bold tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}>Active Work Duration</div>
                <div class={`text-3xl font-extrabold font-mono tracking-wider ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}>
                  {formatSeconds(runningSec)}
                </div>
              </div>
              <div class="flex items-center space-x-2">
                <button
                  onClick={() => handleTimerAction(runningTask.id, 'pause')}
                  class="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md active:scale-95"
                  title="Pause work timer"
                >
                  <Pause class="w-4 h-4" />
                  <span>Stop Work (Pause)</span>
                </button>
                <button
                  onClick={() => handleTimerAction(runningTask.id, 'complete')}
                  class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md active:scale-95"
                  title="Mark task completed"
                >
                  <CheckCircle2 class="w-4 h-4" />
                  <span>Complete Work</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Filter Tabs Bar */}
      <div class={`p-1.5 rounded-2xl border flex items-center justify-between gap-4 overflow-x-auto ${
        isLight ? 'bg-slate-100/80 border-slate-200/80' : 'bg-[#161b22]/90 border-[#30363d]'
      }`}>
        <div class="flex items-center space-x-1.5">
          <button
            onClick={() => setActiveTab('today')}
            class={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'today'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/30'
                : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
            }`}
          >
            <Clock class="w-4 h-4" />
            <span>Today's Tasks</span>
            <span class={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              activeTab === 'today' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {todayTasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('upcoming')}
            class={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'upcoming'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/30'
                : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
            }`}
          >
            <Calendar class="w-4 h-4" />
            <span>Upcoming</span>
            <span class={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              activeTab === 'upcoming' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {upcomingTasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('completed')}
            class={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'completed'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/30'
                : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
            }`}
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>Completed History</span>
            <span class={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              activeTab === 'completed' ? 'bg-white/20 text-white' : isLight ? 'bg-slate-200 text-slate-700' : 'bg-[#30363d] text-[#c9d1d9]'
            }`}>
              {completedToday.length}
            </span>
          </button>
        </div>

        {/* Undo / Redo Actions */}
        {onUndo && (
          <div class={`flex items-center space-x-1 p-1 rounded-xl border ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}>
            <button
              onClick={onUndo}
              disabled={!canUndo}
              class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                canUndo 
                  ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm active:scale-95' 
                  : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
              }`}
              title="Undo last action (Ctrl + Z)"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>

            <button
              onClick={onRedo}
              disabled={!canRedo}
              class={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                canRedo 
                  ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-sm active:scale-95' 
                  : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
              }`}
              title="Redo undone action (Ctrl + Y)"
            >
              <RotateCw class="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>

            {onOpenHistory && (
              <>
                <div class="h-4 w-px bg-slate-200 dark:bg-slate-700"></div>
                <button
                  onClick={onOpenHistory}
                  class={`px-2 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                    historyCount > 0
                      ? isLight
                        ? 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 active:scale-95'
                        : 'text-[#c9d1d9] hover:bg-[#30363d] hover:text-white active:scale-95'
                      : 'text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-[#30363d]'
                  }`}
                  title="View Action History (Ctrl + H)"
                >
                  <History class="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>History</span>
                  {historyCount > 0 && (
                    <span class="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-blue-600 text-white leading-tight">
                      {historyCount}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Task Grid */}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayedTasks.length === 0 ? (
          <div class={`col-span-full border rounded-2xl p-16 text-center ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}>
            <div class="h-12 w-12 rounded-xl bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
              <CheckSquare class="w-6 h-6" />
            </div>
            <h3 class={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>No tasks in this view</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto font-medium">
              {activeTab === 'today'
                ? "You have no tasks assigned for today yet. Your front office manager will add tasks if needed."
                : "No upcoming or completed tasks found."}
            </p>
          </div>
        ) : (
          displayedTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const isIncomplete = task.status === 'incomplete';
            const isRunning = task.timer_status === 'running';
            const isPaused = task.timer_status === 'paused';

            const activeSec = getTaskActiveSeconds(task);

            return (
              <div
                key={task.id}
                class={`rounded-2xl p-5 border transition-all duration-200 shadow-sm flex flex-col justify-between glass-card ${
                  isRunning
                    ? (isLight ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20' : 'border-emerald-600 bg-emerald-950/40 glow-emerald animate-live-pulse')
                    : isCompleted
                    ? (isLight ? 'bg-slate-50 border-slate-200 opacity-90' : 'border-slate-800 bg-slate-900/60 opacity-80')
                    : isIncomplete
                    ? (isLight ? 'bg-rose-50/50 border-rose-200' : 'border-rose-800/60 bg-rose-950/30 glow-rose')
                    : task.is_midday
                    ? (isLight ? 'bg-amber-50/50 border-amber-200' : 'border-amber-800/50 bg-slate-900 glow-amber')
                    : (isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-slate-900/90 border-slate-800 hover:border-slate-700')
                }`}
              >
                <div 
                  onClick={() => setSelectedDetailsTask(task)}
                  class="space-y-3 cursor-pointer group/card"
                  title="Click anywhere on card to open full task details modal"
                >
                  
                  {/* Priority, Deadline & Mid-day Tag */}
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center space-x-1.5">
                      {getDeadlineBadge(task)}
                      {getPriorityBadge(task.priority)}
                    </div>

                    {task.is_midday === 1 && (
                      <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-amber-950 uppercase tracking-wider">
                        Mid-Day Push
                      </span>
                    )}

                    {isRunning && (
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white animate-pulse flex items-center space-x-1">
                        <span>● Live Working</span>
                      </span>
                    )}

                    {isPaused && (
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                        Work Paused
                      </span>
                    )}
                  </div>

                  {/* Title & Specs */}
                  <div>
                    <h3 
                      class={`text-base font-extrabold leading-snug group-hover/card:text-blue-500 transition ${
                        isCompleted 
                          ? 'line-through text-slate-400' 
                          : (isLight ? 'text-slate-900' : 'text-slate-100')
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p 
                        class={`text-xs mt-2.5 leading-relaxed rounded-xl p-3 border font-medium cursor-pointer transition ${
                          isLight 
                            ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100' 
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {task.description}
                      </p>
                    )}
                  </div>

                  {/* Live Work Time Tracker & Timestamp Section */}
                  <div class={`p-3.5 rounded-xl border space-y-2 text-xs font-mono font-semibold ${
                    isRunning 
                      ? (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-emerald-950/60 border-emerald-700 text-emerald-200')
                      : (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800 text-slate-200')
                  }`}>
                    <div class="flex items-center justify-between text-[11px] font-sans font-bold opacity-80 border-b pb-1.5 border-slate-200 dark:border-slate-800">
                      <span class="flex items-center space-x-1">
                        <Clock class="w-3.5 h-3.5 text-blue-500" />
                        <span>Start Time: {formatClockTime(task.first_started_at)}</span>
                      </span>
                      <span class="flex items-center space-x-1">
                        <CheckCircle2 class="w-3.5 h-3.5 text-emerald-500" />
                        <span>End Time: {task.completed_at ? formatClockTime(task.completed_at) : (isRunning ? 'Active' : 'Paused')}</span>
                      </span>
                    </div>

                    <div class="flex items-center justify-between pt-0.5">
                      <span class="text-[11px] font-sans uppercase font-bold text-slate-400">Total Work Duration:</span>
                      <span class="text-sm font-extrabold text-blue-600 dark:text-blue-400">
                        {formatSeconds(activeSec)}
                      </span>
                    </div>
                  </div>

                  {/* Non-Completion Reason Box */}
                  {isIncomplete && task.reason && (
                    <div class={`border rounded-xl p-3 text-xs space-y-1 ${
                      isLight 
                        ? 'bg-rose-50 border-rose-200 text-rose-900' 
                        : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
                    }`}>
                      <div class="font-bold flex items-center space-x-1 text-rose-700 dark:text-rose-400">
                        <AlertTriangle class="w-4 h-4" />
                        <span>Reported Issue / Reason:</span>
                      </div>
                      <p class={`italic text-xs font-medium ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                        "{task.reason}"
                      </p>
                    </div>
                  )}

                </div>

                {/* Live Timer Controls & Action Buttons */}
                <div class="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  
                  {/* Two Main Stop/Start Controls */}
                  {!isCompleted ? (
                    <div class="space-y-2">
                      <div class="flex items-center gap-2">
                        {isRunning ? (
                          <button
                            onClick={() => handleTimerAction(task.id, 'pause')}
                            class="flex-1 py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                            title="Temporarily stop timer to switch tasks"
                          >
                            <Pause class="w-4 h-4" />
                            <span>Stop Work (Pause)</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleTimerAction(task.id, 'start')}
                            class="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                            title="Start or resume working on this task"
                          >
                            <Play class="w-4 h-4" />
                            <span>{isPaused ? 'Resume Work' : 'Start Work'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleTimerAction(task.id, 'complete')}
                          class="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                          title="Finish work and mark task fully complete"
                        >
                          <CheckCircle2 class="w-4 h-4" />
                          <span>Complete Work</span>
                        </button>
                      </div>

                      <div class="flex items-center gap-2">
                        {/* Report Issue Button */}
                        <button
                          onClick={() => onOpenReportModal(task)}
                          class={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-center space-x-1 active:scale-95 ${
                            isIncomplete
                              ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 font-bold'
                              : isLight
                              ? 'bg-rose-50/80 text-rose-700 hover:bg-rose-100 border border-rose-200/80'
                              : 'bg-rose-950/30 hover:bg-rose-900/40 text-rose-300 border border-rose-800/40'
                          }`}
                        >
                          <AlertTriangle class="w-3.5 h-3.5" />
                          <span>{isIncomplete ? 'Update Reason' : 'Report Issue'}</span>
                        </button>

                        {/* Delegate / Transfer Task to Colleague */}
                        <button
                          onClick={() => {
                            setTransferModalTask(task);
                            setTransferTargetUserId('');
                            setTransferReason('');
                            setTransferError('');
                          }}
                          class={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-center space-x-1 active:scale-95 ${
                            isLight 
                              ? 'bg-purple-50/80 text-purple-700 hover:bg-purple-100 border border-purple-200/80' 
                              : 'bg-purple-950/30 hover:bg-purple-900/40 text-purple-300 border border-purple-800/40'
                          }`}
                        >
                          <Share2 class="w-3.5 h-3.5" />
                          <span>Transfer Task</span>
                        </button>

                        {(onEditTask || onOpenTaskModal) && (
                          <button
                            onClick={() => (onEditTask || onOpenTaskModal)(task)}
                            class={`py-1.5 px-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-center space-x-1 active:scale-95 ${
                              isLight 
                                ? 'bg-blue-50/80 text-blue-700 hover:bg-blue-100 border border-blue-200/80' 
                                : 'bg-blue-950/30 hover:bg-blue-900/40 text-blue-300 border border-blue-800/40'
                            }`}
                            title="Edit task specifications, deadline, priority, or assigned designer"
                          >
                            <Edit3 class="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div class="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => onUpdateTaskStatus(task.id, 'pending')}
                        class="px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 flex-1 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 active:scale-95"
                      >
                        <CheckCircle2 class="w-3.5 h-3.5" />
                        <span>Completed (Click to Reopen)</span>
                      </button>
                    </div>
                  )}

                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Work Delegation Modal */}
      {transferModalTask && (
        <AnimatedModal
          isOpen={true}
          onClose={() => setTransferModalTask(null)}
          theme={theme}
        >
          <div class="flex items-center space-x-3 mb-4 pr-10">
            <div class="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
              <Share2 class="w-5 h-5" />
            </div>
            <div>
              <h3 class={`text-base font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Delegate Task: "{transferModalTask.title}"
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Transfer work assignment to a colleague</p>
            </div>
          </div>

          <form onSubmit={handleSendTransfer} class="space-y-4">
            {transferError && (
              <div class="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
                <AlertCircle class="w-4 h-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            <div class="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800/60 text-xs text-purple-900 dark:text-purple-300">
              <span class="font-bold">Peer Delegation Notice:</span> Transferring a task creates a pending request. The selected colleague must accept the request before the task is assigned to their name.
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Select Target Colleague / Designer:
              </label>
              <select
                value={transferTargetUserId}
                onChange={(e) => setTransferTargetUserId(e.target.value)}
                required
                class={`w-full p-2.5 rounded-xl border text-xs font-semibold focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              >
                <option value="">-- Choose Colleague --</option>
                {designers
                  .filter((d) => d.id !== designer.id)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.specialization})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Reason for Work Delegation / Transfer:
              </label>
              <textarea
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Explain why you are delegating this task (e.g. Workload balancing, assistance required...)"
                required
                rows="3"
                class={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-white'
                }`}
              />
            </div>

            <div class="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferModalTask(null)}
                class={`px-4 py-2 rounded-xl text-xs font-semibold ${
                  isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmittingTransfer}
                class="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shadow transition flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Send class="w-3.5 h-3.5" />
                <span>{isSubmittingTransfer ? 'Sending Request...' : 'Send Transfer Request'}</span>
              </button>
            </div>
          </form>
        </AnimatedModal>
      )}

      {/* Professional Full Screen Task Details Modal */}
      {(selectedDetailsTask || selectedDetailsTransfer) && (
        <TaskDetailsModal
          task={selectedDetailsTask}
          transferRequest={selectedDetailsTransfer}
          onClose={() => {
            setSelectedDetailsTask(null);
            setSelectedDetailsTransfer(null);
          }}
          onRespondTransfer={onRespondTransfer}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onEditTask={(task) => {
            setSelectedDetailsTask(null);
            if (onEditTask) onEditTask(task);
            else if (onOpenTaskModal) onOpenTaskModal(null, task);
          }}
          theme={theme}
        />
      )}

    </div>
  );
}

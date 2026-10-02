import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  CheckCircle2, Clock, AlertTriangle, AlertCircle, Calendar, 
  CheckSquare, Bell, Flame, Trophy, Play, Pause, Square, Coffee, Users, Send, Share2, Eye, FileText, Edit3, Medal, Crown, Award, Palette, Ruler,
  Plus, UserCheck, User, Layers, Trash2, Search, Check, X, Settings
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import { io } from 'socket.io-client';
import TaskDetailsModal from './TaskDetailsModal';
import DesignerLeaderboard from './DesignerLeaderboard';
import {
  formatIndianTime,
  formatIndianReportDate,
  formatDurationBrief,
  formatDurationExact,
  getTaskDetailedSessions,
  getEffectiveDeadline,
  getTaskDeadlineInfo
} from '../utils/timeUtils';

// Alphabetically sorted Type of Works for Designer task sessions
export const WORK_TYPES = [
  '2D Checking',
  '2D Drawing',
  '2D Elevation',
  '2D Floor Plan',
  '2D Roof Elevation',
  '2D Roof Plan',
  '3D Correction',
  '3D Design',
  '3D Learning',
  '3D Modeling',
  'Carpentry Area',
  'Client Call',
  'Client Meeting',
  'Client Tele communication',
  'CNC Drawing',
  'Design Proposal',
  'Electrical drawing',
  'Excel Typing',
  'Material Calculation',
  'New Site',
  'Photoshop',
  'Production',
  'Purchase',
  'Purchase Listing',
  'Quotation',
  'Sales Executive Meeting',
  'Scheduling Work',
  'Site Visit',
  'Structure Drawing',
  'Video Editing',
  'Work Discussion'
];

// Senior Designers authorized to assign and delegate tasks to other designers
export const isSeniorDesigner = (user) => {
  if (!user) return false;
  const name = (user.name || '').toLowerCase();
  const spec = (user.specialization || '').toLowerCase();
  if (name.includes('george') || name.includes('shahana') || name.includes('akhil')) return true;
  if (spec.includes('senior') || spec.includes('lead') || spec.includes('head')) return true;
  return false;
};

// Parse UTC ISO strings safely without local timezone double-offset
export const parseUtcDate = (dateStr) => {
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

// Local calendar date string (YYYY-MM-DD) avoiding UTC offset skew
export const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Time Formatting Helpers
export const formatSeconds = (sec) => {
  if (!sec || sec <= 0) return '00m 00s';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
};

// Formats clock time strictly in Indian Standard Time (IST - Asia/Kolkata 12h AM/PM)
export const formatClockTime = (isoString) => {
  if (!isoString) return '--:--';
  return formatIndianTime(isoString);
};

export const formatDeadline = (deadlineStr) => {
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

export const getDeadlineBadge = (task) => {
  const info = getTaskDeadlineInfo(task);
  if (!info) return null;

  const { formattedDeadline, countdownText, urgency, isOverdue } = info;
  const isUrgent = urgency === 'critical' || urgency === 'warning' || isOverdue;

  return (
    <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold inline-flex items-center space-x-1.5 whitespace-nowrap shrink-0 transition-all ${
      isOverdue
        ? 'bg-rose-500 text-white font-black shadow-xs animate-pulse ring-1 ring-rose-400'
        : urgency === 'critical'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-black animate-pulse'
        : urgency === 'warning'
        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40 font-black'
        : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20'
    }`} title={`Deadline: ${formattedDeadline}`}>
      <Clock className={`w-3.5 h-3.5 shrink-0 ${isUrgent ? 'text-current animate-pulse' : 'text-blue-500'}`} />
      <span>{formattedDeadline} &bull; {countdownText}</span>
    </span>
  );
};

// Calculate current active seconds (including running delta)
export const getTaskActiveSeconds = (task) => {
  if (!task) return 0;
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

// Helper: Get designer department
export const getDesignerDepartment = (user) => {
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

export default function DesignerPopup({ 
  designer, designers = [], tasks = [], taskTransfers = [], onUpdateTaskStatus, onRequestTransfer, onRespondTransfer, onOpenReportModal, onOpenTaskModal, newMiddayTaskAlert, theme, onUndo, onRedo, canUndo, canRedo, onOpenHistory, historyCount = 0 
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'today'; // 'today', 'upcoming', 'completed', 'leaderboard', 'transfers'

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
  const [expandedTaskSessions, setExpandedTaskSessions] = useState({});
  const [editingLogId, setEditingLogId] = useState(null);
  const [selectedWorkTypes, setSelectedWorkTypes] = useState({});
  const [workTypes, setWorkTypes] = useState(WORK_TYPES);
  const [isAddTypeModalOpen, setIsAddTypeModalOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeTargetTaskId, setNewTypeTargetTaskId] = useState(null);
  const [isSavingType, setIsSavingType] = useState(false);
  const [addTypeError, setAddTypeError] = useState('');

  // Manage / Edit Types State
  const [isManageTypesModalOpen, setIsManageTypesModalOpen] = useState(false);
  const [typeSearchQuery, setTypeSearchQuery] = useState('');
  const [editingTypeItem, setEditingTypeItem] = useState(null); // { originalName: string, currentName: string }
  const [editingTypeSaving, setEditingTypeSaving] = useState(false);
  const [editingTypeError, setEditingTypeError] = useState('');
  const [deletingTypeName, setDeletingTypeName] = useState(null);
  const [quickAddName, setQuickAddName] = useState('');
  const [quickAddError, setQuickAddError] = useState('');
  const [quickAddSaving, setQuickAddSaving] = useState(false);

  // Fetch real-time alphabetical work types from server & sync with socket
  useEffect(() => {
    let isMounted = true;
    const fetchWorkTypes = async () => {
      try {
        const res = await fetch('/api/work-types');
        if (res.ok) {
          const list = await res.json();
          if (isMounted && Array.isArray(list) && list.length > 0) {
            setWorkTypes(list);
          }
        }
      } catch (err) {
        console.error('Error fetching work types:', err);
      }
    };
    fetchWorkTypes();

    let socket;
    try {
      socket = io(window.location.origin);
      socket.on('work_types_updated', (updatedList) => {
        if (isMounted && Array.isArray(updatedList) && updatedList.length > 0) {
          setWorkTypes(updatedList);
        }
      });
    } catch (e) {
      console.warn('Socket connection for work types:', e);
    }

    return () => {
      isMounted = false;
      if (socket) socket.disconnect();
    };
  }, []);

  const handleAddWorkType = async (e) => {
    if (e) e.preventDefault();
    const trimmed = newTypeName.trim();
    if (!trimmed) {
      setAddTypeError('Please enter a type of work name');
      return;
    }

    setIsSavingType(true);
    setAddTypeError('');
    try {
      const res = await fetch('/api/work-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.work_types) {
        setWorkTypes(data.work_types);
        if (newTypeTargetTaskId) {
          setSelectedWorkTypes(prev => ({ ...prev, [newTypeTargetTaskId]: trimmed }));
          const targetTask = safeTasks.find(t => t.id === newTypeTargetTaskId);
          if (targetTask?.timer_status === 'running') {
            const openLog = (targetTask.time_logs || []).find(l => !l.end_time);
            if (openLog?.id) handleUpdateLogActivity(openLog.id, trimmed);
          }
        }
        setNewTypeName('');
        setIsAddTypeModalOpen(false);
        setNewTypeTargetTaskId(null);
      } else {
        setAddTypeError(data.error || 'Failed to save type of work');
      }
    } catch (err) {
      setAddTypeError(err.message || 'Network error saving type of work');
    } finally {
      setIsSavingType(false);
    }
  };
  const [activeBreak, setActiveBreak] = useState(() => {
    try {
      const saved = localStorage.getItem(`designer_break_${designer?.id}`);
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const isLight = theme === 'light';
  const todayStr = getLocalDateString();

  // Live stopwatch ticker interval (1 sec)
  useEffect(() => {
    const timer = setInterval(() => {
      setTick(t => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const isSenior = useMemo(() => isSeniorDesigner(designer), [designer]);

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeDesigners = Array.isArray(designers) ? designers : [];
  const safeTransfers = Array.isArray(taskTransfers) ? taskTransfers : [];

  const designerTasks = useMemo(() => {
    if (!designer || !designer.id) return [];
    return safeTasks.filter(t => Number(t.user_id) === Number(designer.id));
  }, [safeTasks, designer]);

  // Tasks assigned by this senior designer to other colleagues
  const assignedByMeTasks = useMemo(() => {
    if (!isSenior || !designer || !designer.id) return [];
    return safeTasks.filter(t => Number(t.assigned_by_id) === Number(designer.id) && Number(t.user_id) !== Number(designer.id));
  }, [safeTasks, designer, isSenior]);

  // Today / Active Workstation: include tasks scheduled for today, completed today, uncompleted tasks carried over, or tasks worked on today
  const todayTasks = useMemo(() => {
    return designerTasks.filter(t => {
      if (t.task_date === todayStr) return true;
      if (t.status !== 'completed' && t.task_date <= todayStr) return true;
      if (t.completed_at) {
        const compD = parseUtcDate(t.completed_at);
        if (compD && !isNaN(compD.getTime()) && getLocalDateString(compD) === todayStr) return true;
      }
      let logs = [];
      if (Array.isArray(t.time_logs)) {
        logs = t.time_logs;
      } else if (typeof t.time_logs === 'string') {
        try {
          logs = JSON.parse(t.time_logs);
        } catch (e) {
          logs = [];
        }
      }
      const hasLogsToday = (logs || []).some(log => {
        if (!log || !log.start_time) return false;
        const logD = parseUtcDate(log.start_time);
        return logD && !isNaN(logD.getTime()) && getLocalDateString(logD) === todayStr;
      });
      return hasLogsToday;
    });
  }, [designerTasks, todayStr]);

  const pendingToday = todayTasks.filter(t => t.status !== 'completed');
  const completedToday = todayTasks.filter(t => t.status === 'completed');

  const upcomingTasks = designerTasks.filter(t => t.task_date > todayStr && t.status !== 'completed');
  const pastCompleted = designerTasks.filter(t => t.status === 'completed');

  const completionPct = todayTasks.length > 0 ? Math.round((completedToday.length / todayTasks.length) * 100) : 0;

  const displayedTasks = activeTab === 'today' 
    ? todayTasks 
    : (activeTab === 'upcoming' 
      ? upcomingTasks 
      : (activeTab === 'assigned' 
        ? assignedByMeTasks 
        : pastCompleted));

  // Filter pending incoming transfer requests targeting this designer
  const incomingTransfers = useMemo(() => {
    if (!designer || !designer.id) return [];
    return safeTransfers.filter(
      tr => Number(tr.to_user_id) === Number(designer.id) && tr.status === 'pending'
    );
  }, [safeTransfers, designer]);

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

  const myDeptKey = useMemo(() => getDesignerDepartment(designer), [designer]);
  const myDeptLabel = myDeptKey === 'interior' ? 'Interior & Exterior' : 'Signage';

  // Current logged in designer's live rank in the team (Overall)
  const myCurrentRank = useMemo(() => {
    const designerList = safeDesigners.filter(d => !d.role || d.role.toLowerCase() === 'designer');
    if (designerList.length === 0 || !designer) return 1;

    const ranked = designerList.map((d) => {
      const dTasks = safeTasks.filter(t => Number(t.user_id) === Number(d.id));
      const secs = dTasks.reduce((sum, t) => sum + getTaskActiveSeconds(t), 0);
      return { id: d.id, secs };
    }).sort((a, b) => b.secs - a.secs);

    const idx = ranked.findIndex(d => Number(d.id) === Number(designer.id));
    return idx !== -1 ? idx + 1 : 1;
  }, [safeDesigners, safeTasks, designer]);

  // Current logged in designer's rank within their department
  const myDeptRank = useMemo(() => {
    const designerList = safeDesigners.filter(d => (!d.role || d.role.toLowerCase() === 'designer') && getDesignerDepartment(d) === myDeptKey);
    if (designerList.length === 0 || !designer) return 1;

    const ranked = designerList.map((d) => {
      const dTasks = safeTasks.filter(t => Number(t.user_id) === Number(d.id));
      const secs = dTasks.reduce((sum, t) => sum + getTaskActiveSeconds(t), 0);
      return { id: d.id, secs };
    }).sort((a, b) => b.secs - a.secs);

    const idx = ranked.findIndex(d => Number(d.id) === Number(designer.id));
    return idx !== -1 ? idx + 1 : 1;
  }, [safeDesigners, safeTasks, designer, myDeptKey]);

  // Handle Timer Actions (Start, Pause, Stop)
  const handleTimerAction = async (taskId, action, extraPayload = {}) => {
    try {
      await fetch(`/api/tasks/${taskId}/timer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extraPayload })
      });
    } catch (err) {
      console.error(`Error updating task timer action [${action}]:`, err);
    }
  };

  // Handle Shift Breaks (Lunch, Tea, Boss Meeting) - operates at designer shift level, not task level
  const handleStartBreak = (breakType) => {
    // If any task is currently running, safely pause it first so work is not billed during personal breaks
    const runningTask = designerTasks.find(t => t.timer_status === 'running');
    if (runningTask) {
      handleTimerAction(runningTask.id, 'pause');
    }
    const newBreak = {
      type: breakType, // 'Lunch Break', 'Tea Break', 'Boss Meeting'
      startTime: Date.now()
    };
    setActiveBreak(newBreak);
    if (designer?.id) {
      localStorage.setItem(`designer_break_${designer.id}`, JSON.stringify(newBreak));
    }
  };

  const handleEndBreak = () => {
    setActiveBreak(null);
    if (designer?.id) {
      localStorage.removeItem(`designer_break_${designer.id}`);
    }
  };

  // Handle updating activity type on an existing session log
  const handleUpdateLogActivity = async (logId, activity_type) => {
    try {
      await fetch(`/api/tasks/logs/${logId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activity_type })
      });
      setEditingLogId(null);
    } catch (err) {
      console.error('Error updating log activity:', err);
    }
  };

  // Handle inline edit / rename of a work type
  const handleSaveRenameType = async (originalName, newName) => {
    const trimmed = (newName || '').trim();
    if (!trimmed) {
      setEditingTypeError('Work type name cannot be empty');
      return;
    }
    if (trimmed.toLowerCase() === originalName.toLowerCase()) {
      setEditingTypeItem(null);
      return;
    }
    setEditingTypeSaving(true);
    setEditingTypeError('');
    try {
      const res = await fetch('/api/work-types', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldName: originalName, newName: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.work_types) {
        setWorkTypes(data.work_types);
        setEditingTypeItem(null);
        // Automatically sync any local selection using the old name
        setSelectedWorkTypes(prev => {
          const updated = { ...prev };
          Object.keys(updated).forEach(k => {
            if (updated[k] === originalName) updated[k] = trimmed;
          });
          return updated;
        });
      } else {
        setEditingTypeError(data.error || 'Failed to rename work type');
      }
    } catch (err) {
      setEditingTypeError(err.message || 'Error updating work type');
    } finally {
      setEditingTypeSaving(false);
    }
  };

  // Handle delete of a work type
  const handleDeleteWorkType = async (nameToDelete) => {
    if (!window.confirm(`Are you sure you want to remove "${nameToDelete}" from the list?`)) {
      return;
    }
    setDeletingTypeName(nameToDelete);
    try {
      const res = await fetch(`/api/work-types/${encodeURIComponent(nameToDelete)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.work_types) {
        setWorkTypes(data.work_types);
      }
    } catch (err) {
      console.error('Error deleting work type:', err);
    } finally {
      setDeletingTypeName(null);
    }
  };

  // Quick add from inside the manage modal
  const handleQuickAddType = async (e) => {
    if (e) e.preventDefault();
    const trimmed = quickAddName.trim();
    if (!trimmed) return;
    setQuickAddSaving(true);
    setQuickAddError('');
    try {
      const res = await fetch('/api/work-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.work_types) {
        setWorkTypes(data.work_types);
        setQuickAddName('');
      } else {
        setQuickAddError(data.error || 'Failed to add work type');
      }
    } catch (err) {
      setQuickAddError(err.message || 'Error adding work type');
    } finally {
      setQuickAddSaving(false);
    }
  };

  // Filtered list for search in manage modal
  const filteredWorkTypes = useMemo(() => {
    if (!typeSearchQuery.trim()) return workTypes;
    const q = typeSearchQuery.toLowerCase();
    return workTypes.filter(t => t.toLowerCase().includes(q));
  }, [workTypes, typeSearchQuery]);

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
                <div class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1.5">
                  <Clock class="w-3.5 h-3.5 text-amber-500" />
                  <span>Awaiting Front Office Approval</span>
                </div>

                <button
                  onClick={() => setSelectedDetailsTransfer(req)}
                  class={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 ${
                    isLight ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200' : 'bg-[#21262d] text-slate-200 hover:bg-slate-800 border border-[#30363d]'
                  }`}
                >
                  <Eye class="w-3.5 h-3.5 text-purple-500" />
                  <span>Review Details</span>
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
            <div class="flex items-center gap-2 flex-wrap mb-3">
              <div class={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-heading font-extrabold border ${
                myDeptKey === 'interior'
                  ? isLight ? 'bg-amber-50 text-amber-800 border-amber-300/80 shadow-sm' : 'bg-amber-950/40 text-amber-300 border-amber-800/60 shadow-sm'
                  : isLight ? 'bg-blue-50 text-blue-800 border-blue-300/80 shadow-sm' : 'bg-blue-950/40 text-blue-300 border-blue-800/60 shadow-sm'
              }`}>
                {myDeptKey === 'interior' ? <Ruler class="w-3.5 h-3.5 text-amber-500" /> : <Palette class="w-3.5 h-3.5 text-blue-500" />}
                <span>{myDeptLabel} Department</span>
              </div>
              {isSenior && (
                <div class="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-heading font-extrabold bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/50 shadow-sm">
                  <Crown class="w-3.5 h-3.5 text-amber-500" />
                  <span>Senior Designer • Task Delegation Active</span>
                </div>
              )}
            </div>
            <h2 class={`text-2xl lg:text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Welcome back, <span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-400 dark:to-indigo-400">{designer?.name}</span>
            </h2>
            <p class={`text-xs sm:text-sm mt-1 font-medium flex items-center gap-2 ${isLight ? 'text-slate-500' : 'text-slate-300'}`}>
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </p>
          </div>

          {/* Action / Quick Info Widgets */}
          <div class="flex items-center gap-3 flex-wrap">
            {/* Team Standing Widget */}
            <button
              onClick={() => setActiveTab('leaderboard')}
              class={`flex items-center gap-3.5 border px-4 py-3 rounded-2xl shrink-0 shadow-sm transition hover:scale-[1.02] active:scale-95 text-left group ${
                isLight 
                  ? 'bg-amber-50/80 border-amber-200/90 hover:bg-amber-100/60 shadow-amber-500/5' 
                  : 'bg-amber-950/20 border-amber-800/40 hover:bg-amber-950/40 shadow-black/20'
              }`}
              title="Click to view Leaderboard & Team Standings"
            >
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-heading font-black text-sm shrink-0 shadow-inner ${
                myDeptRank === 1
                  ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-amber-950 ring-2 ring-amber-400/50'
                  : myDeptRank === 2
                  ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-800 ring-2 ring-slate-300/50'
                  : myDeptRank === 3
                  ? 'bg-gradient-to-br from-amber-600 to-amber-700 text-amber-100 ring-2 ring-amber-600/50'
                  : isLight
                  ? 'bg-slate-100 text-slate-700 border border-slate-200'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}>
                {myDeptRank === 1 ? (
                  <Crown className="w-5 h-5 fill-amber-950 text-amber-950" />
                ) : myDeptRank === 2 ? (
                  <Medal className="w-5 h-5 text-slate-800" />
                ) : myDeptRank === 3 ? (
                  <Award className="w-5 h-5 text-amber-100" />
                ) : (
                  `#${myDeptRank}`
                )}
              </div>
              <div>
                <div className={`text-[10px] font-heading font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isLight ? 'text-amber-700' : 'text-amber-400'
                }`}>
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{myDeptKey === 'interior' ? 'Int & Ext Standing' : 'Signage Standing'}</span>
                </div>
                <div className={`text-lg font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Rank #{myDeptRank} in {myDeptKey === 'interior' ? 'Int & Ext' : 'Signage'}
                </div>
                <div className={`text-[11px] font-medium flex items-center gap-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  <span>#{myCurrentRank} Overall</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </div>
            </button>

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
      </div>

      {/* High-Impact Live Working Task / Shift Break HUD Banner */}
      {(() => {
        // 1. If currently on a Shift Break (Lunch, Tea, Meeting)
        if (activeBreak) {
          const breakSec = Math.max(0, Math.floor((Date.now() - activeBreak.startTime) / 1000));
          return (
            <div class={`p-5 md:p-6 rounded-3xl border transition-all flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg ${
              isLight 
                ? 'bg-amber-50/90 border-amber-300 text-amber-950 shadow-amber-500/10' 
                : 'bg-gradient-to-r from-amber-950/80 via-[#161b22] to-amber-950/60 border-amber-500/50 text-white shadow-2xl'
            }`}>
              <div class="flex items-center space-x-4">
                <div class="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-600 dark:text-amber-400 flex items-center justify-center text-3xl shrink-0 animate-pulse">
                  {activeBreak.type === 'Lunch Break' ? '🍱' : activeBreak.type === 'Tea Break' ? '☕' : '👥'}
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 animate-pulse">
                      ON {activeBreak.type.toUpperCase()}
                    </span>
                    <span class="text-xs text-amber-600 dark:text-amber-400 font-bold font-mono">
                      ● Active Break Timer
                    </span>
                  </div>
                  <div class="text-2xl sm:text-3xl font-black font-mono tracking-wider mt-1 text-slate-900 dark:text-white">
                    {formatSeconds(breakSec)}
                  </div>
                  <div class="text-xs text-slate-500 dark:text-slate-400">
                    All task timers are safely paused while you take your break.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleEndBreak}
                class="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-extrabold shadow-lg active:scale-95 cursor-pointer flex items-center space-x-2 shrink-0 transition"
              >
                <Play class="w-4 h-4 fill-white" />
                <span>End Break</span>
              </button>
            </div>
          );
        }

        const runningTask = designerTasks.find(t => t.timer_status === 'running');
        if (!runningTask) {
          return (
            <div class={`p-4 md:p-5 rounded-3xl border transition-all flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm ${
              isLight ? 'bg-amber-50/50 border-amber-200/80 text-slate-900' : 'bg-[#161b22]/90 border-[#30363d] text-white'
            }`}>
              <div class="flex items-center space-x-3.5">
                <div class={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                  isLight ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
                }`}>
                  <Coffee class="w-6 h-6" />
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                      Shift Standby / On Pause
                    </span>
                    <span class="text-xs text-slate-400 font-bold">No active task running</span>
                  </div>
                  <div class="text-sm font-extrabold mt-0.5 text-slate-800 dark:text-slate-200">
                    Take a Break or Attend a Meeting anytime:
                  </div>
                </div>
              </div>

              {/* Quick Standalone Break Buttons */}
              <div class="flex items-center space-x-2 flex-wrap gap-y-1.5 justify-end">
                <button
                  type="button"
                  onClick={() => handleStartBreak('Lunch Break')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 bg-amber-500 hover:bg-amber-600 text-slate-950 border border-amber-600/30 cursor-pointer"
                  title="Start Lunch Break timer"
                >
                  <span>🍱 Start Lunch Break</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Tea Break')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 bg-amber-600 hover:bg-amber-700 text-white border border-amber-700/30 cursor-pointer"
                  title="Start Tea Break timer"
                >
                  <span>☕ Start Tea Break</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Boss Meeting')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 bg-purple-600 hover:bg-purple-700 text-white border border-purple-700/30 cursor-pointer"
                  title="Start Boss Meeting session"
                >
                  <span>👥 Start Boss Meeting</span>
                </button>
              </div>
            </div>
          );
        }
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
                  {(() => {
                    const activeLog = (runningTask.time_logs || []).find(l => !l.end_time);
                    const currentWorkType = activeLog?.activity_type || runningTask.time_logs?.[runningTask.time_logs.length - 1]?.activity_type;
                    if (currentWorkType) {
                      return (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 flex items-center space-x-1">
                          <Layers className="w-3 h-3 text-blue-500" />
                          <span>{currentWorkType}</span>
                        </span>
                      );
                    }
                    return null;
                  })()}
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
              <div class="flex flex-col space-y-2">
                <div class="flex items-center space-x-2">
                  <button
                    onClick={() => handleTimerAction(runningTask.id, 'pause')}
                    class="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md active:scale-95 cursor-pointer"
                    title="Pause work timer"
                  >
                    <Pause class="w-4 h-4" />
                    <span>Stop Work (Pause)</span>
                  </button>
                  <button
                    onClick={() => handleTimerAction(runningTask.id, 'complete')}
                    class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md active:scale-95 cursor-pointer"
                    title="Mark task completed"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>Complete Work</span>
                  </button>
                </div>
                <div class="flex items-center space-x-1.5 flex-wrap gap-y-1">
                  <span class="text-[10px] text-slate-400 font-bold">Quick Break:</span>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Lunch Break')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition cursor-pointer"
                    title="Pause work and start Lunch Break"
                  >
                    🍱 Lunch Break
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Tea Break')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition cursor-pointer"
                    title="Pause work and start Tea Break"
                  >
                    ☕ Tea Break
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Boss Meeting')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/20 transition cursor-pointer"
                    title="Pause work and start Boss Meeting"
                  >
                    👥 Boss Meeting
                  </button>
                </div>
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

          {/* Leaderboard Tab */}
          <button
            onClick={() => setActiveTab('leaderboard')}
            class={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'leaderboard'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40'
                : isLight
                ? 'text-amber-800 hover:text-amber-950 hover:bg-amber-100/60'
                : 'text-amber-400 hover:text-white hover:bg-amber-950/40'
            }`}
          >
            <Trophy class="w-4 h-4 text-amber-500" />
            <span>Team Leaderboard</span>
            <span class={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
              activeTab === 'leaderboard' ? 'bg-black/30 text-white' : isLight ? 'bg-amber-200 text-amber-900' : 'bg-amber-900/60 text-amber-200'
            }`}>
              #{myDeptRank}
            </span>
          </button>

          {/* Assigned by Me Tab (Senior Designers) */}
          {isSenior && (
            <button
              onClick={() => setActiveTab('assigned')}
              class={`px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap ${
                activeTab === 'assigned'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-indigo-400/40'
                  : isLight
                  ? 'text-indigo-800 hover:text-indigo-950 hover:bg-indigo-50/80'
                  : 'text-indigo-400 hover:text-white hover:bg-indigo-950/40'
              }`}
            >
              <UserCheck class="w-4 h-4" />
              <span>Assigned by Me</span>
              <span class={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                activeTab === 'assigned' ? 'bg-black/30 text-white' : isLight ? 'bg-indigo-100 text-indigo-900' : 'bg-indigo-900/60 text-indigo-200'
              }`}>
                {assignedByMeTasks.length}
              </span>
            </button>
          )}
        </div>

        {/* Quick Assign Task button for Senior Designers */}
        {isSenior && onOpenTaskModal && (
          <button
            onClick={() => onOpenTaskModal()}
            class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-heading font-bold shadow-sm flex items-center space-x-1.5 transition active:scale-95 shrink-0"
            title="Senior Designer Task Assignment"
          >
            <Plus class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Assign Task</span>
          </button>
        )}
      </div>

      {/* Main Content Area: Leaderboard or Task Grid */}
      {activeTab === 'leaderboard' ? (
        <DesignerLeaderboard
          currentDesigner={designer}
          designers={designers}
          tasks={tasks}
          theme={theme}
        />
      ) : (
        <div className="space-y-4">
          {/* Dynamic Professional Deadline Notifications Banner */}
          {(() => {
            if (activeTab === 'completed' || activeTab === 'leaderboard') return null;
            
            // Find tasks approaching deadline or overdue among displayed pending tasks
            const urgentTasks = displayedTasks
              .filter(t => t.status !== 'completed')
              .map(t => ({ task: t, info: getTaskDeadlineInfo(t) }))
              .filter(item => item.info && (item.info.isOverdue || (item.info.diffMs > 0 && item.info.diffMs <= 2.5 * 3600 * 1000)))
              .sort((a, b) => a.info.diffMs - b.info.diffMs);

            if (urgentTasks.length === 0) return null;

            const topUrgent = urgentTasks[0];
            const isOverdue = topUrgent.info.isOverdue;

            return (
              <div className={`rounded-2xl p-4 border shadow-sm transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                isOverdue
                  ? (isLight ? 'bg-gradient-to-r from-rose-50 via-rose-50/80 to-white border-rose-300 ring-2 ring-rose-200' : 'bg-gradient-to-r from-rose-950/50 via-slate-900 to-slate-900 border-rose-800 ring-1 ring-rose-700/50')
                  : (isLight ? 'bg-gradient-to-r from-amber-50 via-amber-50/80 to-white border-amber-300 ring-2 ring-amber-200' : 'bg-gradient-to-r from-amber-950/50 via-slate-900 to-slate-900 border-amber-800 ring-1 ring-amber-700/50')
              }`}>
                <div className="flex items-start sm:items-center space-x-3 min-w-0">
                  <div className={`p-2.5 rounded-xl shrink-0 ${
                    isOverdue 
                      ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/20' 
                      : 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  }`}>
                    {isOverdue ? <AlertTriangle className="w-5 h-5" /> : <Clock className="w-5 h-5 animate-pulse" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap gap-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                        isOverdue ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950'
                      }`}>
                        {isOverdue ? 'Overdue Action Required' : 'Approaching Deadline Alert'}
                      </span>
                      {urgentTasks.length > 1 && (
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          +{urgentTasks.length - 1} more deadline{urgentTasks.length > 2 ? 's' : ''} today
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-heading font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                      <span>{topUrgent.task.title}</span>
                      <span className="font-normal text-slate-600 dark:text-slate-300 ml-2">
                        &bull; Due {topUrgent.info.formattedDeadline}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
                  <span className={`px-3 py-1.5 rounded-xl text-xs font-mono font-black border tracking-tight ${
                    isOverdue 
                      ? 'bg-rose-500 text-white border-rose-600 shadow-sm' 
                      : 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                  }`}>
                    {topUrgent.info.countdownText}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDetailsTask(topUrgent.task)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer active:scale-95 ${
                      isLight 
                        ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300' 
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    }`}
                  >
                    View Task
                  </button>
                </div>
              </div>
            );
          })()}

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayedTasks.length === 0 ? (
          <div class={`col-span-full border rounded-2xl p-16 text-center ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}>
            <div class={`h-12 w-12 rounded-xl flex items-center justify-center mx-auto mb-3 ${
              activeTab === 'assigned'
                ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400'
                : 'bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400'
            }`}>
              {activeTab === 'assigned' ? <Send class="w-6 h-6" /> : <CheckSquare class="w-6 h-6" />}
            </div>
            <h3 class={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              {activeTab === 'assigned' ? 'No Tasks Delegated Yet' : 'No tasks in this view'}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto font-medium">
              {activeTab === 'assigned'
                ? "You haven't assigned any tasks to other team members yet. Click below to delegate a task across Interior, Exterior, or Signage teams."
                : activeTab === 'today'
                ? "You have no tasks assigned for today yet. Your front office manager or senior designers will add tasks if needed."
                : "No upcoming or completed tasks found."}
            </p>
            {activeTab === 'assigned' && onOpenTaskModal && (
              <button
                onClick={() => onOpenTaskModal()}
                class="mt-4 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition flex items-center space-x-1.5 mx-auto active:scale-95"
              >
                <Plus class="w-4 h-4" />
                <span>Assign Task to Colleague</span>
              </button>
            )}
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
                  
                  {/* Priority & Status Badges */}
                  <div class="flex items-center justify-between gap-2">
                    <div class="shrink-0">
                      {getPriorityBadge(task.priority)}
                    </div>

                    <div class="flex items-center space-x-1.5 flex-wrap gap-1">
                      {task.is_midday === 1 && (
                        <span class="px-2.5 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-amber-950 uppercase tracking-wider shrink-0">
                          Mid-Day Push
                        </span>
                      )}

                      {isRunning && (
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white animate-pulse flex items-center space-x-1 shrink-0">
                          <span>● Live Working</span>
                        </span>
                      )}

                      {isPaused && (
                        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                          Work Paused
                        </span>
                      )}

                      {(isSenior || Number(task.assigned_by_id) === Number(designer.id)) && onOpenTaskModal && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTaskModal(null, task);
                          }}
                          class={`p-1 rounded-lg border transition ${
                            isLight
                              ? 'bg-slate-100 hover:bg-blue-50 hover:border-blue-300 text-slate-500 hover:text-blue-600 border-slate-200'
                              : 'bg-slate-800 hover:bg-blue-950/40 hover:border-blue-500 text-slate-400 hover:text-blue-400 border-slate-700'
                          }`}
                          title="Edit Task Details"
                        >
                          <Edit3 class="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Professional Deadline Notification Banner on Card */}
                  {(() => {
                    const dlInfo = getTaskDeadlineInfo(task);
                    if (!dlInfo) return null;
                    const { formattedDeadline, countdownText, urgency, isOverdue } = dlInfo;
                    
                    const urgencyStyles = {
                      overdue: isLight 
                        ? 'bg-rose-50/90 border-rose-300 text-rose-900 ring-1 ring-rose-200' 
                        : 'bg-rose-950/40 border-rose-800/80 text-rose-200 ring-1 ring-rose-800/50',
                      critical: isLight 
                        ? 'bg-orange-50 border-orange-300 text-orange-950 ring-1 ring-orange-200' 
                        : 'bg-orange-950/40 border-orange-800 text-orange-200 ring-1 ring-orange-800/50',
                      warning: isLight 
                        ? 'bg-amber-50 border-amber-300 text-amber-950 ring-1 ring-amber-200' 
                        : 'bg-amber-950/40 border-amber-800 text-amber-200 ring-1 ring-amber-800/50',
                      notice: isLight 
                        ? 'bg-blue-50/80 border-blue-200 text-blue-900' 
                        : 'bg-blue-950/30 border-blue-800/60 text-blue-200',
                      normal: isLight 
                        ? 'bg-slate-50 border-slate-200 text-slate-700' 
                        : 'bg-[#21262d] border-[#30363d] text-slate-300',
                      completed: isLight
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200',
                    };

                    const badgeStyles = {
                      overdue: 'bg-rose-600 text-white font-black shadow-xs animate-pulse',
                      critical: 'bg-rose-500 text-white font-black shadow-xs animate-pulse',
                      warning: 'bg-amber-500 text-slate-950 font-black shadow-xs',
                      notice: 'bg-blue-600 text-white font-bold shadow-xs',
                      normal: isLight ? 'bg-slate-200 text-slate-800 font-bold' : 'bg-slate-700 text-white font-bold',
                      completed: 'bg-emerald-600 text-white font-bold',
                    };

                    return (
                      <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all ${
                        urgencyStyles[urgency] || urgencyStyles.normal
                      }`}>
                        <div className="flex items-center space-x-2 min-w-0">
                          <Clock className={`w-3.5 h-3.5 shrink-0 ${
                            isOverdue ? 'text-rose-600 dark:text-rose-400' : urgency === 'critical' ? 'text-rose-500 animate-pulse' : urgency === 'warning' ? 'text-amber-500' : 'text-blue-500'
                          }`} />
                          <div className="truncate">
                            <span className="text-[11px] font-medium opacity-75 mr-1">Deadline:</span>
                            <strong className="font-heading font-extrabold text-xs">{formattedDeadline}</strong>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono tracking-tight shrink-0 flex items-center space-x-1 ${
                          badgeStyles[urgency] || badgeStyles.normal
                        }`}>
                          {isOverdue && <AlertTriangle className="w-3 h-3 mr-0.5 inline shrink-0" />}
                          <span>{countdownText}</span>
                        </span>
                      </div>
                    );
                  })()}

                  {/* Senior Designer Delegation attribution / Assignee information */}
                  {activeTab === 'assigned' ? (
                    <div class="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 text-xs font-bold w-fit">
                      <UserCheck class="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                      <span>Assigned To: <span class="font-extrabold underline">{safeDesigners.find(d => Number(d.id) === Number(task.user_id))?.name || task.assigned_to_name || 'Team Colleague'}</span></span>
                    </div>
                  ) : (
                    task.assigned_by_name && (
                      <div class="flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 w-fit">
                        <span class="opacity-70">Assigned by:</span>
                        <strong class="font-semibold text-slate-800 dark:text-slate-100">{task.assigned_by_name}</strong>
                        {task.assigned_by_role && (
                          <span class="text-[10px] opacity-75">({task.assigned_by_role})</span>
                        )}
                      </div>
                    )
                  )}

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
                </div>

                {/* Live Work Time Tracker & Timestamp Section */}
                {(() => {
                  const logs = task.time_logs || [];
                  let startDisplay = formatClockTime(task.first_started_at);
                  let endDisplay = 'N/A';
                  if (logs.length > 0) {
                    startDisplay = formatClockTime(logs[0].start_time);
                    const lastSession = logs[logs.length - 1];
                    if (!lastSession.end_time && isRunning) {
                      endDisplay = 'Live Working';
                    } else if (lastSession.end_time) {
                      endDisplay = `Paused at ${formatClockTime(lastSession.end_time)}`;
                    } else {
                      endDisplay = 'Paused';
                    }
                  } else {
                    if (task.completed_at) {
                      endDisplay = formatClockTime(task.completed_at);
                    } else if (isRunning) {
                      endDisplay = 'Live Working';
                    } else if (isPaused) {
                      endDisplay = 'Paused';
                    }
                  }

                  return (
                    <div 
                      onClick={(e) => e.stopPropagation()}
                      class={`p-3.5 rounded-xl border space-y-2 text-xs font-mono font-semibold cursor-default select-text ${
                        isRunning 
                          ? (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-emerald-950/60 border-emerald-700 text-emerald-200')
                          : (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800 text-slate-200')
                      }`}
                    >
                      <div class="flex items-center justify-between text-[11px] font-sans font-bold opacity-80 border-b pb-1.5 border-slate-200 dark:border-slate-800">
                        <span class="flex items-center space-x-1">
                          <Clock class="w-3.5 h-3.5 text-blue-500" />
                          <span>Start: {startDisplay}</span>
                        </span>
                        <span class="flex items-center space-x-1">
                          <CheckCircle2 class="w-3.5 h-3.5 text-emerald-500" />
                          <span>{isCompleted ? 'Delivered:' : 'End / Pause:'} {endDisplay}</span>
                        </span>
                      </div>

                      <div class="flex items-center justify-between pt-0.5">
                        <span class="text-[11px] font-sans uppercase font-bold text-slate-400">Total Work Duration:</span>
                        <span class="text-sm font-extrabold text-blue-600 dark:text-blue-400">
                          {formatSeconds(activeSec)}
                        </span>
                      </div>

                      {logs.length > 0 && (
                        <div class="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 space-y-2">
                          <div class="flex items-center justify-between text-[10px] font-sans text-slate-500">
                            <span>Logged Sessions: <strong class="font-mono text-purple-600 dark:text-purple-400">{logs.length} {logs.length === 1 ? 'interval' : 'intervals'}</strong></span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setExpandedTaskSessions(prev => ({ ...prev, [task.id]: !prev[task.id] }));
                              }}
                              class="text-[10px] text-blue-500 font-bold hover:underline cursor-pointer flex items-center space-x-1"
                            >
                              <span>{expandedTaskSessions[task.id] ? 'Hide Intervals ▲' : 'View All Pauses & Intervals ▼'}</span>
                            </button>
                          </div>

                            {expandedTaskSessions[task.id] && (
                              <div class="rounded-lg border overflow-hidden mt-1 text-[11px] font-sans">
                                <table class="w-full text-left border-collapse">
                                  <thead>
                                    <tr class={`text-[9px] uppercase font-bold border-b ${
                                      isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800'
                                    }`}>
                                      <th class="py-1 px-2">#</th>
                                      <th class="py-1 px-2">Activity</th>
                                      <th class="py-1 px-2 font-mono">Start (IST)</th>
                                      <th class="py-1 px-2 font-mono">Pause / End (IST)</th>
                                      <th class="py-1 px-2 font-mono text-right">Duration</th>
                                    </tr>
                                  </thead>
                                  <tbody class={`divide-y ${isLight ? 'divide-slate-200 text-slate-700' : 'divide-slate-800 text-slate-300'}`}>
                                    {logs.map((s, sIdx) => {
                                      const isLive = !s.end_time && isRunning;
                                      const dur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                                      return (
                                        <tr key={s.id || sIdx} class="hover:bg-blue-500/5">
                                          <td class="py-1 px-2 font-mono text-slate-400 text-[10px]">{sIdx + 1}</td>
                                          <td class="py-1 px-2 font-semibold">
                                            {editingLogId === s.id ? (
                                              <select
                                                value={s.activity_type || '3D Design'}
                                                onChange={(e) => {
                                                  if (e.target.value === '__add_new__') {
                                                    setNewTypeTargetTaskId(task.id);
                                                    setAddTypeError('');
                                                    setNewTypeName('');
                                                    setIsAddTypeModalOpen(true);
                                                    return;
                                                  }
                                                  handleUpdateLogActivity(s.id, e.target.value);
                                                }}
                                                onBlur={() => setEditingLogId(null)}
                                                autoFocus
                                                class={`px-1 py-0.5 rounded text-[9px] font-bold border focus:outline-none cursor-pointer ${
                                                  isLight ? 'bg-white border-blue-400 text-slate-800' : 'bg-[#161b22] border-blue-500 text-white'
                                                }`}
                                              >
                                                {workTypes.map(wt => (
                                                  <option key={wt} value={wt}>{wt}</option>
                                                ))}
                                                <option value="__add_new__" className="text-blue-600 font-bold">➕ Add New Type...</option>
                                                {s.activity_type === 'Lunch Break' && <option value="Lunch Break">🍱 Lunch Break</option>}
                                                {s.activity_type === 'Tea Break' && <option value="Tea Break">☕ Tea Break</option>}
                                                {s.activity_type === 'Boss Meeting' && <option value="Boss Meeting">👥 Boss Meeting</option>}
                                              </select>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setEditingLogId(s.id);
                                                }}
                                                class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 inline-flex items-center space-x-1 cursor-pointer transition"
                                                title="Click to change activity / break type"
                                              >
                                                <span>{s.activity_type || 'Design Work'}</span>
                                                <Edit3 class="w-2.5 h-2.5 opacity-60 inline ml-0.5" />
                                              </button>
                                            )}
                                          </td>
                                          <td class="py-1 px-2 font-mono text-blue-600 dark:text-blue-400 text-[10px] font-bold whitespace-nowrap">
                                            {formatClockTime(s.start_time)}
                                          </td>
                                          <td class="py-1 px-2 font-mono text-[10px] whitespace-nowrap">
                                            {isLive ? (
                                              <span class="text-emerald-500 font-bold animate-pulse">Live</span>
                                            ) : s.end_time ? (
                                              formatClockTime(s.end_time)
                                            ) : (
                                              <span class="text-amber-500 font-bold">Paused</span>
                                            )}
                                          </td>
                                          <td class="py-1 px-2 font-mono text-right text-amber-600 dark:text-amber-400 font-bold text-[10px] whitespace-nowrap">
                                            {formatDurationBrief(dur)}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Non-Completion Reason Box */}
                  {isIncomplete && task.reason && (
                    <div 
                      onClick={(e) => e.stopPropagation()}
                      class={`border rounded-xl p-3 text-xs space-y-1 ${
                        isLight 
                          ? 'bg-rose-50 border-rose-200 text-rose-900' 
                          : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
                      }`}
                    >
                      <div class="font-bold flex items-center space-x-1 text-rose-700 dark:text-rose-400">
                        <AlertTriangle class="w-4 h-4" />
                        <span>Reported Issue / Reason:</span>
                      </div>
                      <p class={`italic text-xs font-medium ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                        "{task.reason}"
                      </p>
                    </div>
                  )}

                {/* Live Timer Controls & Action Buttons */}
                <div class="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  
                  {activeTab === 'assigned' ? (
                    <div class="space-y-2">
                      <div class={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                        isRunning
                          ? (isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-emerald-950/40 border-emerald-800 text-emerald-200')
                          : isPaused
                          ? (isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-950/40 border-amber-800 text-amber-200')
                          : isCompleted
                          ? (isLight ? 'bg-blue-50 border-blue-200 text-blue-800' : 'bg-blue-950/40 border-blue-800 text-blue-200')
                          : (isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300')
                      }`}>
                        <div class="flex items-center space-x-2">
                          <span class={`h-2.5 w-2.5 rounded-full ${
                            isRunning ? 'bg-emerald-500 animate-pulse' : isPaused ? 'bg-amber-500' : isCompleted ? 'bg-blue-500' : 'bg-slate-400'
                          }`} />
                          <span class="font-bold">
                            {isRunning ? 'Colleague Live on Clock' : isPaused ? 'Colleague Paused Work' : isCompleted ? 'Task Delivered' : 'Pending Start'}
                          </span>
                        </div>
                        <span class="font-mono font-bold">{formatSeconds(activeSec)}</span>
                      </div>

                      <div class="flex items-center gap-2">
                        {onOpenTaskModal && (isSenior || Number(task.assigned_by_id) === Number(designer.id)) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTaskModal(null, task);
                            }}
                            class="flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white shadow-sm active:scale-95 cursor-pointer"
                            title="Edit task specifications, priority, deadline, or assigned colleague"
                          >
                            <Edit3 class="w-3.5 h-3.5" />
                            <span>Edit Task</span>
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedDetailsTask(task)}
                          class={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 border active:scale-95 ${
                            isLight
                              ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                          }`}
                        >
                          <Eye class="w-3.5 h-3.5" />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  ) : !isCompleted ? (
                    <div className="space-y-2.5">
                      {/* Type of Work Selector Dropdown */}
                      <div className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/90 border-slate-800'
                      }`}>
                        <label className="text-[11px] font-extrabold flex items-center space-x-1.5 shrink-0 text-slate-700 dark:text-slate-300">
                          <Layers className="w-3.5 h-3.5 text-blue-500" />
                          <span>Type of Work:</span>
                        </label>
                        <div className="flex items-center gap-1.5 flex-1 w-full min-w-0">
                          <select
                            value={
                              selectedWorkTypes[task.id] ||
                              (task.time_logs && task.time_logs.length > 0
                                ? task.time_logs[task.time_logs.length - 1]?.activity_type
                                : null) ||
                              '3D Design'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__add_new__') {
                                setNewTypeTargetTaskId(task.id);
                                setAddTypeError('');
                                setNewTypeName('');
                                setIsAddTypeModalOpen(true);
                                return;
                              }
                              if (val === '__manage_types__') {
                                setTypeSearchQuery('');
                                setEditingTypeItem(null);
                                setIsManageTypesModalOpen(true);
                                return;
                              }
                              setSelectedWorkTypes((prev) => ({ ...prev, [task.id]: val }));
                              if (isRunning) {
                                const openLog = (task.time_logs || []).find((l) => !l.end_time);
                                if (openLog?.id) {
                                  handleUpdateLogActivity(openLog.id, val);
                                }
                              }
                            }}
                            className={`flex-1 min-w-0 py-1.5 px-2.5 rounded-lg text-xs font-bold border focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer transition ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-800 hover:border-blue-500'
                                : 'bg-[#161b22] border-slate-700 text-white hover:border-blue-400'
                            }`}
                            title="Select the Type of Work before starting or resuming work"
                          >
                            {workTypes.map((wt) => (
                              <option key={wt} value={wt}>
                                {wt}
                              </option>
                            ))}
                            <option value="__add_new__" className="text-blue-600 font-bold">
                              ➕ Add New Type of Work...
                            </option>
                            <option value="__manage_types__" className="text-amber-600 font-bold">
                              ✏️ Edit & Manage List...
                            </option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setNewTypeTargetTaskId(task.id);
                              setAddTypeError('');
                              setNewTypeName('');
                              setIsAddTypeModalOpen(true);
                            }}
                            className={`px-2 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 shrink-0 active:scale-95 cursor-pointer border ${
                              isLight
                                ? 'bg-blue-50 hover:bg-blue-100 text-blue-600 border-blue-200'
                                : 'bg-blue-950/40 hover:bg-blue-900/60 text-blue-400 border-blue-800'
                            }`}
                            title="Add a new custom type of work to the list"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span className="text-[11px] hidden sm:inline">Add</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTypeSearchQuery('');
                              setEditingTypeItem(null);
                              setIsManageTypesModalOpen(true);
                            }}
                            className={`px-2 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 shrink-0 active:scale-95 cursor-pointer border ${
                              isLight
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                : 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-400 border-amber-800'
                            }`}
                            title="Edit, rename, or delete types in this list"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span className="text-[11px]">Edit List</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {isRunning ? (
                          <button
                            onClick={() => handleTimerAction(task.id, 'pause')}
                            className="flex-1 py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer"
                            title="Temporarily stop timer to switch tasks"
                          >
                            <Pause className="w-4 h-4" />
                            <span>Stop Work (Pause)</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              const chosen =
                                selectedWorkTypes[task.id] ||
                                (task.time_logs && task.time_logs.length > 0
                                  ? task.time_logs[task.time_logs.length - 1]?.activity_type
                                  : null) ||
                                '3D Design';
                              handleTimerAction(task.id, 'start', { activity_type: chosen });
                            }}
                            className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer"
                            title="Start or resume working on this task"
                          >
                            <Play className="w-4 h-4" />
                            <span>{isPaused ? 'Resume Work' : 'Start Work'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleTimerAction(task.id, 'complete')}
                          className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer"
                          title="Finish work and mark task fully complete"
                        >
                          <CheckCircle2 className="w-4 h-4" />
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
          }))}
        </div>
      </div>
      )}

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
              <span class="font-bold">Management Authorization Policy:</span> Transferring a task creates a pending request. Under company policy, Front Office Managers or Management staff must review and permit the work transfer before it is officially reassigned.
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
                <optgroup label="🎨 Signage Designers">
                  {designers
                    .filter((d) => d.id !== designer.id && getDesignerDepartment(d) === 'signage')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="📐 Interior & Exterior Designers">
                  {designers
                    .filter((d) => d.id !== designer.id && getDesignerDepartment(d) === 'interior')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                </optgroup>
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
                <span>{isSubmittingTransfer ? 'Submitting Request...' : 'Submit Transfer for Management Approval'}</span>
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
          currentUser={designer}
          onClose={() => {
            setSelectedDetailsTask(null);
            setSelectedDetailsTransfer(null);
          }}
          onEditTask={
            onOpenTaskModal && (isSenior || (selectedDetailsTask && Number(selectedDetailsTask.assigned_by_id) === Number(designer.id)))
              ? (task) => {
                  setSelectedDetailsTask(null);
                  onOpenTaskModal(null, task);
                }
              : null
          }
          onUpdateTaskStatus={onUpdateTaskStatus}
          theme={theme}
        />
      )}

      {/* Modal: Add New Type of Work */}
      {isAddTypeModalOpen && (
        <AnimatedModal
          isOpen={isAddTypeModalOpen}
          onClose={() => {
            if (!isSavingType) {
              setIsAddTypeModalOpen(false);
              setNewTypeTargetTaskId(null);
            }
          }}
          theme={theme}
        >
          <div className="flex items-center space-x-3 mb-4 pr-10">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Add New Type of Work
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Add custom work category to designer schedule</p>
            </div>
          </div>

          <form onSubmit={handleAddWorkType} className="space-y-4">
            {addTypeError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{addTypeError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Work Type Name</span>
                <span className="text-[10px] text-slate-400 font-normal">Sorted alphabetically across all tasks</span>
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. 3D Animation, Site Survey, CNC Cutting..."
                value={newTypeName}
                onChange={(e) => {
                  setNewTypeName(e.target.value);
                  if (addTypeError) setAddTypeError('');
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
                    : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                }`}
              />
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              💡 This new type will be permanently stored and instantly accessible to all designers and managers across the system.
            </p>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsAddTypeModalOpen(false);
                  setNewTypeTargetTaskId(null);
                }}
                disabled={isSavingType}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingType || !newTypeName.trim()}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>{isSavingType ? 'Saving...' : 'Add Type of Work'}</span>
              </button>
            </div>
          </form>
        </AnimatedModal>
      )}
      {/* Modal: Edit & Manage Type of Works List */}
      {isManageTypesModalOpen && (
        <AnimatedModal
          isOpen={isManageTypesModalOpen}
          onClose={() => {
            setIsManageTypesModalOpen(false);
            setEditingTypeItem(null);
          }}
          theme={theme}
        >
          <div className="flex items-center justify-between mb-4 pr-10">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Edit Type of Works List
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workTypes.length} types registered &bull; Strictly sorted alphabetically
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            {/* Quick Add Bar */}
            <form onSubmit={handleQuickAddType} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Add new work type name..."
                value={quickAddName}
                onChange={(e) => setQuickAddName(e.target.value)}
                className={`flex-1 px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
                    : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                }`}
              />
              <button
                type="submit"
                disabled={quickAddSaving || !quickAddName.trim()}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1 shrink-0 active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{quickAddSaving ? 'Adding...' : 'Add'}</span>
              </button>
            </form>
            {quickAddError && (
              <p className="text-xs text-rose-500 font-semibold">{quickAddError}</p>
            )}

            {/* Quick Filter / Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search types of work..."
                value={typeSearchQuery}
                onChange={(e) => setTypeSearchQuery(e.target.value)}
                className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'
                    : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500'
                }`}
              />
              {typeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTypeSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* List of Types */}
            <div className={`rounded-xl border divide-y max-h-80 overflow-y-auto ${
              isLight
                ? 'bg-slate-50/50 border-slate-200 divide-slate-200'
                : 'bg-slate-900/50 border-slate-800 divide-slate-800'
            }`}>
              {filteredWorkTypes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No work types matching "{typeSearchQuery}"
                </div>
              ) : (
                filteredWorkTypes.map((wt, idx) => {
                  const isEditingThis = editingTypeItem?.originalName === wt;
                  return (
                    <div
                      key={wt}
                      className={`p-2.5 flex items-center justify-between gap-2 transition ${
                        isEditingThis
                          ? (isLight ? 'bg-blue-50/80' : 'bg-blue-950/40')
                          : (isLight ? 'hover:bg-slate-100/60' : 'hover:bg-slate-800/40')
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 flex-1 min-w-0">
                        <span className="text-[10px] font-mono text-slate-400 w-5 shrink-0 text-right">
                          {idx + 1}.
                        </span>
                        {isEditingThis ? (
                          <div className="flex-1 space-y-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingTypeItem.currentName}
                              onChange={(e) => setEditingTypeItem(prev => ({ ...prev, currentName: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveRenameType(wt, editingTypeItem.currentName);
                                } else if (e.key === 'Escape') {
                                  setEditingTypeItem(null);
                                }
                              }}
                              className={`w-full px-2.5 py-1 rounded-lg text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                isLight ? 'bg-white border-blue-400 text-slate-900' : 'bg-[#161b22] border-blue-500 text-white'
                              }`}
                            />
                            {editingTypeError && (
                              <p className="text-[10px] text-rose-500 font-bold">{editingTypeError}</p>
                            )}
                          </div>
                        ) : (
                          <span className={`text-xs font-bold truncate ${
                            isLight ? 'text-slate-800' : 'text-slate-200'
                          }`}>
                            {wt}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-1 shrink-0">
                        {isEditingThis ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSaveRenameType(wt, editingTypeItem.currentName)}
                              disabled={editingTypeSaving || !editingTypeItem.currentName.trim()}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition active:scale-95 cursor-pointer disabled:opacity-50"
                              title="Save Changes (Enter)"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTypeItem(null)}
                              className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition active:scale-95 cursor-pointer"
                              title="Cancel (Esc)"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTypeError('');
                                setEditingTypeItem({ originalName: wt, currentName: wt });
                              }}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition active:scale-95 cursor-pointer ${
                                isLight
                                  ? 'bg-white hover:bg-blue-50 text-blue-600 border-slate-200 hover:border-blue-300'
                                  : 'bg-slate-800 hover:bg-blue-900/40 text-blue-400 border-slate-700'
                              }`}
                              title="Rename this work type"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWorkType(wt)}
                              disabled={deletingTypeName === wt}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition active:scale-95 cursor-pointer ${
                                isLight
                                  ? 'bg-white hover:bg-rose-50 text-rose-600 border-slate-200 hover:border-rose-300'
                                  : 'bg-slate-800 hover:bg-rose-900/40 text-rose-400 border-slate-700'
                              }`}
                              title="Remove from list"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <span>💡 Edits automatically sync to all designers and task history.</span>
              <button
                type="button"
                onClick={() => {
                  setIsManageTypesModalOpen(false);
                  setEditingTypeItem(null);
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        </AnimatedModal>
      )}


    </div>
  );
}

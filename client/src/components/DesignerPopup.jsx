import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  CheckCircle2, Clock, AlertTriangle, AlertCircle, Calendar, 
  CheckSquare, Bell, Flame, Trophy, Play, Pause, Square, Coffee, Users, Send, Share2, Eye, FileText, Edit3, Medal, Crown, Award, Palette, Ruler,
  Plus, UserCheck, User, Layers, Trash2, Search, Check, X, Settings, ShieldCheck,
  Filter, LayoutGrid, Columns, Kanban, Activity, Maximize2, ExternalLink, RotateCcw, GripVertical, Briefcase, Utensils, Wrench, MapPin,
  ArrowRightLeft, ClipboardList, CalendarDays, ArrowRight
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import WorkReportModal from './WorkReportModal';
import ProjectReports from './ProjectReports';
import SupervisorForwardModal from './SupervisorForwardModal';
import CompanyScheduleCalendar from './CompanyScheduleCalendar';
import { io } from 'socket.io-client';
import TaskDetailsModal from './TaskDetailsModal';
import DesignerLeaderboard from './DesignerLeaderboard';
import ShinyText from './ios/ShinyText';
import {
  formatIndianTime,
  formatIndianReportDate,
  formatDurationBrief,
  formatDurationExact,
  getTaskDetailedSessions,
  getEffectiveDeadline,
  getTaskDeadlineInfo,
  getPersonDeduplicatedActiveSeconds,
  getUserAssociatedTasks,
  getTaskActiveSecondsForUser,
  getEffectiveRunningDelta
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
  'Work Discussion',
  'Workshop'
];

// Shift Activities and Break types that operate at designer shift level
export const SHIFT_ACTIVITIES = ['Lunch Break', 'Client Meeting', 'Boss Meeting', 'Workshop', 'Site Visit'];

// Senior Designers authorized to assign and delegate tasks to other designers
export const isSeniorDesigner = (user) => {
  if (!user) return false;
  const name = (user.name || '').toLowerCase();
  const spec = (user.specialization || '').toLowerCase();
  if (name.includes('george') || name.includes('shahana') || name.includes('akhil')) return true;
  if (spec.includes('senior') || spec.includes('lead') || spec.includes('head')) return true;
  return false;
};

// Authorized roles allowed to delete tasks:
// All non-designer roles (Director, Developer, Managers, Management Staff) PLUS Senior Designers (Seniors want it)
// Strictly excluded for regular/junior designers
export const canDeleteTask = (user) => {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  if (['director', 'developer', 'manager', 'management', 'admin', 'accounts', 'accountant'].includes(role)) {
    return true;
  }
  if (role === 'designer' && isSeniorDesigner(user)) {
    return true;
  }
  return false;
};

// Authorized roles allowed to reopen completed tasks as continuation for client edits
export const canReopenCompletedTask = (user, task = null) => {
  if (!user) return false;
  // All designers, senior designers, and management staff are fully authorized to reopen tasks for continuation
  return true;
};

// Authorized roles allowed to Drag and Drop tasks between pipeline stages:
// Seniors as well as management staffs (strictly except Shyam Murali)
export const canUserDragAndDrop = (user) => {
  if (!user) return false;
  const name = (user.name || '').toLowerCase().trim();

  // Strictly EXCEPT Shyam Murali
  if (name === 'shyam murali' || name.includes('shyam murali') || name.includes('shyam')) return false;

  const role = (user.role || '').toLowerCase();

  // 1. Developer / Admin (M S Arjun)
  if (role === 'developer' || role === 'admin' || name.includes('arjun')) return true;

  // 2. Managing Director
  if (role === 'director' || name.includes('director')) return true;

  // 3. Management staffs (Front Office Managers, Project Managers, General Manager, Managers)
  if (role === 'manager' || role === 'management' || name.includes('manager')) return true;

  // 4. Senior Designers (George Thomas, Shahana, Akhil, etc.)
  if (isSeniorDesigner(user)) return true;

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
  const num = Number(sec);
  if (!Number.isFinite(num) || isNaN(num) || num <= 0) return '00m 00s';
  const hrs = Math.floor(num / 3600);
  const mins = Math.floor((num % 3600) / 60);
  const secs = num % 60;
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
  if (!info) {
    if (task && task.status !== 'completed') {
      return (
        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold inline-flex items-center space-x-1.5 whitespace-nowrap shrink-0 transition-all bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700" title="No deadline set (stays active until completed)">
          <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
          <span>No Deadline</span>
        </span>
      );
    }
    return null;
  }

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
        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
    }`} title={`Deadline: ${formattedDeadline}`}>
      <Clock className={`w-3.5 h-3.5 shrink-0 ${isUrgent ? 'text-current animate-pulse' : 'text-amber-500'}`} />
      <span>{formattedDeadline} &bull; {countdownText}</span>
    </span>
  );
};

// Calculate current active seconds (including running delta capped at 8:00 PM IST)
export const getTaskActiveSeconds = (task) => {
  if (!task) return 0;
  let total = Number(task.total_active_seconds) || 0;
  if (task.timer_status === 'running' && task.updated_at) {
    const delta = getEffectiveRunningDelta(task.updated_at);
    if (delta > 0) total += delta;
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
  designer, currentUser, designers = [], allEmployees = [], tasks = [], taskTransfers = [], onUpdateTaskStatus, onReopenTask, onDeleteTask, onRequestTransfer, onRespondTransfer, onOpenReportModal, onOpenTaskModal, newMiddayTaskAlert, theme, onUndo, onRedo, canUndo, canRedo, onOpenHistory, historyCount = 0 
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'today'; // 'today', 'upcoming', 'completed', 'leaderboard', 'transfers'

  const activeUser = currentUser || designer;
  const canReportForAllDesigners = activeUser?.name?.trim().toLowerCase() === 'shahana jabbar';
  const canReopen = useMemo(() => canReopenCompletedTask(activeUser), [activeUser]);
  const canDelete = useMemo(() => canDeleteTask(activeUser), [activeUser]);

  const setActiveTab = (tabName) => {
    setSearchParams({ tab: tabName }, { replace: true });
  };
  const [, setTick] = useState(0);
  const [showProjectReports, setShowProjectReports] = useState(false);

  // Work Reports State (New section in employee profile)
  const [designerWorkReports, setDesignerWorkReports] = useState([]);
  const [isSubmitWorkReportOpen, setIsSubmitWorkReportOpen] = useState(false);
  const [selectedTaskForWorkReport, setSelectedTaskForWorkReport] = useState(null);
  const [workReportModalMode, setWorkReportModalMode] = useState('submit_report'); // 'submit_report' | 'view' | 'allocate'
  const [workReportTabFilter, setWorkReportTabFilter] = useState('personal'); // 'all' | 'team' | 'personal'
  const [workReportDesignerFilter, setWorkReportDesignerFilter] = useState('all'); // 'all' or userId
  const [forwardReportItem, setForwardReportItem] = useState(null); // For George Thomas forwarding to Pratheesh K S

  const fetchDesignerWorkReports = async () => {
    if (!activeUser?.id) return;
    try {
      const res = await fetch(`/api/work-reports?userId=${activeUser.id}&includeReceived=true`);
      if (res.ok) {
        const data = await res.json();
        setDesignerWorkReports(data);
      }
    } catch (e) {
      console.error('Failed to load designer work reports:', e);
    }
  };

  useEffect(() => {
    fetchDesignerWorkReports();

    const socket = io();
    const handleUpdate = (data) => {
      if (!data || Number(data.user_id) === Number(activeUser?.id) || data.id) {
        fetchDesignerWorkReports();
      }
    };
    socket.on('work_report_allocated', handleUpdate);
    socket.on('work_report_submitted', handleUpdate);
    socket.on('work_report_updated', handleUpdate);
    socket.on('work_report_deleted', handleUpdate);

    return () => {
      socket.off('work_report_allocated', handleUpdate);
      socket.off('work_report_submitted', handleUpdate);
      socket.off('work_report_updated', handleUpdate);
      socket.off('work_report_deleted', handleUpdate);
      socket.disconnect();
    };
  }, [activeUser?.id]);

  // Task Reopen Continuation State (Restricted to Seniors, Managers, Director, Admin)
  const [reopeningTask, setReopeningTask] = useState(null);
  const [reopenReason, setReopenReason] = useState('Client requested edits / continuation');
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);
  const [reopenError, setReopenError] = useState('');

  const handlePromptReopen = (task) => {
    setReopeningTask(task);
    setReopenReason('Client requested edits / continuation');
    setReopenError('');
  };

  const handleExecuteReopen = async (taskToReopen, reason) => {
    const rawTarget = taskToReopen || reopeningTask;
    if (!rawTarget) return;

    // Safely extract the task ID whether passed as number, object, or nested { id: task }
    const actualTaskId = typeof rawTarget === 'object' && rawTarget !== null
      ? (typeof rawTarget.id === 'object' && rawTarget.id !== null
          ? rawTarget.id.id
          : (rawTarget.id !== undefined ? rawTarget.id : rawTarget))
      : rawTarget;

    const targetIdNum = Number(actualTaskId);
    const target = (Array.isArray(tasks) ? tasks.find(t => Number(t.id) === targetIdNum) : null) ||
      (typeof rawTarget === 'object' && rawTarget.id !== undefined ? (typeof rawTarget.id === 'object' ? rawTarget.id : rawTarget) : { id: targetIdNum });

    setIsSubmittingReopen(true);
    setReopenError('');
    try {
      const finalReason = (reason || reopenReason || '').trim() || 'Client requested edits / continuation';
      let reopenedTaskObj = null;

      if (onReopenTask) {
        const res = await onReopenTask(targetIdNum, finalReason);
        reopenedTaskObj = typeof res === 'object' && res !== null ? res : target;
      } else {
        const res = await fetch(`/api/tasks/${targetIdNum}/reopen`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: finalReason,
            user: activeUser,
            user_id: activeUser?.id,
            user_name: activeUser?.name,
            user_role: activeUser?.role,
            user_specialization: activeUser?.specialization
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to reopen task');
        }
        const data = await res.json();
        reopenedTaskObj = data.task || target;
      }

      setReopeningTask(null);
      if (selectedDetailsTask && Number(selectedDetailsTask.id) === targetIdNum) {
        setSelectedDetailsTask(null);
      }
    } catch (err) {
      setReopenError(err.message || 'Error reopening task');
    } finally {
      setIsSubmittingReopen(false);
    }
  };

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

  // Senior Delegation Pipeline & Interior/Exterior Filter State (specifically for George Thomas)
  const [assignedDesignerFilter, setAssignedDesignerFilter] = useState('all');
  const [assignedPipelineStage, setAssignedPipelineStage] = useState('all'); // 'all', 'pending', 'issues', 'completed'
  const [assignedViewMode, setAssignedViewMode] = useState('pipeline'); // 'pipeline' | 'grid'
  const [assignedSearchQuery, setAssignedSearchQuery] = useState('');
  const [stageModalKey, setStageModalKey] = useState(null); // null | 'all' | 'pending' | 'issues' | 'completed'

  // Drag and Drop Pipeline State (Authorized Seniors & Management Staffs, except Shyam Murali)
  const canDragAndDrop = useMemo(() => canUserDragAndDrop(activeUser), [activeUser]);
  const [draggedPipelineTaskId, setDraggedPipelineTaskId] = useState(null);
  const [dragOverPipelineColId, setDragOverPipelineColId] = useState(null);

  const handlePipelineDragStart = (e, task) => {
    if (!canDragAndDrop) return;
    e.dataTransfer.setData('text/plain', String(task.id));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedPipelineTaskId(task.id);
  };

  const handlePipelineDragEnd = () => {
    setDraggedPipelineTaskId(null);
    setDragOverPipelineColId(null);
  };

  const handlePipelineDragOver = (e, colId) => {
    if (!canDragAndDrop) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverPipelineColId !== colId) {
      setDragOverPipelineColId(colId);
    }
  };

  const handlePipelineDragLeave = (e, colId) => {
    if (!canDragAndDrop) return;
    e.preventDefault();
    if (dragOverPipelineColId === colId) {
      setDragOverPipelineColId(null);
    }
  };

  const handlePipelineDrop = async (e, targetColId) => {
    if (!canDragAndDrop) return;
    e.preventDefault();
    setDragOverPipelineColId(null);
    const taskIdStr = e.dataTransfer.getData('text/plain');
    const taskId = taskIdStr ? Number(taskIdStr) : draggedPipelineTaskId;
    setDraggedPipelineTaskId(null);

    if (!taskId) return;
    const task = (tasks || []).find(t => Number(t.id) === Number(taskId));
    if (!task) return;

    const isObstacle = task.status === 'incomplete' || (task.reason && String(task.reason).trim() !== '' && !task.reason.startsWith('Reopened on'));
    const currentStage = task.status === 'completed' 
      ? 'completed' 
      : isObstacle 
      ? 'issues' 
      : 'pending';

    if (currentStage === targetColId) return;

    if (targetColId === 'completed') {
      if (onUpdateTaskStatus) {
        await onUpdateTaskStatus(task.id, 'completed');
      }
    } else if (targetColId === 'pending') {
      if (task.status === 'completed') {
        // Reopen completed task continuation!
        handlePromptReopen(task);
      } else {
        // Move from issues -> pending: clear obstacle note
        if (onUpdateTaskStatus) {
          await onUpdateTaskStatus(task.id, 'pending', '');
        }
      }
    } else if (targetColId === 'issues') {
      if (onOpenReportModal) {
        onOpenReportModal(task);
      } else if (onUpdateTaskStatus) {
        await onUpdateTaskStatus(task.id, 'incomplete', 'Reported obstacle / revision required');
      }
    }
  };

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
  const isGeorgeThomas = useMemo(() => {
    const dId = Number(designer?.id);
    const uId = Number(currentUser?.id);
    if (dId === 13 || uId === 13) return true;
    const dName = (designer?.name || '').toLowerCase();
    const uName = (currentUser?.name || '').toLowerCase();
    return dName.includes('george') || uName.includes('george');
  }, [designer, currentUser]);
  const isShahana = useMemo(() => {
    if (!designer) return false;
    if (Number(designer.id) === 10) return true;
    const name = (designer.name || '').toLowerCase();
    return name.includes('shahana');
  }, [designer]);
  const isAkhil = useMemo(() => {
    if (!designer) return false;
    if (Number(designer.id) === 8) return true;
    const name = (designer.name || '').toLowerCase();
    return name.includes('akhil');
  }, [designer]);
  const isDirectSeniorDelegator = useMemo(() => {
    return isSenior || isGeorgeThomas || isShahana || isAkhil;
  }, [isSenior, isGeorgeThomas, isShahana, isAkhil]);

  const isAkhilOrShahana = useMemo(() => {
    return isAkhil || isShahana;
  }, [isAkhil, isShahana]);

  const isSeniorDesignerWithTeam = useMemo(() => {
    return isAkhil || isShahana || isGeorgeThomas;
  }, [isAkhil, isShahana, isGeorgeThomas]);

  const teamReports = useMemo(() => {
    return designerWorkReports.filter(r => Number(r.user_id) !== Number(activeUser?.id));
  }, [designerWorkReports, activeUser?.id]);

  const personalReports = useMemo(() => {
    return designerWorkReports.filter(r => Number(r.user_id) === Number(activeUser?.id));
  }, [designerWorkReports, activeUser?.id]);

  const teamDesigners = useMemo(() => {
    const map = new Map();
    teamReports.forEach(r => {
      if (r.user_id && !map.has(Number(r.user_id))) {
        map.set(Number(r.user_id), {
          id: r.user_id,
          name: r.employee_name || `Designer #${r.user_id}`,
          specialization: r.employee_specialization || 'Graphic Designer'
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [teamReports]);

  const displayedWorkReports = useMemo(() => {
    let list = designerWorkReports;
    if (isSeniorDesignerWithTeam) {
      if (workReportTabFilter === 'team') {
        list = teamReports;
        if (workReportDesignerFilter !== 'all') {
          list = list.filter(r => String(r.user_id) === String(workReportDesignerFilter));
        }
      } else {
        list = personalReports;
      }
    }
    return list;
  }, [designerWorkReports, isSeniorDesignerWithTeam, workReportTabFilter, workReportDesignerFilter, teamReports, personalReports]);

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeDesigners = Array.isArray(designers) ? designers : [];
  const safeTransfers = Array.isArray(taskTransfers) ? taskTransfers : [];

  const designerTasks = useMemo(() => {
    if (!designer || !designer.id) return [];
    return safeTasks.filter(t => Number(t.user_id) === Number(designer.id));
  }, [safeTasks, designer]);

  const myDeptKey = useMemo(() => getDesignerDepartment(designer), [designer]);
  const myDeptLabel = myDeptKey === 'interior' ? 'Interior & Exterior' : 'Signage';

  // Department designers for senior department oversight
  const departmentDesigners = useMemo(() => {
    return safeDesigners.filter(d => {
      if (myDeptKey === 'interior') {
        const dept = (d.department || '').toLowerCase();
        const spec = (d.specialization || '').toLowerCase();
        return dept.includes('interior') || dept.includes('exterior') || 
               spec.includes('interior') || spec.includes('exterior') || 
               spec.includes('3d') || spec.includes('architect') ||
               getDesignerDepartment(d) === 'interior';
      }
      return getDesignerDepartment(d) === 'signage';
    });
  }, [safeDesigners, myDeptKey]);

  // Delegated colleagues in the same department (excluding this designer)
  const departmentDelegates = useMemo(() => {
    return departmentDesigners
      .filter(d => Number(d.id) !== Number(designer?.id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [departmentDesigners, designer]);

  // Other department colleagues (for cross-department work transfer)
  const otherDepartmentDelegates = useMemo(() => {
    return safeDesigners
      .filter(d => Number(d.id) !== Number(designer?.id) && !departmentDesigners.some(dd => Number(dd.id) === Number(d.id)))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [safeDesigners, departmentDesigners, designer]);

  // Aliases for backward compatibility
  const interiorExteriorDesigners = departmentDesigners;
  const interiorExteriorDelegates = departmentDelegates;

  // Fast map to find accepted delegations/transfers for any task
  const taskTransferMap = useMemo(() => {
    const map = {};
    if (Array.isArray(safeTransfers)) {
      // Sort so most recent transfer takes precedence
      const sorted = [...safeTransfers].sort((a, b) => (b.id || 0) - (a.id || 0));
      for (const tr of sorted) {
        if (!map[tr.task_id]) {
          map[tr.task_id] = tr;
        }
      }
    }
    return map;
  }, [safeTransfers]);

  // Helper to get 2-layer delegation info (e.g. Assigned by Pratheesh K S -> Delegated by George Thomas)
  const getTaskAssignmentInfo = (task) => {
    if (!task) return {};
    let assignerName = task.assigned_by_name || '';
    let assignerRole = task.assigned_by_role || '';
    let delegatorName = task.delegated_by_name || '';
    let delegatorRole = task.delegated_by_role || '';

    // Check transfers if delegated_by_name wasn't directly populated on the task
    const tr = taskTransferMap[task.id];
    if (tr && (!delegatorName || !delegatorName.trim())) {
      const fromUser = safeDesigners.find(d => Number(d.id) === Number(tr.from_user_id));
      if (fromUser) {
        delegatorName = fromUser.name;
        delegatorRole = fromUser.specialization || fromUser.role || 'Senior Designer';
      } else if (tr.from_user_name) {
        delegatorName = tr.from_user_name;
        delegatorRole = 'Senior Designer';
      }
    }

    // Explicit fallback mappings for senior direct delegators
    if (!delegatorName && Number(task.delegated_by_id) === 13) {
      delegatorName = 'George Thomas';
      delegatorRole = 'Senior Interior & Exterior Designer';
    }
    if (!delegatorName && Number(task.delegated_by_id) === 10) {
      delegatorName = 'Shahana Jabbar';
      delegatorRole = 'Senior Signage Designer';
    }
    if (!delegatorName && Number(task.delegated_by_id) === 8) {
      delegatorName = 'Akhil P Kumar';
      delegatorRole = 'Senior Signage Designer';
    }

    return {
      assignerName,
      assignerRole,
      delegatorName,
      delegatorRole,
      hasTwoLayers: Boolean(assignerName && delegatorName && assignerName.toLowerCase() !== delegatorName.toLowerCase())
    };
  };

  // Tasks assigned by this senior designer: ONLY tasks that are assigned or delegated by them
  const assignedByMeTasks = useMemo(() => {
    if (!isSenior || !designer || !designer.id) return [];
    const dId = Number(designer.id);
    const dName = (designer.name || '').trim().toLowerCase();

    return safeTasks.filter(t => {
      if (Number(t.assigned_by_id) === dId || Number(t.delegated_by_id) === dId) return true;
      if (dName) {
        const aName = (t.assigned_by_name || '').trim().toLowerCase();
        const delName = (t.delegated_by_name || '').trim().toLowerCase();
        if (aName && aName === dName) return true;
        if (delName && delName === dName) return true;
      }
      return false;
    });
  }, [safeTasks, designer, isSenior]);

  // Metric counts for the pipeline ribbon
  const assignedPipelineMetrics = useMemo(() => {
    let baseList = assignedByMeTasks;

    if (assignedDesignerFilter === 'colleagues') {
      baseList = baseList.filter(t => Number(t.user_id) !== Number(designer?.id));
    } else if (assignedDesignerFilter === 'self') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(designer?.id));
    } else if (assignedDesignerFilter !== 'all') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(assignedDesignerFilter));
    }

    if (assignedSearchQuery.trim()) {
      const q = assignedSearchQuery.toLowerCase().trim();
      baseList = baseList.filter(t => 
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.assigned_to_name && t.assigned_to_name.toLowerCase().includes(q)) ||
        (safeDesigners.find(d => Number(d.id) === Number(t.user_id))?.name || '').toLowerCase().includes(q)
      );
    }

    const pending = baseList.filter(t => {
      const hasReason = t.reason && String(t.reason).trim() !== '';
      return t.status !== 'completed' && t.status !== 'incomplete' && !hasReason;
    });

    const issues = baseList.filter(t => t.status === 'incomplete' || (t.reason && String(t.reason).trim() !== ''));

    const completed = baseList.filter(t => t.status === 'completed');

    return {
      all: baseList.length,
      pending: pending.length,
      issues: issues.length,
      completed: completed.length
    };
  }, [
    assignedByMeTasks,
    designer,
    assignedDesignerFilter,
    assignedSearchQuery,
    safeDesigners
  ]);

  // Filtered assigned tasks for grid or list display
  const filteredAssignedTasks = useMemo(() => {
    let list = assignedByMeTasks;

    if (assignedDesignerFilter === 'colleagues') {
      list = list.filter(t => Number(t.user_id) !== Number(designer?.id));
    } else if (assignedDesignerFilter === 'self') {
      list = list.filter(t => Number(t.user_id) === Number(designer?.id));
    } else if (assignedDesignerFilter !== 'all') {
      list = list.filter(t => Number(t.user_id) === Number(assignedDesignerFilter));
    }

    if (assignedSearchQuery.trim()) {
      const q = assignedSearchQuery.toLowerCase().trim();
      list = list.filter(t => 
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.assigned_to_name && t.assigned_to_name.toLowerCase().includes(q)) ||
        (safeDesigners.find(d => Number(d.id) === Number(t.user_id))?.name || '').toLowerCase().includes(q)
      );
    }

    if (assignedPipelineStage !== 'all') {
      if (assignedPipelineStage === 'pending') {
        list = list.filter(t => {
          const hasReason = t.reason && String(t.reason).trim() !== '';
          return t.status !== 'completed' && t.status !== 'incomplete' && !hasReason;
        });
      } else if (assignedPipelineStage === 'issues') {
        list = list.filter(t => t.status === 'incomplete' || (t.reason && String(t.reason).trim() !== ''));
      } else if (assignedPipelineStage === 'completed') {
        list = list.filter(t => t.status === 'completed');
      }
    }

    return list;
  }, [
    assignedByMeTasks,
    isDirectSeniorDelegator,
    assignedDesignerFilter,
    departmentDesigners,
    assignedSearchQuery,
    assignedPipelineStage,
    safeDesigners
  ]);

  // Tasks categorized across the Pipeline Board columns (Pending Tasks, Issue Reports, Delivered)
  const pipelineColumns = useMemo(() => {
    let baseList = assignedByMeTasks;

    if (assignedDesignerFilter === 'colleagues') {
      baseList = baseList.filter(t => Number(t.user_id) !== Number(designer?.id));
    } else if (assignedDesignerFilter === 'self') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(designer?.id));
    } else if (assignedDesignerFilter !== 'all') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(assignedDesignerFilter));
    }

    if (assignedSearchQuery.trim()) {
      const q = assignedSearchQuery.toLowerCase().trim();
      baseList = baseList.filter(t => 
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.assigned_to_name && t.assigned_to_name.toLowerCase().includes(q)) ||
        (safeDesigners.find(d => Number(d.id) === Number(t.user_id))?.name || '').toLowerCase().includes(q)
      );
    }

    return [
      {
        id: 'pending',
        title: 'Pending Tasks',
        subtitle: 'Delegated & in active design',
        icon: Clock,
        headerBg: isLight ? 'bg-amber-50/80 border-amber-200 text-amber-900' : 'bg-amber-950/30 border-amber-800/60 text-amber-200',
        badgeBg: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30',
        dotColor: 'bg-amber-500 animate-pulse',
        tasks: baseList.filter(t => {
          if (t.status === 'completed' || t.status === 'incomplete') return false;
          const isObstacleReason = t.reason && String(t.reason).trim() !== '' && !t.reason.startsWith('Reopened on');
          return !isObstacleReason;
        })
      },
      {
        id: 'issues',
        title: 'Issue Reports',
        subtitle: 'Obstacles needing senior guidance',
        icon: AlertTriangle,
        headerBg: isLight ? 'bg-rose-50 border-rose-300 text-rose-950' : 'bg-rose-950/40 border-rose-800 text-rose-200',
        badgeBg: 'bg-rose-500 text-white shadow-xs',
        dotColor: 'bg-rose-500 animate-pulse',
        tasks: baseList.filter(t => {
          if (t.status === 'completed') return false;
          if (t.status === 'incomplete') return true;
          const isObstacleReason = t.reason && String(t.reason).trim() !== '' && !t.reason.startsWith('Reopened on');
          return isObstacleReason;
        })
      },
      {
        id: 'completed',
        title: 'Delivered / Completed',
        subtitle: 'Delivered designs & drawings',
        icon: CheckCircle2,
        headerBg: isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-300',
        badgeBg: 'bg-emerald-600 text-white',
        dotColor: 'bg-emerald-500',
        tasks: baseList.filter(t => t.status === 'completed')
      }
    ];
  }, [
    assignedByMeTasks,
    designer,
    assignedDesignerFilter,
    assignedSearchQuery,
    safeDesigners,
    isLight
  ]);

  // Stage Modal Data: generates structured information and tasks for dedicated popup windows
  const stageModalData = useMemo(() => {
    if (!stageModalKey) return null;

    let baseList = assignedByMeTasks;

    if (assignedDesignerFilter === 'colleagues') {
      baseList = baseList.filter(t => Number(t.user_id) !== Number(designer?.id));
    } else if (assignedDesignerFilter === 'self') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(designer?.id));
    } else if (assignedDesignerFilter !== 'all') {
      baseList = baseList.filter(t => Number(t.user_id) === Number(assignedDesignerFilter));
    }

    if (assignedSearchQuery.trim()) {
      const q = assignedSearchQuery.toLowerCase().trim();
      baseList = baseList.filter(t => 
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.assigned_to_name && t.assigned_to_name.toLowerCase().includes(q)) ||
        (safeDesigners.find(d => Number(d.id) === Number(t.user_id))?.name || '').toLowerCase().includes(q)
      );
    }

    let title = 'All Delegated Tasks';
    let subtitle = 'Complete overview of all delegated interior & exterior design tasks';
    let icon = Layers;
    let badgeColor = 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
    let tasks = baseList;

    if (stageModalKey === 'pending') {
      title = 'Pending Tasks';
      subtitle = 'Delegated tasks currently active or queued for completion';
      icon = Clock;
      badgeColor = 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
      tasks = baseList.filter(t => {
        const hasReason = t.reason && String(t.reason).trim() !== '';
        return t.status !== 'completed' && t.status !== 'incomplete' && !hasReason;
      });
    } else if (stageModalKey === 'issues') {
      title = 'Issue Reports & Obstacles';
      subtitle = 'Tasks where designers reported obstacles, client delays, or need senior assistance';
      icon = AlertTriangle;
      badgeColor = 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20';
      tasks = baseList.filter(t => t.status === 'incomplete' || (t.reason && String(t.reason).trim() !== ''));
    } else if (stageModalKey === 'completed') {
      title = 'Delivered / Completed Tasks';
      subtitle = 'Delivered designs, finalized drawings, and completed work packages';
      icon = CheckCircle2;
      badgeColor = 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20';
      tasks = baseList.filter(t => t.status === 'completed');
    }

    return {
      key: stageModalKey,
      title,
      subtitle,
      icon,
      badgeColor,
      tasks
    };
  }, [
    stageModalKey,
    assignedByMeTasks,
    designer,
    assignedDesignerFilter,
    assignedSearchQuery,
    safeDesigners
  ]);

  // Today / Active Workstation: include tasks scheduled for today, completed today, uncompleted tasks carried over, or tasks worked on today
  const todayTasks = useMemo(() => {
    return designerTasks.filter(t => {
      // Exclude shift activities from main design tasks list (they are managed in the dedicated top Shift HUD)
      if (SHIFT_ACTIVITIES.includes(t.title)) return false;

      const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
      const taskCreationDate = t.created_at ? getLocalDateString(parseUtcDate(t.created_at)) : t.task_date;
      const taskStartDate = (t.task_date && t.task_date < taskCreationDate) ? t.task_date : taskCreationDate;

      // If task has no deadline: it stays on all days from creation/start date until completed!
      if (hasNoDeadline && t.status !== 'completed') {
        if (todayStr >= taskStartDate) {
          return true;
        }
      }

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

  const upcomingTasks = designerTasks.filter(t => {
    if (SHIFT_ACTIVITIES.includes(t.title)) return false;
    const hasNoDeadline = !t.deadline_at || String(t.deadline_at).trim() === '';
    if (hasNoDeadline) return false; // tasks without deadline stay in today/active workstation until completed
    return t.task_date > todayStr && t.status !== 'completed';
  });
  const pastCompleted = useMemo(() => {
    return safeTasks.filter(t => {
      if (SHIFT_ACTIVITIES.includes(t.title)) return false;
      const isAssignedCompleted = Number(t.user_id) === Number(designer?.id) && t.status === 'completed';
      const hasMyContributedWork = Number(t.user_id) !== Number(designer?.id) && Array.isArray(t.time_logs) && t.time_logs.some(l => l && Number(l.user_id) === Number(designer?.id));
      return isAssignedCompleted || hasMyContributedWork;
    });
  }, [safeTasks, designer]);

  const completionPct = todayTasks.length > 0 ? Math.round((completedToday.length / todayTasks.length) * 100) : 0;

  const displayedTasks = activeTab === 'today' 
    ? todayTasks 
    : (activeTab === 'upcoming' 
      ? upcomingTasks 
      : (activeTab === 'assigned' 
        ? filteredAssignedTasks 
        : pastCompleted));

  // Helper to determine if a transfer belongs to the Interior & Exterior department
  const isInteriorDeptTransfer = (tr) => {
    if (!tr) return false;
    const fromId = Number(tr.from_user_id);
    const toId = Number(tr.to_user_id);
    if ([12, 13, 14, 15].includes(fromId) || [12, 13, 14, 15].includes(toId)) return true;

    const fromUser = safeDesigners.find(d => Number(d.id) === fromId);
    const toUser = safeDesigners.find(d => Number(d.id) === toId);

    const checkUserDept = (u) => {
      if (!u) return false;
      const dept = (u.department || '').toLowerCase();
      const spec = (u.specialization || '').toLowerCase();
      return dept.includes('interior') || dept.includes('exterior') || 
             spec.includes('interior') || spec.includes('exterior') || 
             spec.includes('3d') || spec.includes('architect') ||
             getDesignerDepartment(u) === 'interior';
    };

    return checkUserDept(fromUser) || checkUserDept(toUser);
  };

  // Filter pending transfer requests:
  // For George Thomas (Senior Interior & Exterior Designer):
  // Can review & approve ALL pending work transfers within or involving the Interior & Exterior department,
  // plus any incoming transfers targeted to him.
  // For regular designers: Only pending incoming transfers targeted to them.
  const incomingTransfers = useMemo(() => {
    if (!designer || !designer.id) return [];
    if (isGeorgeThomas) {
      return safeTransfers.filter(
        tr => tr.status === 'pending' && (
          Number(tr.to_user_id) === Number(designer.id) ||
          Number(tr.from_user_id) === Number(designer.id) ||
          isInteriorDeptTransfer(tr)
        )
      );
    }
    return safeTransfers.filter(
      tr => Number(tr.to_user_id) === Number(designer.id) && tr.status === 'pending'
    );
  }, [safeTransfers, designer, isGeorgeThomas, safeDesigners]);

  // Senior Designer quick approve & decline handlers
  const handleApproveTransfer = async (transferId, defaultNote = `Approved by Senior Designer ${activeUser?.name || ''}`.trim()) => {
    if (!onRespondTransfer) return;
    try {
      await onRespondTransfer(transferId, 'accept', defaultNote, activeUser?.id, activeUser?.role);
    } catch (err) {
      console.error('Failed to approve transfer:', err);
    }
  };

  const handleDeclineTransfer = async (transferId, defaultNote = `Declined by Senior Designer ${activeUser?.name || ''}`.trim()) => {
    if (!onRespondTransfer) return;
    try {
      await onRespondTransfer(transferId, 'decline', defaultNote, activeUser?.id, activeUser?.role);
    } catch (err) {
      console.error('Failed to decline transfer:', err);
    }
  };

  const handleSendTransfer = async (e) => {
    e.preventDefault();
    if (!transferTargetUserId) {
      setTransferError('Please select a colleague.');
      return;
    }
    if (!isDirectSeniorDelegator && !transferReason.trim()) {
      setTransferError('Please enter a reason for work delegation.');
      return;
    }
    setTransferError('');
    setIsSubmittingTransfer(true);
    const effectiveReason = isDirectSeniorDelegator 
      ? (transferReason.trim() || 'Direct Senior Work Delegation') 
      : transferReason.trim();
    const res = await onRequestTransfer(
      transferModalTask.id, 
      Number(transferTargetUserId), 
      effectiveReason,
      designer?.id
    );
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

  // Current logged in designer's live rank in the team (Overall)
  const myCurrentRank = useMemo(() => {
    const designerList = safeDesigners.filter(d => !d.role || d.role.toLowerCase() === 'designer');
    if (designerList.length === 0 || !designer) return 1;

    const ranked = designerList.map((d) => {
      const dTasks = getUserAssociatedTasks(safeTasks, d.id);
      const secs = getPersonDeduplicatedActiveSeconds(dTasks, { userId: d.id });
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
      const dTasks = getUserAssociatedTasks(safeTasks, d.id);
      const secs = getPersonDeduplicatedActiveSeconds(dTasks, { userId: d.id });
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
        body: JSON.stringify({ action, user_id: designer?.id, ...extraPayload })
      });
    } catch (err) {
      console.error(`Error updating task timer action [${action}]:`, err);
    }
  };

  // Handle Shift Sessions & Breaks (Lunch Break, Client Meeting, Boss Meeting, Workshop, Site Visit)
  const handleStartBreak = async (breakType) => {
    // 1. If any task is currently running, safely pause it first
    const runningTask = designerTasks.find(t => t.timer_status === 'running');
    if (runningTask) {
      await handleTimerAction(runningTask.id, 'pause');
    }

    // 2. Find or create task for this shift activity in the database for today
    const currentTodayStr = getLocalDateString();
    let activityTask = designerTasks.find(t => 
      t.title === breakType && 
      (t.task_date === currentTodayStr || (!t.task_date && t.created_at?.startsWith(currentTodayStr)))
    );

    if (!activityTask && designer?.id) {
      try {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: designer.id,
            assigned_by_id: null,
            title: breakType,
            description: breakType.toLowerCase().includes('lunch') ? 'Staff Meal Intermission & Rest Period' : `${breakType} Period`,
            priority: 'low',
            task_date: currentTodayStr,
            status: 'pending',
            timer_status: 'idle',
            is_break: true
          })
        });
        if (res.ok) {
          activityTask = await res.json();
        }
      } catch (err) {
        console.error(`Error creating ${breakType} task:`, err);
      }
    }

    // 3. Start timer on activityTask so a session log is created with start_time & activity_type
    if (activityTask?.id) {
      await handleTimerAction(activityTask.id, 'start', { activity_type: breakType });
    }

    const newBreak = {
      type: breakType,
      taskId: activityTask?.id || null,
      startTime: Date.now()
    };
    setActiveBreak(newBreak);
    if (designer?.id) {
      localStorage.setItem(`designer_break_${designer.id}`, JSON.stringify(newBreak));
    }
  };

  const handleEndBreak = async () => {
    const currentBreak = activeBreak;
    setActiveBreak(null);
    if (designer?.id) {
      localStorage.removeItem(`designer_break_${designer.id}`);
    }

    const targetTaskId = currentBreak?.taskId || designerTasks.find(t => 
      t.timer_status === 'running' && 
      (t.title === currentBreak?.type || SHIFT_ACTIVITIES.includes(t.title))
    )?.id;

    if (targetTaskId) {
      await handleTimerAction(targetTaskId, 'complete', { activity_type: currentBreak?.type || 'Shift Activity' });
    }
  };

  // Synchronize activeBreak with running shift activity tasks in designerTasks
  useEffect(() => {
    if (!designer?.id) return;
    const runningShiftTask = designerTasks.find(t => 
      t.timer_status === 'running' && 
      SHIFT_ACTIVITIES.includes(t.title)
    );
    if (runningShiftTask) {
      const logs = Array.isArray(runningShiftTask.time_logs) ? runningShiftTask.time_logs : [];
      const openLog = logs.find(l => !l.end_time);
      const startMs = openLog?.start_time ? new Date(openLog.start_time).getTime() : Date.now();
      const syncedBreak = {
        type: runningShiftTask.title,
        taskId: runningShiftTask.id,
        startTime: activeBreak?.taskId === runningShiftTask.id && activeBreak.startTime ? activeBreak.startTime : startMs
      };
      setActiveBreak(syncedBreak);
      localStorage.setItem(`designer_break_${designer.id}`, JSON.stringify(syncedBreak));
    } else if (activeBreak?.taskId) {
      const t = designerTasks.find(item => Number(item.id) === Number(activeBreak.taskId));
      if (t && t.timer_status !== 'running') {
        setActiveBreak(null);
        localStorage.removeItem(`designer_break_${designer.id}`);
      }
    }
  }, [designerTasks, designer?.id]);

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
          <span class={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
            isLight 
              ? 'bg-rose-50 text-rose-700 border-rose-200' 
              : 'bg-rose-950/40 text-rose-400 border-rose-800/60'
          }`}>
            <Flame class="w-3 h-3 text-rose-500" />
            <span>High Priority</span>
          </span>
        );
      case 'medium':
        return (
          <span class={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
            isLight 
              ? 'bg-amber-50 text-amber-700 border-amber-200' 
              : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
          }`}>
            <span>Medium Priority</span>
          </span>
        );
      default:
        return (
          <span class={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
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
    <div class="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6">
      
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

      {/* Pending Work Transfer Requests Banner (with Senior Approval Authority for George Thomas) */}
      {incomingTransfers.length > 0 && (
        <div className="space-y-3">
          {incomingTransfers.map((req) => {
            const isDirectlyToMe = Number(req.to_user_id) === Number(designer?.id);
            const canGeorgeApprove = isGeorgeThomas;

            return (
              <div 
                key={req.id} 
                className={`p-5 rounded-2xl border transition-all shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isLight 
                    ? 'bg-gradient-to-r from-amber-50/80 via-white to-orange-50/40 border-amber-200' 
                    : 'bg-gradient-to-r from-amber-950/40 via-[#161b22] to-slate-900 border-amber-800/40'
                }`}
              >
                <div 
                  onClick={() => setSelectedDetailsTransfer(req)}
                  className="space-y-2 flex-1 cursor-pointer group/transfer"
                  title="Click anywhere on card to view task details & transfer modal"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold btn-premium-primary text-white uppercase tracking-wider flex items-center space-x-1 shadow-sm">
                      <Share2 className="w-3 h-3" />
                      <span>{isDirectlyToMe ? 'Work Transfer Request' : 'Interior & Exterior Transfer'}</span>
                    </span>

                    {canGeorgeApprove && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 uppercase tracking-wider flex items-center space-x-1 shadow-xs">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Senior Approval Authorized</span>
                      </span>
                    )}

                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      From <strong className="text-amber-600 dark:text-amber-400">{req.from_user_name}</strong>
                      {' '}&rarr;{' '}
                      To <strong className="text-amber-600 dark:text-amber-400">{isDirectlyToMe ? 'You' : req.to_user_name}</strong>
                    </span>
                  </div>
                  
                  <div>
                    <h4 
                      className={`text-lg font-extrabold transition inline-flex items-center space-x-2 ${
                        isLight ? 'text-slate-900 group-hover/transfer:text-amber-600' : 'text-white group-hover/transfer:text-amber-400'
                      }`}
                    >
                      <span>{req.task_title}</span>
                    </h4>

                    {req.task_description && (
                      <p className={`text-xs mt-1 font-medium leading-relaxed line-clamp-2 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                        <strong className="font-bold text-slate-700 dark:text-slate-200">Description: </strong>
                        {req.task_description}
                      </p>
                    )}
                  </div>

                  <div className={`text-xs font-medium italic px-3 py-1.5 rounded-xl border inline-flex items-center space-x-1 ${
                    isLight ? 'bg-white/80 border-amber-100 text-amber-950' : 'bg-amber-950/30 border-amber-800/30 text-amber-200'
                  }`}>
                    <span className="font-bold not-italic text-amber-600 dark:text-amber-400">Reason:</span>
                    <span>"{req.reason}"</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-amber-200 dark:border-amber-800/40">
                  {canGeorgeApprove ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeclineTransfer(req.id);
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition active:scale-95 flex items-center space-x-1.5 cursor-pointer shadow-xs"
                        title="Decline transfer request"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApproveTransfer(req.id);
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition active:scale-95 flex items-center space-x-1.5 cursor-pointer"
                        title="Approve work transfer & reassign task"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve & Reassign</span>
                      </button>

                      <button
                        onClick={() => setSelectedDetailsTransfer(req)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1 shadow-sm active:scale-95 cursor-pointer ${
                          isLight ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200' : 'bg-[#21262d] text-slate-200 hover:bg-slate-800 border border-[#30363d]'
                        }`}
                        title="View full task details"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-500" />
                        <span>Details</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span>Awaiting Front Office / Senior Approval</span>
                      </div>

                      <button
                        onClick={() => setSelectedDetailsTransfer(req)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer ${
                          isLight ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200' : 'bg-[#21262d] text-slate-200 hover:bg-slate-800 border border-[#30363d]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-500" />
                        <span>Review Details</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Designer Hero Header */}
      <div className={`p-4 sm:p-6 lg:p-7 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div className={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div className={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2.5">
              <div className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-heading font-extrabold border ${
                myDeptKey === 'interior'
                  ? isLight ? 'bg-amber-50 text-amber-800 border-amber-300/80 shadow-2xs' : 'bg-amber-950/40 text-amber-300 border-amber-800/60 shadow-2xs'
                  : isLight ? 'bg-orange-50 text-orange-800 border-orange-300/80 shadow-2xs' : 'bg-orange-950/40 text-orange-300 border-orange-800/60 shadow-2xs'
              }`}>
                {myDeptKey === 'interior' ? <Ruler className="w-3.5 h-3.5 text-amber-500" /> : <Palette className="w-3.5 h-3.5 text-orange-500" />}
                <span>{myDeptLabel} Department</span>
              </div>
              {isSenior && (
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-heading font-extrabold bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/50 shadow-2xs">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  <span>Senior Designer • Task Delegation Active</span>
                </div>
              )}
            </div>
            <h2 className={`text-xl sm:text-2xl lg:text-3xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Welcome back, <span className="text-amber-500 font-black inline">{designer?.name || 'Designer'}</span>
            </h2>
            <p className={`text-xs sm:text-sm mt-1 font-medium flex items-center gap-2 ${isLight ? 'text-slate-500' : 'text-slate-300'}`}>
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </p>
            <button
              type="button"
              onClick={() => setShowProjectReports(true)}
              className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
            >
              <FileText className="h-4 w-4" /> Daily &amp; Monthly Reports
            </button>
          </div>

          {/* Action / Quick Info Widgets */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Team Standing Widget */}
            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`flex items-center gap-3.5 border px-4 py-3 rounded-2xl w-full sm:w-auto shrink-0 shadow-sm transition ios-card-interactive ios-btn-spring text-left group ${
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
                <div className={`text-base sm:text-lg font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Rank #{myDeptRank} in {myDeptKey === 'interior' ? 'Int & Ext' : 'Signage'}
                </div>
                <div className={`text-[11px] font-medium flex items-center gap-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  <span>#{myCurrentRank} Overall</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </div>
            </button>

            {/* Progress Pill Counter */}
            <div className={`flex items-center justify-between sm:justify-start gap-4 border px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl w-full sm:w-auto shrink-0 shadow-sm ios-glass ${
              isLight ? 'bg-slate-50/80 border-slate-200/80' : 'bg-[#21262d]/80 border-[#30363d]'
            }`}>
              <div>
                <div className={`text-xs font-heading font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Today's Progress</div>
                <div className={`text-xl sm:text-2xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>{completionPct}% Complete</div>
                <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{completedToday.length} of {todayTasks.length} tasks done</div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center font-heading font-black text-xs text-amber-600 dark:text-amber-400 shadow-inner">
                {completionPct === 100 ? <Trophy className="w-6 h-6 text-amber-500" /> : `${completionPct}%`}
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
                <div class="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 animate-pulse">
                  {activeBreak.type === 'Lunch Break' ? (
                    <Utensils class="w-7 h-7" />
                  ) : activeBreak.type === 'Client Meeting' ? (
                    <Briefcase class="w-7 h-7" />
                  ) : activeBreak.type === 'Workshop' ? (
                    <Wrench class="w-7 h-7" />
                  ) : activeBreak.type === 'Site Visit' ? (
                    <MapPin class="w-7 h-7" />
                  ) : (
                    <Users class="w-7 h-7" />
                  )}
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 animate-pulse">
                      ON {activeBreak.type.toUpperCase()}
                    </span>
                    <span class="text-xs text-amber-600 dark:text-amber-400 font-bold font-mono">
                      ● {activeBreak.type === 'Lunch Break' ? 'Active Break Timer' : 'Active Session Timer'}
                    </span>
                  </div>
                  <div class="text-2xl sm:text-3xl font-black font-mono tracking-wider mt-1 text-slate-900 dark:text-white">
                    {formatSeconds(breakSec)}
                  </div>
                  <div class="text-xs text-slate-500 dark:text-slate-400">
                    {activeBreak.type === 'Lunch Break'
                      ? 'All task timers are safely paused while you take your break.'
                      : `Tracking ${activeBreak.type} session. All other task timers are safely paused.`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleEndBreak}
                class="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-extrabold shadow-lg ios-btn-spring active:scale-95 cursor-pointer flex items-center space-x-2 shrink-0 transition"
              >
                <Play class="w-4 h-4 fill-white" />
                <span>{activeBreak.type === 'Lunch Break' ? 'End Break' : 'End Session'}</span>
              </button>
            </div>
          );
        }

        const runningTask = designerTasks.find(t => t.timer_status === 'running' && !SHIFT_ACTIVITIES.includes(t.title));
        if (!runningTask) {
          return (
            <div class={`p-4 md:p-5 rounded-[26px] ios-glass border transition-all flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm ${
              isLight ? 'border-amber-200/80 text-slate-900' : 'border-[#30363d] text-white'
            }`}>
              <div class="flex items-center space-x-3.5">
                <div class={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                  isLight ? 'bg-amber-100/80 text-amber-700 border-amber-300/80' : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
                }`}>
                  <Coffee class="w-6 h-6" />
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                      Shift Standby / On Pause
                    </span>
                    <span class="text-xs text-slate-500 dark:text-slate-400 font-bold">No active task running</span>
                  </div>
                  <div class="text-sm font-extrabold mt-0.5 text-slate-900 dark:text-slate-100">
                    Take a Break or Attend a Meeting anytime:
                  </div>
                </div>
              </div>

              {/* Quick Standalone Break Buttons with iOS Spring */}
              <div class="flex items-center space-x-2 flex-wrap gap-y-1.5 justify-end">
                <button
                  type="button"
                  onClick={() => handleStartBreak('Lunch Break')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ios-btn-spring bg-amber-500 hover:bg-amber-600 text-slate-950 border border-amber-600/30 cursor-pointer"
                  title="Start Lunch Break timer"
                >
                  <Utensils class="w-3.5 h-3.5" />
                  <span>Start Lunch Break</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Client Meeting')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ios-btn-spring bg-amber-600 hover:bg-amber-700 text-white border border-amber-700/30 cursor-pointer"
                  title="Start Client Meeting session"
                >
                  <Briefcase class="w-3.5 h-3.5" />
                  <span>Start Client Meeting</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Boss Meeting')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ios-btn-spring bg-orange-600 hover:bg-orange-700 text-white border border-orange-700/30 cursor-pointer"
                  title="Start Boss Meeting session"
                >
                  <Users class="w-3.5 h-3.5" />
                  <span>Start Boss Meeting</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Workshop')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ios-btn-spring bg-purple-600 hover:bg-purple-700 text-white border border-purple-700/30 cursor-pointer"
                  title="Start Workshop session"
                >
                  <Wrench class="w-3.5 h-3.5" />
                  <span>Start Workshop</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak('Site Visit')}
                  class="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm ios-btn-spring bg-teal-600 hover:bg-teal-700 text-white border border-teal-700/30 cursor-pointer"
                  title="Start Site Visit session"
                >
                  <MapPin class="w-3.5 h-3.5" />
                  <span>Start Site Visit</span>
                </button>
              </div>
            </div>
          );
        }
        const runningSec = getTaskActiveSecondsForUser(runningTask, designer?.id);
        const overallRunningSec = getTaskActiveSeconds(runningTask);
        const hasTransferredWork = overallRunningSec > runningSec;
        return (
          <div class={`p-6 rounded-[28px] ios-glass border transition-all flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl ${
            isLight
              ? 'border-emerald-400/60 text-slate-900 shadow-emerald-500/10 ring-1 ring-emerald-400/20'
              : 'border-emerald-500/60 text-white shadow-2xl glow-emerald animate-live-pulse'
          }`}>
            <div 
              onClick={() => setSelectedDetailsTask(runningTask)}
              class="flex items-center space-x-4 cursor-pointer group/hud"
              title="Click to view task details & session breakdown"
            >
              <div class="relative flex items-center justify-center shrink-0">
                <div class={`w-14 h-14 rounded-2xl border flex items-center justify-center animate-pulse ${
                  isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-600' : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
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
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 flex items-center space-x-1">
                          <Layers className="w-3 h-3 text-amber-500" />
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
                }`}>
                  {hasTransferredWork ? 'My Active Work' : 'Active Work Duration'}
                </div>
                <div class={`text-3xl font-extrabold font-mono tracking-wider ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}>
                  {formatSeconds(runningSec)}
                </div>
                {hasTransferredWork && (
                  <div class="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-0.5">
                    Project Total: <span class="font-mono font-extrabold text-slate-600 dark:text-slate-300">{formatSeconds(overallRunningSec)}</span>
                  </div>
                )}
              </div>
              <div class="flex flex-col space-y-2">
                <div class="flex items-center space-x-2">
                  <button
                    onClick={() => handleTimerAction(runningTask.id, 'pause')}
                    class="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md ios-btn-spring cursor-pointer"
                    title="Pause work timer"
                  >
                    <Pause class="w-4 h-4" />
                    <span>Stop Work (Pause)</span>
                  </button>
                  <button
                    onClick={() => handleTimerAction(runningTask.id, 'complete')}
                    class="px-4 py-2.5 btn-premium-primary text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md ios-btn-spring cursor-pointer"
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
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition cursor-pointer flex items-center space-x-1 ios-btn-spring"
                    title="Pause work and start Lunch Break"
                  >
                    <Utensils class="w-3 h-3" />
                    <span>Lunch Break</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Client Meeting')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition cursor-pointer flex items-center space-x-1 ios-btn-spring"
                    title="Pause work and start Client Meeting"
                  >
                    <Briefcase class="w-3 h-3" />
                    <span>Client Meeting</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Boss Meeting')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/20 transition cursor-pointer flex items-center space-x-1 ios-btn-spring"
                    title="Pause work and start Boss Meeting"
                  >
                    <Users class="w-3 h-3" />
                    <span>Boss Meeting</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Workshop')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/20 transition cursor-pointer flex items-center space-x-1 ios-btn-spring"
                    title="Pause work and start Workshop"
                  >
                    <Wrench class="w-3 h-3" />
                    <span>Workshop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartBreak('Site Visit')}
                    class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-teal-500/10 hover:bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/20 transition cursor-pointer flex items-center space-x-1 ios-btn-spring"
                    title="Pause work and start Site Visit"
                  >
                    <MapPin class="w-3 h-3" />
                    <span>Site Visit</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Filter Tabs Bar (Luxury Segmented Track) */}
      <div class="segmented-pill-track flex items-center justify-start sm:justify-between gap-2 sm:gap-3 overflow-x-auto p-1.5 pr-4 rounded-2xl w-full max-w-full">
        <div class="flex items-center space-x-1 sm:space-x-1.5">
          <button
            onClick={() => setActiveTab('today')}
            className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
              activeTab === 'today'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0 text-amber-500" />
            <span>Today<span className="hidden sm:inline">'s Tasks</span></span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              activeTab === 'today' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
            }`}>
              {todayTasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('upcoming')}
            className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
              activeTab === 'upcoming'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0 text-blue-500" />
            <span>Upcoming</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              activeTab === 'upcoming' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
            }`}>
              {upcomingTasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('completed')}
            className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
              activeTab === 'completed'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>Completed<span className="hidden sm:inline"> History</span></span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              activeTab === 'completed' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
            }`}>
              {completedToday.length}
            </span>
          </button>

          {/* Leaderboard Tab */}
          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
              activeTab === 'leaderboard'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            <span><span className="hidden sm:inline">Team </span>Leaderboard</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              activeTab === 'leaderboard' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
            }`}>
              #{myDeptRank}
            </span>
          </button>

          {/* Assigned by Me Tab (Senior Designers) */}
          {isSenior && (
            <button
              onClick={() => setActiveTab('assigned')}
              className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
                activeTab === 'assigned'
                  ? 'ios-tab-active'
                  : 'ios-tab-inactive'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0 text-purple-500" />
              <span><span className="hidden sm:inline">Assigned </span>by Me</span>
              <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'assigned' ? 'bg-purple-500/20 text-purple-600 dark:text-purple-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
              }`}>
                {assignedByMeTasks.length}
              </span>
            </button>
          )}

          {/* Work Reports Tab (Employee Work Reports & Allocations Section) */}
          <button
            onClick={() => setActiveTab('work-reports')}
            className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 whitespace-nowrap cursor-pointer ios-btn-spring select-none ${
              activeTab === 'work-reports'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0 text-cyan-500" />
            <span>Work Reports</span>
            {designerWorkReports.length > 0 && (
              <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'work-reports' ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300' : isLight ? 'bg-slate-200/80 text-slate-700' : 'bg-white/10 text-[#c9d1d9]'
              }`}>
                {designerWorkReports.length}
              </span>
            )}
          </button>
        </div>

        <div class="flex items-center space-x-2 shrink-0">


          {/* Quick Assign Task button for Senior Designers */}
          {isSenior && onOpenTaskModal && (
            <button
              onClick={() => onOpenTaskModal()}
              class="px-3.5 py-2 rounded-xl btn-premium-primary text-xs font-heading font-bold flex items-center space-x-1.5 transition active:scale-95 shrink-0 cursor-pointer"
              title="Senior Designer Task Assignment"
            >
              <Plus class="w-3.5 h-3.5" />
              <span class="hidden sm:inline">Assign Task</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area: Leaderboard or Task Grid */}
      {activeTab === 'leaderboard' ? (
        <div key="leaderboard" className="animate-fade-slide">
          <DesignerLeaderboard
            currentDesigner={designer}
            designers={designers}
            tasks={tasks}
            theme={theme}
          />
        </div>
      ) : activeTab === 'work-reports' ? (
        <div key="work-reports" className="space-y-6 animate-fade-slide">
          {/* Header & Action Bar */}
          <div className={`p-6 rounded-3xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {isGeorgeThomas 
                      ? 'Interior & Exterior Designers Work Reports' 
                      : isAkhilOrShahana 
                        ? 'Graphic Designers Work Reports & Department Allocations' 
                        : 'Designer Work Reports & Task Allocations'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isGeorgeThomas
                      ? 'Review work reports sent by Interior & Exterior designers (Deepthy K C, Gokul K, Sineesh Sasi) and forward to Project Head (Pratheesh K S).'
                      : isAkhilOrShahana 
                        ? 'Review work reports sent by graphic designers under your department, oversee logged hours, and manage allocations.'
                        : 'Submit work progress, report hours, and track allocated directives.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={fetchDesignerWorkReports}
                  className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition cursor-pointer"
                  title="Refresh reports"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskForWorkReport(null);
                    setWorkReportModalMode('submit_report');
                    setIsSubmitWorkReportOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-black text-xs transition shadow-md flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Give Work Report</span>
                </button>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className={`p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Allocations</span>
                <div className="text-xl font-black font-mono text-slate-900 dark:text-white mt-0.5">{displayedWorkReports.length}</div>
              </div>
              <div className={`p-3 rounded-xl border ${isLight ? 'bg-emerald-50/50 border-emerald-200' : 'bg-emerald-950/20 border-emerald-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Reports Submitted</span>
                <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {displayedWorkReports.filter(r => r.status === 'reported' || r.status === 'completed').length}
                </div>
              </div>
              <div className={`p-3 rounded-xl border ${isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-amber-950/20 border-amber-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {isSeniorDesignerWithTeam ? 'Team Designers Active' : 'Pending Tasks'}
                </span>
                <div className="text-xl font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                  {isSeniorDesignerWithTeam ? `${teamDesigners.length} Designers` : displayedWorkReports.filter(r => r.status === 'pending').length}
                </div>
              </div>
              <div className={`p-3 rounded-xl border ${isLight ? 'bg-cyan-50/50 border-cyan-200' : 'bg-cyan-950/20 border-cyan-800/40'}`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Reported Hours</span>
                <div className="text-xl font-black font-mono text-cyan-600 dark:text-cyan-400 mt-0.5">
                  {displayedWorkReports.reduce((acc, r) => acc + (Number(r.hours_spent) || 0), 0)} hrs
                </div>
              </div>
            </div>

            {/* Senior Designer View Filter Segment & Quick Pills */}
            {isSeniorDesignerWithTeam && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                {/* Segmented Filter: My Reports (first) & Team Reports */}
                <div className="flex items-center space-x-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 text-xs font-bold w-fit">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkReportTabFilter('personal');
                      setWorkReportDesignerFilter('all');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl transition flex items-center space-x-1.5 cursor-pointer ${
                      workReportTabFilter === 'personal'
                        ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>My Reports</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      workReportTabFilter === 'personal' ? 'bg-black/15 text-slate-950 font-black' : 'bg-black/10 dark:bg-white/10'
                    }`}>
                      {personalReports.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWorkReportTabFilter('team');
                      setWorkReportDesignerFilter('all');
                    }}
                    className={`px-3.5 py-1.5 rounded-xl transition flex items-center space-x-1.5 cursor-pointer ${
                      workReportTabFilter === 'team'
                        ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isGeorgeThomas ? 'Interior & Exterior Designers Reports' : 'Graphic Designers Reports'}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      workReportTabFilter === 'team' ? 'bg-black/15 text-slate-950 font-black' : 'bg-black/10 dark:bg-white/10'
                    }`}>
                      {teamReports.length}
                    </span>
                  </button>
                </div>

                {/* Individual Designer Filter Pills */}
                {teamDesigners.length > 0 && workReportTabFilter === 'team' && (
                  <div className="flex items-center space-x-1 overflow-x-auto scrollbar-none text-[11px] font-bold">
                    <span className="text-slate-400 text-[10px] uppercase tracking-wider mr-1 shrink-0">Filter Designer:</span>
                    <button
                      type="button"
                      onClick={() => setWorkReportDesignerFilter('all')}
                      className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                        workReportDesignerFilter === 'all'
                          ? 'bg-slate-800 text-white font-extrabold dark:bg-slate-200 dark:text-slate-900'
                          : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d]'
                      }`}
                    >
                      All Designers
                    </button>
                    {teamDesigners.map(td => (
                      <button
                        key={td.id}
                        type="button"
                        onClick={() => setWorkReportDesignerFilter(String(td.id))}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                          String(workReportDesignerFilter) === String(td.id)
                            ? 'bg-amber-500 text-slate-950 font-extrabold'
                            : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-[#21262d] text-slate-400 hover:bg-[#30363d]'
                        }`}
                      >
                        {td.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* List of Reports */}
          <div className="space-y-4">
            {displayedWorkReports.length === 0 ? (
              <div className="p-12 text-center border border-dashed rounded-3xl border-slate-300 dark:border-slate-800">
                <ClipboardList className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <h4 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  {isSeniorDesignerWithTeam && workReportTabFilter === 'team'
                    ? (isGeorgeThomas ? 'No Interior & Exterior Designer Reports Found' : 'No Graphic Designer Reports Found')
                    : isSeniorDesignerWithTeam && workReportTabFilter === 'personal'
                      ? 'No Personal Reports Submitted Yet'
                      : 'No Work Reports or Allocations Yet'}
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {isSeniorDesignerWithTeam
                    ? (isGeorgeThomas 
                        ? 'Work reports submitted by Interior & Exterior designers (Deepthy K C, Gokul K, Sineesh Sasi) will appear here for review and forwarding.' 
                        : 'Work reports submitted by graphic designers under your department will appear here in real-time.')
                    : 'Allocated work tasks and your submitted reports will appear here.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskForWorkReport(null);
                    setWorkReportModalMode('submit_report');
                    setIsSubmitWorkReportOpen(true);
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-black text-xs transition cursor-pointer"
                >
                  + Give Direct Daily Report
                </button>
              </div>
            ) : (
              displayedWorkReports.map(rep => {
                const isReported = rep.status === 'reported' || rep.status === 'completed';
                const isFromTeamMember = Number(rep.user_id) !== Number(activeUser?.id);

                return (
                  <div
                    key={rep.id}
                    className={`p-5 rounded-2xl border transition-all ${
                      isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-[#161b22] border-[#30363d] hover:border-slate-600'
                    }`}
                  >
                    {/* Team Designer Submitter Banner (If sent by Graphic Designer) */}
                    {isFromTeamMember ? (
                      <div className={`mb-3 pb-3 border-b flex flex-wrap items-center justify-between gap-2.5 ${
                        isLight ? 'border-slate-100 bg-amber-50/50 -mx-5 -mt-5 p-4 rounded-t-2xl' : 'border-slate-800 bg-amber-950/20 -mx-5 -mt-5 p-4 rounded-t-2xl'
                      }`}>
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-sm">
                            {(rep.employee_name || 'D').charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                                {rep.employee_name || `Designer #${rep.user_id}`}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                {rep.employee_specialization || 'Graphic Designer'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                Sent to You (Senior Designer)
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>
                                Submitted: {rep.report_submission_time ? new Date(rep.report_submission_time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (rep.target_date || 'Today')}
                              </span>
                              <span>•</span>
                              <span>Shift: {rep.shift || 'Day Shift'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                            isReported
                              ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          }`}>
                            {isReported ? '✓ Report Submitted' : 'Pending'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTaskForWorkReport(rep);
                              setWorkReportModalMode('view');
                              setIsSubmitWorkReportOpen(true);
                            }}
                            className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer flex items-center space-x-1"
                          >
                            <FileText className="w-3 h-3" />
                            <span>View Details</span>
                          </button>

                          {isGeorgeThomas && isReported && (() => {
                            const isForwarded = rep.current_reporting_stage === 'forwarded_to_project_head' ||
                                                rep.current_reviewer_id === 21 ||
                                                (Array.isArray(rep.reporting_flow?.history) && rep.reporting_flow.history.some(h => h.by_id === 13 || h.forwarded_to === 'Pratheesh K S'));
                            if (isForwarded) {
                              return (
                                <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 flex items-center space-x-1">
                                  <Check className="w-3 h-3 text-indigo-500 shrink-0" />
                                  <span>Forwarded to Pratheesh K S</span>
                                </span>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => setForwardReportItem(rep)}
                                className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer flex items-center space-x-1.5 shadow-sm active:scale-95"
                                title="Forward report to Pratheesh K S (Interior & Exterior Project Head)"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                <span>Forward to Pratheesh K S</span>
                              </button>
                            );
                          })()}
                        </div>
                      </div>
                    ) : (
                      /* Personal Report Header */
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              isReported
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            }`}>
                              {rep.status}
                            </span>
                            <span className="text-xs text-slate-400 font-bold">
                              Target: {rep.target_date || 'N/A'} ({rep.shift || 'Day Shift'})
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-600 dark:text-cyan-300">
                              Personal Report
                            </span>
                          </div>
                          <h4 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                            {rep.title}
                          </h4>
                        </div>

                        {!isReported && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTaskForWorkReport(rep);
                              setWorkReportModalMode('submit_report');
                              setIsSubmitWorkReportOpen(true);
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs shadow-sm flex items-center space-x-1.5 active:scale-95 cursor-pointer self-start sm:self-center"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Submit Report</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Task Title & Description for Team reports */}
                    {isFromTeamMember && (
                      <div className="mb-2">
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {rep.title}
                        </h4>
                      </div>
                    )}

                    {rep.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mb-2">
                        {rep.description}
                      </p>
                    )}

                    {isReported && rep.report_summary && (
                      <div className="mt-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
                        <div className="font-extrabold text-emerald-700 dark:text-emerald-300 flex items-start gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                          <span>Work Report Summary: {rep.report_summary}</span>
                        </div>
                        {rep.report_details && (
                          <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap pl-5 text-[11px] leading-relaxed">
                            {rep.report_details}
                          </div>
                        )}
                        <div className="pt-2 border-t border-emerald-500/20 flex flex-wrap gap-4 text-[11px] text-slate-500">
                          <span>Hours Logged: <strong className="text-slate-800 dark:text-slate-200">{rep.hours_spent || 0} hrs</strong></span>
                          <span>Progress: <strong className="text-slate-800 dark:text-slate-200">{rep.progress_percent || 100}%</strong></span>
                          <span>Status: <strong className="capitalize text-slate-800 dark:text-slate-200">{(rep.report_status || '').replace('_', ' ')}</strong></span>
                          {rep.materials_used && <span>Materials: <strong className="text-slate-800 dark:text-slate-200">{rep.materials_used}</strong></span>}
                          {rep.obstacles_remarks && <span>Remarks: <strong className="text-slate-800 dark:text-slate-200">{rep.obstacles_remarks}</strong></span>}
                        </div>
                        {rep.selected_recipients && (() => {
                          try {
                            const list = typeof rep.selected_recipients === 'string'
                              ? JSON.parse(rep.selected_recipients)
                              : rep.selected_recipients;
                            if (Array.isArray(list) && list.length > 0) {
                              return (
                                <div className="pt-2 border-t border-emerald-500/20 flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="text-slate-400 font-bold">Recipients Sent To:</span>
                                  {list.map((rec, i) => {
                                    const isMe = Number(rec.id) === Number(activeUser?.id);
                                    return (
                                      <span
                                        key={i}
                                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                          isMe 
                                            ? 'bg-amber-500 text-slate-950 font-black shadow-xs' 
                                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                                        }`}
                                      >
                                        {rec.name} {isMe ? '(You)' : ''}
                                      </span>
                                    );
                                  })}
                                </div>
                              );
                            }
                          } catch (e) {}
                          return null;
                        })()}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div key={activeTab} className="space-y-4 animate-fade-slide">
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

          {/* ========================================================= */}
          {/* ASSIGNED BY ME: SENIOR PIPELINE & DESIGNER FILTER TOOLBAR */}
          {/* ========================================================= */}
          {activeTab === 'assigned' && (
            <div className="space-y-4 mb-4">
              {/* Pipeline Header & Metric Ribbon */}
              <div className={`p-4 sm:p-5 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
                isLight
                  ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
                  : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
              }`}>
                {/* Subtle Decorative Ambient Glow */}
                <div className={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
                  isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
                }`} />
                <div className={`absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
                  isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
                }`} />
                {/* Title & View Switcher */}
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center font-black shadow-md shadow-amber-500/20 shrink-0">
                      <Kanban className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
                          {isDirectSeniorDelegator ? `${myDeptLabel} Delegation Pipeline` : 'Delegated Tasks Pipeline'}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          Senior Oversight
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Track delegated tasks across pending work, reported obstacles, and delivered designs.
                      </p>
                    </div>
                  </div>

                  {/* View Switcher: Pipeline Board vs Grid View */}
                  <div className="flex items-center space-x-2 self-start sm:self-auto">
                    <div className={`p-1 rounded-xl border flex items-center space-x-1 ${
                      isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-[#30363d]'
                    }`}>
                      <button
                        type="button"
                        onClick={() => setAssignedViewMode('pipeline')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                          assignedViewMode === 'pipeline'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                        }`}
                        title="Kanban Pipeline Board"
                      >
                        <Columns className="w-3.5 h-3.5" />
                        <span>Pipeline Board</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignedViewMode('grid')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                          assignedViewMode === 'grid'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                        }`}
                        title="Grid View"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Grid View</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Pipeline Stage Metric Cards: Click to open dedicated popup window */}
                <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {/* 1. All Tasks */}
                  <button
                    type="button"
                    onClick={() => setStageModalKey('all')}
                    className={`p-3 rounded-2xl border text-left transition relative cursor-pointer active:scale-98 select-none group ${
                      isLight 
                        ? 'bg-slate-50/80 border-slate-200 hover:border-amber-400 hover:bg-slate-100 hover:shadow-xs' 
                        : 'bg-[#21262d]/50 border-[#30363d] hover:border-amber-500/60 hover:bg-[#21262d] hover:shadow-xs'
                    }`}
                    title="Click to open All Delegated Tasks popup window"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">All Delegated</span>
                      <div className="flex items-center space-x-1">
                        <Layers className="w-3.5 h-3.5 text-amber-500" />
                        <Maximize2 className="w-3 h-3 text-slate-400 group-hover:text-amber-500 transition" />
                      </div>
                    </div>
                    <div className="text-xl font-heading font-black text-slate-900 dark:text-white">
                      {assignedPipelineMetrics.all}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">Total in pipeline</div>
                  </button>

                  {/* 2. Pending Tasks */}
                  <button
                    type="button"
                    onClick={() => setStageModalKey('pending')}
                    className={`p-3 rounded-2xl border text-left transition relative cursor-pointer active:scale-98 select-none group ${
                      isLight 
                        ? 'bg-slate-50/80 border-slate-200 hover:border-amber-400 hover:bg-slate-100 hover:shadow-xs' 
                        : 'bg-[#21262d]/50 border-[#30363d] hover:border-amber-500/60 hover:bg-[#21262d] hover:shadow-xs'
                    }`}
                    title="Click to open Pending Tasks popup window"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Pending Tasks</span>
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <Maximize2 className="w-3 h-3 text-slate-400 group-hover:text-amber-500 transition" />
                      </div>
                    </div>
                    <div className="text-xl font-heading font-black text-amber-600 dark:text-amber-400">
                      {assignedPipelineMetrics.pending}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">Active & queued</div>
                  </button>

                  {/* 3. Issue Reports */}
                  <button
                    type="button"
                    onClick={() => setStageModalKey('issues')}
                    className={`p-3 rounded-2xl border text-left transition relative cursor-pointer active:scale-98 select-none group ${
                      isLight 
                        ? 'bg-rose-50/40 border-rose-200/80 hover:border-rose-400 hover:bg-rose-50 hover:shadow-xs' 
                        : 'bg-rose-950/20 border-rose-900/50 hover:border-rose-500/60 hover:bg-rose-950/30 hover:shadow-xs'
                    }`}
                    title="Click to open Issue Reports popup window"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-black text-rose-600 dark:text-rose-400">Issue Reports</span>
                      <div className="flex items-center space-x-1">
                        <AlertTriangle className={`w-3.5 h-3.5 text-rose-500 ${assignedPipelineMetrics.issues > 0 ? 'animate-pulse' : ''}`} />
                        <Maximize2 className="w-3 h-3 text-slate-400 group-hover:text-rose-500 transition" />
                      </div>
                    </div>
                    <div className="text-xl font-heading font-black text-rose-600 dark:text-rose-400">
                      {assignedPipelineMetrics.issues}
                    </div>
                    <div className="text-[10px] text-rose-500/80 font-medium">Reported obstacles</div>
                  </button>

                  {/* 4. Delivered / Completed */}
                  <button
                    type="button"
                    onClick={() => setStageModalKey('completed')}
                    className={`p-3 rounded-2xl border text-left transition relative cursor-pointer active:scale-98 select-none group ${
                      isLight 
                        ? 'bg-slate-50/80 border-slate-200 hover:border-emerald-400 hover:bg-slate-100 hover:shadow-xs' 
                        : 'bg-[#21262d]/50 border-[#30363d] hover:border-emerald-500/60 hover:bg-[#21262d] hover:shadow-xs'
                    }`}
                    title="Click to open Delivered Tasks popup window"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Delivered</span>
                      <div className="flex items-center space-x-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <Maximize2 className="w-3 h-3 text-slate-400 group-hover:text-emerald-500 transition" />
                      </div>
                    </div>
                    <div className="text-xl font-heading font-black text-emerald-600 dark:text-emerald-400">
                      {assignedPipelineMetrics.completed}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">Finished work</div>
                  </button>
                </div>

                {/* Filter Controls Bar: Designer Picker & Search */}
                <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Designer Filter Dropdown */}
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center space-x-1">
                        <Filter className="w-3.5 h-3.5 text-amber-500" />
                        <span>Designer:</span>
                      </span>
                      <select
                        value={assignedDesignerFilter}
                        onChange={(e) => setAssignedDesignerFilter(e.target.value)}
                        className={`py-1.5 px-3 rounded-xl text-xs font-bold border focus:outline-none focus:border-amber-500 transition cursor-pointer ${
                          isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-900 border-[#30363d] text-slate-200'
                        }`}
                      >
                        <option value="all">All Assigned Tasks ({assignedByMeTasks.length})</option>
                        <option value="colleagues">Delegated to Colleagues ({assignedByMeTasks.filter(t => Number(t.user_id) !== Number(designer?.id)).length})</option>
                        <option value="self">Self-Assigned Tasks ({assignedByMeTasks.filter(t => Number(t.user_id) === Number(designer?.id)).length})</option>
                        <optgroup label={isDirectSeniorDelegator ? `${myDeptLabel} Colleagues` : "Filter by Colleague"}>
                          {(isDirectSeniorDelegator ? departmentDelegates : safeDesigners.filter(d => Number(d.id) !== Number(designer?.id)))
                            .map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.specialization || d.department || `${myDeptLabel} Designer`})
                              </option>
                            ))}
                        </optgroup>
                      </select>
                    </div>

                    {/* Quick Active Filter Reset Button if filtered */}
                    {(assignedDesignerFilter !== 'all' || assignedPipelineStage !== 'all' || assignedSearchQuery.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssignedDesignerFilter('all');
                          setAssignedPipelineStage('all');
                          setAssignedSearchQuery('');
                        }}
                        className="text-xs font-bold text-amber-500 hover:text-amber-600 hover:underline px-2 py-1 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>

                  {/* Task Search Bar */}
                  <div className="relative min-w-[220px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search task or designer..."
                      value={assignedSearchQuery}
                      onChange={(e) => setAssignedSearchQuery(e.target.value)}
                      className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium border focus:outline-none focus:border-amber-500 transition ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-[#30363d]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'assigned' && assignedViewMode === 'pipeline' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-4">
              {pipelineColumns.map((col) => {
                return (
                  <div
                    key={col.id}
                    onDragOver={canDragAndDrop ? (e) => handlePipelineDragOver(e, col.id) : undefined}
                    onDragLeave={canDragAndDrop ? (e) => handlePipelineDragLeave(e, col.id) : undefined}
                    onDrop={canDragAndDrop ? (e) => handlePipelineDrop(e, col.id) : undefined}
                    className={`rounded-2xl border p-4 flex flex-col space-y-3 transition-all duration-200 ${
                      dragOverPipelineColId === col.id
                        ? 'ring-2 ring-amber-500/80 border-amber-400 bg-amber-500/10 shadow-lg scale-[1.01]'
                        : isLight ? 'bg-slate-50/60 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                    }`}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-800 select-none">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotColor}`} />
                        <div className="min-w-0">
                          <h4 className="text-xs font-black font-heading truncate text-slate-900 dark:text-white">
                            {col.title}
                          </h4>
                          <p className="text-[10px] text-slate-400 truncate">{col.subtitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1.5 shrink-0">
                        {dragOverPipelineColId === col.id && canDragAndDrop && (
                          <span className="text-[10px] font-bold text-amber-500 animate-pulse hidden sm:inline">
                            (Drop here)
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${col.badgeBg}`}>
                          {col.tasks.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setStageModalKey(col.id)}
                          className={`p-1 rounded-lg border transition cursor-pointer ${
                            isLight
                              ? 'bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-400 hover:text-amber-600 border-slate-200 shadow-2xs'
                              : 'bg-slate-800 hover:bg-slate-700 hover:border-amber-500 text-slate-400 hover:text-amber-400 border-slate-700 shadow-2xs'
                          }`}
                          title={`Open ${col.title} in dedicated popup window`}
                        >
                          <Maximize2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Cards container */}
                    <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-280px)] pr-0.5">
                      {col.tasks.length === 0 ? (
                        <div className={`py-12 px-4 rounded-xl border border-dashed text-center transition-all ${
                          dragOverPipelineColId === col.id
                            ? 'border-amber-400 bg-amber-500/15'
                            : isLight ? 'bg-white border-slate-200 text-slate-400' : 'bg-slate-900/40 border-slate-800 text-slate-500'
                        }`}>
                          <p className="text-xs font-semibold">
                            {canDragAndDrop ? `Drop tasks here to mark as ${col.title}` : 'No tasks in this stage'}
                          </p>
                        </div>
                      ) : (
                        col.tasks.map((task) => {
                          const isCompleted = task.status === 'completed';
                          const isIncomplete = task.status === 'incomplete';
                          const isRunning = task.timer_status === 'running';
                          const isPaused = task.timer_status === 'paused';
                          const activeSec = getTaskActiveSeconds(task);
                          const myActiveSec = getTaskActiveSecondsForUser(task, designer?.id);
                          const hasOtherContributors = task.delegated_by_id || (Array.isArray(task.time_logs) && task.time_logs.some(l => l && Number(l.user_id) !== Number(designer?.id)));
                          const isTransferredToMe = hasOtherContributors && Number(task.user_id) === Number(designer?.id);
                          const displaySec = isTransferredToMe ? myActiveSec : activeSec;
                          const deadlineInfo = getTaskDeadlineInfo(task);
                          const hasReason = task.reason && String(task.reason).trim() !== '';

                          return (
                            <div
                              key={task.id}
                              draggable={canDragAndDrop}
                              onDragStart={canDragAndDrop ? (e) => handlePipelineDragStart(e, task) : undefined}
                              onDragEnd={canDragAndDrop ? handlePipelineDragEnd : undefined}
                              onClick={() => setSelectedDetailsTask(task)}
                              className={`p-3.5 rounded-2xl border transition-all duration-200 shadow-2xs flex flex-col justify-between space-y-2.5 group hover:scale-[1.01] ${
                                canDragAndDrop ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                              } ${
                                draggedPipelineTaskId === task.id ? 'opacity-40 scale-95 ring-2 ring-amber-500 shadow-xl' : ''
                              } ${
                                col.id === 'issues'
                                  ? (isLight ? 'bg-rose-50/70 border-rose-300 ring-1 ring-rose-200' : 'bg-rose-950/40 border-rose-800 ring-1 ring-rose-700/50')
                                  : isRunning
                                  ? (isLight ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20' : 'border-emerald-600 bg-emerald-950/40')
                                  : isCompleted
                                  ? (isLight ? 'bg-white/80 border-slate-200 opacity-90' : 'border-slate-800 bg-slate-900/60 opacity-80')
                                  : (isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-slate-900/90 border-slate-800 hover:border-slate-700')
                              }`}
                            >
                              {/* Card Top: Priority, Drag Handle & Edit */}
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center space-x-1.5 shrink-0">
                                  {canDragAndDrop && (
                                    <span 
                                      className="text-slate-400 group-hover:text-amber-500 transition cursor-grab active:cursor-grabbing" 
                                      title="Drag and drop task across stages"
                                    >
                                      <GripVertical className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                  {getPriorityBadge(task.priority)}
                                </div>
                                <div className="flex items-center space-x-1 shrink-0">
                                  {isRunning && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-600 text-white animate-pulse flex items-center space-x-1">
                                      <span>● Live</span>
                                    </span>
                                  )}
                                  {isPaused && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                      Paused
                                    </span>
                                  )}
                                  {onOpenTaskModal && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenTaskModal(null, task);
                                      }}
                                      className={`p-1 rounded-lg border transition ${
                                        isLight
                                          ? 'bg-slate-100 hover:bg-amber-50 hover:border-amber-300 text-slate-500 hover:text-amber-600 border-slate-200'
                                          : 'bg-slate-800 hover:bg-amber-950/40 hover:border-amber-500 text-slate-400 hover:text-amber-400 border-slate-700'
                                      }`}
                                      title="Edit task specifications, priority, deadline, or assigned colleague"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                    </button>
                                  )}
                                  {canDelete && onDeleteTask && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteTask(task.id);
                                      }}
                                      className="p-1 rounded-lg border border-transparent hover:border-rose-500/30 text-slate-400 hover:text-rose-600 transition"
                                      title="Delete task permanently (Senior Designer)"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Assigned Designer & Multi-Layer Assigner / Delegator Attribution */}
                              <div className="space-y-1">
                                <div className="flex items-center space-x-1.5 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[11px] font-bold">
                                  <UserCheck className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                  <span className="truncate">
                                    {Number(task.user_id) === Number(designer?.id) ? `Myself (${designer.name})` : (safeDesigners.find(d => Number(d.id) === Number(task.user_id))?.name || task.assigned_to_name || task.user_name || 'Colleague')}
                                  </span>
                                </div>
                                {(() => {
                                  const info = getTaskAssignmentInfo(task);
                                  if (info.hasTwoLayers) {
                                    return (
                                      <div className="flex flex-col gap-0.5 px-1 py-0.5 rounded bg-slate-100/80 dark:bg-slate-800/80 text-[10px] text-slate-600 dark:text-slate-300">
                                        <div className="flex items-center space-x-1 truncate font-medium">
                                          <span className="opacity-70 text-[9px] uppercase">Manager:</span>
                                          <strong className="text-slate-800 dark:text-slate-100 truncate">{info.assignerName}</strong>
                                          {info.assignerRole && <span className="opacity-60 text-[9px] truncate">({info.assignerRole})</span>}
                                        </div>
                                        <div className="flex items-center space-x-1 truncate font-medium text-amber-700 dark:text-amber-300">
                                          <span className="opacity-75 text-[9px] uppercase">Via Senior:</span>
                                          <strong className="truncate">{info.delegatorName}</strong>
                                        </div>
                                      </div>
                                    );
                                  } else if (info.assignerName && Number(task.assigned_by_id) !== Number(designer?.id)) {
                                    return (
                                      <div className="flex items-center space-x-1 text-[10px] text-slate-500 dark:text-slate-400 px-1 font-medium truncate">
                                        <span className="opacity-75">By:</span>
                                        <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">{info.assignerName}</span>
                                        {info.assignerRole && (
                                          <span className="text-[9px] opacity-75 truncate">({info.assignerRole})</span>
                                        )}
                                      </div>
                                    );
                                  } else if (info.delegatorName) {
                                    return (
                                      <div className="flex items-center space-x-1 text-[10px] text-amber-700 dark:text-amber-300 px-1 font-medium truncate">
                                        <span className="opacity-75">Delegated by:</span>
                                        <span className="font-semibold truncate">{info.delegatorName}</span>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>

                              {/* Title & Description */}
                              <div>
                                <h5 className={`text-xs font-extrabold leading-snug group-hover:text-amber-500 transition line-clamp-2 ${
                                  isCompleted ? 'line-through text-slate-400' : (isLight ? 'text-slate-900' : 'text-slate-100')
                                }`}>
                                  {task.title}
                                </h5>
                                {task.description && (
                                  <p className={`text-[11px] mt-1 line-clamp-2 leading-relaxed ${
                                    isLight ? 'text-slate-500' : 'text-slate-400'
                                  }`}>
                                    {task.description}
                                  </p>
                                )}
                              </div>

                              {/* Deadline Badge */}
                              {deadlineInfo && (
                                <div className="flex items-center justify-between text-[10px] p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
                                  <span className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 truncate">
                                    <Clock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                                    <span className="truncate">{deadlineInfo.formattedDeadline}</span>
                                  </span>
                                  <span className={`px-1.5 py-0.2 rounded font-mono font-bold shrink-0 ${
                                    deadlineInfo.isOverdue
                                      ? 'bg-rose-500 text-white animate-pulse'
                                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                  }`}>
                                    {deadlineInfo.countdownText}
                                  </span>
                                </div>
                              )}

                              {/* Prominent Alert Box if incomplete, has obstacle, or reopened continuation */}
                              {(isIncomplete || hasReason) && (
                                <div className={`p-2 rounded-xl border text-[11px] space-y-1 ${
                                  task.reason && task.reason.startsWith('Reopened on')
                                    ? isLight ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-amber-950/50 border-amber-800 text-amber-200'
                                    : isLight ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-rose-950/50 border-rose-800 text-rose-200'
                                }`}>
                                  <div className={`flex items-center space-x-1 font-bold text-[10px] uppercase tracking-wider ${
                                    task.reason && task.reason.startsWith('Reopened on')
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}>
                                    {task.reason && task.reason.startsWith('Reopened on') ? (
                                      <RotateCcw className="w-3 h-3 shrink-0" />
                                    ) : (
                                      <AlertTriangle className="w-3 h-3 shrink-0 animate-pulse" />
                                    )}
                                    <span>{task.reason && task.reason.startsWith('Reopened on') ? 'Reopened for Continuation' : 'Reported Obstacle'}</span>
                                  </div>
                                  <p className="italic text-[11px] font-medium leading-snug">
                                    "{task.reason || 'Colleague marked this task incomplete.'}"
                                  </p>
                                </div>
                              )}

                              {/* Card Footer: Active Time & Details Button */}
                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1 text-[11px]">
                                <div className="flex flex-col">
                                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                                    {formatSeconds(displaySec)}
                                  </span>
                                  {isTransferredToMe && (
                                    <span className="text-[9px] font-semibold text-purple-600 dark:text-purple-400">
                                      Total: {formatSeconds(activeSec)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center space-x-1.5">
                                  {(col.id === 'completed' || col.id === 'issues' || task.status === 'completed' || task.status === 'incomplete') && canReopenCompletedTask(activeUser, task) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handlePromptReopen(task);
                                      }}
                                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold border transition flex items-center space-x-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 cursor-pointer active:scale-95"
                                      title="Reopen for client revisions (continue tracking time)"
                                    >
                                      <RotateCcw className="w-2.5 h-2.5" />
                                      <span>Reopen</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedDetailsTask(task);
                                    }}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition flex items-center space-x-1 cursor-pointer ${
                                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                                    }`}
                                  >
                                    <Eye className="w-2.5 h-2.5" />
                                    <span>Details</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedTasks.length === 0 ? (
                <div class={`col-span-full border rounded-2xl p-16 text-center ${
                  isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
                }`}>
                  <div class={`h-12 w-12 rounded-xl flex items-center justify-center mx-auto mb-3 ${
                    activeTab === 'assigned'
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                      : 'bg-amber-50 dark:bg-slate-800 text-amber-600 dark:text-amber-400'
                  }`}>
                    {activeTab === 'assigned' ? <Send class="w-6 h-6" /> : <CheckSquare class="w-6 h-6" />}
                  </div>
                  <h3 class={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    {activeTab === 'assigned'
                      ? (assignedDesignerFilter !== 'all' || assignedPipelineStage !== 'all' || assignedSearchQuery.trim()
                        ? 'No Matching Delegated Tasks'
                        : 'No Tasks Delegated Yet')
                      : 'No tasks in this view'}
                  </h3>
                  <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto font-medium">
                    {activeTab === 'assigned'
                      ? (assignedDesignerFilter !== 'all' || assignedPipelineStage !== 'all' || assignedSearchQuery.trim()
                        ? 'No tasks found matching your designer or pipeline filter. Try resetting your filters.'
                        : "You haven't assigned any tasks to other team members yet. Click below to delegate a task across Interior or Exterior teams.")
                      : activeTab === 'today'
                      ? "You have no tasks assigned for today yet. Your front office manager or senior designers will add tasks if needed."
                      : "No upcoming or completed tasks found."}
                  </p>
                  {activeTab === 'assigned' && (
                    <div className="flex items-center justify-center gap-2 mt-4">
                      {(assignedDesignerFilter !== 'all' || assignedPipelineStage !== 'all' || assignedSearchQuery.trim()) && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssignedDesignerFilter('all');
                            setAssignedPipelineStage('all');
                            setAssignedSearchQuery('');
                          }}
                          className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                      {onOpenTaskModal && (
                        <button
                          onClick={() => onOpenTaskModal()}
                          class="mt-0 px-4 py-2 btn-premium-primary text-white rounded-xl text-xs font-bold shadow-md transition flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                        >
                          <Plus class="w-4 h-4" />
                          <span>Assign Task to Colleague</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                displayedTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const isIncomplete = task.status === 'incomplete';
            const isRunning = task.timer_status === 'running';
            const isPaused = task.timer_status === 'paused';

            const activeSec = getTaskActiveSeconds(task);
            const myActiveSec = getTaskActiveSecondsForUser(task, designer?.id);
            const hasOtherContributors = task.delegated_by_id || (Array.isArray(task.time_logs) && task.time_logs.some(l => l && Number(l.user_id) !== Number(designer?.id)));
            const isTransferredToMe = hasOtherContributors && Number(task.user_id) === Number(designer?.id);
            const displaySec = isTransferredToMe ? myActiveSec : activeSec;

            return (
              <div
                key={task.id}
                class={`rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 shadow-xs flex flex-col justify-between h-full ios-card-interactive ${
                  isRunning
                    ? (isLight ? 'bg-white/95 border-emerald-500 ring-2 ring-emerald-500/20' : 'border-emerald-600 bg-emerald-950/40 glow-emerald animate-live-pulse')
                    : isCompleted
                    ? (isLight ? 'bg-slate-50/90 border-slate-200 opacity-90' : 'border-slate-800 bg-slate-900/60 opacity-80')
                    : isIncomplete
                    ? (isLight ? 'bg-rose-50/50 border-rose-200' : 'border-rose-800/60 bg-rose-950/30 glow-rose')
                    : task.is_midday
                    ? (isLight ? 'bg-amber-50/50 border-amber-200' : 'border-amber-800/50 bg-slate-900 glow-amber')
                    : (isLight ? 'bg-white/95 border-slate-200 hover:border-slate-300' : 'bg-slate-900/90 border-slate-800 hover:border-slate-700')
                }`}
              >
                <div 
                  onClick={() => setSelectedDetailsTask(task)}
                  class="flex-1 flex flex-col space-y-2.5 cursor-pointer group/card"
                  title="Click anywhere on card to open full task details modal"
                >
                  
                  {/* Priority & Status Badges */}
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="shrink-0">
                      {getPriorityBadge(task.priority)}
                    </div>

                    <div class="flex items-center space-x-1 flex-wrap gap-1">
                      {task.is_midday === 1 && (
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-amber-950 uppercase tracking-wider shrink-0">
                          Mid-Day Push
                        </span>
                      )}

                      {isRunning && (
                        <span class="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-600 text-white animate-pulse flex items-center space-x-1 shrink-0">
                          <span>● Live Working</span>
                        </span>
                      )}

                      {isPaused && (
                        <span class="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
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
                          class={`p-1 rounded-md border transition ${
                            isLight
                              ? 'bg-slate-100 hover:bg-amber-50 hover:border-amber-300 text-slate-500 hover:text-amber-600 border-slate-200'
                              : 'bg-slate-800 hover:bg-amber-950/40 hover:border-amber-500 text-slate-400 hover:text-amber-400 border-slate-700'
                          }`}
                          title="Edit Task Details"
                        >
                          <Edit3 class="w-3 h-3" />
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
                        ? 'bg-amber-50/80 border-amber-200 text-amber-900' 
                        : 'bg-amber-950/30 border-amber-800/60 text-amber-200',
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
                      notice: 'bg-amber-600 text-white font-bold shadow-xs',
                      normal: isLight ? 'bg-slate-200 text-slate-800 font-bold' : 'bg-slate-700 text-white font-bold',
                      completed: 'bg-emerald-600 text-white font-bold',
                    };

                    return (
                      <div className={`py-1.5 px-2.5 rounded-xl border flex items-center justify-between gap-1.5 text-[11px] transition-all ${
                        urgencyStyles[urgency] || urgencyStyles.normal
                      }`}>
                        <div className="flex items-center space-x-1.5 min-w-0">
                          <Clock className={`w-3 h-3 shrink-0 ${
                            isOverdue ? 'text-rose-600 dark:text-rose-400' : urgency === 'critical' ? 'text-rose-500 animate-pulse' : urgency === 'warning' ? 'text-amber-500' : 'text-amber-500'
                          }`} />
                          <div className="truncate">
                            <span className="text-[10px] font-medium opacity-75 mr-1">Deadline:</span>
                            <strong className="font-heading font-extrabold text-[11px]">{formattedDeadline}</strong>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono tracking-tight shrink-0 flex items-center space-x-1 ${
                          badgeStyles[urgency] || badgeStyles.normal
                        }`}>
                          {isOverdue && <AlertTriangle className="w-2.5 h-2.5 mr-0.5 inline shrink-0" />}
                          <span>{countdownText}</span>
                        </span>
                      </div>
                    );
                  })()}

                  {/* Senior Designer Delegation attribution / Assignee information */}
                  {(() => {
                    const info = getTaskAssignmentInfo(task);
                    if (activeTab === 'assigned') {
                      return (
                        <div class="flex flex-wrap items-center gap-1.5">
                          <div class="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[10px] font-bold w-fit">
                            <UserCheck class="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>Assigned To: <span class="font-extrabold underline">{Number(task.user_id) === Number(designer?.id) ? `Myself (${designer.name})` : (safeDesigners.find(d => Number(d.id) === Number(task.user_id))?.name || task.assigned_to_name || task.user_name || 'Team Colleague')}</span></span>
                          </div>
                          {info.hasTwoLayers ? (
                            <div class="flex items-center gap-1.5 flex-wrap">
                              <div class="flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 w-fit">
                                <span class="opacity-75">Manager:</span>
                                <strong class="font-semibold text-slate-800 dark:text-slate-100">{info.assignerName}</strong>
                                {info.assignerRole && (
                                  <span class="text-[9px] opacity-75">({info.assignerRole})</span>
                                )}
                              </div>
                              <div class="flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-800 dark:text-amber-200 border border-amber-500/20 w-fit">
                                <span class="opacity-75">Via Senior:</span>
                                <strong class="font-semibold">{info.delegatorName}</strong>
                              </div>
                            </div>
                          ) : info.assignerName ? (
                            <div class="flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 w-fit">
                              <span class="opacity-75">By:</span>
                              <strong class="font-semibold text-slate-800 dark:text-slate-100">{info.assignerName}</strong>
                              {info.assignerRole && (
                                <span class="text-[9px] opacity-75">({info.assignerRole})</span>
                              )}
                            </div>
                          ) : null}
                        </div>
                      );
                    } else {
                      if (info.hasTwoLayers) {
                        return (
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <div class="flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 w-fit">
                              <span class="opacity-70">Assigned by:</span>
                              <strong class="font-semibold text-slate-800 dark:text-slate-100">{info.assignerName}</strong>
                              {info.assignerRole && (
                                <span class="text-[9px] opacity-75">({info.assignerRole})</span>
                              )}
                            </div>
                            <div class="flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/10 text-amber-800 dark:text-amber-200 border border-amber-500/20 w-fit">
                              <span class="opacity-70">Via Senior:</span>
                              <strong class="font-semibold">{info.delegatorName}</strong>
                            </div>
                          </div>
                        );
                      } else if (info.assignerName) {
                        return (
                          <div class="flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 w-fit">
                            <span class="opacity-70">Assigned by:</span>
                            <strong class="font-semibold text-slate-800 dark:text-slate-100">{info.assignerName}</strong>
                            {info.assignerRole && (
                              <span class="text-[9px] opacity-75">({info.assignerRole})</span>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }
                  })()}

                  {/* Title & Specs */}
                  <div className="min-h-[2.25rem] flex flex-col justify-start">
                    <h3 
                      class={`text-sm font-extrabold leading-snug group-hover/card:text-amber-500 transition line-clamp-2 ${
                        isCompleted 
                          ? 'line-through text-slate-400' 
                          : (isLight ? 'text-slate-900' : 'text-slate-100')
                      }`}
                      title={task.title?.replace(/^(\[[^\]]+\] .+) - Concept Design$/, '$1')}
                    >
                      {task.title?.replace(/^(\[[^\]]+\] .+) - Concept Design$/, '$1')}
                    </h3>

                    {task.description && (
                      <p 
                        class={`text-[11px] mt-1.5 leading-relaxed rounded-lg p-2 border font-medium cursor-default transition line-clamp-2 ${
                          isLight 
                            ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100' 
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                        title={task.description}
                      >
                        {task.description}
                      </p>
                    )}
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
                      class={`p-2.5 rounded-xl border space-y-1.5 text-[11px] font-mono font-semibold cursor-default select-text ${
                        isRunning 
                          ? (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-emerald-950/60 border-emerald-700 text-emerald-200')
                          : (isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800 text-slate-200')
                      }`}
                    >
                      <div class="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 border-b pb-1 border-slate-200 dark:border-slate-800">
                        <span class="flex items-center space-x-1">
                          <Clock class="w-3 h-3 text-amber-500" />
                          <span>Start: {startDisplay}</span>
                        </span>
                        <span class="flex items-center space-x-1">
                          <CheckCircle2 class="w-3 h-3 text-emerald-500" />
                          <span>{isCompleted ? 'Delivered:' : 'End / Pause:'} {endDisplay}</span>
                        </span>
                      </div>

                      <div class="flex items-center justify-between pt-0.5">
                        <span class="text-[10px] font-sans uppercase font-bold text-slate-400">
                          {isTransferredToMe ? 'My Work Duration:' : 'Total Work Duration:'}
                        </span>
                        <div class="text-right">
                          <span class="text-xs font-mono font-extrabold text-amber-600 dark:text-amber-400">
                            {formatSeconds(displaySec)}
                          </span>
                          {isTransferredToMe && (
                            <div class="text-[9px] font-bold text-slate-400 dark:text-slate-500">
                              Project Total: <span class="font-mono text-slate-600 dark:text-slate-300">{formatSeconds(activeSec)}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {logs.length > 0 && (
                        <div class="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 space-y-1.5">
                          <div class="flex items-center justify-between text-[9px] font-sans text-slate-500">
                            <span>Logged Sessions: <strong class="font-mono text-amber-600 dark:text-amber-400">{logs.length} {logs.length === 1 ? 'interval' : 'intervals'}</strong></span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setExpandedTaskSessions(prev => ({ ...prev, [task.id]: !prev[task.id] }));
                              }}
                              class="text-[9px] text-amber-500 font-bold hover:underline cursor-pointer flex items-center space-x-0.5"
                            >
                              <span>{expandedTaskSessions[task.id] ? 'Hide Intervals ▲' : 'View All Pauses & Intervals ▼'}</span>
                            </button>
                          </div>

                            {expandedTaskSessions[task.id] && (
                              <div class="rounded-lg border overflow-hidden mt-1 text-[10px] font-sans">
                                <table class="w-full text-left border-collapse">
                                  <thead>
                                    <tr class={`text-[9px] uppercase font-bold border-b ${
                                      isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800'
                                    }`}>
                                      <th class="py-1 px-2">#</th>
                                      <th class="py-1 px-2">Designer</th>
                                      <th class="py-1 px-2">Activity</th>
                                      <th class="py-1 px-2 font-mono">Start (IST)</th>
                                      <th class="py-1 px-2 font-mono">Pause / End (IST)</th>
                                      <th class="py-1 px-2 font-mono text-right">Duration</th>
                                    </tr>
                                  </thead>
                                  <tbody class={`divide-y ${isLight ? 'divide-slate-200 text-slate-700' : 'divide-slate-800 text-slate-300'}`}>
                                    {logs.map((s, sIdx) => {
                                      const isLive = !s.end_time && isRunning && (s.user_id ? Number(s.user_id) === Number(designer?.id) : true);
                                      const dur = s.duration_seconds || (isLive ? Math.max(0, Math.floor((Date.now() - new Date(s.start_time).getTime()) / 1000)) : 0);
                                      const logUid = s.user_id !== undefined && s.user_id !== null ? Number(s.user_id) : Number(task.user_id);
                                      const logAuthor = safeDesigners.find(d => Number(d.id) === logUid);
                                      const authorName = s.user_name || logAuthor?.name || (logUid === Number(task.user_id) ? task.user_name : 'Designer');
                                      const isOther = designer?.id && logUid !== Number(designer.id);
                                      return (
                                        <tr key={s.id || sIdx} class="hover:bg-amber-500/5">
                                          <td class="py-1 px-2 font-mono text-slate-400 text-[10px]">{sIdx + 1}</td>
                                          <td class="py-1 px-2 text-[10px] whitespace-nowrap">
                                            <span class={`px-1.5 py-0.2 rounded font-bold ${
                                              isOther 
                                                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30' 
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                            }`}>
                                              {authorName}
                                            </span>
                                          </td>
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
                                                  isLight ? 'bg-white border-amber-400 text-slate-800' : 'bg-[#161b22] border-amber-500 text-white'
                                                }`}
                                              >
                                                {workTypes.map(wt => (
                                                  <option key={wt} value={wt}>{wt}</option>
                                                ))}
                                                {s.activity_type === 'Lunch Break' && <option value="Lunch Break">Lunch Break</option>}
                                                {s.activity_type === 'Client Meeting' && <option value="Client Meeting">Client Meeting</option>}
                                                {s.activity_type === 'Tea Break' && <option value="Tea Break">Tea Break</option>}
                                                {s.activity_type === 'Boss Meeting' && <option value="Boss Meeting">Boss Meeting</option>}
                                                {s.activity_type === 'Workshop' && <option value="Workshop">Workshop</option>}
                                                {s.activity_type === 'Site Visit' && <option value="Site Visit">Site Visit</option>}
                                                {s.activity_type !== 'Client Meeting' && <option value="Client Meeting">Client Meeting</option>}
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
                                          <td class="py-1 px-2 font-mono text-amber-600 dark:text-amber-400 text-[10px] font-bold whitespace-nowrap">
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

                  {/* Non-Completion / Reopening Reason Box */}
                  {(isIncomplete || (task.reason && String(task.reason).trim() !== '')) && (
                    <div 
                      onClick={(e) => e.stopPropagation()}
                      className={`border rounded-xl p-2.5 text-[11px] space-y-0.5 ${
                        task.reason && task.reason.startsWith('Reopened on')
                          ? isLight ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-amber-950/40 border-amber-800/60 text-amber-200'
                          : isLight ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
                      }`}
                    >
                      <div className={`font-bold flex items-center space-x-1 text-[10px] ${
                        task.reason && task.reason.startsWith('Reopened on') ? 'text-amber-700 dark:text-amber-400' : 'text-rose-700 dark:text-rose-400'
                      }`}>
                        {task.reason && task.reason.startsWith('Reopened on') ? (
                          <RotateCcw className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        <span>{task.reason && task.reason.startsWith('Reopened on') ? 'Reopened for Continuation:' : 'Reported Issue / Reason:'}</span>
                      </div>
                      <p className={`italic text-[11px] font-medium leading-snug ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                        "{task.reason}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Live Timer Controls & Action Buttons (Pinned to Bottom with mt-auto) */}
                <div class="mt-auto pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2" onClick={(e) => e.stopPropagation()}>
                  
                  {Number(task.user_id) !== Number(designer?.id) ? (
                    <div className="space-y-1.5">
                      <div className={`py-1.5 px-2.5 rounded-xl border text-[11px] flex items-center justify-between ${
                        isLight ? 'bg-purple-50/70 border-purple-200 text-purple-900' : 'bg-purple-950/30 border-purple-800/50 text-purple-200'
                      }`}>
                        <div className="flex items-center space-x-1.5">
                          <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                          <span>Transferred to <strong>{task.user_name || 'Colleague'}</strong></span>
                        </div>
                        <span className="font-bold text-[10px] opacity-80">
                          {task.status === 'completed' ? 'Delivered' : isRunning ? 'In Progress' : 'Pending'}
                        </span>
                      </div>
                    </div>
                  ) : activeTab === 'assigned' ? (
                    <div class="space-y-2">
                      <div class={`py-1.5 px-2.5 rounded-xl border text-[11px] flex items-center justify-between ${
                        isRunning
                          ? (isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-emerald-950/40 border-emerald-800 text-emerald-200')
                          : isPaused
                          ? (isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-950/40 border-amber-800 text-amber-200')
                          : isCompleted
                          ? (isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-950/40 border-amber-800 text-amber-200')
                          : (isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300')
                      }`}>
                        <div class="flex items-center space-x-1.5">
                          <span class={`h-2 w-2 rounded-full ${
                            isRunning ? 'bg-emerald-500 animate-pulse' : isPaused ? 'bg-amber-500' : isCompleted ? 'bg-amber-500' : 'bg-slate-400'
                          }`} />
                          <span class="font-bold">
                            {isRunning ? 'Colleague Live on Clock' : isPaused ? 'Colleague Paused Work' : isCompleted ? 'Task Delivered' : 'Pending Start'}
                          </span>
                        </div>
                        <span class="font-mono font-bold text-[10px]">{formatSeconds(activeSec)}</span>
                      </div>

                      <div class="flex items-center gap-1.5">
                        {onOpenTaskModal && (isSenior || Number(task.assigned_by_id) === Number(designer.id)) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTaskModal(null, task);
                            }}
                            class="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center space-x-1 btn-premium-primary text-white shadow-xs active:scale-95 cursor-pointer"
                            title="Edit task specifications, priority, deadline, or assigned colleague"
                          >
                            <Edit3 class="w-3 h-3" />
                            <span>Edit Task</span>
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedDetailsTask(task)}
                          class={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center space-x-1 border active:scale-95 ${
                            isLight
                              ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                          }`}
                        >
                          <Eye class="w-3 h-3" />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  ) : !isCompleted ? (
                    <div className="space-y-2">
                      {/* Type of Work Selector Dropdown */}
                      <div className={`py-1.5 px-2.5 rounded-xl border flex items-center justify-between gap-1.5 shadow-2xs ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/90 border-slate-800'
                      }`}>
                        <label className="text-[10px] font-extrabold flex items-center space-x-1 shrink-0 text-slate-700 dark:text-slate-300">
                          <Layers className="w-3 h-3 text-amber-500" />
                          <span>Type:</span>
                        </label>
                        <div className="flex items-center gap-1 flex-1 min-w-0">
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
                              setSelectedWorkTypes((prev) => ({ ...prev, [task.id]: val }));
                              if (isRunning) {
                                const openLog = (task.time_logs || []).find((l) => !l.end_time);
                                if (openLog?.id) {
                                  handleUpdateLogActivity(openLog.id, val);
                                }
                              }
                            }}
                            className={`flex-1 min-w-0 py-1 px-2 rounded-lg text-[11px] font-bold border focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer transition ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-800 hover:border-amber-500'
                                : 'bg-[#161b22] border-slate-700 text-white hover:border-amber-400'
                            }`}
                            title="Select the Type of Work before starting or resuming work"
                          >
                            {workTypes.map((wt) => (
                              <option key={wt} value={wt}>
                                {wt}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setNewTypeTargetTaskId(task.id);
                              setAddTypeError('');
                              setNewTypeName('');
                              setIsAddTypeModalOpen(true);
                            }}
                            className={`px-1.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center space-x-0.5 shrink-0 active:scale-95 cursor-pointer border ${
                              isLight
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-600 border-amber-200'
                                : 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-400 border-amber-800'
                            }`}
                            title="Add a new custom type of work to the list"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTypeSearchQuery('');
                              setEditingTypeItem(null);
                              setIsManageTypesModalOpen(true);
                            }}
                            className={`px-1.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center space-x-0.5 shrink-0 active:scale-95 cursor-pointer border ${
                              isLight
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                : 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-400 border-amber-800'
                            }`}
                            title="Edit, rename, or delete types in this list"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isRunning ? (
                          <button
                            onClick={() => handleTimerAction(task.id, 'pause')}
                            className="flex-1 py-2 px-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 shadow-xs ios-btn-spring cursor-pointer"
                            title="Temporarily stop timer to switch tasks"
                          >
                            <Pause className="w-3.5 h-3.5" />
                            <span>Stop (Pause)</span>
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
                            className="flex-1 py-2 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 shadow-xs ios-btn-spring cursor-pointer"
                            title="Start or resume working on this task"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{isPaused ? 'Resume Work' : 'Start Work'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleTimerAction(task.id, 'complete')}
                          className="flex-1 py-2 px-2.5 btn-premium-primary text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 shadow-xs ios-btn-spring cursor-pointer"
                          title="Finish work and mark task fully complete"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete</span>
                        </button>
                      </div>

                      <div class="flex items-center gap-1.5">
                        {/* Report Issue Button */}
                        <button
                          onClick={() => onOpenReportModal(task)}
                          class={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition flex items-center justify-center space-x-1 ios-btn-spring ${
                            isIncomplete
                              ? 'bg-rose-600 text-white shadow-xs hover:bg-rose-700 font-bold'
                              : isLight
                              ? 'bg-rose-50/80 text-rose-700 hover:bg-rose-100 border border-rose-200/80'
                              : 'bg-rose-950/30 hover:bg-rose-900/40 text-rose-300 border border-rose-800/40'
                          }`}
                        >
                          <AlertTriangle class="w-3 h-3" />
                          <span>{isIncomplete ? 'Update Issue' : 'Report Issue'}</span>
                        </button>

                        {/* Delegate / Transfer Task to Colleague */}
                        <button
                          onClick={() => {
                            setTransferModalTask(task);
                            setTransferTargetUserId('');
                            setTransferReason('');
                            setTransferError('');
                          }}
                          class={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition flex items-center justify-center space-x-1 ios-btn-spring ${
                            isLight 
                              ? 'bg-amber-50/80 text-amber-800 hover:bg-amber-100 border border-amber-200/80' 
                              : 'bg-amber-950/30 hover:bg-amber-900/40 text-amber-300 border border-amber-800/40'
                          }`}
                        >
                          <Share2 class="w-3 h-3" />
                          <span>Transfer</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <div className="flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Delivered / Completed</span>
                      </div>
                      {canReopenCompletedTask(activeUser, task) && (
                        <button
                          type="button"
                          onClick={() => handlePromptReopen(task)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center space-x-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 active:scale-95 cursor-pointer shadow-2xs"
                          title="Reopen for client revisions & edits (preserves and continues time)"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>
                  )}

                </div>

              </div>
            );
          }))}
        </div>
      )}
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
            <div class={`p-2.5 rounded-xl border shrink-0 ${
              isDirectSeniorDelegator
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
            }`}>
              <Share2 class="w-5 h-5" />
            </div>
            <div>
              <h3 class={`text-base font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {isDirectSeniorDelegator ? 'Direct Work Transfer' : 'Delegate Task'}: "{transferModalTask.title}"
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {isDirectSeniorDelegator ? 'Directly reassign work to a colleague (Senior Designer Authority)' : 'Transfer work assignment to a colleague'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSendTransfer} class="space-y-4">
            {transferError && (
              <div class="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
                <AlertCircle class="w-4 h-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            {isDirectSeniorDelegator ? (
              <div class="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-950 dark:text-emerald-200">
                <span class="font-bold">Senior Designer Direct Authority:</span> As Senior {designer?.specialization || 'Designer'} ({designer?.name}), your work transfers are executed directly without requiring Front Office or Management approval.
              </div>
            ) : (
              <div class="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200">
                <span class="font-bold">Management Authorization Policy:</span> Transferring a task creates a pending request. Under company policy, Front Office Managers or Management staff must review and permit the work transfer before it is officially reassigned.
              </div>
            )}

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
                <optgroup label={`${myDeptLabel} Designers`}>
                  {departmentDelegates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.specialization})
                    </option>
                  ))}
                </optgroup>
                {otherDepartmentDelegates.length > 0 && (
                  <optgroup label={myDeptKey === 'interior' ? "Signage Designers" : "Interior & Exterior Designers"}>
                    {otherDepartmentDelegates.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {!isDirectSeniorDelegator && (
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
            )}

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
                class={`px-4 py-2 text-white rounded-xl text-xs font-bold shadow transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer ${
                  isDirectSeniorDelegator ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20' : 'btn-premium-primary'
                }`}
              >
                <Send class="w-3.5 h-3.5" />
                <span>
                  {isSubmittingTransfer 
                    ? (isDirectSeniorDelegator ? 'Transferring Directly...' : 'Submitting Request...') 
                    : (isDirectSeniorDelegator ? 'Transfer Task Directly' : 'Submit Transfer for Management Approval')}
                </span>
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
          currentUser={activeUser}
          onRespondTransfer={onRespondTransfer}
          onClose={() => {
            setSelectedDetailsTask(null);
            setSelectedDetailsTransfer(null);
          }}
          onEditTask={
            onOpenTaskModal && (isSenior || (selectedDetailsTask && Number(selectedDetailsTask.assigned_by_id) === Number(designer.id)))
              ? (task) => {
                  setSelectedDetailsTask(null);
                  onOpenTaskModal(task.user_id, task);
                }
              : null
          }
          onUpdateTaskStatus={onUpdateTaskStatus}
          onReopenTask={(taskOrId, reason) => handleExecuteReopen(taskOrId, reason)}
          onDeleteTask={onDeleteTask}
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
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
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
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
                    : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                }`}
              />
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              This new type will be permanently stored and instantly accessible to all designers and managers across the system.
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
                className="px-5 py-2 btn-premium-primary text-white rounded-xl text-xs font-bold shadow-md transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer active:scale-95"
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
                className={`flex-1 px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
                    : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                }`}
              />
              <button
                type="submit"
                disabled={quickAddSaving || !quickAddName.trim()}
                className="px-3.5 py-2 btn-premium-primary text-white rounded-xl text-xs font-bold transition flex items-center space-x-1 shrink-0 active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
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
                className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500 ${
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
                          ? (isLight ? 'bg-amber-50/80' : 'bg-amber-950/40')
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
                              className={`w-full px-2.5 py-1 rounded-lg text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                                isLight ? 'bg-white border-amber-400 text-slate-900' : 'bg-[#161b22] border-amber-500 text-white'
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
                                  ? 'bg-white hover:bg-amber-50 text-amber-600 border-slate-200 hover:border-amber-300'
                                  : 'bg-slate-800 hover:bg-amber-900/40 text-amber-400 border-slate-700'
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
              <span>Edits automatically sync to all designers and task history.</span>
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

      {/* Pipeline Stage Dedicated Pop-up Window */}
      {stageModalData && (
        <AnimatedModal
          isOpen={true}
          onClose={() => setStageModalKey(null)}
          theme={theme}
          maxWidth="max-w-4xl"
        >
          <div className="space-y-4">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 pr-8">
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-2xl border shrink-0 ${
                  stageModalData.key === 'issues' 
                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                    : stageModalData.key === 'completed'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                }`}>
                  <stageModalData.icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className={`text-base sm:text-lg font-heading font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {stageModalData.title}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-black border ${stageModalData.badgeColor}`}>
                      {stageModalData.tasks.length} {stageModalData.tasks.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {stageModalData.subtitle}
                  </p>
                </div>
              </div>
            </div>

            {/* Stage Tasks List */}
            <div className="space-y-3 max-h-[62vh] overflow-y-auto pr-1">
              {stageModalData.tasks.length === 0 ? (
                <div className={`py-12 px-6 rounded-2xl border border-dashed text-center ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-400' : 'bg-slate-900/40 border-slate-800 text-slate-500'
                }`}>
                  <stageModalData.icon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No tasks in this stage</p>
                  <p className="text-xs text-slate-400 mt-0.5">There are currently no delegated tasks matching this filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {stageModalData.tasks.map((task) => {
                    const isCompleted = task.status === 'completed';
                    const isIncomplete = task.status === 'incomplete';
                    const isRunning = task.timer_status === 'running';
                    const isPaused = task.timer_status === 'paused';
                    const activeSec = getTaskActiveSeconds(task);
                    const deadlineInfo = getTaskDeadlineInfo(task);
                    const hasReason = task.reason && String(task.reason).trim() !== '';

                    return (
                      <div
                        key={task.id}
                        className={`p-4 rounded-2xl border transition-all duration-200 shadow-2xs flex flex-col justify-between h-full space-y-3 ${
                          stageModalData.key === 'issues' || isIncomplete || hasReason
                            ? (isLight ? 'bg-rose-50/60 border-rose-200 hover:border-rose-300' : 'bg-rose-950/30 border-rose-900/60')
                            : isRunning
                            ? (isLight ? 'bg-white border-emerald-500 shadow-emerald-500/5' : 'bg-slate-900 border-emerald-600')
                            : isLight ? 'bg-white border-slate-200 hover:border-slate-300' : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        {/* Top: Priority & Designer */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-1.5">
                            {getPriorityBadge(task.priority)}
                            {isRunning && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-600 text-white animate-pulse">
                                ● Live Running
                              </span>
                            )}
                            {isPaused && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                Paused
                              </span>
                            )}
                          </div>

                          <div className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[11px] font-bold">
                            <UserCheck className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="truncate max-w-[120px]">
                              {safeDesigners.find(d => Number(d.id) === Number(task.user_id))?.name || task.assigned_to_name || 'Colleague'}
                            </span>
                          </div>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <h4 className={`text-sm font-heading font-black leading-snug ${
                            isCompleted ? 'line-through text-slate-400' : (isLight ? 'text-slate-900' : 'text-white')
                          }`}>
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className={`text-xs mt-1 line-clamp-2 leading-relaxed ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}>
                              {task.description}
                            </p>
                          )}
                        </div>

                        {/* Obstacle box if reported */}
                        {(isIncomplete || hasReason) && (
                          <div className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                            isLight ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-rose-950/60 border-rose-800 text-rose-200'
                          }`}>
                            <div className="flex items-center space-x-1.5 font-bold text-rose-600 dark:text-rose-400 text-[10px] uppercase tracking-wider">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                              <span>Reported Obstacle</span>
                            </div>
                            <p className="italic text-xs font-medium">
                              "{task.reason || 'Colleague marked this task incomplete.'}"
                            </p>
                          </div>
                        )}

                        {/* Deadline & Duration info */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                          <div className="flex items-center space-x-1 text-slate-500 dark:text-slate-400">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span>Duration:</span>
                            <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                              {formatSeconds(activeSec)}
                            </span>
                          </div>

                          {deadlineInfo && (
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                              deadlineInfo.isOverdue
                                ? 'bg-rose-500 text-white animate-pulse'
                                : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            }`}>
                              {deadlineInfo.countdownText}
                            </span>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center space-x-2 mt-auto pt-2">
                          {(isCompleted || isIncomplete) && canReopenCompletedTask(activeUser, task) && (
                            <button
                              type="button"
                              onClick={() => {
                                setStageModalKey(null);
                                handlePromptReopen(task);
                              }}
                              className="py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer border bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border-amber-500/30 active:scale-95 shadow-2xs"
                              title="Reopen for client revisions & edits (preserves and continues time)"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reopen Work</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setStageModalKey(null);
                              setSelectedDetailsTask(task);
                            }}
                            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer border ${
                              isLight
                                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 border-amber-500/30'
                                : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Full Task</span>
                          </button>

                          {(isSenior || Number(task.assigned_by_id) === Number(designer?.id)) && onOpenTaskModal && (
                            <button
                              type="button"
                              onClick={() => {
                                setStageModalKey(null);
                                onOpenTaskModal(null, task);
                              }}
                              className={`p-1.5 rounded-xl border transition cursor-pointer ${
                                isLight
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-300'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                              }`}
                              title="Edit Task"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStageModalKey(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isLight
                    ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                Close Window
              </button>
            </div>
          </div>
        </AnimatedModal>
      )}

      {/* Reopen Task Continuation Confirmation Modal (Senior / Management Restricted) */}
      {reopeningTask && (
        <AnimatedModal
          isOpen={true}
          onClose={() => {
            if (!isSubmittingReopen) setReopeningTask(null);
          }}
          theme={theme}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            {/* Modal Header */}
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-200 dark:border-slate-800 pr-8">
              <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-heading font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Reopen Work as Continuation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Client revisions & edits continuation for completed design
                </p>
              </div>
            </div>

            {/* Task Snapshot */}
            <div className={`p-3.5 rounded-2xl border space-y-2 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Task Title</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Previously Completed
                </span>
              </div>
              <h4 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {reopeningTask.title}
              </h4>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Assigned Designer:</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {safeDesigners.find(d => Number(d.id) === Number(reopeningTask.user_id))?.name || reopeningTask.assigned_to_name || 'Designer'}
                </span>
              </div>
            </div>

            {/* Historical Continuity Guarantee Box */}
            <div className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
              isLight ? 'bg-amber-50/70 border-amber-200 text-amber-950' : 'bg-amber-950/30 border-amber-800/60 text-amber-200'
            }`}>
              <div className="flex items-center space-x-1.5 font-bold text-amber-700 dark:text-amber-300 text-xs">
                <Clock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Historical Time Recovered & Preserved</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                All previously recorded time and individual work sessions are <strong>100% recovered and safely kept</strong>. 
                Reopening restores this task to active status on today's workstation so that new time logs accumulate seamlessly as a continuation.
              </p>
              <div className="flex items-center justify-between pt-1 font-mono font-bold text-[11px] border-t border-amber-200/60 dark:border-amber-800/40">
                <span>Total Accumulated Time:</span>
                <span className="text-amber-600 dark:text-amber-400">
                  {formatSeconds(reopeningTask.total_active_seconds || 0)}
                </span>
              </div>
            </div>

            {/* Revision / Continuation Reason */}
            <div className="space-y-1.5">
              <label className={`block text-xs font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Client Revision Note / Reason for Reopening:
              </label>
              <textarea
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="e.g. Client requested design revisions, additional elevation edits..."
                rows={2}
                className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-white'
                }`}
              />
            </div>

            {reopenError && (
              <p className="text-xs text-rose-500 font-bold bg-rose-50 dark:bg-rose-950/40 p-2 rounded-xl border border-rose-200 dark:border-rose-800">
                {reopenError}
              </p>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={isSubmittingReopen}
                onClick={() => setReopeningTask(null)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  isLight ? 'bg-slate-200 hover:bg-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingReopen}
                onClick={() => handleExecuteReopen(reopeningTask, reopenReason)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 shadow-sm transition flex items-center space-x-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isSubmittingReopen ? 'animate-spin' : ''}`} />
                <span>{isSubmittingReopen ? 'Reopening Work...' : 'Confirm & Reopen Work'}</span>
              </button>
            </div>
          </div>
        </AnimatedModal>
      )}

      {showProjectReports && activeUser && (
        <ProjectReports tasks={safeTasks} designers={canReportForAllDesigners ? safeDesigners : [activeUser]} theme={theme}
          onClose={() => setShowProjectReports(false)} />
      )}

      {/* Work Report Submission Modal */}
      {isSubmitWorkReportOpen && (
        <WorkReportModal
          isOpen={isSubmitWorkReportOpen}
          mode={workReportModalMode || 'submit_report'}
          reportItem={selectedTaskForWorkReport}
          currentUser={activeUser}
          allEmployees={(Array.isArray(allEmployees) && allEmployees.length > 0) ? allEmployees : designers}
          onClose={() => {
            setIsSubmitWorkReportOpen(false);
            setSelectedTaskForWorkReport(null);
            setWorkReportModalMode('submit_report');
          }}
          onSuccess={() => {
            fetchDesignerWorkReports();
            setIsSubmitWorkReportOpen(false);
            setSelectedTaskForWorkReport(null);
            setWorkReportModalMode('submit_report');
          }}
          theme={theme}
        />
      )}

      {/* Supervisor Forwarding Modal (For George Thomas forwarding to Pratheesh K S) */}
      {forwardReportItem && (
        <SupervisorForwardModal
          isOpen={Boolean(forwardReportItem)}
          report={forwardReportItem}
          currentUser={activeUser}
          theme={theme}
          onClose={() => setForwardReportItem(null)}
          onSuccess={() => {
            fetchDesignerWorkReports();
            setForwardReportItem(null);
          }}
        />
      )}

    </div>
  );
}

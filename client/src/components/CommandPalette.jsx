import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, CheckCircle2, Clock, AlertTriangle, User, ShieldCheck, 
  Plus, History, Sun, Moon, ArrowRight, LayoutDashboard,
  CheckSquare, Terminal, FileSpreadsheet, Keyboard, X, Sparkles, Building2,
  Users, Zap, Flame, Filter, ChevronRight
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { isSeniorDesigner } from './DesignerPopup';
import { getTaskDeadlineInfo } from '../utils/timeUtils';

export default function CommandPalette({
  isOpen,
  onClose,
  tasks = [],
  designers = [],
  managers = [],
  director,
  developer,
  currentUser,
  onOpenTaskModal,
  onOpenActionHistory,
  onOpenKeyboardShortcuts,
  onOpenStartupGuide,
  onExportCsv,
  onSelectTask,
  onSelectUser,
  onNavigate,
  toggleTheme,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'tasks' | 'overdue' | 'actions' | 'team'
  const [taskStatusFilter, setTaskStatusFilter] = useState('all'); // 'all' | 'active' | 'overdue' | 'completed'
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const resultsContainerRef = useRef(null);
  const isKeyboardNavRef = useRef(false);

  // Lock background scrolling when command palette is open
  useScrollLock(isOpen);

  // Close command palette on Escape key (registered in universal LIFO escape stack)
  useEscapeKey(onClose, isOpen);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveTab('all');
      setTaskStatusFilter('all');
      setSelectedIndex(0);
      isKeyboardNavRef.current = false;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Keep selected index within bounds
  useEffect(() => {
    setSelectedIndex(0);
    if (resultsContainerRef.current) {
      resultsContainerRef.current.scrollTop = 0;
    }
  }, [query, activeTab, taskStatusFilter]);

  const q = query.trim().toLowerCase();

  // Combine full company staff roster
  const allStaff = useMemo(() => [
    ...(director ? [director] : []),
    ...(developer ? [developer] : []),
    ...managers,
    ...designers
  ], [director, developer, managers, designers]);

  // Filter Staff & Profiles across all available fields
  const matchedStaff = useMemo(() => {
    if (!q) return allStaff;
    return allStaff.filter(u => {
      if (!u) return false;
      const nameMatch = (u.name || '').toLowerCase().includes(q);
      const specMatch = (u.specialization || '').toLowerCase().includes(q);
      const roleMatch = (u.role || '').toLowerCase().includes(q);
      const deptMatch = (u.department || '').toLowerCase().includes(q);
      const emailMatch = (u.email || '').toLowerCase().includes(q);
      const phoneMatch = (u.phone || '').toLowerCase().includes(q);
      return nameMatch || specMatch || roleMatch || deptMatch || emailMatch || phoneMatch;
    });
  }, [allStaff, q]);

  // Filter Tasks across all key metadata fields
  const matchedTasks = useMemo(() => {
    let list = tasks;
    if (q) {
      list = tasks.filter(t => {
        if (!t) return false;
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const userMatch = (t.user_name || '').toLowerCase().includes(q);
        const specMatch = (t.user_specialization || '').toLowerCase().includes(q);
        const statusMatch = (t.status || '').toLowerCase().includes(q);
        const priorityMatch = (t.priority || '').toLowerCase().includes(q);
        const dateMatch = (t.task_date || '').toLowerCase().includes(q);
        const deadlineMatch = (t.deadline_at || '').toLowerCase().includes(q);
        const clientMatch = (t.client_name || t.client || '').toLowerCase().includes(q);
        const typeMatch = (t.type_of_work || '').toLowerCase().includes(q);
        const assignedByMatch = (t.assigned_by_name || '').toLowerCase().includes(q);
        const roleMatch = (q === 'designer' || q === 'manager') && t.user_name;
        return titleMatch || descMatch || userMatch || specMatch || statusMatch || priorityMatch || dateMatch || deadlineMatch || clientMatch || typeMatch || assignedByMatch || roleMatch;
      });
    }

    // Sort: Active non-completed first (overdues first among them), then completed
    return [...list].sort((a, b) => {
      const aDone = a.status === 'completed' ? 1 : 0;
      const bDone = b.status === 'completed' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const aOverdue = getTaskDeadlineInfo(a)?.isOverdue ? 1 : 0;
      const bOverdue = getTaskDeadlineInfo(b)?.isOverdue ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;
      return (b.id || 0) - (a.id || 0);
    });
  }, [tasks, q]);

  // Tasks sub-filtered by status pill in Tasks tab
  const visibleTasks = useMemo(() => {
    if (taskStatusFilter === 'active') {
      return matchedTasks.filter(t => t && t.status !== 'completed');
    }
    if (taskStatusFilter === 'overdue') {
      return matchedTasks.filter(t => {
        if (!t || t.status === 'completed') return false;
        return getTaskDeadlineInfo(t)?.isOverdue;
      });
    }
    if (taskStatusFilter === 'completed') {
      return matchedTasks.filter(t => t && t.status === 'completed');
    }
    return matchedTasks;
  }, [matchedTasks, taskStatusFilter]);

  // Overdue tasks calculation
  const overdueTasks = useMemo(() => {
    return tasks.filter(t => {
      if (!t || t.status === 'completed') return false;
      const dlInfo = getTaskDeadlineInfo(t);
      if (!dlInfo || !dlInfo.isOverdue) return false;
      if (q) {
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const userMatch = (t.user_name || '').toLowerCase().includes(q);
        const typeMatch = (t.type_of_work || '').toLowerCase().includes(q);
        return titleMatch || userMatch || typeMatch;
      }
      return true;
    });
  }, [tasks, q]);

  // Urgent & active tasks for default empty state
  const urgentTasks = useMemo(() => {
    const nonCompleted = tasks.filter(t => t && t.status !== 'completed');
    const overdues = nonCompleted.filter(t => {
      const dlInfo = getTaskDeadlineInfo(t);
      return dlInfo && dlInfo.isOverdue;
    });
    const highPriority = nonCompleted.filter(t => {
      const isHighOrUrgent = t.priority === 'urgent' || t.priority === 'high';
      const dlInfo = getTaskDeadlineInfo(t);
      const isOverdue = dlInfo && dlInfo.isOverdue;
      return isHighOrUrgent && !isOverdue;
    });
    const others = nonCompleted.filter(t => {
      const dlInfo = getTaskDeadlineInfo(t);
      return !(dlInfo && dlInfo.isOverdue) && t.priority !== 'urgent' && t.priority !== 'high';
    });
    return [...overdues, ...highPriority, ...others].slice(0, 4);
  }, [tasks]);

  // Quick Action Commands
  const allActions = useMemo(() => [
    {
      id: 'create-task',
      title: currentUser?.role === 'designer' ? 'Assign Task to Colleague' : 'Create New Task',
      subtitle: 'Dispatch a new deliverable with priority & deadline',
      shortcut: 'N',
      icon: Plus,
      category: 'Actions',
      keywords: 'create new task assign dispatch add delegate colleague deliverable',
      visible: currentUser ? (currentUser.role !== 'designer' || isSeniorDesigner(currentUser)) : true,
      run: () => {
        onClose();
        if (onOpenTaskModal) onOpenTaskModal();
      }
    },
    {
      id: 'view-overdue',
      title: `View Overdue Deliverables (${overdueTasks.length})`,
      subtitle: overdueTasks.length > 0 ? `${overdueTasks.length} tasks past deadline need immediate action` : 'All tasks currently on track',
      shortcut: 'Overdue',
      icon: AlertTriangle,
      iconColor: overdueTasks.length > 0 ? 'text-rose-500' : 'text-slate-400',
      category: 'Production',
      keywords: 'overdue late delay critical deadlines deliverable alert backlog',
      run: () => {
        setActiveTab('overdue');
      }
    },
    {
      id: 'my-view',
      title: currentUser?.role === 'director' ? 'Director Executive Overview' :
             currentUser?.role === 'designer' ? 'My Designer Workstation & Timer' :
             currentUser?.role === 'developer' ? 'Developer Portal & Diagnostics' :
             'Manager Operations Dashboard',
      subtitle: 'Jump directly to your primary workspace',
      shortcut: 'Workspace',
      icon: LayoutDashboard,
      category: 'Navigation',
      keywords: 'dashboard overview workstation portal home dispatch',
      run: () => {
        onClose();
        const path = currentUser?.role === 'director' ? '/director' :
                     currentUser?.role === 'designer' ? '/designer' :
                     currentUser?.role === 'developer' ? '/developer' :
                     '/dashboard';
        if (onNavigate) onNavigate(path);
      }
    },
    {
      id: 'open-history',
      title: 'Action & Change History',
      subtitle: 'Audit trail of recent dispatches, status changes, and edits',
      shortcut: 'Ctrl+H',
      icon: History,
      category: 'Actions',
      keywords: 'history undo redo changes logs audit trail activity',
      run: () => {
        onClose();
        if (onOpenActionHistory) onOpenActionHistory();
      }
    },
    {
      id: 'export-csv',
      title: 'Export Production Schedule to CSV',
      subtitle: 'Download spreadsheet of tasks, designers & recorded hours',
      shortcut: 'Export',
      icon: FileSpreadsheet,
      category: 'Production',
      keywords: 'export csv excel download production schedule sheet report data',
      run: () => {
        onClose();
        if (onExportCsv) onExportCsv();
      }
    },
    {
      id: 'toggle-theme',
      title: `Switch to ${isLight ? 'Dark' : 'Light'} Mode`,
      subtitle: `Toggle visual appearance (Currently ${isLight ? 'Light' : 'Dark'})`,
      shortcut: 'Ctrl+D',
      icon: isLight ? Moon : Sun,
      category: 'System',
      keywords: 'theme dark mode light mode toggle appearance color night day',
      run: () => {
        onClose();
        if (toggleTheme) toggleTheme();
      }
    },
    {
      id: 'keyboard-shortcuts',
      title: 'Keyboard Shortcuts Cheatsheet',
      subtitle: 'Hotkeys and productivity shortcuts guide',
      shortcut: 'Ctrl+/',
      icon: Keyboard,
      category: 'Help',
      keywords: 'keyboard shortcuts cheatsheet hotkeys help commands',
      run: () => {
        onClose();
        if (onOpenKeyboardShortcuts) onOpenKeyboardShortcuts();
      }
    }
  ], [currentUser, overdueTasks.length, isLight, onOpenTaskModal, onOpenActionHistory, onOpenKeyboardShortcuts, onExportCsv, toggleTheme, onNavigate, onClose]);

  const matchedActions = useMemo(() => {
    return allActions
      .filter(a => a.visible !== false)
      .filter(a => {
        if (!q) return true;
        return a.title.toLowerCase().includes(q) || 
               a.category.toLowerCase().includes(q) || 
               (a.keywords && a.keywords.toLowerCase().includes(q));
      });
  }, [allActions, q]);

  // Navigation Items (Role-Appropriate Workspaces)
  const navItems = useMemo(() => [
    ...(currentUser?.role === 'director' ? [
      { id: 'nav-dir', title: 'Director Executive Overview & Charts', path: '/director', icon: Building2, keywords: 'director md managing analytics charts matrix executive' }
    ] : []),
    ...(currentUser?.role === 'director' || currentUser?.role === 'manager' || currentUser?.role === 'management' ? [
      { id: 'nav-mgr', title: 'Manager Operations Dashboard & Dispatch', path: '/dashboard', icon: LayoutDashboard, keywords: 'manager dispatch roster kanban pipeline operations tasks' }
    ] : []),
    { id: 'nav-dsg', title: 'Designer Workstation & Work Timer', path: '/designer', icon: CheckSquare, keywords: 'designer task station timer workstation tasks today' },
    ...(currentUser?.role === 'developer' ? [
      { id: 'nav-dev', title: 'Developer Portal & Diagnostics Console', path: '/developer', icon: Terminal, keywords: 'developer console system smtp otp database diagnostics logs' }
    ] : [])
  ].filter(n => {
    if (!q) return true;
    return n.title.toLowerCase().includes(q) || (n.keywords && n.keywords.toLowerCase().includes(q));
  }), [currentUser, q]);

  // Construct flat visible results list for unified keyboard navigation
  const flatResults = useMemo(() => {
    if (activeTab === 'tasks') {
      return visibleTasks.map(t => ({ type: 'task', data: t }));
    }
    if (activeTab === 'overdue') {
      return overdueTasks.map(t => ({ type: 'task', data: t }));
    }
    if (activeTab === 'actions') {
      return [
        ...matchedActions.map(a => ({ type: 'action', data: a })),
        ...navItems.map(n => ({ type: 'nav', data: n }))
      ];
    }
    if (activeTab === 'team') {
      return matchedStaff.map(s => ({ type: 'staff', data: s }));
    }

    // Default 'all' tab:
    if (!q) {
      // Empty search: Top actions, then urgent deliverables, then navigation. NO staff dump!
      return [
        ...matchedActions.slice(0, 5).map(a => ({ type: 'action', data: a })),
        ...urgentTasks.map(t => ({ type: 'task', data: t })),
        ...navItems.map(n => ({ type: 'nav', data: n }))
      ];
    }

    // Active search: Tasks first, then actions, then matched team members (capped at 4)
    return [
      ...matchedTasks.slice(0, 8).map(t => ({ type: 'task', data: t })),
      ...matchedActions.map(a => ({ type: 'action', data: a })),
      ...matchedStaff.slice(0, 4).map(s => ({ type: 'staff', data: s })),
      ...navItems.map(n => ({ type: 'nav', data: n }))
    ];
  }, [activeTab, q, visibleTasks, matchedTasks, overdueTasks, matchedActions, navItems, matchedStaff, urgentTasks]);

  const tabs = [
    { id: 'all', label: 'All', icon: Sparkles },
    { id: 'tasks', label: 'Tasks', count: q ? matchedTasks.length : tasks.length, icon: CheckSquare },
    { id: 'overdue', label: 'Overdue', count: overdueTasks.length, icon: AlertTriangle, isAlert: overdueTasks.length > 0 },
    { id: 'actions', label: 'Actions', icon: Zap },
    { id: 'team', label: 'Team', count: q ? matchedStaff.length : allStaff.length, icon: Users }
  ];

  // Auto-scroll container smoothly to ensure the selected item remains clearly in view
  useEffect(() => {
    const container = resultsContainerRef.current;
    if (!container || flatResults.length === 0) return;

    if (selectedIndex === 0 && isKeyboardNavRef.current) {
      container.scrollTop = 0;
      return;
    }

    // Only auto-scroll when user is navigating via keyboard
    if (!isKeyboardNavRef.current) return;

    const activeEl = document.getElementById(`cmd-palette-item-${selectedIndex}`);
    if (activeEl) {
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();

      // If active element is below the visible bottom of the container
      if (activeRect.bottom > containerRect.bottom) {
        container.scrollTop += (activeRect.bottom - containerRect.bottom) + 16;
      }
      // If active element is above the visible top of the container
      else if (activeRect.top < containerRect.top) {
        container.scrollTop -= (containerRect.top - activeRect.top) + 16;
      }
    }
  }, [selectedIndex, flatResults]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(prev => (prev + 1) % (flatResults.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(prev => (prev - 1 + (flatResults.length || 1)) % (flatResults.length || 1));
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(prev => Math.min((flatResults.length || 1) - 1, prev + 5));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(prev => Math.max(0, prev - 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      setSelectedIndex(Math.max(0, (flatResults.length || 1) - 1));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      isKeyboardNavRef.current = true;
      const tabIds = tabs.map(t => t.id);
      const currentIdx = tabIds.indexOf(activeTab);
      const nextIdx = e.shiftKey
        ? (currentIdx - 1 + tabIds.length) % tabIds.length
        : (currentIdx + 1) % tabIds.length;
      setActiveTab(tabIds[nextIdx]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = flatResults[selectedIndex];
      if (current) {
        if (current.type === 'action') current.data.run();
        else if (current.type === 'task') {
          onClose();
          if (onSelectTask) onSelectTask(current.data);
        } else if (current.type === 'staff') {
          onClose();
          if (onSelectUser) onSelectUser(current.data);
        } else if (current.type === 'nav') {
          onClose();
          if (onNavigate) onNavigate(current.data.path);
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const getRoleBadge = (user) => {
    switch (user.role) {
      case 'director':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20">Managing Director</span>;
      case 'developer':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Developer</span>;
      case 'manager':
      case 'management':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">Operations Manager</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Designer</span>;
    }
  };

  const getPriorityBadge = (priority, isSelected) => {
    switch (priority) {
      case 'urgent':
        return <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black uppercase tracking-wider ${isSelected ? 'bg-white text-rose-600' : 'bg-rose-500 text-white'}`}>Urgent</span>;
      case 'high':
        return <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${isSelected ? 'bg-white text-amber-600' : 'bg-amber-500 text-white'}`}>High</span>;
      default:
        return <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium uppercase tracking-wider ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>Medium</span>;
    }
  };

  const renderTaskCard = (task, globalIdx) => {
    const isSelected = selectedIndex === globalIdx;
    const dlInfo = getTaskDeadlineInfo(task);
    const isOverdue = dlInfo?.isOverdue && task.status !== 'completed';
    const isCompleted = task.status === 'completed';
    const isInProgress = task.status === 'in-progress' || task.status === 'in_progress' || task.status === 'resumed';

    return (
      <div
        id={`cmd-palette-item-${globalIdx}`}
        key={`task-${task.id}`}
        onClick={() => {
          onClose();
          if (onSelectTask) onSelectTask(task);
        }}
        onMouseEnter={() => {
          isKeyboardNavRef.current = false;
          setSelectedIndex(globalIdx);
        }}
        className={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
          isSelected 
            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected 
              ? 'bg-white/20 text-white' 
              : isOverdue 
              ? 'bg-rose-500/10 text-rose-500' 
              : isCompleted
              ? 'bg-emerald-500/10 text-emerald-500'
              : isInProgress
              ? 'bg-blue-500/10 text-blue-500'
              : 'bg-slate-500/10 text-slate-400'
          }`}>
            {isOverdue ? (
              <AlertTriangle className="w-4 h-4 animate-pulse text-rose-500" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : isInProgress ? (
              <Clock className="w-4 h-4 text-blue-500" />
            ) : (
              <CheckSquare className="w-4 h-4 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
                {task.title}
              </p>
              {task.type_of_work && (
                <span className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider ${
                  isSelected ? 'bg-white/20 text-white' : isLight ? 'bg-slate-100 text-slate-600' : 'bg-[#21262d] text-slate-300'
                }`}>
                  {task.type_of_work}
                </span>
              )}
            </div>
            <div className="flex items-center space-x-2 mt-0.5 text-[11px] truncate">
              <span className={isSelected ? 'text-blue-100' : 'text-slate-400'}>
                Assigned: <strong className={isSelected ? 'text-white font-semibold' : 'text-slate-600 dark:text-slate-300 font-medium'}>{task.user_name || 'Unassigned'}</strong>
              </span>
              {isCompleted ? (
                <>
                  <span className={isSelected ? 'text-blue-200' : 'text-slate-400'}>•</span>
                  <span className={`font-semibold ${isSelected ? 'text-emerald-200' : 'text-emerald-500 dark:text-emerald-400'}`}>
                    Delivered
                  </span>
                </>
              ) : dlInfo?.countdownText ? (
                <>
                  <span className={isSelected ? 'text-blue-200' : 'text-slate-400'}>•</span>
                  <span className={`font-semibold ${
                    isSelected 
                      ? 'text-white' 
                      : isOverdue 
                      ? 'text-rose-500 dark:text-rose-400' 
                      : dlInfo.urgency === 'critical' || dlInfo.urgency === 'warning'
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}>
                    {dlInfo.countdownText}
                  </span>
                </>
              ) : task.task_date ? (
                <>
                  <span className={isSelected ? 'text-blue-200' : 'text-slate-400'}>•</span>
                  <span className={isSelected ? 'text-blue-100' : 'text-slate-400'}>
                    Date: {task.task_date}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div className="shrink-0 flex items-center space-x-2">
          {isOverdue && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black uppercase tracking-wider ${
              isSelected ? 'bg-rose-500 text-white' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
            }`}>
              Overdue
            </span>
          )}
          {isCompleted && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
              isSelected ? 'bg-emerald-500 text-white' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
            }`}>
              Completed
            </span>
          )}
          {getPriorityBadge(task.priority, isSelected)}
        </div>
      </div>
    );
  };

  const renderStaffCard = (staff, globalIdx) => {
    const isSelected = selectedIndex === globalIdx;
    return (
      <div
        id={`cmd-palette-item-${globalIdx}`}
        key={`staff-${staff.id || globalIdx}`}
        onClick={() => {
          onClose();
          if (onSelectUser) onSelectUser(staff);
        }}
        onMouseEnter={() => {
          isKeyboardNavRef.current = false;
          setSelectedIndex(globalIdx);
        }}
        className={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
          isSelected 
            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`w-8 h-8 rounded-xl font-heading font-black text-xs flex items-center justify-center shrink-0 border ${
            isSelected 
              ? 'bg-white/20 text-white border-white/30' 
              : staff.role === 'director'
              ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
              : staff.role === 'manager'
              ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
              : staff.role === 'developer'
              ? 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20'
              : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
          }`}>
            {staff.name?.charAt(0) || 'U'}
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
              {staff.name}
            </p>
            <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
              {staff.specialization || (staff.role === 'director' ? 'Managing Director' : staff.role)} {staff.email ? `• ${staff.email}` : ''}
            </p>
          </div>
        </div>
        <div className="shrink-0 flex items-center space-x-2">
          {getRoleBadge(staff)}
        </div>
      </div>
    );
  };

  const renderActionCard = (action, globalIdx) => {
    const isSelected = selectedIndex === globalIdx;
    const Icon = action.icon;
    return (
      <div
        id={`cmd-palette-item-${globalIdx}`}
        key={`action-${action.id}`}
        onClick={() => action.run()}
        onMouseEnter={() => {
          isKeyboardNavRef.current = false;
          setSelectedIndex(globalIdx);
        }}
        className={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
          isSelected 
            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected ? 'bg-white/20 text-white' : 'bg-blue-500/10 text-blue-500'
          }`}>
            <Icon className={`w-4 h-4 ${action.iconColor || ''}`} />
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
              {action.title}
            </p>
            {action.subtitle && (
              <p className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                {action.subtitle}
              </p>
            )}
          </div>
        </div>
        {action.shortcut && (
          <kbd className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-md border shrink-0 ${
            isSelected 
              ? 'bg-blue-700/60 border-blue-300 text-white' 
              : isLight ? 'bg-slate-100 border-slate-200 text-slate-500' : 'bg-[#21262d] border-[#30363d] text-slate-400'
          }`}>
            {action.shortcut}
          </kbd>
        )}
      </div>
    );
  };

  const renderNavCard = (item, globalIdx) => {
    const isSelected = selectedIndex === globalIdx;
    const Icon = item.icon;
    return (
      <div
        id={`cmd-palette-item-${globalIdx}`}
        key={`nav-${item.id}`}
        onClick={() => {
          onClose();
          if (onNavigate) onNavigate(item.path);
        }}
        onMouseEnter={() => {
          isKeyboardNavRef.current = false;
          setSelectedIndex(globalIdx);
        }}
        className={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
          isSelected 
            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected ? 'bg-white/20 text-white' : 'bg-slate-500/10 text-slate-400'
          }`}>
            <Icon className="w-4 h-4" />
          </div>
          <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
            {item.title}
          </p>
        </div>
        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'opacity-50'}`} />
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div 
      onClick={onClose}
      onWheel={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 p-4 bg-slate-950/70 backdrop-blur-md cursor-pointer animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={e => e.stopPropagation()}
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden cursor-default animate-modal-enter overscroll-contain flex flex-col max-h-[85vh] ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-[#30363d]">
          <Search className="w-5 h-5 text-slate-400 dark:text-slate-500 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search tasks, actions, team members..."
            className={`w-full bg-transparent text-sm font-semibold focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
          />
          {query ? (
            <button 
              onClick={() => { setQuery(''); setSelectedIndex(0); inputRef.current?.focus(); }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-lg border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-500">
              ESC
            </kbd>
          )}
        </div>

        {/* Filter Tabs / Quick Chips */}
        <div className={`px-3 py-2 border-b flex items-center space-x-1.5 overflow-x-auto text-xs ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
        }`}>
          {tabs.map(tab => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedIndex(0);
                }}
                className={`px-3 py-1.5 rounded-xl font-heading font-bold text-xs flex items-center space-x-1.5 transition-all shrink-0 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : isLight
                    ? 'hover:bg-slate-200/70 text-slate-600'
                    : 'hover:bg-[#21262d] text-slate-400'
                }`}
              >
                <TabIcon className={`w-3.5 h-3.5 ${tab.isAlert && !isActive ? 'text-rose-500' : ''}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                    isActive 
                      ? 'bg-white/20 text-white' 
                      : tab.isAlert
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                      : isLight 
                      ? 'bg-slate-200 text-slate-600' 
                      : 'bg-[#21262d] text-slate-400'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div ref={resultsContainerRef} className="flex-1 overflow-y-auto p-3 space-y-4">
          
          {/* TAB: ALL */}
          {activeTab === 'all' && (
            <>
              {/* Default view when no query is typed */}
              {!q && (
                <>
                  {/* Quick Actions */}
                  <div>
                    <div className="px-3 py-1 flex items-center justify-between">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1">
                        <Zap className="w-3 h-3 text-amber-500 mr-1" />
                        <span>Quick Actions</span>
                      </p>
                      <span className="text-[10px] text-slate-400">Essential shortcuts</span>
                    </div>
                    <div className="space-y-1 mt-1">
                      {matchedActions.slice(0, 5).map((action, idx) => renderActionCard(action, idx))}
                    </div>
                  </div>

                  {/* Urgent / Priority Deliverables */}
                  {urgentTasks.length > 0 && (
                    <div>
                      <div className="px-3 py-1 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1">
                          <AlertTriangle className="w-3 h-3 text-rose-500 mr-1" />
                          <span>Urgent & High Priority Deliverables</span>
                        </p>
                        <button 
                          onClick={() => setActiveTab('tasks')}
                          className="text-[10px] font-bold text-blue-500 hover:underline"
                        >
                          View all tasks ({tasks.length})
                        </button>
                      </div>
                      <div className="space-y-1 mt-1">
                        {urgentTasks.map((task, idx) => {
                          const globalIdx = Math.min(5, matchedActions.length) + idx;
                          return renderTaskCard(task, globalIdx);
                        })}
                      </div>
                    </div>
                  )}

                  {/* Navigation Views */}
                  {navItems.length > 0 && (
                    <div>
                      <div className="px-3 py-1 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Workspace Navigation
                        </p>
                      </div>
                      <div className="space-y-1 mt-1">
                        {navItems.map((item, idx) => {
                          const globalIdx = Math.min(5, matchedActions.length) + urgentTasks.length + idx;
                          return renderNavCard(item, globalIdx);
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Active Search Results */}
              {q && (
                <>
                  {/* Tasks Section */}
                  {matchedTasks.length > 0 && (
                    <div>
                      <div className="px-3 py-1 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Tasks & Deliverables ({matchedTasks.length})
                        </p>
                        <span className="text-[10px] text-slate-400">Click to view & edit</span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {matchedTasks.slice(0, 8).map((task, idx) => renderTaskCard(task, idx))}
                      </div>
                    </div>
                  )}

                  {/* Quick Commands & Actions */}
                  {matchedActions.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Commands & Actions
                      </p>
                      <div className="space-y-1 mt-1">
                        {matchedActions.map((action, idx) => {
                          const globalIdx = Math.min(8, matchedTasks.length) + idx;
                          return renderActionCard(action, globalIdx);
                        })}
                      </div>
                    </div>
                  )}

                  {/* Team Members (Matched Only, Capped) */}
                  {matchedStaff.length > 0 && (
                    <div>
                      <div className="px-3 py-1 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Team Members ({matchedStaff.length})
                        </p>
                        {matchedStaff.length > 4 && (
                          <button 
                            onClick={() => setActiveTab('team')}
                            className="text-[10px] font-bold text-blue-500 hover:underline"
                          >
                            View all {matchedStaff.length} results
                          </button>
                        )}
                      </div>
                      <div className="space-y-1 mt-1">
                        {matchedStaff.slice(0, 4).map((staff, idx) => {
                          const globalIdx = Math.min(8, matchedTasks.length) + matchedActions.length + idx;
                          return renderStaffCard(staff, globalIdx);
                        })}
                      </div>
                    </div>
                  )}

                  {/* Navigation Section */}
                  {navItems.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Navigation
                      </p>
                      <div className="space-y-1 mt-1">
                        {navItems.map((item, idx) => {
                          const globalIdx = Math.min(8, matchedTasks.length) + matchedActions.length + Math.min(4, matchedStaff.length) + idx;
                          return renderNavCard(item, globalIdx);
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB: TASKS */}
          {activeTab === 'tasks' && (
            <div>
              {/* Status Sub-Filters */}
              <div className="flex items-center space-x-1.5 px-3 py-1.5 overflow-x-auto text-[11px] font-semibold border-b border-slate-200/60 dark:border-[#30363d]/60 mb-2">
                {[
                  { id: 'all', label: `All Tasks (${matchedTasks.length})` },
                  { id: 'active', label: `Active (${matchedTasks.filter(t => t.status !== 'completed').length})` },
                  { id: 'overdue', label: `Overdue (${overdueTasks.length})` },
                  { id: 'completed', label: `Completed (${matchedTasks.filter(t => t.status === 'completed').length})` },
                ].map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => {
                      setTaskStatusFilter(sub.id);
                      setSelectedIndex(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg transition-all shrink-0 cursor-pointer ${
                      taskStatusFilter === sub.id
                        ? 'bg-blue-600 text-white font-bold shadow-xs'
                        : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                        : 'bg-[#21262d] hover:bg-[#30363d] text-slate-300'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {taskStatusFilter === 'completed'
                    ? `Completed Deliverables (${visibleTasks.length})`
                    : taskStatusFilter === 'overdue'
                    ? `Overdue Deliverables (${visibleTasks.length})`
                    : taskStatusFilter === 'active'
                    ? `Active Production Tasks (${visibleTasks.length})`
                    : `Production Tasks & Deliverables (${visibleTasks.length})`}
                </p>
                <span className="text-[10px] text-slate-400">Click to view/edit</span>
              </div>
              <div className="space-y-1 mt-1">
                {visibleTasks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 space-y-1">
                    <p className="font-bold text-slate-600 dark:text-slate-300">No tasks in this category</p>
                    <p className="text-[11px] text-slate-400">Try switching filters or adjusting your search.</p>
                  </div>
                ) : (
                  visibleTasks.map((task, idx) => renderTaskCard(task, idx))
                )}
              </div>
            </div>
          )}

          {/* TAB: OVERDUE */}
          {activeTab === 'overdue' && (
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500 dark:text-rose-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1 text-rose-500" />
                  <span>Overdue Tasks ({overdueTasks.length})</span>
                </p>
                <span className="text-[10px] text-slate-400">Immediate attention required</span>
              </div>
              {overdueTasks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-slate-700 dark:text-slate-200">All Caught Up!</p>
                  <p className="text-[11px] text-slate-400">There are no tasks past their deadline.</p>
                </div>
              ) : (
                <div className="space-y-1 mt-1">
                  {overdueTasks.map((task, idx) => renderTaskCard(task, idx))}
                </div>
              )}
            </div>
          )}

          {/* TAB: ACTIONS */}
          {activeTab === 'actions' && (
            <div>
              <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Commands & Shortcuts
              </p>
              <div className="space-y-1 mt-1">
                {matchedActions.map((action, idx) => renderActionCard(action, idx))}
                {navItems.map((item, idx) => renderNavCard(item, matchedActions.length + idx))}
              </div>
            </div>
          )}

          {/* TAB: TEAM */}
          {activeTab === 'team' && (
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Staff Directory ({matchedStaff.length})
                </p>
                <span className="text-[10px] text-slate-400">Click to view/manage</span>
              </div>
              <div className="space-y-1 mt-1">
                {matchedStaff.map((staff, idx) => renderStaffCard(staff, idx))}
              </div>
            </div>
          )}

          {/* Empty state when no items match */}
          {flatResults.length === 0 && (
            <div className="py-14 text-center text-xs text-slate-400 space-y-2">
              <Search className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2 opacity-60" />
              <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No results found for "{query}"</p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Try searching for a task title, designer name, client, priority, or action command.
              </p>
            </div>
          )}

        </div>

        {/* Footer shortcuts hint */}
        <div className={`px-4 py-2.5 border-t flex items-center justify-between text-[11px] shrink-0 ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
        }`}>
          <div className="flex items-center space-x-3 text-[11px]">
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">↑↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">↵</kbd>
              <span>Select</span>
            </span>
            <span className="hidden sm:flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">Tab</kbd>
              <span>Filter View</span>
            </span>
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">Esc</kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="font-heading font-bold text-[10px] text-slate-400">
            {flatResults.length} {flatResults.length === 1 ? 'result' : 'results'}
          </span>
        </div>

      </div>
    </div>
  );
}

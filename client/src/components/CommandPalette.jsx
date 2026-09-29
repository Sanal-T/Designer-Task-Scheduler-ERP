import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, CheckCircle2, Clock, AlertTriangle, User, ShieldCheck, 
  Plus, History, Sun, Moon, Monitor, ArrowRight, LayoutDashboard,
  CheckSquare, Terminal, FileSpreadsheet, Keyboard, X, Sparkles, Building2, Code
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { isSeniorDesigner } from './DesignerPopup';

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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  // Lock background scrolling when command palette is open
  useScrollLock(isOpen);

  // Close command palette on Escape key (registered in universal LIFO escape stack)
  useEscapeKey(onClose, isOpen);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();

  // Combine full company staff roster (Director, Developer, Managers, Designers)
  const allStaff = [
    ...(director ? [director] : []),
    ...(developer ? [developer] : []),
    ...managers,
    ...designers
  ];

  // Filter Staff & Profiles across all available fields: name, role, specialization, email, phone
  const matchedStaff = q
    ? allStaff.filter(u => {
        if (!u) return false;
        const nameMatch = (u.name || '').toLowerCase().includes(q);
        const specMatch = (u.specialization || '').toLowerCase().includes(q);
        const roleMatch = (u.role || '').toLowerCase().includes(q);
        const emailMatch = (u.email || '').toLowerCase().includes(q);
        const phoneMatch = (u.phone || '').toLowerCase().includes(q);
        return nameMatch || specMatch || roleMatch || emailMatch || phoneMatch;
      })
    : allStaff;

  // Filter Tasks across all key metadata fields
  const matchedTasks = q
    ? tasks.filter(t => {
        if (!t) return false;
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const userMatch = (t.user_name || '').toLowerCase().includes(q);
        const specMatch = (t.user_specialization || '').toLowerCase().includes(q);
        const statusMatch = (t.status || '').toLowerCase().includes(q);
        const priorityMatch = (t.priority || '').toLowerCase().includes(q);
        const dateMatch = (t.task_date || '').toLowerCase().includes(q);
        const deadlineMatch = (t.deadline_at || '').toLowerCase().includes(q);
        const assignedByMatch = (t.assigned_by_name || '').toLowerCase().includes(q);
        const roleMatch = (q === 'designer' || q === 'manager') && t.user_name;
        return titleMatch || descMatch || userMatch || specMatch || statusMatch || priorityMatch || dateMatch || deadlineMatch || assignedByMatch || roleMatch;
      })
    : tasks.slice(0, 8);

  // Quick Action Commands
  const allActions = [
    {
      id: 'create-task',
      title: currentUser?.role === 'designer' ? 'Assign Task to Colleague' : 'Create New Task',
      shortcut: 'N',
      icon: Plus,
      category: 'Actions',
      keywords: 'create new task assign dispatch add delegate colleague',
      visible: currentUser ? (currentUser.role !== 'designer' || isSeniorDesigner(currentUser)) : true,
      run: () => {
        onClose();
        if (onOpenTaskModal) onOpenTaskModal();
      }
    },
    {
      id: 'open-history',
      title: 'View Action & Change History',
      shortcut: 'Ctrl+H',
      icon: History,
      category: 'Actions',
      keywords: 'history undo redo changes logs audit',
      run: () => {
        onClose();
        if (onOpenActionHistory) onOpenActionHistory();
      }
    },
    {
      id: 'toggle-theme',
      title: `Switch to ${isLight ? 'Dark' : 'Light'} Mode`,
      shortcut: 'Ctrl+D',
      icon: isLight ? Moon : Sun,
      category: 'System',
      keywords: 'theme dark mode light mode toggle',
      run: () => {
        onClose();
        if (toggleTheme) toggleTheme();
      }
    },
    {
      id: 'keyboard-shortcuts',
      title: 'View Keyboard Shortcuts Cheatsheet',
      shortcut: 'Ctrl+/',
      icon: Keyboard,
      category: 'Help',
      keywords: 'keyboard shortcuts cheatsheet hotkeys help',
      run: () => {
        onClose();
        if (onOpenKeyboardShortcuts) onOpenKeyboardShortcuts();
      }
    },
    {
      id: 'export-csv',
      title: 'Export Production Schedule to CSV',
      shortcut: 'Export',
      icon: FileSpreadsheet,
      category: 'Production',
      keywords: 'export csv excel download production schedule',
      run: () => {
        onClose();
        if (onExportCsv) onExportCsv();
      }
    },
    {
      id: 'autostart',
      title: 'Windows Auto-Start Setup Guide',
      shortcut: 'Guide',
      icon: Monitor,
      category: 'System',
      keywords: 'windows startup auto-start setup guide reboot',
      run: () => {
        onClose();
        if (onOpenStartupGuide) onOpenStartupGuide();
      }
    }
  ];

  const matchedActions = allActions
    .filter(a => a.visible !== false)
    .filter(a => {
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || (a.keywords && a.keywords.toLowerCase().includes(q));
    });

  // Navigation Items
  const navItems = [
    { id: 'nav-dir', title: 'Director Executive Overview & Charts', path: '/director', icon: Building2, keywords: 'director md managing analytics charts matrix executive' },
    { id: 'nav-mgr', title: 'Manager Operations Dashboard & Dispatch', path: '/dashboard', icon: LayoutDashboard, keywords: 'manager dispatch roster kanban pipeline operations tasks' },
    { id: 'nav-dsg', title: 'Designer Workstation & Work Timer', path: '/designer', icon: CheckSquare, keywords: 'designer task station timer workstation tasks today' },
    { id: 'nav-dev', title: 'Developer Portal & System Console', path: '/developer', icon: Terminal, keywords: 'developer console system smtp otp database diagnostics' }
  ].filter(n => {
    if (!q) return true;
    return n.title.toLowerCase().includes(q) || (n.keywords && n.keywords.toLowerCase().includes(q));
  });

  // Flattened results for keyboard arrow navigation (prioritizing staff and tasks when searching)
  const flatResults = q ? [
    ...matchedStaff.map(s => ({ type: 'staff', data: s })),
    ...matchedTasks.map(t => ({ type: 'task', data: t })),
    ...navItems.map(n => ({ type: 'nav', data: n })),
    ...matchedActions.map(a => ({ type: 'action', data: a }))
  ] : [
    ...matchedActions.map(a => ({ type: 'action', data: a })),
    ...navItems.map(n => ({ type: 'nav', data: n })),
    ...matchedStaff.map(s => ({ type: 'staff', data: s })),
    ...matchedTasks.map(t => ({ type: 'task', data: t }))
  ];

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % (flatResults.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + (flatResults.length || 1)) % (flatResults.length || 1));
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
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20">Managing Director</span>;
      case 'developer':
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Developer</span>;
      case 'manager':
      case 'management':
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20">Front Office Manager</span>;
      default:
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Designer</span>;
    }
  };

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'urgent':
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-black uppercase bg-rose-500 text-white">Urgent</span>;
      case 'high':
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-amber-500 text-white">High</span>;
      default:
        return <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium uppercase bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">Medium</span>;
    }
  };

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
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden cursor-default animate-modal-enter overscroll-contain ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}
      >
        {/* Search Input Bar */}
        <div class="relative flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-[#30363d]">
          <Search class="w-5 h-5 text-slate-400 dark:text-slate-500 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type to search designers, managers, tasks, or commands... (e.g. 'designer', 'George', 'brochure')"
            class={`w-full bg-transparent text-sm font-semibold focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 ${
              isLight ? 'text-slate-900' : 'text-[#e6edf3]'
            }`}
          />
          {query ? (
            <button 
              onClick={() => { setQuery(''); setSelectedIndex(0); inputRef.current?.focus(); }}
              class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X class="w-4 h-4" />
            </button>
          ) : (
            <kbd class="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-lg border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-500">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div class="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          
          {/* Staff Members Section */}
          {matchedStaff.length > 0 && (
            <div>
              <div class="px-3 py-1 flex items-center justify-between">
                <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Staff & Team Profiles ({matchedStaff.length})
                </p>
                <span class="text-[10px] text-slate-400">All matching accounts</span>
              </div>
              <div class="space-y-1 mt-1">
                {matchedStaff.map((staff, idx) => {
                  const globalIdx = q ? idx : (matchedActions.length + navItems.length + idx);
                  const isSelected = selectedIndex === globalIdx;
                  return (
                    <div
                      key={staff.id || `staff-${idx}`}
                      onClick={() => {
                        onClose();
                        if (onSelectUser) onSelectUser(staff);
                      }}
                      onMouseEnter={() => setSelectedIndex(globalIdx)}
                      class={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
                          : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
                      }`}
                    >
                      <div class="flex items-center space-x-3 min-w-0 pr-3">
                        <div class={`w-8 h-8 rounded-xl font-heading font-black text-xs flex items-center justify-center shrink-0 border ${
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
                        <div class="min-w-0">
                          <p class={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
                            {staff.name}
                          </p>
                          <p class={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                            {staff.specialization || (staff.role === 'director' ? 'Managing Director' : staff.role)} {staff.email ? `• ${staff.email}` : ''}
                          </p>
                        </div>
                      </div>
                      <div class="shrink-0 flex items-center space-x-2">
                        {getRoleBadge(staff)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tasks Section */}
          {matchedTasks.length > 0 && (
            <div>
              <div class="px-3 py-1 flex items-center justify-between">
                <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Production Tasks ({matchedTasks.length})
                </p>
                <span class="text-[10px] text-slate-400">Click to view/edit</span>
              </div>
              <div class="space-y-1 mt-1">
                {matchedTasks.map((task, idx) => {
                  const globalIdx = q ? (matchedStaff.length + idx) : (matchedActions.length + navItems.length + matchedStaff.length + idx);
                  const isSelected = selectedIndex === globalIdx;
                  return (
                    <div
                      key={task.id}
                      onClick={() => {
                        onClose();
                        if (onSelectTask) onSelectTask(task);
                      }}
                      onMouseEnter={() => setSelectedIndex(globalIdx)}
                      class={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
                          : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
                      }`}
                    >
                      <div class="flex items-center space-x-3 min-w-0 pr-3">
                        <CheckSquare class={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-blue-500'}`} />
                        <div class="min-w-0">
                          <p class={`text-xs font-heading font-bold truncate ${isSelected ? 'text-white' : ''}`}>
                            {task.title}
                          </p>
                          <p class={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                            Assigned to <strong class={isSelected ? 'text-white' : 'text-slate-600 dark:text-slate-300'}>{task.user_name || 'Designer'}</strong> • {task.task_date || 'Today'} • Status: {task.status}
                          </p>
                        </div>
                      </div>
                      <div class="shrink-0 flex items-center space-x-2">
                        {getPriorityBadge(task.priority)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Navigation Section */}
          {navItems.length > 0 && (
            <div>
              <p class="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Navigation & Views
              </p>
              <div class="space-y-1 mt-1">
                {navItems.map((item, idx) => {
                  const globalIdx = q ? (matchedStaff.length + matchedTasks.length + idx) : (matchedActions.length + idx);
                  const isSelected = selectedIndex === globalIdx;
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onClose();
                        if (onNavigate) onNavigate(item.path);
                      }}
                      onMouseEnter={() => setSelectedIndex(globalIdx)}
                      class={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
                          : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
                      }`}
                    >
                      <div class="flex items-center space-x-3">
                        <Icon class={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                        <span class="text-xs font-heading font-bold">{item.title}</span>
                      </div>
                      <ArrowRight class="w-3.5 h-3.5 opacity-60" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Actions Section */}
          {matchedActions.length > 0 && (
            <div>
              <p class="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Quick Commands
              </p>
              <div class="space-y-1 mt-1">
                {matchedActions.map((action, idx) => {
                  const globalIdx = q ? (matchedStaff.length + matchedTasks.length + navItems.length + idx) : idx;
                  const isSelected = selectedIndex === globalIdx;
                  const Icon = action.icon;
                  return (
                    <div
                      key={action.id}
                      onClick={() => action.run()}
                      onMouseEnter={() => setSelectedIndex(globalIdx)}
                      class={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/40' 
                          : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
                      }`}
                    >
                      <div class="flex items-center space-x-3">
                        <Icon class={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-blue-500'}`} />
                        <span class="text-xs font-heading font-bold">{action.title}</span>
                      </div>
                      <kbd class={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-md border ${
                        isSelected 
                          ? 'bg-blue-700/60 border-blue-300 text-white' 
                          : 'bg-slate-100 dark:bg-[#21262d] border-slate-200 dark:border-[#30363d] text-slate-400'
                      }`}>
                        {action.shortcut}
                      </kbd>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {flatResults.length === 0 && (
            <div class="py-12 text-center text-xs text-slate-400 space-y-1">
              <p class="font-bold">No results found for "{query}"</p>
              <p class="text-[11px] text-slate-500">Try searching for a designer name, task title, specialization, or command.</p>
            </div>
          )}

        </div>

        {/* Footer shortcuts hint */}
        <div class={`px-4 py-2.5 border-t flex items-center justify-between text-[11px] ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
        }`}>
          <div class="flex items-center space-x-3">
            <span>Use <kbd class="px-1.5 py-0.2 font-mono rounded border bg-white dark:bg-[#21262d] text-slate-600 dark:text-slate-300">↑</kbd> <kbd class="px-1.5 py-0.2 font-mono rounded border bg-white dark:bg-[#21262d] text-slate-600 dark:text-slate-300">↓</kbd> to navigate</span>
            <span><kbd class="px-1.5 py-0.2 font-mono rounded border bg-white dark:bg-[#21262d] text-slate-600 dark:text-slate-300">↵</kbd> to open</span>
          </div>
          <span class="font-heading font-bold text-[10px] text-slate-400">Enterprise Task Hub</span>
        </div>

      </div>
    </div>
  );
}

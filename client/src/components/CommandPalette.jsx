import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Search, CheckCircle2, Clock, AlertTriangle, User, ShieldCheck, 
  Plus, History, Sun, Moon, ArrowRight, LayoutDashboard,
  CheckSquare, Terminal, FileSpreadsheet, Keyboard, X, Sparkles, Building2,
  Users, Zap, Flame, Filter, ChevronRight, FileText, BarChart3,
  BookOpen, Trophy, LayoutGrid, DollarSign, Wrench, MapPin,
  Briefcase, Utensils, Receipt, Calculator, Layers, HelpCircle, UserPlus,
  Truck
} from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import { isSeniorDesigner } from './DesignerPopup';
import { getTaskDeadlineInfo } from '../utils/timeUtils';
import { isSourcingUser } from '../App';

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
  onOpenDailyReportModal,
  onOpenIpSecurityModal,
  onOpenAddDesignerModal,
  onExportCsv,
  onSelectTask,
  onSelectUser,
  onNavigate,
  toggleTheme,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'sections' | 'tasks' | 'overdue' | 'actions' | 'team'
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
  }, [query, activeTab]);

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
      id: 'assign-accounts-task',
      title: 'Assign Accounts Task',
      subtitle: 'Dispatch accounts & finance checklist, billing audit or bank task to an accounts staff member',
      shortcut: 'Shift+A',
      icon: Plus,
      category: 'Actions',
      keywords: 'assign task accounts department employees finance daily task give task staff allocate',
      visible: true,
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/accounts/daily-tasks?action=new-task');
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
    ...(currentUser?.role === 'director' || currentUser?.role === 'manager' || (currentUser?.role === 'management' && !isSourcingUser(currentUser)) ? [
      { id: 'nav-mgr', title: 'Manager Operations Dashboard & Dispatch', path: '/dashboard', icon: LayoutDashboard, keywords: 'manager dispatch roster kanban pipeline operations tasks' }
    ] : []),
    ...(!isSourcingUser(currentUser) ? [
      { id: 'nav-dsg', title: 'Designer Workstation & Work Timer', path: '/designer', icon: CheckSquare, keywords: 'designer task station timer workstation tasks today' }
    ] : []),
    ...(isSourcingUser(currentUser) || currentUser?.role === 'director' || currentUser?.role === 'management' ? [
      { id: 'nav-src', title: 'Material Sourcing & Fleet Allocations', path: '/sourcing/allocations', icon: Truck, keywords: 'sourcing fleet vehicles materials vendor procurement allocations inventory' }
    ] : []),
    ...(currentUser?.role === 'developer' ? [
      { id: 'nav-dev', title: 'Developer Portal & Diagnostics Console', path: '/developer', icon: Terminal, keywords: 'developer console system smtp otp database diagnostics logs' }
    ] : [])
  ].filter(n => {
    if (!q) return true;
    return n.title.toLowerCase().includes(q) || (n.keywords && n.keywords.toLowerCase().includes(q));
  }), [currentUser, q]);

  // Comprehensive System Sections, Workspaces, Reports & Shift Session Views
  const allSections = useMemo(() => [
    // --- REPORTS & AUDITS ---
    {
      id: 'section-daily-report',
      title: 'Design Time Tracker Daily Report',
      subtitle: 'Comprehensive daily breakdown of task hours, billable time & designer logs',
      badge: 'Report',
      category: 'Reports & Audits',
      icon: FileText,
      iconColor: 'text-amber-500',
      keywords: 'report daily report design time tracker timesheet hours log export billable production summary pdf print',
      run: () => {
        onClose();
        if (onOpenDailyReportModal) onOpenDailyReportModal('daily-report');
        else if (onNavigate) onNavigate('/director');
      }
    },
    {
      id: 'section-timesheet-ledger',
      title: 'Timesheet Ledger & Work Session Logs',
      subtitle: 'Detailed chronological log of task intervals, shift sessions & break times',
      badge: 'Ledger',
      category: 'Reports & Audits',
      icon: Clock,
      iconColor: 'text-amber-500',
      keywords: 'timesheet ledger work session logs intervals shift timings punches clock history report punch card',
      run: () => {
        onClose();
        if (onOpenDailyReportModal) onOpenDailyReportModal('timesheet');
        else if (onNavigate) onNavigate('/director');
      }
    },
    {
      id: 'section-staff-analytics',
      title: 'Staff Time Analytics & Shift Utilization',
      subtitle: 'Productivity trends, billable ratios, overtime analytics & break analysis',
      badge: 'Analytics',
      category: 'Reports & Audits',
      icon: BarChart3,
      iconColor: 'text-emerald-500',
      keywords: 'staff time analytics shift utilization productivity trend billable ratio overtime efficiency performance stats report graph clock running timers',
      run: () => {
        onClose();
        if (currentUser?.role === 'director') {
          if (onNavigate) onNavigate('/director?tab=time-report');
        } else if (currentUser?.role === 'manager' || currentUser?.role === 'management') {
          if (onNavigate) onNavigate('/dashboard?tab=time-report');
        } else if (currentUser?.role === 'developer') {
          if (onNavigate) onNavigate('/developer?tab=time-report');
        } else if (onNavigate) {
          onNavigate('/director?tab=time-report');
        } else if (onOpenDailyReportModal) {
          onOpenDailyReportModal('analytics');
        }
      }
    },
    {
      id: 'section-task-matrix',
      title: 'Task Matrix Table & Workload Heatmap',
      subtitle: 'Global multi-designer task grid with priority status, deliverables & filters',
      badge: 'Matrix',
      category: 'Reports & Audits',
      icon: LayoutGrid,
      iconColor: 'text-amber-600',
      keywords: 'task matrix table workload heatmap grid report all tasks overview schedule dispatch matrix view spreadsheet',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/director?tab=matrix');
      }
    },
    {
      id: 'section-leaderboard',
      title: 'Staff Performance Leaderboard & Rankings',
      subtitle: 'Top performing designers by output, task completions & speed',
      badge: 'Rankings',
      category: 'Reports & Audits',
      icon: Trophy,
      iconColor: 'text-amber-500',
      keywords: 'leader leader board leaderboard staff performance leaderboard rankings top designers badges score completion speed output trophy standings podium',
      run: () => {
        onClose();
        if (currentUser?.role === 'director') {
          if (onNavigate) onNavigate('/director?tab=leaderboard');
        } else if (currentUser?.role === 'designer') {
          if (onNavigate) onNavigate('/designer?tab=leaderboard');
        } else if (currentUser?.role === 'developer') {
          if (onNavigate) onNavigate('/developer?tab=time-report');
        } else if (onNavigate) {
          onNavigate('/director?tab=leaderboard');
        }
      }
    },
    {
      id: 'section-ip-security',
      title: 'IP Security & Access Whitelist Audit',
      subtitle: 'Manage allowed office IP ranges, lock down remote access & view security audit logs',
      badge: 'Security',
      category: 'System & Security',
      icon: ShieldCheck,
      iconColor: 'text-rose-500',
      keywords: 'ip security access whitelist audit logs network restrictions firewall allowed ips director admin protection',
      run: () => {
        onClose();
        if (onOpenIpSecurityModal) onOpenIpSecurityModal();
        else if (onNavigate) onNavigate('/director');
      }
    },
    {
      id: 'section-action-history',
      title: 'Action & Change History (Undo / Redo)',
      subtitle: 'Audit trail of recent dispatches, status changes, and time edits',
      badge: 'Audit',
      category: 'System & Security',
      icon: History,
      iconColor: 'text-amber-500',
      keywords: 'action history change log undo redo audit trail activity revisions edits deletes',
      run: () => {
        onClose();
        if (onOpenActionHistory) onOpenActionHistory();
      }
    },

    // --- WORKSPACES & DASHBOARDS ---
    {
      id: 'section-director-dash',
      title: 'Director Executive Overview & Charts',
      subtitle: 'Managing Director high-level KPIs, department breakdown & analytics',
      badge: 'Workspace',
      category: 'Workspaces',
      icon: Building2,
      iconColor: 'text-orange-500',
      keywords: 'director executive overview charts kpi department analytics md dashboard management command center',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/director');
      }
    },
    {
      id: 'section-manager-dash',
      title: 'Manager Operations Dashboard & Task Dispatch',
      subtitle: 'Assign tasks, manage active deadlines, monitor team capacity & roster',
      badge: 'Workspace',
      category: 'Workspaces',
      icon: LayoutDashboard,
      iconColor: 'text-amber-500',
      keywords: 'manager operations dashboard task dispatch kanban schedule board roster assign team pipeline',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/dashboard');
      }
    },
    {
      id: 'section-designer-workstation',
      title: 'Designer Workstation & Work Timer HUD',
      subtitle: 'Live task timer, start/stop session, break controls & task delivery queue',
      badge: 'Workspace',
      category: 'Workspaces',
      icon: CheckSquare,
      iconColor: 'text-emerald-500',
      keywords: 'designer workstation work timer hud live clock start stop pause finish resume my tasks queue today',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/designer');
      }
    },
    {
      id: 'section-management-portal',
      title: 'Management Portal & Cross-Department Roster',
      subtitle: 'Cross-functional executive view across all departments and workflows',
      badge: 'Workspace',
      category: 'Workspaces',
      icon: Users,
      iconColor: 'text-amber-500',
      keywords: 'management portal cross department roster team supervisors overview',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/management');
      }
    },
    {
      id: 'section-developer-portal',
      title: 'Developer Diagnostics Console & System Health',
      subtitle: 'SQLite health, OTP/SMTP test, database tables, and real-time socket monitors',
      badge: 'Dev Portal',
      category: 'Workspaces',
      icon: Terminal,
      iconColor: 'text-amber-500',
      keywords: 'developer diagnostics console system health sqlite db smtp otp socket websocket logs debug',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/developer');
      }
    },

    // --- ACCOUNTS ERP ---
    {
      id: 'section-accounts-erp',
      title: 'Accounts ERP — Financial Dashboard',
      subtitle: 'Accounting module overview, cash flow summary, and key financial metrics',
      badge: 'ERP',
      category: 'Accounts ERP',
      icon: DollarSign,
      iconColor: 'text-emerald-500',
      keywords: 'accounts erp financial dashboard cash flow revenue expense profit loss accounting finance p&l ledger',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/accounts');
      }
    },
    {
      id: 'section-accounts-daily-tasks',
      title: 'Accounts ERP — Daily Task Register',
      subtitle: 'Recurring and ad-hoc financial checklist, banking tasks & approvals',
      badge: 'ERP',
      category: 'Accounts ERP',
      icon: CheckCircle2,
      iconColor: 'text-emerald-500',
      keywords: 'accounts erp daily task register checklist banking reconciliations verification finance tasks',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/accounts/daily-tasks');
      }
    },
    {
      id: 'section-accounts-purchases',
      title: 'Accounts ERP — Purchases & Expenses',
      subtitle: 'Vendor bills, purchase records, invoice uploads & payments',
      badge: 'ERP',
      category: 'Accounts ERP',
      icon: Receipt,
      iconColor: 'text-emerald-500',
      keywords: 'accounts erp purchases expenses vendor bills invoices payment records receipts petty cash',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/accounts/purchases');
      }
    },
    {
      id: 'section-accounts-reports',
      title: 'Accounts ERP — Financial Reports & P&L',
      subtitle: 'Monthly profit & loss statement, expense breakdowns & balance sheet summaries',
      badge: 'ERP Report',
      category: 'Accounts ERP',
      icon: Calculator,
      iconColor: 'text-emerald-500',
      keywords: 'accounts erp financial reports profit and loss p&l expense breakdown balance sheet tax report audit',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/accounts/reports');
      }
    },

    // --- SHIFT SESSIONS & TIMINGS ---
    {
      id: 'section-shift-workshop',
      title: 'Workshop Session Tracking',
      subtitle: 'Log and track time spent in technical workshops & fabrication training (counted in productivity)',
      badge: 'Shift Session',
      category: 'Shift Sessions & Timings',
      icon: Wrench,
      iconColor: 'text-amber-500',
      keywords: 'workshop session training fabrication technical production hours shift timing work',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/designer');
      }
    },
    {
      id: 'section-shift-site-visit',
      title: 'Site Visit Session Tracking',
      subtitle: 'Track field inspections, client property visits & surveying hours (counted in productivity)',
      badge: 'Shift Session',
      category: 'Shift Sessions & Timings',
      icon: MapPin,
      iconColor: 'text-amber-500',
      keywords: 'site visit inspection client property field visit surveying on-site hours shift timing work',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/designer');
      }
    },
    {
      id: 'section-shift-meetings',
      title: 'Client & Boss Meetings Tracking',
      subtitle: 'Track discussions with clients, project reviews & internal management meetings',
      badge: 'Shift Session',
      category: 'Shift Sessions & Timings',
      icon: Briefcase,
      iconColor: 'text-amber-500',
      keywords: 'client meeting boss meeting management discussion review call shift timing work hours',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/designer');
      }
    },
    {
      id: 'section-shift-lunch',
      title: 'Lunch Break Session Tracking',
      subtitle: 'Log meal and refreshment intervals (excluded from billable productive time)',
      badge: 'Shift Break',
      category: 'Shift Sessions & Timings',
      icon: Utensils,
      iconColor: 'text-amber-500',
      keywords: 'lunch break tea coffee meal food intermission pause shift timing',
      run: () => {
        onClose();
        if (onNavigate) onNavigate('/designer');
      }
    },

    // --- TOOLS & HELP ---
    {
      id: 'section-add-designer',
      title: 'Add New Staff / Designer',
      subtitle: 'Register a new team member, assign specialization, department & credentials',
      badge: 'Admin',
      category: 'Tools & Management',
      icon: UserPlus,
      iconColor: 'text-emerald-500',
      keywords: 'add new designer staff team member create user register employee onboarding',
      run: () => {
        onClose();
        if (onOpenAddDesignerModal) onOpenAddDesignerModal('designer');
      }
    },
    {
      id: 'section-add-manager',
      title: 'Add New Manager',
      subtitle: 'Grant management permissions and supervisor access to staff',
      badge: 'Admin',
      category: 'Tools & Management',
      icon: UserPlus,
      iconColor: 'text-amber-500',
      keywords: 'add new manager supervisor admin privileges create user',
      run: () => {
        onClose();
        if (onOpenAddDesignerModal) onOpenAddDesignerModal('manager');
      }
    },
    {
      id: 'section-export-schedule',
      title: 'Export Production Schedule (CSV)',
      subtitle: 'Download complete dataset of tasks, deadlines, designers and hours',
      badge: 'Export',
      category: 'Tools & Management',
      icon: FileSpreadsheet,
      iconColor: 'text-emerald-500',
      keywords: 'export production schedule csv excel spreadsheet download tasks hours report',
      run: () => {
        onClose();
        if (onExportCsv) onExportCsv();
      }
    },
    {
      id: 'section-shortcuts-cheatsheet',
      title: 'Keyboard Shortcuts Cheatsheet',
      subtitle: 'Quick access reference for hotkeys and navigation keys',
      badge: 'Help',
      category: 'Tools & Management',
      icon: Keyboard,
      iconColor: 'text-amber-500',
      keywords: 'keyboard shortcuts cheatsheet hotkeys navigation keys ctrl k help guide',
      run: () => {
        onClose();
        if (onOpenKeyboardShortcuts) onOpenKeyboardShortcuts();
      }
    },
    {
      id: 'section-startup-guide',
      title: 'Auto-Start Guide & Deployment Cheatsheet',
      subtitle: 'Windows Startup folder, PM2 autostart, and desktop shortcut configuration',
      badge: 'Help',
      category: 'Tools & Management',
      icon: HelpCircle,
      iconColor: 'text-amber-500',
      keywords: 'startup guide auto start windows deployment background pm2 boot shortcut setup help',
      run: () => {
        onClose();
        if (onOpenStartupGuide) onOpenStartupGuide();
      }
    }
  ], [
    onClose,
    onOpenDailyReportModal,
    onOpenIpSecurityModal,
    onOpenActionHistory,
    onOpenAddDesignerModal,
    onOpenKeyboardShortcuts,
    onOpenStartupGuide,
    onExportCsv,
    onNavigate
  ]);

  // Matched Sections based on search query
  const matchedSections = useMemo(() => {
    if (!q) return allSections;
    return allSections.filter(s => {
      const titleMatch = (s.title || '').toLowerCase().includes(q);
      const subMatch = (s.subtitle || '').toLowerCase().includes(q);
      const catMatch = (s.category || '').toLowerCase().includes(q);
      const keyMatch = (s.keywords || '').toLowerCase().includes(q);
      const badgeMatch = (s.badge || '').toLowerCase().includes(q);
      return titleMatch || subMatch || catMatch || keyMatch || badgeMatch;
    });
  }, [allSections, q]);

  // Construct flat visible results list for unified keyboard navigation
  const flatResults = useMemo(() => {
    if (activeTab === 'sections') {
      return matchedSections.map(s => ({ type: 'section', data: s }));
    }
    if (activeTab === 'tasks') {
      return matchedTasks.map(t => ({ type: 'task', data: t }));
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
      // Empty search: Top actions, Top featured sections, then urgent deliverables, then navigation.
      return [
        ...matchedActions.slice(0, 4).map(a => ({ type: 'action', data: a })),
        ...allSections.slice(0, 4).map(s => ({ type: 'section', data: s })),
        ...urgentTasks.map(t => ({ type: 'task', data: t })),
        ...navItems.map(n => ({ type: 'nav', data: n }))
      ];
    }

    // Active search: Matched sections first (so reports, ledgers, etc. match immediately!),
    // then tasks, then actions, then matched team members, then nav
    return [
      ...matchedSections.slice(0, 6).map(s => ({ type: 'section', data: s })),
      ...matchedTasks.slice(0, 8).map(t => ({ type: 'task', data: t })),
      ...matchedActions.map(a => ({ type: 'action', data: a })),
      ...matchedStaff.slice(0, 4).map(s => ({ type: 'staff', data: s })),
      ...navItems.map(n => ({ type: 'nav', data: n }))
    ];
  }, [activeTab, q, matchedSections, allSections, matchedTasks, overdueTasks, matchedActions, navItems, matchedStaff, urgentTasks]);

  const tabs = [
    { id: 'all', label: 'All', icon: Sparkles },
    { id: 'sections', label: 'Sections', count: q ? matchedSections.length : allSections.length, icon: LayoutGrid },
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
        else if (current.type === 'section') current.data.run();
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
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">Managing Director</span>;
      case 'developer':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20">Developer</span>;
      case 'manager':
      case 'management':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">Operations Manager</span>;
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
            ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected 
              ? 'bg-slate-950/20 text-slate-950' 
              : isOverdue 
              ? 'bg-rose-500/10 text-rose-500' 
              : isCompleted
              ? 'bg-emerald-500/10 text-emerald-500'
              : isInProgress
              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
              : 'bg-slate-500/10 text-slate-400'
          }`}>
            {isOverdue ? (
              <AlertTriangle className="w-4 h-4 animate-pulse text-rose-500" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : isInProgress ? (
              <Clock className="w-4 h-4 text-amber-500" />
            ) : (
              <CheckSquare className="w-4 h-4 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-slate-950' : ''}`}>
                {task.title}
              </p>
              {task.type_of_work && (
                <span className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider ${
                  isSelected ? 'bg-slate-950/15 text-slate-950' : isLight ? 'bg-slate-100 text-slate-600' : 'bg-[#21262d] text-slate-300'
                }`}>
                  {task.type_of_work}
                </span>
              )}
            </div>
            <div className="flex items-center space-x-2 mt-0.5 text-[11px] truncate">
              <span className={isSelected ? 'text-slate-800' : 'text-slate-400'}>
                Assigned: <strong className={isSelected ? 'text-slate-950 font-bold' : 'text-slate-600 dark:text-slate-300 font-medium'}>{task.user_name || 'Unassigned'}</strong>
              </span>
              {isCompleted ? (
                <>
                  <span className={isSelected ? 'text-slate-700' : 'text-slate-400'}>•</span>
                  <span className={`font-semibold ${isSelected ? 'text-emerald-900 font-black' : 'text-emerald-500 dark:text-emerald-400'}`}>
                    Delivered
                  </span>
                </>
              ) : dlInfo?.countdownText ? (
                <>
                  <span className={isSelected ? 'text-slate-700' : 'text-slate-400'}>•</span>
                  <span className={`font-semibold ${
                    isSelected 
                      ? 'text-slate-950 font-bold' 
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
                  <span className={isSelected ? 'text-slate-700' : 'text-slate-400'}>•</span>
                  <span className={isSelected ? 'text-slate-800' : 'text-slate-400'}>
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
            ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`w-8 h-8 rounded-xl font-heading font-black text-xs flex items-center justify-center shrink-0 border ${
            isSelected 
              ? 'bg-slate-950/20 text-slate-950 border-slate-950/30' 
              : staff.role === 'director'
              ? 'bg-orange-500/10 text-orange-600 border-orange-500/20'
              : staff.role === 'manager'
              ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              : staff.role === 'developer'
              ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
              : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
          }`}>
            {staff.name?.charAt(0) || 'U'}
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-slate-950' : ''}`}>
              {staff.name}
            </p>
            <p className={`text-[11px] truncate ${isSelected ? 'text-slate-800' : 'text-slate-400'}`}>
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
            ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/10 text-amber-600'
          }`}>
            <Icon className={`w-4 h-4 ${action.iconColor || ''}`} />
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-slate-950' : ''}`}>
              {action.title}
            </p>
            {action.subtitle && (
              <p className={`text-[11px] truncate ${isSelected ? 'text-slate-800' : 'text-slate-400'}`}>
                {action.subtitle}
              </p>
            )}
          </div>
        </div>
        {action.shortcut && (
          <kbd className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-md border shrink-0 ${
            isSelected 
              ? 'bg-amber-600/40 border-amber-700 text-slate-950 font-bold' 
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
            ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-1.5 rounded-lg shrink-0 ${
            isSelected ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-500/10 text-slate-400'
          }`}>
            <Icon className="w-4 h-4" />
          </div>
          <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-slate-950' : ''}`}>
            {item.title}
          </p>
        </div>
        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-950 font-bold' : 'opacity-50'}`} />
      </div>
    );
  };

  const renderSectionCard = (section, globalIdx) => {
    const isSelected = selectedIndex === globalIdx;
    const Icon = section.icon;
    return (
      <div
        id={`cmd-palette-item-${globalIdx}`}
        key={`section-${section.id}`}
        onClick={() => section.run()}
        onMouseEnter={() => {
          isKeyboardNavRef.current = false;
          setSelectedIndex(globalIdx);
        }}
        className={`px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
          isSelected 
            ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400/40' 
            : isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#c9d1d9]'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0 pr-3">
          <div className={`p-2 rounded-xl shrink-0 ${
            isSelected 
              ? 'bg-slate-950/20 text-slate-950' 
              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
          }`}>
            <Icon className={`w-4 h-4 ${section.iconColor || ''}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <p className={`text-xs font-heading font-bold truncate ${isSelected ? 'text-slate-950' : ''}`}>
                {section.title}
              </p>
              {section.badge && (
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider shrink-0 ${
                  isSelected 
                    ? 'bg-slate-950/20 text-slate-950' 
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                }`}>
                  {section.badge}
                </span>
              )}
            </div>
            {section.subtitle && (
              <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-slate-800' : 'text-slate-400'}`}>
                {section.subtitle}
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0 flex items-center space-x-2">
          <span className={`text-[10px] font-mono hidden sm:inline-block ${
            isSelected ? 'text-slate-900 font-bold' : 'text-slate-400 dark:text-slate-500'
          }`}>
            {section.category}
          </span>
          <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-950 font-bold' : 'opacity-40'}`} />
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  const modalContent = (
    <div 
      onClick={onClose}
      onWheel={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
      className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-16 p-2.5 sm:p-4 modal-backdrop-overlay cursor-pointer animate-backdrop-fade overscroll-contain modal-scroll-lock"
    >
      <div 
        onClick={e => e.stopPropagation()}
        className={`w-full max-w-2xl rounded-[22px] sm:rounded-[28px] border shadow-2xl overflow-hidden cursor-default animate-modal-enter overscroll-contain flex flex-col max-h-[92vh] sm:max-h-[85vh] ios-glass ring-1 ring-black/10 dark:ring-white/10 ${
          isLight ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.2)]' : 'bg-[#161b22]/95 border-white/10 text-[#e6edf3] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)]'
        }`}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
          <Search className="w-5 h-5 text-amber-500 mr-3 shrink-0" />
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
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/[0.05] dark:hover:bg-white/10 ios-btn-spring"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-lg border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-500 shadow-2xs">
              ESC
            </kbd>
          )}
        </div>

        {/* Filter Tabs / Quick Chips (iOS Segmented Track) */}
        <div className={`px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center space-x-1.5 overflow-x-auto no-scrollbar text-xs ${
          isLight ? 'bg-black/[0.03]' : 'bg-white/[0.03]'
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
                className={`px-3 py-1.5 rounded-xl font-heading font-bold text-xs flex items-center space-x-1.5 transition-all shrink-0 ios-btn-spring cursor-pointer select-none ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20'
                    : isLight
                    ? 'hover:bg-white/70 text-slate-600'
                    : 'hover:bg-white/10 text-slate-400'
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
                      {matchedActions.slice(0, 4).map((action, idx) => renderActionCard(action, idx))}
                    </div>
                  </div>

                  {/* Featured Sections & Reports */}
                  <div>
                    <div className="px-3 py-1 flex items-center justify-between">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1">
                        <LayoutGrid className="w-3 h-3 text-amber-500 mr-1" />
                        <span>Featured Sections & Reports</span>
                      </p>
                      <button 
                        onClick={() => setActiveTab('sections')}
                        className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                      >
                        View all ({allSections.length})
                      </button>
                    </div>
                    <div className="space-y-1 mt-1">
                      {allSections.slice(0, 4).map((section, idx) => {
                        const globalIdx = Math.min(4, matchedActions.length) + idx;
                        return renderSectionCard(section, globalIdx);
                      })}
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
                          className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                        >
                          View all tasks ({tasks.length})
                        </button>
                      </div>
                      <div className="space-y-1 mt-1">
                        {urgentTasks.map((task, idx) => {
                          const globalIdx = Math.min(4, matchedActions.length) + Math.min(4, allSections.length) + idx;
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
                          const globalIdx = Math.min(4, matchedActions.length) + Math.min(4, allSections.length) + urgentTasks.length + idx;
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
                  {/* Sections & Reports */}
                  {matchedSections.length > 0 && (
                    <div>
                      <div className="px-3 py-1 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1">
                          <LayoutGrid className="w-3 h-3 text-amber-500 mr-1" />
                          <span>Sections, Reports & Views ({matchedSections.length})</span>
                        </p>
                        {matchedSections.length > 6 && (
                          <button 
                            onClick={() => setActiveTab('sections')}
                            className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            View all {matchedSections.length} sections
                          </button>
                        )}
                      </div>
                      <div className="space-y-1 mt-1">
                        {matchedSections.slice(0, 6).map((section, idx) => renderSectionCard(section, idx))}
                      </div>
                    </div>
                  )}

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
                        {matchedTasks.slice(0, 8).map((task, idx) => {
                          const globalIdx = Math.min(6, matchedSections.length) + idx;
                          return renderTaskCard(task, globalIdx);
                        })}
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
                          const globalIdx = Math.min(6, matchedSections.length) + Math.min(8, matchedTasks.length) + idx;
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
                            className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            View all {matchedStaff.length} results
                          </button>
                        )}
                      </div>
                      <div className="space-y-1 mt-1">
                        {matchedStaff.slice(0, 4).map((staff, idx) => {
                          const globalIdx = Math.min(6, matchedSections.length) + Math.min(8, matchedTasks.length) + matchedActions.length + idx;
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
                          const globalIdx = Math.min(6, matchedSections.length) + Math.min(8, matchedTasks.length) + matchedActions.length + Math.min(4, matchedStaff.length) + idx;
                          return renderNavCard(item, globalIdx);
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB: SECTIONS */}
          {activeTab === 'sections' && (
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center space-x-1">
                  <LayoutGrid className="w-3.5 h-3.5 mr-1 text-amber-500" />
                  <span>{q ? `Matching Sections & Reports (${matchedSections.length})` : `All Application Sections & Reports (${allSections.length})`}</span>
                </p>
                <span className="text-[10px] text-slate-400">Click or press Enter to launch</span>
              </div>
              <div className="space-y-1 mt-1">
                {matchedSections.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 space-y-1">
                    <p className="font-bold text-slate-600 dark:text-slate-300">No sections found</p>
                    <p className="text-[11px] text-slate-400">Try searching for "report", "matrix", "timesheet", or "accounts".</p>
                  </div>
                ) : (
                  matchedSections.map((section, idx) => renderSectionCard(section, idx))
                )}
              </div>
            </div>
          )}

          {/* TAB: TASKS */}
          {activeTab === 'tasks' && (
            <div>
              <div className="px-3 py-1 flex items-center justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {q ? `Matching Tasks (${matchedTasks.length})` : `Production Tasks & Deliverables (${matchedTasks.length})`}
                </p>
                <span className="text-[10px] text-slate-400">Click to view/edit</span>
              </div>
              <div className="space-y-1 mt-1">
                {matchedTasks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 space-y-1">
                    <p className="font-bold text-slate-600 dark:text-slate-300">No tasks found</p>
                    <p className="text-[11px] text-slate-400">Try adjusting your search query.</p>
                  </div>
                ) : (
                  matchedTasks.map((task, idx) => renderTaskCard(task, idx))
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
        <div className={`px-3 sm:px-4 py-2 sm:py-2.5 border-t flex items-center justify-between text-[11px] shrink-0 ${
          isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
        }`}>
          <div className="flex items-center space-x-2 sm:space-x-3 text-[10px] sm:text-[11px]">
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">↑↓</kbd>
              <span className="hidden xs:inline">Navigate</span>
            </span>
            <span className="flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">↵</kbd>
              <span className="hidden xs:inline">Select</span>
            </span>
            <span className="hidden sm:flex items-center space-x-1">
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded border bg-white dark:bg-[#21262d] border-slate-300 dark:border-[#30363d] text-slate-600 dark:text-slate-300">Tab</kbd>
              <span>Filter View</span>
            </span>
            <span className="hidden sm:flex items-center space-x-1">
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

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

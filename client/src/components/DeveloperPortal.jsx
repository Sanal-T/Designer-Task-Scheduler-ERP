import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  Code, Terminal, Database, Users, ShieldCheck, Activity, Cpu, 
  Trash2, RefreshCw, Edit3, Plus, Key, Server, CheckCircle2, Mail, Send, AlertCircle, Eye, EyeOff, Lock, Clock, Coffee, FileText, History,
  ShieldAlert, Globe, Laptop, Download, Copy, Check, AlertTriangle, Monitor, Search, Network,
  Calendar, ChevronDown, ChevronRight, LogOut, Building2, X
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import ConfirmModal from './ConfirmModal';
import FuseButton from './FuseButton';
import StaffTimeAnalytics from './StaffTimeAnalytics';
import { exportAoaToExcel } from '../utils/excelExport';

export default function DeveloperPortal({ 
  currentUser = null,
  designers = [],
  managers = [],
  director = null,
  developer = null,
  accountsStaff = [],
  employees = [],
  allEmployees = [],
  tasks = [],
  onRefreshUsers = null,
  onOpenEditDesignerModal,
  onOpenEditManagerModal,
  onOpenAddDesignerModal,
  onDeleteTask,
  theme,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenHistory,
  historyCount = 0
}) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  
  // URL Search Parameter persistence for multi-page tab refresh capability
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'directory'; // 'directory' | 'smtp' | 'system' | 'time-report' | 'security'

  const setActiveTab = (tabName) => {
    setSearchParams({ tab: tabName }, { replace: true });
  };

  const [filterRole, setFilterRole] = useState('all');
  const [, setTick] = useState(0);

  // Session Logs Modal State
  const [selectedLogTask, setSelectedLogTask] = useState(null);
  const [taskLogs, setTaskLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // SMTP Settings State
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpMessage, setSmtpMessage] = useState('');
  const [smtpError, setSmtpError] = useState('');

  // Security IP & Login Audit State
  const [securityLogs, setSecurityLogs] = useState([]);
  const [securityStats, setSecurityStats] = useState({ totalLogins: 0, successfulLogins: 0, failedAttempts: 0, uniqueIps: 0 });
  const [activeWorkstations, setActiveWorkstations] = useState([]);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securitySearch, setSecuritySearch] = useState('');
  const [securityFilter, setSecurityFilter] = useState('all'); // 'all' | 'failed' | 'success' | 'online'
  const [securityDate, setSecurityDate] = useState('all'); // 'all' | 'YYYY-MM-DD'
  const [availableDates, setAvailableDates] = useState([]);
  const [collapsedDates, setCollapsedDates] = useState({});
  const [copiedIp, setCopiedIp] = useState(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [loggingOutUserId, setLoggingOutUserId] = useState(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [logoutFeedback, setLogoutFeedback] = useState(null);
  const [confirmLogoutModal, setConfirmLogoutModal] = useState(null);

  // Force Log Out a Workstation Session
  const handleForceLogout = (userId, targetName, ipAddress) => {
    setConfirmLogoutModal({
      title: 'Terminate Workstation Session',
      message: `Are you sure you want to remotely terminate and log out ${targetName}'s active workstation session?`,
      subMessage: `Workstation: ${ipAddress || 'Active Workstation'} • Session credentials will be cleared immediately and returned to login.`,
      confirmText: 'Log Out Workstation',
      onConfirm: async () => {
        try {
          setLoggingOutUserId(userId);
          setActiveWorkstations(prev => prev.filter(u => u.id !== userId && u.name !== targetName));
          const res = await fetch('/api/auth/force-logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, targetName, ipAddress })
          });
          const data = await res.json();
          if (res.ok) {
            setLogoutFeedback(`Logged out workstation "${targetName}" successfully.`);
            setTimeout(() => setLogoutFeedback(null), 4000);
            fetchSecurityLogs();
          } else {
            setLogoutFeedback(`Error: ${data.error || 'Failed to terminate workstation session.'}`);
            setTimeout(() => setLogoutFeedback(null), 5000);
            fetchSecurityLogs();
          }
        } catch (e) {
          console.error('Error logging out workstation:', e);
          setLogoutFeedback('Network error while terminating workstation.');
          setTimeout(() => setLogoutFeedback(null), 4000);
          fetchSecurityLogs();
        } finally {
          setLoggingOutUserId(null);
        }
      }
    });
  };

  // Force Log Out All Other Workstations
  const handleForceLogoutAll = () => {
    setConfirmLogoutModal({
      title: 'Terminate All Other Workstations',
      message: 'Are you sure you want to terminate ALL other active workstation sessions across the office?',
      subMessage: 'All other signed-in users will have their sessions ended and will return to the login screen. Your developer account stays active.',
      confirmText: 'Log Out All Workstations',
      onConfirm: async () => {
        try {
          setLoggingOutAll(true);
          setActiveWorkstations(prev => prev.filter(u => u.name === 'M S Arjun' || u.id === developer?.id));
          const res = await fetch('/api/auth/force-logout-all', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ excludeUserId: developer?.id, excludeUserName: 'M S Arjun' })
          });
          const data = await res.json();
          if (res.ok) {
            setLogoutFeedback(data.message || 'All other workstation sessions terminated.');
            setTimeout(() => setLogoutFeedback(null), 4000);
            fetchSecurityLogs();
          } else {
            setLogoutFeedback(`Error: ${data.error || 'Failed to terminate sessions.'}`);
            setTimeout(() => setLogoutFeedback(null), 5000);
            fetchSecurityLogs();
          }
        } catch (e) {
          console.error('Error logging out all workstations:', e);
          setLogoutFeedback('Network error while terminating workstations.');
          setTimeout(() => setLogoutFeedback(null), 4000);
          fetchSecurityLogs();
        } finally {
          setLoggingOutAll(false);
        }
      }
    });
  };

  // PC Hardware & Network Settings State (Fetched directly from Windows OS Settings)
  const [pcNetwork, setPcNetwork] = useState(null);
  const [pcNetworkLoading, setPcNetworkLoading] = useState(false);

  const fetchPcNetworkSettings = async () => {
    try {
      setPcNetworkLoading(true);
      const res = await fetch('/api/auth/pc-network-settings');
      const data = await res.json();
      setPcNetwork(data);
    } catch (err) {
      console.error('Error fetching PC network settings:', err);
    } finally {
      setPcNetworkLoading(false);
    }
  };

  useEffect(() => {
    fetchPcNetworkSettings();
  }, []);

  const [fetchedUsers, setFetchedUsers] = useState([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const fetchAllUsers = async () => {
    try {
      const res = await fetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setFetchedUsers(data);
        }
      }
    } catch (err) {
      console.error('Failed to load users in developer portal:', err);
    }
  };

  useEffect(() => {
    fetchAllUsers();
  }, []);

  const allUsers = useMemo(() => {
    const sortByName = (arr) => [...arr].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    if (allEmployees && allEmployees.length > 0) return sortByName(allEmployees);
    if (fetchedUsers.length > 0) return sortByName(fetchedUsers);
    return sortByName([
      ...(director ? [director] : []),
      ...(developer ? [developer] : []),
      ...managers,
      ...accountsStaff,
      ...designers,
      ...employees
    ]);
  }, [allEmployees, fetchedUsers, director, developer, managers, accountsStaff, designers, employees]);

  const roleCounts = useMemo(() => {
    const counts = {
      all: allUsers.length,
      employee: 0,
      designer: 0,
      manager: 0,
      management: 0,
      accounts: 0,
      director: 0,
      developer: 0
    };
    allUsers.forEach(u => {
      const r = u.role || 'employee';
      if (counts[r] !== undefined) counts[r]++;
      else counts.employee++;
    });
    return counts;
  }, [allUsers]);

  const filteredUsers = useMemo(() => {
    let list = allUsers;
    if (filterRole !== 'all') {
      list = list.filter(u => u.role === filterRole);
    }
    const q = userSearchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(u => 
        (u.name || '').toLowerCase().includes(q) ||
        (u.specialization || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q) ||
        String(u.id).includes(q)
      );
    }
    return list;
  }, [allUsers, filterRole, userSearchQuery]);

  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch security audit logs (Date-wise & Filterable)
  const fetchSecurityLogs = async (overrideDate) => {
    try {
      setSecurityLoading(true);
      const targetDate = overrideDate !== undefined ? overrideDate : securityDate;
      const dateParam = targetDate && targetDate !== 'all' ? `&date=${encodeURIComponent(targetDate)}` : '';
      const res = await fetch(`/api/auth/login-logs?limit=500&status=${securityFilter === 'online' ? 'all' : securityFilter}&search=${encodeURIComponent(securitySearch)}${dateParam}`);
      const data = await res.json();
      setSecurityLogs(data.logs || []);
      if (data.stats) setSecurityStats(data.stats);
      if (data.activeUsers) setActiveWorkstations(data.activeUsers);
      if (data.availableDates) setAvailableDates(data.availableDates);
    } catch (err) {
      console.error('Error fetching security logs:', err);
    } finally {
      setSecurityLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityLogs();
  }, [securityFilter, securityDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSecurityLogs();
    }, 350);
    return () => clearTimeout(timer);
  }, [securitySearch]);

  // Fetch current SMTP config status
  useEffect(() => {
    fetch('/api/auth/smtp-config')
      .then(res => res.json())
      .then(data => {
        setSmtpConfigured(data.configured);
        if (data.smtpUser) setSmtpUser(data.smtpUser);
        if (data.smtpPass) setSmtpPass(data.smtpPass);
      })
      .catch(err => console.error('Error fetching SMTP config:', err));
  }, []);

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

  // Group security audit logs date-wise (local date)
  const dateGroups = React.useMemo(() => {
    const groups = {};
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    securityLogs.forEach(log => {
      let dateKey = log.local_date;
      if (!dateKey && log.logged_in_at) {
        try {
          const d = parseUtcDate(log.logged_in_at);
          if (d && !isNaN(d.getTime())) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            dateKey = `${y}-${m}-${day}`;
          }
        } catch (e) {}
      }

      if (!dateKey) dateKey = 'Unknown Date';

      if (!groups[dateKey]) {
        let label = dateKey;
        let formattedLong = dateKey;
        if (dateKey !== 'Unknown Date') {
          const [yr, mo, da] = dateKey.split('-').map(Number);
          const d = new Date(yr, mo - 1, da);
          if (!isNaN(d.getTime())) {
            formattedLong = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
            if (dateKey === todayKey) {
              label = `Today — ${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`;
            } else if (dateKey === yesterdayKey) {
              label = `Yesterday — ${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`;
            } else {
              label = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            }
          }
        }

        groups[dateKey] = {
          dateKey,
          label,
          formattedLong,
          isToday: dateKey === todayKey,
          isYesterday: dateKey === yesterdayKey,
          logs: [],
          successCount: 0,
          failedCount: 0,
          uniqueIps: new Set()
        };
      }

      groups[dateKey].logs.push(log);
      if (log.status === 'failed') {
        groups[dateKey].failedCount++;
      } else {
        groups[dateKey].successCount++;
      }
      if (log.ip_address) {
        groups[dateKey].uniqueIps.add(log.ip_address);
      }
    });

    return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [securityLogs]);

  // Formatting Helpers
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

  const handleOpenLogsModal = async (task) => {
    setSelectedLogTask(task);
    setLogsLoading(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/logs`);
      const data = await res.json();
      setTaskLogs(data || []);
    } catch (err) {
      console.error('Error fetching task logs:', err);
    } finally {
      setLogsLoading(false);
    }
  };

  // Save & Test SMTP credentials
  const handleSaveSmtp = async (e) => {
    e.preventDefault();
    if (!smtpUser.trim() || !smtpPass.trim()) {
      setSmtpError('Gmail Address and App Password are required.');
      return;
    }

    try {
      setSmtpLoading(true);
      setSmtpError('');
      setSmtpMessage('');

      const res = await fetch('/api/auth/smtp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          smtpHost: 'smtp.gmail.com',
          smtpPort: '587',
          smtpUser: smtpUser.trim(),
          smtpPass: smtpPass.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to verify SMTP credentials.');

      setSmtpConfigured(true);
      setSmtpMessage(data.message || 'SMTP Credentials Configured Successfully! Test email dispatched.');
    } catch (err) {
      setSmtpError(err.message);
    } finally {
      setSmtpLoading(false);
    }
  };

  const totalActiveSecondsAll = tasks.reduce((acc, t) => acc + getTaskActiveSeconds(t), 0);

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12 space-y-4 sm:space-y-6 animate-fade-slide">
      
      {/* Developer Hero Header */}
      <div class={`p-4 sm:p-6 lg:p-8 rounded-3xl border shadow-xl relative overflow-hidden transition-all ${
        isLight
          ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
          : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
      }`}>
        {/* Subtle Decorative Ambient Glow */}
        <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
        }`} />
        <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
          isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
        }`} />

        <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div class={`inline-flex items-center space-x-2 px-3.5 py-1 rounded-full text-xs font-heading font-bold mb-3 border backdrop-blur-md ${
              isLight
                ? 'bg-amber-100/80 text-amber-800 border-amber-200'
                : 'bg-amber-950/40 text-amber-300 border-amber-800/40'
            }`}>
              <Code class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Developer Super-Admin Mode</span>
            </div>
            <h2 class={`text-xl sm:text-2xl lg:text-3xl font-heading font-black tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              Developer Control & System Console
            </h2>
            <p class={`text-xs sm:text-sm mt-1 font-normal max-w-2xl leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-300'
            }`}>
              Logged in as <span class={`font-extrabold ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>{currentUser?.name || developer?.name || 'M S Arjun'}</span> &bull; Nodemailer Gmail SMTP, Security OTP Engines, and System Work Time Analytics.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={onOpenAddDesignerModal}
              class="px-4 py-2 sm:py-2.5 btn-premium-primary text-white text-xs font-heading font-bold rounded-xl shadow-lg shadow-amber-500/25 flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer w-full sm:w-auto"
            >
              <Plus class="w-4 h-4" />
              <span>Add Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Developer Metrics Overview */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        <div class={`group p-5 rounded-[22px] border transition-all ios-card-interactive hover:shadow-xl ${
          isLight ? 'bg-white border-slate-200 hover:border-blue-400' : 'bg-[#161b22] border-[#30363d] hover:border-blue-500'
        }`}>
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>System Engine</span>
            <div class="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <Server class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Node / Express</div>
            <span class="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">Port 5050</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Socket.io WebSockets Engine Active</p>
        </div>

        <div 
          onClick={() => setActiveTab('security')}
          class={`group p-5 rounded-[22px] border transition-all cursor-pointer ios-card-interactive hover:shadow-xl ${
            securityStats.failedAttempts > 0 
              ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-500' 
              : isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500'
          }`}
          title="Click to view IP Security & Intrusion Audit"
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${securityStats.failedAttempts > 0 ? 'text-rose-500' : isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              IP Security Audit
            </span>
            <div class={`w-9 h-9 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-110 ${
              securityStats.failedAttempts > 0 
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-500' 
                : 'bg-amber-500/10 border border-amber-500/20 text-amber-500'
            }`}>
              <ShieldAlert class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-xl font-heading font-black tracking-tight ${securityStats.failedAttempts > 0 ? 'text-rose-500' : isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {securityStats.uniqueIps} Active IPs
            </div>
            <span class={`text-xs font-bold px-2 py-0.5 rounded-full ${
              securityStats.failedAttempts > 0 
                ? 'text-rose-600 bg-rose-500/20 animate-pulse font-extrabold' 
                : 'text-emerald-500 bg-emerald-500/10'
            }`}>
              {securityStats.failedAttempts > 0 ? `${securityStats.failedAttempts} Alerts` : 'Secure'}
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Logged stations & intrusion tracking &rarr;</p>
        </div>

        <div class={`group p-5 rounded-[22px] border transition-all ios-card-interactive hover:shadow-xl ${
          isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500'
        }`}>
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Gmail SMTP Engine</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <Mail class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {smtpConfigured ? 'Live Gmail' : 'Gmail Off'}
            </div>
            <span class={`text-xs font-bold px-2 py-0.5 rounded-full ${smtpConfigured ? 'text-emerald-500 bg-emerald-500/10' : 'text-slate-400 bg-slate-100 dark:bg-[#21262d]'}`}>
              {smtpConfigured ? 'Connected' : 'Not Configured'}
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Nodemailer Email Security OTP</p>
        </div>

        <div 
          onClick={() => setActiveTab('time-report')}
          class={`group p-5 rounded-[22px] border transition-all cursor-pointer ios-card-interactive hover:border-emerald-500 hover:shadow-xl ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}
          title="Click to view Staff Time Analytics & Leaderboard"
        >
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider transition group-hover:text-emerald-500 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Logged Hours</span>
            <div class="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <Clock class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-lg font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {formatSeconds(totalActiveSecondsAll)}
            </div>
            <span class="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">Active</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2 font-medium">Staff time analytics &rarr;</p>
        </div>

        <div class={`group p-5 rounded-[22px] border transition-all ios-card-interactive hover:shadow-xl ${
          isLight ? 'bg-white border-slate-200 hover:border-amber-400' : 'bg-[#161b22] border-[#30363d] hover:border-amber-500'
        }`}>
          <div class="flex items-center justify-between mb-2">
            <span class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Database Tasks</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center transition-transform group-hover:scale-110">
              <Activity class="w-4 h-4" />
            </div>
          </div>
          <div class="mt-2 flex items-baseline justify-between">
            <div class={`text-2xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{tasks.length}</div>
            <span class="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">Live Sync</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Active task records</p>
        </div>

      </div>

      {/* Toolbar & Multi-Page Sub-Route Navigation */}
      <div class={`p-3.5 rounded-[24px] border flex flex-col sm:flex-row items-center justify-between gap-4 ios-card ${
        isLight ? 'bg-white/80 border-slate-200/80 shadow-sm' : 'bg-[#161b22]/80 border-[#30363d]/80 shadow-md'
      }`}>
        <div class="segmented-pill-track flex items-center gap-1.5 overflow-x-auto p-1.5 pr-4 rounded-2xl w-full max-w-full">
          <button
            onClick={() => setActiveTab('directory')}
            class={`ios-btn-spring shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer select-none ${
              activeTab === 'directory'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Users class="w-4 h-4 shrink-0 text-amber-500" />
            <span><span class="hidden sm:inline">Full </span>User Directory</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            class={`ios-btn-spring shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer select-none ${
              activeTab === 'security'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <ShieldAlert class="w-4 h-4 text-amber-500 shrink-0" />
            <span>Security Audit</span>
            {securityStats.failedAttempts > 0 && (
              <span class="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-500 text-white animate-pulse">
                {securityStats.failedAttempts}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('smtp')}
            class={`ios-btn-spring shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer select-none ${
              activeTab === 'smtp'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Mail class="w-4 h-4 shrink-0 text-amber-500" />
            <span>SMTP Config</span>
          </button>

          <button
            onClick={() => setActiveTab('time-report')}
            class={`ios-btn-spring shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer select-none ${
              activeTab === 'time-report'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Clock class="w-4 h-4 shrink-0 text-amber-500" />
            <span>Staff Time<span class="hidden sm:inline"> Analytics</span></span>
          </button>

          <button
            onClick={() => setActiveTab('system')}
            class={`ios-btn-spring shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-heading font-bold transition-all flex items-center space-x-2 whitespace-nowrap cursor-pointer select-none ${
              activeTab === 'system'
                ? 'ios-tab-active'
                : 'ios-tab-inactive'
            }`}
          >
            <Terminal class="w-4 h-4 shrink-0 text-amber-500" />
            <span>System Diagnostics</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">

          {activeTab === 'directory' && (
            <>
              {/* Search Bar for all 75+ Employees & Staff */}
              <div class="relative">
                <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="Search staff, role, dept..."
                  class={`pl-8 pr-7 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none transition w-44 sm:w-56 ${
                    isLight 
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-amber-500' 
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                />
                {userSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setUserSearchQuery('')}
                    class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  >
                    <X class="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div class="flex items-center space-x-2">
                <span class={`text-xs font-heading font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Role Filter:</span>
                <select
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
                  }`}
                >
                  <option value="all">All Accounts ({roleCounts.all})</option>
                  <option value="employee">Employees & Technicians ({roleCounts.employee})</option>
                  <option value="designer">Designers ({roleCounts.designer})</option>
                  <option value="management">Management & Operations ({roleCounts.management})</option>
                  <option value="manager">Front Office Managers ({roleCounts.manager})</option>
                  <option value="accounts">Accounts & Finance ({roleCounts.accounts})</option>
                  <option value="director">Managing Director ({roleCounts.director})</option>
                  <option value="developer">Developer Admin ({roleCounts.developer})</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 1. DIRECTORY TAB */}
      {activeTab === 'directory' && (
        filteredUsers.length === 0 ? (
          <div class={`p-12 text-center rounded-3xl border border-dashed ${isLight ? 'border-slate-300 bg-slate-50/50' : 'border-[#30363d] bg-[#161b22]/50'}`}>
            <Users class="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
            <p class="text-sm font-bold text-slate-600 dark:text-slate-300">No staff members found matching "{userSearchQuery}"</p>
            <p class="text-xs text-slate-400 mt-1">Try clearing your search query or selecting "All Accounts".</p>
          </div>
        ) : (
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                class={`p-5 rounded-[24px] border transition-all ios-card-interactive flex flex-col justify-between ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                }`}
              >
                <div class="space-y-3">
                  <div class="flex items-center justify-between">
                    <div class={`h-11 w-11 rounded-2xl flex items-center justify-center font-bold text-sm border shadow-sm ${
                      u.role === 'director'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold'
                        : u.role === 'manager' || u.role === 'management' 
                        ? 'bg-orange-500 text-white border-orange-400 font-extrabold' 
                        : u.role === 'developer'
                        ? 'bg-amber-600 text-white border-amber-500 font-extrabold'
                        : u.role === 'accounts'
                        ? 'bg-rose-500 text-white border-rose-400 font-extrabold'
                        : u.role === 'designer'
                        ? 'bg-purple-600 text-white border-purple-500 font-extrabold'
                        : 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                    }`}>
                      {u.role === 'director' ? <Building2 class="w-5 h-5" /> : u.role === 'manager' || u.role === 'management' ? <ShieldCheck class="w-5 h-5" /> : u.role === 'developer' ? <Code class="w-5 h-5" /> : (u.name || 'U').charAt(0).toUpperCase()}
                    </div>
                    <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                      u.role === 'director'
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        : u.role === 'manager' || u.role === 'management'
                        ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/30'
                        : u.role === 'developer'
                        ? 'bg-amber-600/10 text-amber-700 dark:text-amber-300 border border-amber-600/30'
                        : u.role === 'accounts'
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                        : u.role === 'designer'
                        ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    }`}>
                      {u.role}
                    </span>
                  </div>

                  <div>
                    <h4 class={`font-extrabold text-base flex items-center justify-between gap-2 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                      <span class="truncate">{u.name}</span>
                      <span class="text-[10px] font-mono text-slate-400 shrink-0 font-normal">#{u.id}</span>
                    </h4>
                    <p class="text-xs text-slate-500 dark:text-[#8b949e] font-semibold mt-0.5">
                      {u.specialization || (u.role === 'designer' ? 'Graphic Designer' : 'Staff Member')}
                    </p>
                    {u.department && (
                      <p class="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                        {u.department}
                      </p>
                    )}
                    {u.email && (
                      <p class="text-[11px] text-slate-400 mt-1 font-medium truncate">{u.email}</p>
                    )}
                  </div>
                </div>

                <div class="mt-4 pt-3 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between text-xs">
                  <span class="font-mono text-slate-400 text-[11px]">Pass: {u.password || '••••••••'}</span>
                  <button
                    onClick={() => {
                      if (u.role === 'manager' || u.role === 'management' || u.role === 'director') {
                        onOpenEditManagerModal(u);
                      } else {
                        onOpenEditDesignerModal(u);
                      }
                    }}
                    class="ios-btn-spring px-3 py-1.5 btn-premium-primary text-white rounded-xl font-bold flex items-center space-x-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Edit3 class="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* SECURITY IP & LOGIN AUDIT TAB */}
      {activeTab === 'security' && (
        <div class="space-y-5 animate-fade-in">
          {/* Top Security Banner */}
          <div class={`p-6 rounded-3xl border shadow-xl relative overflow-hidden transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isLight
              ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/50'
              : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-white border-[#30363d] shadow-black/40'
          }`}>
            <div class={`absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
            }`} />
            <div class={`absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
            }`} />
            <div class="relative z-10 flex items-center space-x-3.5">
              <div class="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                <ShieldAlert class="w-6 h-6" />
              </div>
              <div>
                <div class="flex items-center space-x-2">
                  <h3 class={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    System IP & Login Security Audit Console
                  </h3>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Live Audit</span>
                  </span>
                </div>
                <p class={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Monitors every system login, workstation IP address, and unauthorized access attempt in real time.
                </p>
              </div>
            </div>

            <div class="relative z-10 flex items-center space-x-2 shrink-0">
              <button
                onClick={() => {
                  const header = ['Log ID', 'Status', 'Date', 'Time', 'Target Account', 'Role', 'IP Address', 'Device & OS', 'Security Remarks'];
                  const rows = securityLogs.map(l => {
                    let dStr = l.local_date || '';
                    let tStr = l.local_time || '';
                    try {
                      const d = parseUtcDate(l.logged_in_at);
                      if (d && !isNaN(d.getTime())) {
                        dStr = d.toLocaleDateString([], { year: 'numeric', month: '2-digit', day: '2-digit' });
                        tStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
                      }
                    } catch (e) {}

                    return [
                      l.id,
                      l.status === 'success' ? 'SUCCESS' : 'FAILED ATTEMPT / INTRUSION',
                      dStr,
                      tStr,
                      l.user_name,
                      l.role || 'Unspecified',
                      l.ip_address,
                      l.device_info || 'Unknown Device',
                      l.failure_reason || 'Authentication Successful'
                    ];
                  });
                  const dateStr = securityDate && securityDate !== 'all' ? securityDate : new Date().toISOString().slice(0, 10);
                  exportAoaToExcel(`Security_Login_IP_Audit_${dateStr}`, 'IP Audit Logs', [header, ...rows]);
                }}
                class={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
                }`}
                title="Export Security Logs to Excel (.xlsx)"
              >
                <Download class="w-3.5 h-3.5 text-emerald-500" />
                <span>Export .xlsx</span>
              </button>

              <button
                onClick={fetchSecurityLogs}
                disabled={securityLoading}
                class="px-3.5 py-2 rounded-xl text-xs font-bold btn-premium-primary text-white flex items-center space-x-1.5 shadow-md shadow-amber-500/20 transition active:scale-95 disabled:opacity-50 cursor-pointer"
                title="Refresh Live Logs"
              >
                <RefreshCw class={`w-3.5 h-3.5 ${securityLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Windows PC Network & Internet Configuration Card (Direct OS Settings) */}
          <div class={`p-5 rounded-3xl border shadow-sm ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#30363d]">
              <div class="flex items-center space-x-3">
                <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <Network class="w-5 h-5" />
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <h4 class={`text-sm font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      Windows Host PC Settings &bull; Network & Internet
                    </h4>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>{pcNetwork?.status || 'Connected'}</span>
                    </span>
                  </div>
                  <p class={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Direct hardware & network adapter configuration queried from Windows host ({pcNetwork?.hostname || 'DESKTOP-PTT96OO'}).
                  </p>
                </div>
              </div>

              <div class="flex items-center space-x-2">
                <span class="text-[11px] font-medium text-slate-400 hidden md:inline">
                  Connection: <strong class={isLight ? 'text-slate-700' : 'text-slate-200'}>{pcNetwork?.connectionName || 'Ethernet'}</strong>
                </span>
                <button
                  onClick={fetchPcNetworkSettings}
                  disabled={pcNetworkLoading}
                  class={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
                    isLight 
                      ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700' 
                      : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-300'
                  }`}
                  title="Query Windows OS Network Settings again"
                >
                  <RefreshCw class={`w-3.5 h-3.5 ${pcNetworkLoading ? 'animate-spin text-blue-500' : 'text-blue-500'}`} />
                  <span>{pcNetworkLoading ? 'Querying PC Settings...' : 'Re-fetch PC Settings'}</span>
                </button>
              </div>
            </div>

            {/* Network Properties Grid */}
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {/* IPv4 Address Card */}
              <div class={`p-3.5 rounded-2xl border ${
                isLight ? 'bg-blue-50/50 border-blue-200/80' : 'bg-blue-950/20 border-blue-800/40'
              }`}>
                <div class="flex items-center justify-between text-[11px] font-bold text-blue-500">
                  <span class="uppercase tracking-wider">IPv4 Address</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 font-bold">
                    {pcNetwork?.ipAssignment || 'Manual'}
                  </span>
                </div>
                <div class="flex items-center justify-between mt-2">
                  <span class="text-xl font-mono font-black text-blue-600 dark:text-blue-400 select-all tracking-tight">
                    {pcNetwork?.ipv4 || '192.168.1.88'}
                  </span>
                  <button
                    onClick={() => {
                      const ip = pcNetwork?.ipv4 || '192.168.1.88';
                      navigator.clipboard.writeText(ip);
                      setCopiedIp(ip);
                      setTimeout(() => setCopiedIp(null), 2000);
                    }}
                    class={`p-1.5 rounded-lg border transition ${
                      isLight ? 'bg-white hover:bg-blue-100/50 border-blue-200 text-blue-600' : 'bg-[#161b22] hover:bg-[#21262d] border-[#30363d] text-blue-400'
                    }`}
                    title="Copy IPv4 Address"
                  >
                    {copiedIp === (pcNetwork?.ipv4 || '192.168.1.88') ? (
                      <Check class="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy class="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div class="text-[10px] text-slate-400 mt-1.5 flex items-center justify-between">
                  <span>Subnet: {pcNetwork?.netmask || '255.255.255.0'}</span>
                  <span>Gateway: {pcNetwork?.gateway || '192.168.1.1'}</span>
                </div>
              </div>

              {/* Hardware Controller & MAC */}
              <div class={`p-3.5 rounded-2xl border ${
                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span class="uppercase tracking-wider">Hardware Controller</span>
                  <Cpu class="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div class={`text-xs font-bold mt-1.5 truncate ${isLight ? 'text-slate-800' : 'text-slate-200'}`} title={pcNetwork?.description}>
                  {pcNetwork?.description || 'Realtek PCIe GbE Family Controller'}
                </div>
                <div class="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
                  <span>MAC: {pcNetwork?.mac || '30-56-0F-1E-1A-F7'}</span>
                  <button
                    onClick={() => {
                      const mac = pcNetwork?.mac || '30-56-0F-1E-1A-F7';
                      navigator.clipboard.writeText(mac);
                      setCopiedIp(mac);
                      setTimeout(() => setCopiedIp(null), 2000);
                    }}
                    class="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#21262d] transition"
                    title="Copy MAC Address"
                  >
                    {copiedIp === (pcNetwork?.mac || '30-56-0F-1E-1A-F7') ? (
                      <Check class="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy class="w-3 h-3 text-slate-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* DNS Servers & Profile */}
              <div class={`p-3.5 rounded-2xl border ${
                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span class="uppercase tracking-wider">IPv4 DNS Servers</span>
                  <Globe class="w-3.5 h-3.5 text-indigo-400" />
                </div>
                <div class={`text-xs font-mono font-bold mt-1.5 truncate ${isLight ? 'text-slate-800' : 'text-slate-200'}`} title={pcNetwork?.dns}>
                  {pcNetwork?.dns || '192.168.0.1, 8.8.8.8'}
                </div>
                <div class="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                  <span>Profile: {pcNetwork?.networkProfile || 'Private network'}</span>
                  <span class="text-emerald-500 font-semibold">Active</span>
                </div>
              </div>

              {/* Link Speed & Hostname */}
              <div class={`p-3.5 rounded-2xl border ${
                isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span class="uppercase tracking-wider">Link Speed & Device</span>
                  <Activity class="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div class={`text-xs font-bold mt-1.5 ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  {pcNetwork?.linkSpeed || '1000/1000 (Mbps)'}
                </div>
                <div class="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                  <span>Host: <span class="font-mono">{pcNetwork?.hostname || 'DESKTOP-PTT96OO'}</span></span>
                  <span class="text-blue-500 font-bold uppercase">{pcNetwork?.adapterName || 'Ethernet'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Total Logins</span>
                <Users class="w-4 h-4 text-blue-500" />
              </div>
              <div class={`text-2xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {securityStats.totalLogins}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Recorded authentication events</div>
            </div>

            <div class={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'}`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Unique IP Systems</span>
                <Globe class="w-4 h-4 text-indigo-500" />
              </div>
              <div class={`text-2xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {securityStats.uniqueIps}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Distinct network stations</div>
            </div>

            <div 
              onClick={() => setSecurityFilter('failed')}
              class={`p-4 rounded-2xl border cursor-pointer transition ${
                securityStats.failedAttempts > 0 
                  ? 'bg-rose-500/10 border-rose-500/30' 
                  : isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div class="flex items-center justify-between text-xs font-bold text-rose-500">
                <span>Intrusion / Failed</span>
                <AlertTriangle class="w-4 h-4 text-rose-500" />
              </div>
              <div class="text-2xl font-black mt-1 text-rose-500">
                {securityStats.failedAttempts}
              </div>
              <div class="text-[10px] text-rose-400 mt-0.5 font-bold">
                {securityStats.failedAttempts > 0 ? 'Click to inspect alerts' : 'No intruder alerts'}
              </div>
            </div>

            <div 
              onClick={() => setSecurityFilter('online')}
              class={`p-4 rounded-2xl border cursor-pointer transition ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div class="flex items-center justify-between text-xs font-bold text-emerald-500">
                <span>Online Workstations</span>
                <Monitor class="w-4 h-4 text-emerald-500" />
              </div>
              <div class="text-2xl font-black mt-1 text-emerald-500">
                {activeWorkstations.length}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Active in past 15 mins</div>
            </div>
          </div>

          {/* Active Workstations Online Strip */}
          {activeWorkstations.length > 0 && (
            <div class={`p-4 rounded-2xl border space-y-3 ${
              isLight ? 'bg-amber-50/50 border-amber-200' : 'bg-[#241a0d]/40 border-amber-800/30'
            }`}>
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 class={`text-xs font-extrabold uppercase tracking-wider flex items-center space-x-1.5 ${isLight ? 'text-amber-900' : 'text-amber-300'}`}>
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>Currently Active Online Workstations ({activeWorkstations.length})</span>
                </h4>

                <div class="flex items-center space-x-2">
                  {logoutFeedback && (
                    <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-lg border border-emerald-500/20">
                      {logoutFeedback}
                    </span>
                  )}
                  {activeWorkstations.some(u => u.name !== 'M S Arjun' && u.id !== developer?.id) && (
                    <button
                      onClick={handleForceLogoutAll}
                      disabled={loggingOutAll}
                      class="px-2.5 py-1 rounded-xl text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition flex items-center space-x-1 active:scale-95 disabled:opacity-50"
                      title="Terminate all other active workstation sessions at once"
                    >
                      <LogOut class="w-3 h-3" />
                      <span>{loggingOutAll ? 'Logging Out...' : 'Log Out All Others'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeWorkstations.map(user => {
                  const isSelf = user.name === 'M S Arjun' || user.id === developer?.id;
                  const isLoggingOut = loggingOutUserId === user.id;

                  return (
                    <div key={user.id} class={`p-3 rounded-xl border flex items-center justify-between text-xs transition ${
                      isLight ? 'bg-white border-slate-200 hover:border-amber-300' : 'bg-[#161b22] border-[#30363d] hover:border-amber-700/60'
                    }`}>
                      <div class="overflow-hidden pr-2">
                        <div class="font-bold flex items-center space-x-1.5 truncate">
                          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                          <span class="truncate">{user.name}</span>
                          <span class="text-[10px] text-slate-400 font-semibold uppercase">({user.role})</span>
                          {isSelf && (
                            <span class="px-1.5 py-0.2 rounded text-[9px] font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                              YOU
                            </span>
                          )}
                        </div>
                        <div class="text-[11px] font-mono text-amber-600 dark:text-amber-400 mt-1 flex items-center space-x-1">
                          <span>IP: {user.last_login_ip || '192.168.1.88'}</span>
                        </div>
                        <div class="text-[10px] text-slate-400 truncate max-w-[200px] mt-0.5">
                          {user.last_device || 'Workstation'}
                        </div>
                      </div>

                      <div class="flex items-center space-x-1.5 shrink-0">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(user.last_login_ip || '192.168.1.88');
                            setCopiedIp(user.last_login_ip || '192.168.1.88');
                            setTimeout(() => setCopiedIp(null), 2000);
                          }}
                          class="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-[#21262d] transition"
                          title="Copy IP Address"
                        >
                          {copiedIp === (user.last_login_ip || '192.168.1.88') ? <Check class="w-3.5 h-3.5 text-emerald-500" /> : <Copy class="w-3.5 h-3.5 text-slate-400" />}
                        </button>

                        <button
                          onClick={() => handleForceLogout(user.id, user.name, user.last_login_ip)}
                          disabled={isLoggingOut}
                          class={`px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition flex items-center space-x-1 ${
                            isSelf
                              ? 'text-slate-400 border-slate-200 dark:border-[#30363d] hover:bg-slate-100 dark:hover:bg-[#21262d]'
                              : 'text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 hover:border-rose-500/50 active:scale-95'
                          } disabled:opacity-50`}
                          title={isSelf ? 'Log out your session' : `Remotely log out ${user.name}'s workstation immediately`}
                        >
                          <LogOut class="w-3 h-3" />
                          <span>{isLoggingOut ? 'Logging Out...' : 'Log Out'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search, Date & Status Filter Toolbar */}
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Status Filter & Date Filter */}
            <div class="flex flex-wrap items-center gap-2">
              <div class={`p-1 rounded-xl border flex items-center space-x-1 overflow-x-auto ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
              }`}>
                <button
                  onClick={() => setSecurityFilter('all')}
                  class={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    securityFilter === 'all'
                      ? 'btn-premium-primary text-white shadow'
                      : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Attempts ({securityStats.totalLogins})
                </button>

                <button
                  onClick={() => setSecurityFilter('failed')}
                  class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 whitespace-nowrap ${
                    securityFilter === 'failed'
                      ? 'bg-rose-600 text-white shadow'
                      : 'text-rose-500 hover:bg-rose-500/10'
                  }`}
                >
                  <AlertTriangle class="w-3.5 h-3.5" />
                  <span>Intruder / Failed ({securityStats.failedAttempts})</span>
                </button>

                <button
                  onClick={() => setSecurityFilter('success')}
                  class={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    securityFilter === 'success'
                      ? 'bg-emerald-600 text-white shadow'
                      : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Successful Logins ({securityStats.successfulLogins})
                </button>
              </div>

              {/* Date Filter Selector */}
              <div class={`p-1 rounded-xl border flex items-center space-x-1.5 ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
              }`}>
                <div class="flex items-center space-x-1.5 px-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <Calendar class="w-3.5 h-3.5 text-amber-500" />
                  <span>Date:</span>
                </div>

                <select
                  value={securityDate}
                  onChange={(e) => setSecurityDate(e.target.value)}
                  class={`px-2.5 py-1.5 rounded-lg text-xs font-bold border-0 focus:outline-none transition cursor-pointer ${
                    securityDate !== 'all'
                      ? 'btn-premium-primary text-white shadow-xs'
                      : isLight ? 'bg-white text-slate-700' : 'bg-[#21262d] text-slate-200'
                  }`}
                >
                  <option value="all">📅 All Dates (Date-wise)</option>
                  {availableDates.map(dStr => {
                    const today = new Date();
                    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                    const label = dStr === todayKey ? `Today (${dStr})` : dStr;
                    return (
                      <option key={dStr} value={dStr}>{label}</option>
                    );
                  })}
                </select>

                <input
                  type="date"
                  value={securityDate === 'all' ? '' : securityDate}
                  onChange={(e) => setSecurityDate(e.target.value || 'all')}
                  class={`px-2 py-1 text-xs rounded-lg border font-semibold focus:outline-none transition cursor-pointer ${
                    isLight 
                      ? 'bg-white border-slate-300 text-slate-700' 
                      : 'bg-[#21262d] border-[#30363d] text-slate-200'
                  }`}
                  title="Pick specific date"
                />

                {securityDate !== 'all' && (
                  <button
                    onClick={() => setSecurityDate('all')}
                    class="px-2 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    title="Reset to All Dates"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Right: Search Box */}
            <div class="relative w-full lg:w-72">
              <Search class="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={securitySearch}
                onChange={(e) => setSecuritySearch(e.target.value)}
                placeholder="Search IP, name, device..."
                class={`w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              />
            </div>
          </div>

          {/* Audit Logs Table (Date-wise Grouped) */}
          <div class={`rounded-2xl border overflow-hidden ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="overflow-x-auto max-h-[560px]">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class={`text-[11px] font-heading font-extrabold uppercase tracking-wider border-b sticky top-0 z-20 ${
                    isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
                  }`}>
                    <th class="py-3 px-4">Status</th>
                    <th class="py-3 px-4">Target Account</th>
                    <th class="py-3 px-4">IP Address</th>
                    <th class="py-3 px-4">System / Device</th>
                    <th class="py-3 px-4">Time</th>
                    <th class="py-3 px-4">Security Remarks</th>
                  </tr>
                </thead>
                <tbody class="text-xs font-medium">
                  {securityLoading ? (
                    <tr>
                      <td colSpan="6" class="py-12 text-center text-slate-400">
                        <RefreshCw class="w-5 h-5 mx-auto animate-spin text-amber-500 mb-2" />
                        <span>Loading IP security audit records...</span>
                      </td>
                    </tr>
                  ) : dateGroups.length === 0 ? (
                    <tr>
                      <td colSpan="6" class="py-12 text-center text-slate-400">
                        <ShieldCheck class="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p class="font-bold text-sm">No security log entries match current filters.</p>
                      </td>
                    </tr>
                  ) : (
                    dateGroups.map((group) => {
                      const isCollapsed = !!collapsedDates[group.dateKey];
                      return (
                        <React.Fragment key={group.dateKey}>
                          {/* Date Group Header Row */}
                          <tr 
                            onClick={() => setCollapsedDates(prev => ({ ...prev, [group.dateKey]: !prev[group.dateKey] }))}
                            class={`border-y sticky top-[37px] z-10 font-bold select-none cursor-pointer transition ${
                              isLight 
                                ? 'bg-slate-100 hover:bg-slate-200/70 border-slate-300/80 text-slate-900' 
                                : 'bg-[#1c2128] hover:bg-[#252b35] border-[#30363d] text-[#e6edf3]'
                            }`}
                          >
                            <td colSpan="6" class="py-2.5 px-4">
                              <div class="flex items-center justify-between">
                                <div class="flex items-center space-x-2.5">
                                  <div class="p-1 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                                    <Calendar class="w-3.5 h-3.5" />
                                  </div>
                                  <div class="flex items-center space-x-2">
                                    <span class="text-sm font-extrabold tracking-tight">
                                      {group.label}
                                    </span>
                                    <span class="text-[11px] text-slate-400 font-mono">
                                      ({group.dateKey})
                                    </span>
                                    {group.isToday && (
                                      <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white shadow-xs">
                                        TODAY
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div class="flex items-center text-slate-400">
                                  <span class="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition">
                                    {isCollapsed ? <ChevronRight class="w-4 h-4" /> : <ChevronDown class="w-4 h-4" />}
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>

                          {/* Rows for this Date */}
                          {!isCollapsed && group.logs.map((log) => {
                            const isFailed = log.status === 'failed';
                            let timeDisplay = log.local_time || '--:--';
                            let fullDateDisplay = log.logged_in_at || '';
                            try {
                              const d = parseUtcDate(log.logged_in_at);
                              if (d && !isNaN(d.getTime())) {
                                timeDisplay = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
                                fullDateDisplay = `${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}, ${timeDisplay}`;
                              }
                            } catch (e) {}

                            return (
                              <tr 
                                key={log.id} 
                                class={`border-b border-slate-100 dark:border-[#30363d]/60 transition-colors ${
                                  isFailed 
                                    ? 'bg-rose-500/5 hover:bg-rose-500/10' 
                                    : isLight ? 'hover:bg-slate-50' : 'hover:bg-[#21262d]/50'
                                }`}
                              >
                                <td class="py-3 px-4 whitespace-nowrap">
                                  {isFailed ? (
                                    <span class="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 animate-pulse">
                                      <AlertTriangle class="w-3 h-3" />
                                      <span>FAILED / INTRUSION</span>
                                    </span>
                                  ) : (
                                    <span class="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                      <ShieldCheck class="w-3 h-3" />
                                      <span>SUCCESS</span>
                                    </span>
                                  )}
                                </td>

                                <td class="py-3 px-4 whitespace-nowrap">
                                  <div class="font-bold text-slate-900 dark:text-[#e6edf3]">
                                    {log.user_name}
                                  </div>
                                  <div class="text-[10px] text-slate-400 uppercase font-semibold">
                                    {log.role || 'Unspecified'}
                                  </div>
                                </td>

                                <td class="py-3 px-4 whitespace-nowrap">
                                  <div class="flex items-center space-x-2">
                                    <span class="font-mono font-bold text-amber-600 dark:text-amber-400">
                                      {log.ip_address}
                                    </span>
                                    <button
                                      onClick={() => {
                                        navigator.clipboard.writeText(log.ip_address);
                                        setCopiedIp(log.ip_address);
                                        setTimeout(() => setCopiedIp(null), 2000);
                                      }}
                                      class="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#30363d] text-slate-400 transition"
                                      title="Copy IP Address"
                                    >
                                      {copiedIp === log.ip_address ? <Check class="w-3 h-3 text-emerald-500" /> : <Copy class="w-3 h-3" />}
                                    </button>
                                  </div>
                                </td>

                                <td class="py-3 px-4 whitespace-nowrap">
                                  <div class="flex items-center space-x-1.5 text-slate-700 dark:text-slate-300">
                                    <Laptop class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span class="whitespace-nowrap font-medium" title={log.device_info || log.user_agent}>
                                      {log.device_info || 'Desktop Browser'}
                                    </span>
                                  </div>
                                </td>

                                <td class="py-3 px-4 whitespace-nowrap" title={fullDateDisplay}>
                                  <div class="text-slate-900 dark:text-white font-mono font-bold text-xs flex items-center space-x-1.5">
                                    <Clock class="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                    <span>{timeDisplay}</span>
                                  </div>
                                </td>

                                <td class="py-3 px-4">
                                  {isFailed ? (
                                    <span class="text-xs font-bold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                      {log.failure_reason || 'Unauthorized Access Attempt'}
                                    </span>
                                  ) : (
                                    <div class="flex items-center space-x-2">
                                      <span class="text-xs text-slate-400">
                                        Session Authenticated
                                      </span>
                                      {(() => {
                                        const onlineUser = activeWorkstations.find(u => u.name === log.user_name || u.id === log.user_id);
                                        if (onlineUser && onlineUser.name !== 'M S Arjun' && onlineUser.id !== developer?.id) {
                                          return (
                                            <button
                                              onClick={() => handleForceLogout(onlineUser.id, onlineUser.name, onlineUser.last_login_ip || log.ip_address)}
                                              disabled={loggingOutUserId === onlineUser.id}
                                              class="px-2 py-0.5 rounded text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition flex items-center space-x-1 active:scale-95 disabled:opacity-50"
                                              title={`Remotely terminate ${onlineUser.name}'s active workstation`}
                                            >
                                              <LogOut class="w-2.5 h-2.5" />
                                              <span>{loggingOutUserId === onlineUser.id ? '...' : 'Log Out'}</span>
                                            </button>
                                          );
                                        }
                                        return null;
                                      })()}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div class="p-3 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between text-xs text-slate-400">
              <div>
                Showing <span class="font-bold text-slate-900 dark:text-white">{securityLogs.length}</span> audit logs across <span class="font-bold text-amber-500">{dateGroups.length}</span> date{dateGroups.length !== 1 ? 's' : ''}
              </div>

              <FuseButton
                preset="clear"
                size="xs"
                label="Clear Logs"
                undoLabel="Undo Clear"
                doneLabel="Logs Cleared"
                color={isLight ? '#e11d48' : '#fb7185'}
                background={isLight ? '#fff1f2' : 'rgba(225, 29, 72, 0.15)'}
                fuseColor="#f43f5e"
                radius={8}
                undoWindow={3500}
                commitOn="fuseEnd"
                onCommit={async () => {
                  try {
                    await fetch('/api/auth/login-logs', { method: 'DELETE' });
                    fetchSecurityLogs();
                  } catch (e) {
                    console.error('Error clearing logs:', e);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. GMAIL SMTP CONFIG TAB */}
      {activeTab === 'smtp' && (
        <div class={`p-6 sm:p-8 rounded-3xl border space-y-6 max-w-2xl ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center space-x-3.5">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <Mail class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Gmail SMTP Email OTP Dispatch Setup
              </h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                Configure Nodemailer Gmail credentials for real automated Security OTP email dispatch
              </p>
            </div>
          </div>

          {smtpMessage && (
            <div class="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center space-x-2">
              <CheckCircle2 class="w-4 h-4 shrink-0" />
              <span>{smtpMessage}</span>
            </div>
          )}

          {smtpError && (
            <div class="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{smtpError}</span>
            </div>
          )}

          <form onSubmit={handleSaveSmtp} class="space-y-4">
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Company Gmail Address (SMTP User) <span class="text-amber-500">*</span>
              </label>
              <input
                type="email"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="e.g. company.security@gmail.com"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              />
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Gmail 16-Letter App Password (SMTP Pass) <span class="text-amber-500">*</span>
              </label>
              <div class="relative">
                <input
                  type={showSmtpPass ? 'text' : 'password'}
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Enter 16-character Gmail App Password (abcd efgh ijkl mnop)"
                  class={`w-full border rounded-xl pl-4 pr-10 py-3 text-sm font-mono font-bold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPass(!showSmtpPass)}
                  class="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                  title={showSmtpPass ? 'Hide App Password' : 'Show App Password'}
                >
                  {showSmtpPass ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div class={`p-4 rounded-2xl border text-xs space-y-2 font-medium ${
              isLight ? 'bg-amber-50/60 border-amber-200 text-amber-950' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}>
              <div class="font-extrabold flex items-center space-x-1.5">
                <Key class="w-4 h-4 text-amber-500" />
                <span>How to generate a Gmail 16-Letter App Password:</span>
              </div>
              <ol class="list-decimal list-inside space-y-1 text-[11px] pl-1 opacity-90">
                <li>Go to Google Account &rarr; Security &rarr; Enable 2-Step Verification.</li>
                <li>Search for <span class="font-bold">"App passwords"</span> in Google Account search.</li>
                <li>Create an app named <span class="font-bold">"INTER EXT WORKFLOW ERP"</span> and copy the generated 16-letter code.</li>
              </ol>
            </div>

            <div class="pt-2">
              <button
                type="submit"
                disabled={smtpLoading}
                class="px-6 py-3 btn-premium-primary text-white font-extrabold text-xs rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <Send class="w-4 h-4" />
                <span>{smtpLoading ? 'Verifying Gmail SMTP...' : 'Save & Send Test OTP Email'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. STAFF TIME ANALYTICS & LEADERBOARD TAB */}
      {activeTab === 'time-report' && (
        <StaffTimeAnalytics designers={designers} tasks={tasks} theme={theme} currentUser={currentUser} onDeleteTask={onDeleteTask} />
      )}

      {/* 4. SYSTEM TAB */}
      {activeTab === 'system' && (
        <div class={`p-6 rounded-2xl border space-y-4 ${
          isLight ? 'bg-[#ffffff] border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <h3 class={`text-lg font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
            Developer System Environment
          </h3>
          <p class="text-xs text-slate-400">
            System configuration endpoints and database controls.
          </p>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div class={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
              <h4 class="font-bold text-sm mb-1">Backend Server Entry Point</h4>
              <code class="text-xs text-amber-500 font-mono">d:\Designers Task Scheduler\server\index.js</code>
            </div>

            <div class={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
              <h4 class="font-bold text-sm mb-1">SQLite Database Location</h4>
              <code class="text-xs text-amber-500 font-mono">d:\Designers Task Scheduler\server\database.sqlite</code>
            </div>

            <div class={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
              <div class="flex items-center justify-between mb-1">
                <h4 class="font-bold text-sm">Host Machine IPv4 Address</h4>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 font-bold border border-amber-500/20 font-mono">
                  {pcNetwork?.ipAssignment || 'Manual'}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <code class="text-sm text-amber-500 font-mono font-bold">{pcNetwork?.ipv4 || '192.168.1.88'}</code>
                <span class="text-xs text-slate-400 font-mono">{pcNetwork?.adapterName || 'Ethernet'}</span>
              </div>
              <div class="text-[10px] text-slate-400 mt-1">Subnet: {pcNetwork?.netmask || '255.255.255.0'} &bull; Gateway: {pcNetwork?.gateway || '192.168.1.1'}</div>
            </div>

            <div class={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
              <h4 class="font-bold text-sm mb-1">Network Hardware Controller & MAC</h4>
              <div class="text-xs text-slate-700 dark:text-slate-300 font-bold truncate">{pcNetwork?.description || 'Realtek PCIe GbE Family Controller'}</div>
              <div class="text-[10px] text-slate-400 font-mono mt-1">MAC: {pcNetwork?.mac || '30-56-0F-1E-1A-F7'} &bull; Speed: {pcNetwork?.linkSpeed || '1000/1000 Mbps'}</div>
            </div>
          </div>
        </div>
      )}


      {/* Task Session Log History Modal */}
      {selectedLogTask && (
        <AnimatedModal onClose={() => setSelectedLogTask(null)} maxWidth="max-w-lg" theme={theme}>
          {({ handleClose }) => (
            <>
              <div class="flex items-center space-x-3.5 mb-5">
                <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <History class="w-6 h-6" />
                </div>
                <div>
                  <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    Task Work Session Timeline
                  </h3>
                  <p class="text-xs text-slate-400 font-medium">{selectedLogTask.user_name} &bull; {selectedLogTask.title}</p>
                </div>
              </div>

              {logsLoading ? (
                <div class="py-12 text-center text-xs font-bold text-amber-500">Loading session history logs...</div>
              ) : taskLogs.length === 0 ? (
                <div class="py-12 text-center text-xs text-slate-400 font-semibold">No work sessions logged yet for this task.</div>
              ) : (
                <div class="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {taskLogs.map((log, idx) => (
                    <div key={log.id} class={`p-3.5 rounded-xl border text-xs font-mono flex items-center justify-between ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                    }`}>
                      <div>
                        <span class="font-sans text-[11px] font-bold text-slate-400 block">Session #{idx + 1}</span>
                        <span class="font-extrabold text-slate-900 dark:text-[#e6edf3]">
                          {formatClockTime(log.start_time)} &rarr; {log.end_time ? formatClockTime(log.end_time) : 'Active'}
                        </span>
                      </div>
                      <span class="font-extrabold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {formatSeconds(log.duration_seconds || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div class="pt-4 border-t border-slate-200 dark:border-[#30363d] flex justify-end mt-4">
                <button
                  onClick={handleClose}
                  class="px-4 py-2 btn-premium-primary text-white rounded-xl font-bold text-xs shadow-sm transition cursor-pointer"
                >
                  Close Timeline
                </button>
              </div>
            </>
          )}
        </AnimatedModal>
      )}

      {/* Professional In-System Workstation Logout Confirmation Modal */}
      {confirmLogoutModal && (
        <ConfirmModal
          isOpen={!!confirmLogoutModal}
          title={confirmLogoutModal.title}
          message={confirmLogoutModal.message}
          subMessage={confirmLogoutModal.subMessage}
          confirmText={confirmLogoutModal.confirmText}
          cancelText="Cancel"
          isDanger={true}
          icon={LogOut}
          theme={theme}
          onClose={() => setConfirmLogoutModal(null)}
          onConfirm={() => {
            const action = confirmLogoutModal.onConfirm;
            setConfirmLogoutModal(null);
            if (action) action();
          }}
        />
      )}

    </div>
  );
}

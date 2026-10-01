import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, ShieldCheck, Globe, Laptop, RefreshCw, Download, 
  Search, Copy, Check, AlertTriangle, Monitor, Clock, Users, Trash2, Calendar, ChevronDown, ChevronRight, LogOut
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import ConfirmModal from './ConfirmModal';
import { exportAoaToExcel } from '../utils/excelExport';

export default function IpSecurityModal({ onClose, theme = 'dark', currentUser, onMinimize }) {
  const isLight = theme === 'light';

  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ totalLogins: 0, successfulLogins: 0, failedAttempts: 0, uniqueIps: 0 });
  const [activeUsers, setActiveUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'failed' | 'success' | 'online'
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'YYYY-MM-DD'
  const [availableDates, setAvailableDates] = useState([]);
  const [collapsedDates, setCollapsedDates] = useState({});
  const [copiedIp, setCopiedIp] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const [loggingOutUserId, setLoggingOutUserId] = useState(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [logoutFeedback, setLogoutFeedback] = useState('');
  const [confirmLogoutModal, setConfirmLogoutModal] = useState(null);

  // Force remote logout of a user session
  const handleForceLogout = (userId, targetName, ipAddress) => {
    setConfirmLogoutModal({
      title: 'Terminate Workstation Session',
      message: `Are you sure you want to remotely terminate and log out ${targetName}'s active workstation session?`,
      subMessage: `Workstation IP: ${ipAddress || 'Active Session'} • Session will be revoked immediately and returned to login.`,
      confirmText: 'Log Out Workstation',
      onConfirm: async () => {
        try {
          setLoggingOutUserId(userId);
          setActiveUsers(prev => prev.filter(u => u.id !== userId && u.name !== targetName));
          const res = await fetch('/api/auth/force-logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, targetName, ipAddress })
          });
          const data = await res.json();
          if (res.ok) {
            setLogoutFeedback(`Logged out ${targetName}`);
            setTimeout(() => setLogoutFeedback(''), 4000);
            fetchLogs();
          } else {
            setLogoutFeedback(`Error: ${data.error || 'Failed to force log out user'}`);
            setTimeout(() => setLogoutFeedback(''), 5000);
            fetchLogs();
          }
        } catch (e) {
          console.error('Error logging out user:', e);
          setLogoutFeedback('Network error while forcing logout');
          setTimeout(() => setLogoutFeedback(''), 4000);
          fetchLogs();
        } finally {
          setLoggingOutUserId(null);
        }
      }
    });
  };

  // Force log out all other active sessions at once
  const handleForceLogoutAll = () => {
    setConfirmLogoutModal({
      title: 'Terminate All Other Workstations',
      message: 'Are you sure you want to remotely log out ALL other active workstations? All other users will be immediately logged out.',
      subMessage: 'All other signed-in users will have their sessions ended and will return to the login screen. Your session remains active.',
      confirmText: 'Log Out All Workstations',
      onConfirm: async () => {
        try {
          setLoggingOutAll(true);
          setActiveUsers(prev => prev.filter(u => u.name === 'M S Arjun' || u.id === currentUser?.id));
          const res = await fetch('/api/auth/force-logout-all', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ excludeUserId: currentUser?.id, excludeUserName: currentUser?.name || 'M S Arjun' })
          });
          const data = await res.json();
          if (res.ok) {
            setLogoutFeedback(`Logged out ${data.terminatedCount || 'all'} other active workstation(s)`);
            setTimeout(() => setLogoutFeedback(''), 4000);
            fetchLogs();
          } else {
            setLogoutFeedback(`Error: ${data.error || 'Failed to log out all workstations'}`);
            setTimeout(() => setLogoutFeedback(''), 5000);
            fetchLogs();
          }
        } catch (e) {
          console.error('Error logging out all workstations:', e);
          setLogoutFeedback('Network error while forcing logout all');
          setTimeout(() => setLogoutFeedback(''), 4000);
          fetchLogs();
        } finally {
          setLoggingOutAll(false);
        }
      }
    });
  };

  // Fetch security audit logs
  const fetchLogs = async (overrideDate) => {
    try {
      setLoading(true);
      const curDate = overrideDate !== undefined ? overrideDate : dateFilter;
      const dateParam = curDate && curDate !== 'all' ? `&date=${encodeURIComponent(curDate)}` : '';
      const res = await fetch(`/api/auth/login-logs?limit=500&status=${statusFilter === 'online' ? 'all' : statusFilter}&search=${encodeURIComponent(search)}${dateParam}`);
      const data = await res.json();
      setLogs(data.logs || []);
      if (data.stats) setStats(data.stats);
      if (data.activeUsers) setActiveUsers(data.activeUsers);
      if (data.availableDates) setAvailableDates(data.availableDates);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Error fetching security logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [statusFilter, dateFilter]);

  // Handle Search debounced
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLogs();
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Copy IP to Clipboard
  const handleCopyIp = (ip) => {
    navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 2000);
  };

  // Clear Audit Logs
  const handleClearLogs = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    try {
      await fetch('/api/auth/login-logs', { method: 'DELETE' });
      setConfirmClear(false);
      fetchLogs();
    } catch (err) {
      console.error('Error clearing logs:', err);
    }
  };

  // Parse UTC ISO strings safely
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

  // Group security audit logs date-wise
  const dateGroups = React.useMemo(() => {
    const groups = {};
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    logs.forEach(log => {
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
  }, [logs]);

  // Export to Excel (Date-wise)
  const handleExportExcel = () => {
    const header = [
      'Log ID',
      'Status',
      'Date',
      'Time',
      'Target Account',
      'Role',
      'IP Address',
      'Device & Operating System',
      'Failure Reason / Remarks'
    ];

    const rows = logs.map(l => {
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
        l.status === 'success' ? 'SUCCESS' : 'FAILED ATTEMPT / INTRUDER ALERT',
        dStr,
        tStr,
        l.user_name,
        l.role || 'Unspecified',
        l.ip_address,
        l.device_info || 'Unknown Device',
        l.failure_reason || 'Authentication Successful'
      ];
    });

    const exportDate = dateFilter && dateFilter !== 'all' ? dateFilter : new Date().toISOString().slice(0, 10);
    exportAoaToExcel(`Security_Login_IP_Audit_${exportDate}`, 'IP Audit Logs', [header, ...rows]);
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-6xl" theme={theme} onMinimize={onMinimize}>
      {({ handleClose }) => (
        <div class="space-y-4">
          
          {/* Header */}
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#30363d]">
            <div class="flex items-center space-x-3.5">
              <div class="h-11 w-11 rounded-2xl bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20 shrink-0">
                <ShieldAlert class="w-5 h-5" />
              </div>
              <div>
                <div class="flex items-center space-x-2">
                  <h3 class={`text-lg font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    System IP & Login Security Audit
                  </h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Live Audit</span>
                  </span>
                </div>
                <p class={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Monitors system logins, workstation IP addresses, and unauthorized access attempts in real time.
                </p>
              </div>
            </div>

            <div class="flex items-center space-x-2 shrink-0">
              <button
                onClick={handleExportExcel}
                class={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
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
                onClick={() => fetchLogs()}
                disabled={loading}
                class="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center space-x-1.5 shadow-md shadow-purple-500/20 transition active:scale-95 disabled:opacity-50"
                title="Refresh Live Logs"
              >
                <RefreshCw class={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class={`p-3.5 rounded-2xl border transition ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Total Logins</span>
                <Users class="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div class={`text-xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {stats.totalLogins}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Recorded events</div>
            </div>

            <div class={`p-3.5 rounded-2xl border transition ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Unique IP Systems</span>
                <Globe class="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div class={`text-xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {stats.uniqueIps}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Distinct stations</div>
            </div>

            <div 
              class={`p-3.5 rounded-2xl border transition cursor-pointer ${
                stats.failedAttempts > 0 
                  ? 'bg-rose-500/10 border-rose-500/30' 
                  : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`} 
              onClick={() => setStatusFilter('failed')}
            >
              <div class="flex items-center justify-between text-xs font-bold text-rose-500">
                <span>Intrusion / Failed</span>
                <AlertTriangle class="w-3.5 h-3.5 text-rose-500" />
              </div>
              <div class="text-xl font-black mt-1 text-rose-500">
                {stats.failedAttempts}
              </div>
              <div class="text-[10px] text-rose-400 mt-0.5 font-bold">
                {stats.failedAttempts > 0 ? 'Click to inspect alerts' : 'No intruder alerts'}
              </div>
            </div>

            <div 
              class={`p-3.5 rounded-2xl border transition cursor-pointer ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`} 
              onClick={() => setStatusFilter('online')}
            >
              <div class="flex items-center justify-between text-xs font-bold text-emerald-500">
                <span>Online Workstations</span>
                <Monitor class="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div class="text-xl font-black mt-1 text-emerald-500">
                {activeUsers.length}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Active in past 15 mins</div>
            </div>
          </div>

          {/* Active Workstations Strip */}
          {activeUsers && activeUsers.length > 0 && (
            <div class={`p-3.5 rounded-2xl border space-y-2.5 transition ${
              isLight ? 'bg-purple-50/60 border-purple-200' : 'bg-[#1e172e]/50 border-purple-900/40'
            }`}>
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 class={`text-xs font-extrabold uppercase tracking-wider flex items-center space-x-1.5 ${isLight ? 'text-purple-900' : 'text-purple-300'}`}>
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>Currently Active Online Workstations ({activeUsers.length})</span>
                </h4>

                <div class="flex items-center space-x-2">
                  {logoutFeedback && (
                    <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-lg border border-emerald-500/20">
                      {logoutFeedback}
                    </span>
                  )}
                  {activeUsers.some(u => u.name !== 'M S Arjun' && u.id !== currentUser?.id) && (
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

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {activeUsers.map(user => {
                  const isSelf = user.name === 'M S Arjun' || user.id === currentUser?.id;
                  const isLoggingOut = loggingOutUserId === user.id;

                  return (
                    <div key={user.id} class={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition ${
                      isLight ? 'bg-white border-slate-200 hover:border-purple-300' : 'bg-[#161b22] border-[#30363d] hover:border-purple-700/60'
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
                        <div class="text-[11px] font-mono text-purple-600 dark:text-purple-400 mt-0.5 flex items-center space-x-1">
                          <span>IP: {user.last_login_ip || '192.168.1.88'}</span>
                        </div>
                        <div class="text-[10px] text-slate-400 truncate max-w-[200px]">
                          {user.last_device || 'Workstation'}
                        </div>
                      </div>

                      <div class="flex items-center space-x-1.5 shrink-0">
                        <button
                          onClick={() => handleCopyIp(user.last_login_ip || '192.168.1.88')}
                          class="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-[#21262d] transition"
                          title="Copy IP Address"
                        >
                          {copiedIp === (user.last_login_ip || '192.168.1.88') ? <Check class="w-3.5 h-3.5 text-emerald-500" /> : <Copy class="w-3.5 h-3.5 text-slate-400" />}
                        </button>

                        <button
                          onClick={() => handleForceLogout(user.id, user.name, user.last_login_ip)}
                          disabled={isLoggingOut}
                          class={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition flex items-center space-x-1 ${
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
                  onClick={() => setStatusFilter('all')}
                  class={`px-3 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    statusFilter === 'all'
                      ? 'bg-purple-600 text-white shadow'
                      : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Attempts ({stats.totalLogins})
                </button>

                <button
                  onClick={() => setStatusFilter('failed')}
                  class={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1 whitespace-nowrap ${
                    statusFilter === 'failed'
                      ? 'bg-rose-600 text-white shadow'
                      : 'text-rose-500 hover:bg-rose-500/10'
                  }`}
                >
                  <AlertTriangle class="w-3 h-3" />
                  <span>Failed ({stats.failedAttempts})</span>
                </button>

                <button
                  onClick={() => setStatusFilter('success')}
                  class={`px-3 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    statusFilter === 'success'
                      ? 'bg-emerald-600 text-white shadow'
                      : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Success ({stats.successfulLogins})
                </button>
              </div>

              {/* Date Filter Selector */}
              <div class={`p-1 rounded-xl border flex items-center space-x-1.5 ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
              }`}>
                <div class="flex items-center space-x-1.5 px-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <Calendar class="w-3.5 h-3.5 text-purple-500" />
                  <span>Date:</span>
                </div>

                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  class={`px-2 py-1 rounded-lg text-xs font-bold border-0 focus:outline-none transition cursor-pointer ${
                    dateFilter !== 'all'
                      ? 'bg-purple-600 text-white shadow-xs'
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
                  value={dateFilter === 'all' ? '' : dateFilter}
                  onChange={(e) => setDateFilter(e.target.value || 'all')}
                  class={`px-2 py-0.5 text-xs rounded-lg border font-semibold focus:outline-none transition cursor-pointer ${
                    isLight 
                      ? 'bg-white border-slate-300 text-slate-700' 
                      : 'bg-[#21262d] border-[#30363d] text-slate-200'
                  }`}
                  title="Pick specific date"
                />

                {dateFilter !== 'all' && (
                  <button
                    onClick={() => setDateFilter('all')}
                    class="px-2 py-0.5 text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
                    title="Reset to All Dates"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Right: Search Box */}
            <div class="relative w-full lg:w-64">
              <Search class="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search IP, name, device..."
                class={`w-full pl-9 pr-3 py-1.5 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-600'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-purple-500'
                }`}
              />
            </div>
          </div>

          {/* Audit Logs Table (Date-wise Grouped) */}
          <div class={`rounded-2xl border overflow-hidden ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="overflow-x-auto max-h-[420px]">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class={`text-[11px] font-heading font-extrabold uppercase tracking-wider border-b sticky top-0 z-20 ${
                    isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
                  }`}>
                    <th class="py-2.5 px-4">Status</th>
                    <th class="py-2.5 px-4">Target Account</th>
                    <th class="py-2.5 px-4">IP Address</th>
                    <th class="py-2.5 px-4">System / Device</th>
                    <th class="py-2.5 px-4">Time</th>
                    <th class="py-2.5 px-4">Security Remarks</th>
                  </tr>
                </thead>
                <tbody class="text-xs font-medium">
                  {loading ? (
                    <tr>
                      <td colSpan="6" class="py-12 text-center text-slate-400">
                        <RefreshCw class="w-5 h-5 mx-auto animate-spin text-purple-500 mb-2" />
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
                            class={`border-y sticky top-[33px] z-10 font-bold select-none cursor-pointer transition ${
                              isLight 
                                ? 'bg-slate-100 hover:bg-slate-200/70 border-slate-300/80 text-slate-900' 
                                : 'bg-[#1c2128] hover:bg-[#252b35] border-[#30363d] text-[#e6edf3]'
                            }`}
                          >
                            <td colSpan="6" class="py-2 px-4">
                              <div class="flex items-center justify-between">
                                <div class="flex items-center space-x-2">
                                  <div class="p-1 rounded bg-purple-600 text-white shadow-xs">
                                    <Calendar class="w-3 h-3" />
                                  </div>
                                  <div class="flex items-center space-x-2">
                                    <span class="text-xs font-extrabold tracking-tight">
                                      {group.label}
                                    </span>
                                    <span class="text-[10px] text-slate-400 font-mono">
                                      ({group.dateKey})
                                    </span>
                                    {group.isToday && (
                                      <span class="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-emerald-500 text-white shadow-xs">
                                        TODAY
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div class="flex items-center text-slate-400">
                                  <span class="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition">
                                    {isCollapsed ? <ChevronRight class="w-3.5 h-3.5" /> : <ChevronDown class="w-3.5 h-3.5" />}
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
                                <td class="py-2.5 px-4 whitespace-nowrap">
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

                                <td class="py-2.5 px-4 whitespace-nowrap">
                                  <div class="font-bold text-slate-900 dark:text-[#e6edf3]">
                                    {log.user_name}
                                  </div>
                                  <div class="text-[10px] text-slate-400 uppercase font-semibold">
                                    {log.role || 'Unspecified'}
                                  </div>
                                </td>

                                <td class="py-2.5 px-4 whitespace-nowrap">
                                  <div class="flex items-center space-x-2">
                                    <span class="font-mono font-bold text-purple-600 dark:text-purple-400">
                                      {log.ip_address}
                                    </span>
                                    <button
                                      onClick={() => handleCopyIp(log.ip_address)}
                                      class="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#30363d] text-slate-400 transition"
                                      title="Copy IP Address"
                                    >
                                      {copiedIp === log.ip_address ? <Check class="w-3 h-3 text-emerald-500" /> : <Copy class="w-3 h-3" />}
                                    </button>
                                  </div>
                                </td>

                                <td class="py-2.5 px-4 whitespace-nowrap">
                                  <div class="flex items-center space-x-1.5 text-slate-700 dark:text-slate-300">
                                    <Laptop class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span class="whitespace-nowrap font-medium">
                                      {log.device_info || 'Desktop Browser'}
                                    </span>
                                  </div>
                                </td>

                                <td class="py-2.5 px-4 whitespace-nowrap" title={fullDateDisplay}>
                                  <div class="text-slate-900 dark:text-white font-mono font-bold text-xs flex items-center space-x-1.5">
                                    <Clock class="w-3.5 h-3.5 text-purple-500 shrink-0" />
                                    <span>{timeDisplay}</span>
                                  </div>
                                </td>

                                <td class="py-2.5 px-4">
                                  {isFailed ? (
                                    <span class="text-xs font-bold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                      {log.failure_reason || 'Unauthorized Access Attempt'}
                                    </span>
                                  ) : (
                                    <div class="flex items-center space-x-2">
                                      <span class="text-xs text-slate-400 font-medium">
                                        Session Authenticated
                                      </span>
                                      {(() => {
                                        const onlineUser = activeUsers.find(u => u.name === log.user_name || u.id === log.user_id);
                                        if (onlineUser && onlineUser.name !== 'M S Arjun' && onlineUser.id !== currentUser?.id) {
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
          </div>

          {/* Footer controls */}
          <div class="flex items-center justify-between pt-1">
            <div class="text-xs text-slate-400 font-medium">
              Showing <span class="font-bold text-slate-900 dark:text-white">{logs.length}</span> audit logs across <span class="font-bold text-purple-500">{dateGroups.length}</span> date{dateGroups.length !== 1 ? 's' : ''} &bull; Updated: {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
            </div>

            <div class="flex items-center space-x-2">
              <button
                onClick={handleClearLogs}
                class={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center space-x-1 ${
                  confirmClear
                    ? 'bg-rose-600 text-white border-rose-600'
                    : isLight
                    ? 'border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-300'
                    : 'border-[#30363d] text-slate-400 hover:text-rose-400 hover:border-rose-900'
                }`}
                title="Clear all recorded login logs"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>{confirmClear ? 'Confirm Delete All?' : 'Clear Logs'}</span>
              </button>

              <button
                onClick={handleClose}
                class={`px-5 py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 ${
                  isLight 
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800' 
                    : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-slate-200'
                }`}
              >
                Close
              </button>
            </div>
          </div>

          {/* In-System Remote Logout Confirmation Modal */}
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
      )}
    </AnimatedModal>
  );
}

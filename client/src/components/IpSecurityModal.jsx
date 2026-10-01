import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, ShieldCheck, Globe, Laptop, RefreshCw, Download, 
  Search, Copy, Check, AlertTriangle, Monitor, Clock, Users, Trash2, Filter
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import { exportAoaToExcel } from '../utils/excelExport';

export default function IpSecurityModal({ onClose, theme = 'dark', currentUser, onMinimize }) {
  const isLight = theme === 'light';

  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ totalLogins: 0, successfulLogins: 0, failedAttempts: 0, uniqueIps: 0 });
  const [activeUsers, setActiveUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'failed' | 'success' | 'online'
  const [copiedIp, setCopiedIp] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Fetch security audit logs
  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/auth/login-logs?limit=300&status=${statusFilter === 'online' ? 'all' : statusFilter}&search=${encodeURIComponent(search)}`);
      const data = await res.json();
      setLogs(data.logs || []);
      if (data.stats) setStats(data.stats);
      if (data.activeUsers) setActiveUsers(data.activeUsers);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Error fetching security logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [statusFilter]);

  // Handle Search on Enter or debounced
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

  // Export to Excel
  const handleExportExcel = () => {
    const header = [
      'Log ID',
      'Status',
      'Target Account',
      'Role',
      'IP Address',
      'Device & Operating System',
      'Timestamp',
      'Failure Reason / Remarks'
    ];

    const rows = logs.map(l => [
      l.id,
      l.status === 'success' ? 'SUCCESS' : 'FAILED ATTEMPT / INTRUDER ALERT',
      l.user_name,
      l.role || 'Unspecified',
      l.ip_address,
      l.device_info || 'Unknown Device',
      l.logged_in_at,
      l.failure_reason || 'Authentication Successful'
    ]);

    const dateStr = new Date().toISOString().slice(0, 10);
    exportAoaToExcel(`Security_Login_IP_Audit_${dateStr}`, 'IP Audit Logs', [header, ...rows]);
  };

  // Helper to format timestamp
  const formatTimestamp = (dateStr) => {
    if (!dateStr) return '--:--';
    try {
      let s = dateStr.trim();
      if (!s.endsWith('Z') && !s.includes('+')) {
        s = s.replace(' ', 'T') + 'Z';
      }
      const d = new Date(s);
      if (isNaN(d.getTime())) return dateStr;
      
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      const dateFormatted = d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
      
      // Relative calculation
      const now = new Date();
      const diffSecs = Math.floor((now.getTime() - d.getTime()) / 1000);
      let relative = '';
      if (diffSecs < 60) relative = 'Just now';
      else if (diffSecs < 3600) relative = `${Math.floor(diffSecs / 60)}m ago`;
      else if (diffSecs < 86400) relative = `${Math.floor(diffSecs / 3600)}h ago`;
      else relative = `${Math.floor(diffSecs / 86400)}d ago`;

      return { full: `${dateFormatted}, ${timeStr}`, relative };
    } catch (e) {
      return { full: dateStr, relative: '' };
    }
  };

  // Categorize IP
  const getIpTypeBadge = (ip) => {
    if (ip === '127.0.0.1' || ip === 'localhost') {
      return <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 border border-blue-500/20">Localhost</span>;
    }
    if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.16.')) {
      return <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-500 border border-purple-500/20">LAN Office</span>;
    }
    return <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">Public / Remote</span>;
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-5xl" theme={theme} onMinimize={onMinimize}>
      {({ handleClose }) => (
        <div class="space-y-5">
          
          {/* Header */}
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#30363d]">
            <div class="flex items-center space-x-3.5">
              <div class="h-12 w-12 rounded-2xl bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/20 shrink-0">
                <ShieldAlert class="w-6 h-6" />
              </div>
              <div>
                <div class="flex items-center space-x-2">
                  <h3 class={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    System IP & Login Security Audit
                  </h3>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                    M S Arjun Clearance
                  </span>
                </div>
                <p class={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Monitors every system login, workstation IP address, and unauthorized access attempt in real time.
                </p>
              </div>
            </div>

            <div class="flex items-center space-x-2 shrink-0">
              <button
                onClick={handleExportExcel}
                class={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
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
                onClick={fetchLogs}
                disabled={loading}
                class="px-3 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center space-x-1.5 shadow-md shadow-purple-500/20 transition active:scale-95 disabled:opacity-50"
                title="Refresh Live Logs"
              >
                <RefreshCw class={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* KPI Metric Cards */}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class={`p-3.5 rounded-2xl border transition ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Total Logins</span>
                <Users class="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div class={`text-2xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {stats.totalLogins}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Recorded authentication events</div>
            </div>

            <div class={`p-3.5 rounded-2xl border transition ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`}>
              <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Unique IP Systems</span>
                <Globe class="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div class={`text-2xl font-black mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {stats.uniqueIps}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Distinct network stations</div>
            </div>

            <div class={`p-3.5 rounded-2xl border transition cursor-pointer ${
              stats.failedAttempts > 0 
                ? 'bg-rose-500/10 border-rose-500/30' 
                : isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`} onClick={() => setStatusFilter('failed')}>
              <div class="flex items-center justify-between text-xs font-bold text-rose-500">
                <span>Intrusion / Failed</span>
                <AlertTriangle class="w-3.5 h-3.5 text-rose-500" />
              </div>
              <div class="text-2xl font-black mt-1 text-rose-500">
                {stats.failedAttempts}
              </div>
              <div class="text-[10px] text-rose-400 mt-0.5 font-bold">
                {stats.failedAttempts > 0 ? 'Click to inspect alerts' : 'No intruder alerts'}
              </div>
            </div>

            <div class={`p-3.5 rounded-2xl border transition cursor-pointer ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
            }`} onClick={() => setStatusFilter('online')}>
              <div class="flex items-center justify-between text-xs font-bold text-emerald-500">
                <span>Online Workstations</span>
                <Monitor class="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div class="text-2xl font-black mt-1 text-emerald-500">
                {activeUsers.length}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Active in past 15 mins</div>
            </div>
          </div>

          {/* Active Workstations Online Strip */}
          {statusFilter === 'online' && (
            <div class={`p-4 rounded-2xl border space-y-3 ${
              isLight ? 'bg-purple-50/50 border-purple-200' : 'bg-[#1f6feb]/10 border-purple-800/30'
            }`}>
              <div class="flex items-center justify-between">
                <h4 class={`text-xs font-extrabold uppercase tracking-wider flex items-center space-x-1.5 ${isLight ? 'text-purple-900' : 'text-purple-300'}`}>
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>Currently Active Workstations ({activeUsers.length})</span>
                </h4>
                <button
                  onClick={() => setStatusFilter('all')}
                  class="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
                >
                  &larr; Back to full logs
                </button>
              </div>

              {activeUsers.length === 0 ? (
                <p class="text-xs text-slate-400 py-3 text-center">No workstations currently active.</p>
              ) : (
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {activeUsers.map(user => (
                    <div key={user.id} class={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                      isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
                    }`}>
                      <div>
                        <div class="font-bold flex items-center space-x-1.5">
                          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          <span>{user.name}</span>
                          <span class="text-[10px] text-slate-400">({user.role})</span>
                        </div>
                        <div class="text-[11px] font-mono text-purple-600 dark:text-purple-400 mt-1 flex items-center space-x-1">
                          <span>IP: {user.last_login_ip || '192.168.1.88'}</span>
                        </div>
                        <div class="text-[10px] text-slate-400 truncate max-w-[200px]">
                          {user.last_device || 'Workstation'}
                        </div>
                      </div>
                      <button
                        onClick={() => handleCopyIp(user.last_login_ip || '192.168.1.88')}
                        class="p-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-[#21262d] transition"
                        title="Copy IP"
                      >
                        {copiedIp === (user.last_login_ip || '192.168.1.88') ? <Check class="w-3.5 h-3.5 text-emerald-500" /> : <Copy class="w-3.5 h-3.5 text-slate-400" />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Search & Filter Toolbar */}
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Filter Pills */}
            <div class={`p-1 rounded-xl border flex items-center space-x-1 overflow-x-auto w-full sm:w-auto ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1117] border-[#30363d]'
            }`}>
              <button
                onClick={() => setStatusFilter('all')}
                class={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-purple-600 text-white shadow'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                All Attempts ({stats.totalLogins})
              </button>

              <button
                onClick={() => setStatusFilter('failed')}
                class={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 whitespace-nowrap ${
                  statusFilter === 'failed'
                    ? 'bg-rose-600 text-white shadow'
                    : 'text-rose-500 hover:bg-rose-500/10'
                }`}
              >
                <AlertTriangle class="w-3.5 h-3.5" />
                <span>Intruder / Failed ({stats.failedAttempts})</span>
              </button>

              <button
                onClick={() => setStatusFilter('success')}
                class={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === 'success'
                    ? 'bg-emerald-600 text-white shadow'
                    : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                Successful Logins ({stats.successfulLogins})
              </button>
            </div>

            {/* Search Input */}
            <div class="relative w-full sm:w-72">
              <Search class="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search IP, name, device..."
                class={`w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-600'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-purple-500'
                }`}
              />
            </div>
          </div>

          {/* Audit Logs Table */}
          <div class={`rounded-2xl border overflow-hidden ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
          }`}>
            <div class="overflow-x-auto max-h-[380px]">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class={`text-[11px] font-heading font-extrabold uppercase tracking-wider border-b sticky top-0 z-10 ${
                    isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-[#0d1117] border-[#30363d] text-slate-400'
                  }`}>
                    <th class="py-3 px-4">Status</th>
                    <th class="py-3 px-4">Account Profile</th>
                    <th class="py-3 px-4">IP Address</th>
                    <th class="py-3 px-4">System / Device</th>
                    <th class="py-3 px-4">Timestamp</th>
                    <th class="py-3 px-4">Security Remarks</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 dark:divide-[#30363d] text-xs font-medium">
                  {loading ? (
                    <tr>
                      <td colSpan="6" class="py-12 text-center text-slate-400">
                        <RefreshCw class="w-5 h-5 mx-auto animate-spin text-purple-500 mb-2" />
                        <span>Loading IP security audit records...</span>
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan="6" class="py-12 text-center text-slate-400">
                        <ShieldCheck class="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p class="font-bold text-sm">No security log entries match current filters.</p>
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const time = formatTimestamp(log.logged_in_at);
                      const isFailed = log.status === 'failed';
                      return (
                        <tr 
                          key={log.id} 
                          class={`transition-colors ${
                            isFailed 
                              ? 'bg-rose-500/5 hover:bg-rose-500/10' 
                              : isLight ? 'hover:bg-slate-50' : 'hover:bg-[#21262d]/50'
                          }`}
                        >
                          {/* Status */}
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

                          {/* Account */}
                          <td class="py-3 px-4 whitespace-nowrap">
                            <div class="font-bold text-slate-900 dark:text-[#e6edf3]">
                              {log.user_name}
                            </div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">
                              {log.role || 'Unspecified'}
                            </div>
                          </td>

                          {/* IP Address */}
                          <td class="py-3 px-4 whitespace-nowrap">
                            <div class="flex items-center space-x-2">
                              <span class="font-mono font-bold text-purple-600 dark:text-purple-400">
                                {log.ip_address}
                              </span>
                              {getIpTypeBadge(log.ip_address)}
                              <button
                                onClick={() => handleCopyIp(log.ip_address)}
                                class="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#30363d] text-slate-400 transition"
                                title="Copy IP Address"
                              >
                                {copiedIp === log.ip_address ? <Check class="w-3 h-3 text-emerald-500" /> : <Copy class="w-3 h-3" />}
                              </button>
                            </div>
                          </td>

                          {/* System / Device */}
                          <td class="py-3 px-4 whitespace-nowrap">
                            <div class="flex items-center space-x-1.5 text-slate-700 dark:text-slate-300">
                              <Laptop class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span class="truncate max-w-[180px]" title={log.device_info || log.user_agent}>
                                {log.device_info || 'Desktop Browser'}
                              </span>
                            </div>
                          </td>

                          {/* Timestamp */}
                          <td class="py-3 px-4 whitespace-nowrap">
                            <div class="text-slate-900 dark:text-white font-semibold">{time.full}</div>
                            {time.relative && <div class="text-[10px] text-slate-400">{time.relative}</div>}
                          </td>

                          {/* Remarks */}
                          <td class="py-3 px-4">
                            {isFailed ? (
                              <span class="text-xs font-bold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                {log.failure_reason || 'Unauthorized Access Attempt'}
                              </span>
                            ) : (
                              <span class="text-xs text-slate-400">
                                Session Authenticated
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer controls */}
          <div class="flex items-center justify-between pt-2">
            <div class="text-xs text-slate-400 font-medium">
              Showing <span class="font-bold text-slate-900 dark:text-white">{logs.length}</span> audit logs &bull; Last updated: {lastRefreshed.toLocaleTimeString()}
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
                class="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-md transition active:scale-95"
              >
                Close Audit
              </button>
            </div>
          </div>

        </div>
      )}
    </AnimatedModal>
  );
}

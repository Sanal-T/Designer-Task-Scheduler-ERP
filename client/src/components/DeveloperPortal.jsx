import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Code, Terminal, Database, Users, ShieldCheck, Activity, Cpu, 
  Trash2, RefreshCw, Edit3, Plus, Key, Server, CheckCircle2, Mail, Send, AlertCircle, Eye, EyeOff, Lock
} from 'lucide-react';

export default function DeveloperPortal({ 
  designers, managers, developer, tasks, onOpenEditDesignerModal, onOpenEditManagerModal, onOpenAddDesignerModal, theme 
}) {
  const isLight = theme === 'light';
  
  // URL Search Parameter persistence for multi-page tab refresh capability
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'directory'; // 'directory' | 'smtp' | 'system'

  const setActiveTab = (tabName) => {
    setSearchParams({ tab: tabName }, { replace: true });
  };

  const [filterRole, setFilterRole] = useState('all');

  // SMTP Settings State
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpMessage, setSmtpMessage] = useState('');
  const [smtpError, setSmtpError] = useState('');

  const allUsers = [...managers, ...designers];
  const filteredUsers = filterRole === 'all' 
    ? allUsers 
    : allUsers.filter(u => u.role === filterRole);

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

  return (
    <div class="w-full px-6 lg:px-10 py-6 space-y-6 animate-slide-up">
      
      {/* Developer Hero Header */}
      <div class={`rounded-2xl p-6 lg:p-8 border shadow-sm transition-colors ${
        isLight
          ? 'bg-slate-900 text-white border-slate-800'
          : 'bg-[#161b22] text-[#e6edf3] border-[#30363d]'
      }`}>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold mb-3 border border-purple-500/30">
              <Code class="w-3.5 h-3.5 text-purple-400" />
              <span>Developer Super-Admin Mode</span>
            </div>
            <h2 class="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">
              Developer Control & System Console
            </h2>
            <p class="text-xs sm:text-sm text-slate-300 mt-1 font-medium max-w-2xl leading-relaxed">
              Logged in as <span class="font-extrabold text-purple-300">{developer?.name || 'M S Arjun'}</span> &bull; Nodemailer Gmail SMTP, Security OTP Engines, and Full System Management.
            </p>
          </div>

          <div class="flex items-center space-x-3 shrink-0">
            <button
              onClick={onOpenAddDesignerModal}
              class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
            >
              <Plus class="w-4 h-4" />
              <span>Add Staff Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Developer Metrics Overview */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        <div class={`p-5 rounded-2xl border transition-all card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>System Engine</span>
            <Server class="w-5 h-5 text-blue-500" />
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-2xl font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Node.js / Express</div>
            <span class="text-xs font-bold text-emerald-500">Port 5050</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Socket.io WebSockets Engine Active</p>
        </div>

        <div class={`p-5 rounded-2xl border transition-all card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Gmail SMTP Engine</span>
            <Mail class="w-5 h-5 text-purple-500" />
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-xl font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {smtpConfigured ? 'Live Gmail' : 'Gmail Off'}
            </div>
            <span class={`text-xs font-bold ${smtpConfigured ? 'text-emerald-500' : 'text-slate-400'}`}>
              {smtpConfigured ? 'Connected' : 'Not Configured'}
            </span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Nodemailer Email Security OTP Engine</p>
        </div>

        <div class={`p-5 rounded-2xl border transition-all card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Registered Users</span>
            <Users class="w-5 h-5 text-emerald-500" />
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-3xl font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{allUsers.length}</div>
            <span class="text-xs font-bold text-emerald-500">{managers.length} Managers &bull; {designers.length} Designers</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Passwords & OTP verification enabled</p>
        </div>

        <div class={`p-5 rounded-2xl border transition-all card-interactive ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center justify-between">
            <span class={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Database Tasks</span>
            <Activity class="w-5 h-5 text-amber-500" />
          </div>
          <div class="mt-3 flex items-baseline justify-between">
            <div class={`text-3xl font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{tasks.length}</div>
            <span class="text-xs font-bold text-amber-500">Live Task Records</span>
          </div>
          <p class="text-[11px] text-slate-400 mt-2">Real-time Socket.io Syncing</p>
        </div>

      </div>

      {/* Toolbar & Multi-Page Sub-Route Navigation */}
      <div class={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
        isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
      }`}>
        <div class="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('directory')}
            class={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeTab === 'directory'
                ? 'bg-purple-600 text-white shadow-sm'
                : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-[#21262d] text-[#c9d1d9] hover:bg-[#30363d]'
            }`}
          >
            <Users class="w-4 h-4" />
            <span>Full User Directory</span>
          </button>

          <button
            onClick={() => setActiveTab('smtp')}
            class={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeTab === 'smtp'
                ? 'bg-purple-600 text-white shadow-sm'
                : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-[#21262d] text-[#c9d1d9] hover:bg-[#30363d]'
            }`}
          >
            <Mail class="w-4 h-4" />
            <span>Gmail SMTP OTP Config</span>
          </button>

          <button
            onClick={() => setActiveTab('system')}
            class={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeTab === 'system'
                ? 'bg-purple-600 text-white shadow-sm'
                : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-[#21262d] text-[#c9d1d9] hover:bg-[#30363d]'
            }`}
          >
            <Terminal class="w-4 h-4" />
            <span>System Diagnostics</span>
          </button>
        </div>

        {activeTab === 'directory' && (
          <div class="flex items-center space-x-2">
            <span class={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Role Filter:</span>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              class={`border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
              }`}
            >
              <option value="all">All Accounts</option>
              <option value="manager">Front Office Managers Only</option>
              <option value="designer">Designers Only</option>
            </select>
          </div>
        )}
      </div>

      {/* 1. DIRECTORY TAB */}
      {activeTab === 'directory' && (
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              class={`p-5 rounded-2xl border transition-all card-interactive flex flex-col justify-between ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}
            >
              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <div class={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm border ${
                    u.role === 'manager' 
                      ? 'bg-blue-600 text-white border-blue-500' 
                      : 'bg-purple-600/20 text-purple-400 border-purple-500/30'
                  }`}>
                    {u.role === 'manager' ? <ShieldCheck class="w-5 h-5" /> : u.name.charAt(0)}
                  </div>
                  <span class={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    u.role === 'manager'
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                      : 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                  }`}>
                    {u.role}
                  </span>
                </div>

                <div>
                  <h4 class={`font-extrabold text-base ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    {u.name}
                  </h4>
                  <p class="text-xs text-slate-500 dark:text-[#8b949e] font-semibold mt-0.5">
                    {u.specialization || 'Staff Member'}
                  </p>
                  {u.email && (
                    <p class="text-[11px] text-slate-400 mt-1 font-medium">{u.email}</p>
                  )}
                </div>
              </div>

              <div class="mt-4 pt-3 border-t border-slate-200 dark:border-[#30363d] flex items-center justify-between text-xs">
                <span class="font-mono text-slate-400 text-[11px]">Pass: {u.password || '••••••••'}</span>
                <button
                  onClick={() => {
                    if (u.role === 'manager') {
                      onOpenEditManagerModal(u);
                    } else {
                      onOpenEditDesignerModal(u);
                    }
                  }}
                  class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold flex items-center space-x-1.5 shadow-sm transition active:scale-95"
                >
                  <Edit3 class="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. GMAIL SMTP CONFIG TAB */}
      {activeTab === 'smtp' && (
        <div class={`p-6 sm:p-8 rounded-3xl border space-y-6 max-w-2xl ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-[#30363d]'
        }`}>
          <div class="flex items-center space-x-3.5">
            <div class="h-11 w-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-500 flex items-center justify-center shrink-0">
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
                Company Gmail Address (SMTP User) <span class="text-purple-500">*</span>
              </label>
              <input
                type="email"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="e.g. company.security@gmail.com"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-600'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-purple-500'
                }`}
              />
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Gmail 16-Letter App Password (SMTP Pass) <span class="text-purple-500">*</span>
              </label>
              <div class="relative">
                <input
                  type={showSmtpPass ? 'text' : 'password'}
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Enter 16-character Gmail App Password (abcd efgh ijkl mnop)"
                  class={`w-full border rounded-xl pl-4 pr-10 py-3 text-sm font-mono font-bold focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-600'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-purple-500'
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
              isLight ? 'bg-purple-50/60 border-purple-200 text-purple-950' : 'bg-[#1f6feb]/10 border-purple-800/30 text-purple-300'
            }`}>
              <div class="font-extrabold flex items-center space-x-1.5">
                <Key class="w-4 h-4 text-purple-500" />
                <span>How to generate a Gmail 16-Letter App Password:</span>
              </div>
              <ol class="list-decimal list-inside space-y-1 text-[11px] pl-1 opacity-90">
                <li>Go to Google Account &rarr; Security &rarr; Enable 2-Step Verification.</li>
                <li>Search for <span class="font-bold">"App passwords"</span> in Google Account search.</li>
                <li>Create an app named <span class="font-bold">"DesignerTaskHub"</span> and copy the generated 16-letter code.</li>
              </ol>
            </div>

            <div class="pt-2">
              <button
                type="submit"
                disabled={smtpLoading}
                class="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95 disabled:opacity-50"
              >
                <Send class="w-4 h-4" />
                <span>{smtpLoading ? 'Verifying Gmail SMTP...' : 'Save & Send Test OTP Email'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. SYSTEM TAB */}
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
              <code class="text-xs text-blue-500 font-mono">d:\Designers Task Scheduler\server\index.js</code>
            </div>

            <div class={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'}`}>
              <h4 class="font-bold text-sm mb-1">SQLite Database Location</h4>
              <code class="text-xs text-purple-400 font-mono">d:\Designers Task Scheduler\server\database.sqlite</code>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

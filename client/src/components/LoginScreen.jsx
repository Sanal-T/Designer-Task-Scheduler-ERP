import React, { useState } from 'react';
import { LogIn, ShieldCheck, Lock, ChevronDown, Eye, EyeOff, Send, CheckCircle2, ShieldAlert, ArrowLeft, Moon, Sun, Sparkles, Monitor, Users, Code, Key } from 'lucide-react';
import { getWorkstationIp } from '../utils/networkUtils';
import Logo from './Logo';
import ShinyText from './ios/ShinyText';

export default function LoginScreen({ designers, managers = [], accountsStaff = [], director, developer, onLogin, theme, toggleTheme, onOpenStartupGuide }) {
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'reset'
  const [selectedName, setSelectedName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [securityNotice, setSecurityNotice] = useState(() => {
    try {
      const saved = sessionStorage.getItem('force_logout_notice');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  // OTP Reset State
  const [resetName, setResetName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  // Dynamic user list strictly from SQLite database without any hardcoded overrides!
  const allAccounts = [
    ...(director ? [director] : []),
    ...(developer ? [developer] : []),
    ...managers,
    ...accountsStaff,
    ...designers
  ];

  const selectedAccountObj = selectedName ? allAccounts.find(a => a.name === selectedName) : null;

  // Handle Login submission
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!selectedName || !password) {
      setError(!selectedName ? 'Please select an account to log in.' : 'Please enter your account password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMessage('');

      const lanIp = await getWorkstationIp();

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: selectedName, password, clientIp: lanIp })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }

      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your password.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Send Security OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    const targetName = resetName || selectedName;
    if (!targetName) {
      setError('Please select an account to request a security OTP.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMessage('');

      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: targetName })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send Security OTP.');

      setOtpSent(true);
      setSuccessMessage(data.message || 'Security OTP code generated!');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle Verify OTP & Reset Password
  const handleVerifyOtpAndReset = async (e) => {
    e.preventDefault();
    const targetName = resetName || selectedName;
    if (!targetName) {
      setError('Please select an account.');
      return;
    }

    if (!otpCode.trim()) {
      setError('Please enter the 6-digit Security OTP code.');
      return;
    }

    if (!resetNewPassword) {
      setError('Please enter your new password.');
      return;
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    if (resetNewPassword.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: targetName,
          otp: otpCode.trim(),
          newPassword: resetNewPassword
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to verify OTP.');

      setSuccessMessage(data.message);
      setSelectedName(targetName);
      setPassword(resetNewPassword);
      setResetNewPassword('');
      setResetConfirmPassword('');
      setOtpCode('');
      setOtpSent(false);

      setTimeout(() => {
        setActiveTab('login');
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div class={`min-h-screen w-full flex flex-col justify-between px-4 sm:px-6 lg:px-12 py-6 relative overflow-hidden transition-colors duration-200 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#0d1117] text-[#e6edf3]'
    }`}>
      
      {/* Background Decorative Ambient Gradient Blobs */}
      <div class="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none animate-blob-1"></div>
      <div class="absolute bottom-1/4 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl pointer-events-none animate-blob-2"></div>

      {/* Header Bar */}
      <div class={`w-full flex items-center justify-between gap-3 border-b pb-3 sm:pb-4 transition-colors relative z-10 ${
        isLight ? 'border-slate-200' : 'border-[#30363d]'
      }`}>
        <div className="flex items-center space-x-2.5 sm:space-x-3.5 min-w-0">
          <Logo size={36} className="sm:w-[42px] sm:h-[42px]" isLight={isLight} />
          <div className="flex items-center space-x-2 truncate">
            <h1 className={`font-heading font-black text-base sm:text-xl tracking-tight truncate ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              INTER EXT <span className="font-heading font-black text-amber-500">WORKFLOW ERP</span>
            </h1>
            <span className="hidden sm:flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 items-center gap-1.5 shadow-sm shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dot-online"></span>
              <span>System Online</span>
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <button
            onClick={onOpenStartupGuide}
            className={`hidden sm:flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-heading font-bold border transition ios-btn-spring cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-sm'
                : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
            }`}
          >
            <Monitor className="w-4 h-4 text-amber-500" />
            <span>Windows Auto-Start Setup</span>
          </button>

          <button
            onClick={toggleTheme}
            className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2 rounded-xl border text-xs font-heading font-bold transition shadow-sm ios-btn-spring cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-amber-300'
            }`}
          >
            {isLight ? <Moon className="w-4 h-4 text-slate-700" /> : <Sun className="w-4 h-4 text-amber-400" />}
            <span className="hidden sm:inline">{isLight ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>
      </div>

      {/* Main Center Auth Container */}
      <div className="w-full max-w-md mx-auto my-auto my-6 relative z-10 animate-fade-slide">
        <div className={`rounded-3xl border shadow-2xl overflow-hidden relative transition-all ${
          isLight
            ? 'bg-gradient-to-br from-white via-amber-50/25 to-slate-50 text-slate-900 border-slate-200/90 shadow-slate-200/60'
            : 'bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] text-[#e6edf3] border-[#30363d] shadow-black/70'
        }`}>
          {/* Subtle Decorative Ambient Glow */}
          <div className={`absolute -top-20 -right-20 w-72 h-72 rounded-full blur-3xl pointer-events-none ${
            isLight ? 'bg-amber-400/15' : 'bg-amber-500/15'
          }`} />
          <div className={`absolute -bottom-20 -left-20 w-72 h-72 rounded-full blur-3xl pointer-events-none ${
            isLight ? 'bg-amber-400/15' : 'bg-amber-500/10'
          }`} />
          
          {/* Relative Z-10 Content Container */}
          <div className="relative z-10">
            {/* Company Branding Header */}
            <div className={`p-7 text-center border-b ${
              isLight ? 'bg-slate-50/40 border-slate-200/80' : 'bg-[#1c2333]/40 border-white/10'
            }`}>
            <div className="flex items-center justify-center mb-3">
              <Logo size={52} isLight={isLight} animated={true} />
            </div>
            <h2 className={`text-xl font-heading font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              Secure Station Authentication
            </h2>
            <p className={`text-xs mt-1 font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Enter workstation credentials to access your terminal
            </p>

            {/* Navigation Tabs (Luxury Segmented Track - 50/50 Equal Split) */}
            <div className="segmented-pill-track grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl mt-5 w-full">
              <button
                type="button"
                onClick={() => { setActiveTab('login'); setError(''); setSuccessMessage(''); }}
                className={`w-full py-2.5 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer flex items-center justify-center space-x-1.5 ios-btn-spring select-none ${
                  activeTab === 'login'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <LogIn class="w-3.5 h-3.5 text-amber-500" />
                <span>Employee Login</span>
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('reset'); setError(''); setSuccessMessage(''); }}
                className={`w-full py-2.5 rounded-xl text-xs font-heading font-bold transition-all cursor-pointer flex items-center justify-center space-x-1.5 ios-btn-spring select-none ${
                  activeTab === 'reset'
                    ? 'ios-tab-active'
                    : 'ios-tab-inactive'
                }`}
              >
                <ShieldCheck class="w-3.5 h-3.5 text-amber-500" />
                <span>Password Reset</span>
              </button>
            </div>
          </div>

          {/* Workstation Security Logout Notice */}
          {securityNotice && (
            <div class="px-6 py-3.5 bg-rose-500/10 border-b border-rose-500/25 flex items-start space-x-2.5">
              <ShieldAlert class="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div class="flex-1 text-xs">
                <div class="font-extrabold text-rose-600 dark:text-rose-400">Workstation Session Terminated</div>
                <div class="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{securityNotice.reason}</div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setSecurityNotice(null);
                  try { sessionStorage.removeItem('force_logout_notice'); } catch (e) {}
                }}
                class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 text-sm font-bold leading-none"
                title="Dismiss"
              >
                &times;
              </button>
            </div>
          )}

          {/* Alert Error Message */}
          {error && (
            <div class="px-6 py-3 bg-rose-500/10 border-b border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center space-x-2">
              <ShieldAlert class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div class="px-6 py-3 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center justify-center space-x-2">
              <CheckCircle2 class="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* TAB 1: EMPLOYEE PASSWORD LOGIN */}
          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} class="p-6 space-y-4">
              
              {/* Select Employee / Manager Name */}
              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Select Account / Name <span class="text-amber-600 dark:text-amber-400">*</span>
                </label>
                <div class="relative">
                  <select
                    value={selectedName}
                    onChange={(e) => {
                      setSelectedName(e.target.value);
                      setResetName(e.target.value);
                      setError('');
                    }}
                    class={`w-full border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none transition appearance-none cursor-pointer pr-10 ${
                      !selectedName
                        ? isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                          : 'bg-[#21262d] border-[#30363d] text-slate-500 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                        : isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                          : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                    }`}
                  >
                    <option value="" disabled class="text-slate-400">
                      -- Select Account --
                    </option>
                    {allAccounts.map((acc) => (
                      <option key={acc.id} value={acc.name} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                        {acc.name} ({acc.specialization || acc.role})
                      </option>
                    ))}
                  </select>
                  <ChevronDown class="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                </div>
              </div>

              {/* Selected Account Info Summary Pill */}
              {selectedAccountObj && (
                <div class={`p-3 rounded-xl border space-y-1 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
                }`}>
                  <div class="flex items-center justify-between">
                    <span class={`font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Role / Designation:</span>
                    <span class="font-extrabold text-amber-600 dark:text-amber-400 uppercase text-[11px]">
                      {selectedAccountObj.specialization || selectedAccountObj.role}
                    </span>
                  </div>
                  {selectedAccountObj.email && (
                    <div class={`flex items-center justify-between text-[11px] pt-1 border-t ${
                      isLight ? 'border-slate-200 text-slate-500' : 'border-[#30363d] text-[#8b949e]'
                    }`}>
                      <span>Registered Email:</span>
                      <span class="font-bold">{selectedAccountObj.email}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Password Input with Eye Toggle */}
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                    Password <span class="text-amber-600 dark:text-amber-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => { setActiveTab('reset'); setError(''); setSuccessMessage(''); }}
                    class="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center space-x-1"
                  >
                    <ShieldCheck class="w-3.5 h-3.5" />
                    <span>Forgot Password?</span>
                  </button>
                </div>
                
                <div class="relative">
                  <Lock class="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    class={`w-full border rounded-xl pl-10 pr-10 py-3 text-sm font-semibold focus:outline-none transition ${
                      isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                        : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    class="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                    title={showPassword ? 'Hide Password' : 'Show Password'}
                  >
                    {showPassword ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || allAccounts.length === 0}
                class="w-full py-3.5 rounded-xl btn-premium-primary font-heading font-extrabold text-xs transition active:scale-95 disabled:opacity-50 mt-2 cursor-pointer flex items-center justify-center space-x-2"
              >
                <LogIn class="w-4 h-4" />
                <span>{loading ? 'Authenticating Station...' : 'Log In to Workspace'}</span>
              </button>

            </form>
          )}

          {/* TAB 2: OTP PASSWORD RESET */}
          {activeTab === 'reset' && (
            <div class="p-6 space-y-4">
              <div class="text-center pb-2 border-b border-slate-200 dark:border-[#30363d]">
                <h3 class={`text-sm font-extrabold flex items-center justify-center space-x-1.5 ${
                  isLight ? 'text-slate-900' : 'text-[#e6edf3]'
                }`}>
                  <ShieldCheck class="w-4 h-4 text-amber-500" />
                  <span>Email Security OTP Password Reset</span>
                </h3>
              </div>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} class="space-y-4">
                  <div>
                    <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                      Select Staff Account <span class="text-amber-600 dark:text-amber-400">*</span>
                    </label>
                    <div class="relative">
                      <select
                        value={resetName || selectedName}
                        onChange={(e) => {
                          setResetName(e.target.value);
                          setError('');
                        }}
                        class={`w-full border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none transition appearance-none cursor-pointer pr-10 ${
                          !(resetName || selectedName)
                            ? isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-400 focus:border-amber-500'
                              : 'bg-[#21262d] border-[#30363d] text-slate-500 focus:border-amber-500'
                            : isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                              : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                        }`}
                      >
                        <option value="" disabled class="text-slate-400">
                          -- Select Account --
                        </option>
                        {allAccounts.map((acc) => (
                          <option key={acc.id} value={acc.name} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                            {acc.name} ({acc.specialization || acc.role})
                          </option>
                        ))}
                      </select>
                      <ChevronDown class="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                    </div>
                  </div>

                  <div class={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                    isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}>
                    <div class="font-bold flex items-center space-x-1.5">
                      <ShieldCheck class="w-4 h-4 text-amber-500" />
                      <span>Security Verification Dispatch</span>
                    </div>
                    <p class="text-[11px] leading-relaxed font-medium">
                      The 6-digit Security OTP will be sent to the registered email address.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    class="w-full py-3.5 rounded-xl btn-premium-primary font-heading font-extrabold text-xs transition active:scale-95 disabled:opacity-50 mt-2 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <Send class="w-4 h-4" />
                    <span>{loading ? 'Sending OTP...' : 'Send Security OTP'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtpAndReset} class="space-y-4">
                  <div>
                    <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                      6-Digit Security OTP Code <span class="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit OTP code from email"
                      class={`w-full border rounded-xl px-4 py-3 font-mono font-extrabold text-base tracking-widest text-center focus:outline-none transition ${
                        isLight
                          ? 'bg-slate-50 border-amber-500 text-slate-900 focus:ring-1 focus:ring-amber-500'
                          : 'bg-[#21262d] border-amber-500 text-[#e6edf3] focus:ring-1 focus:ring-amber-500'
                      }`}
                    />
                  </div>

                  <div>
                    <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                      New Password <span class="text-amber-600 dark:text-amber-400">*</span>
                    </label>
                    <input
                      type="password"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="Enter new password (min 4 chars)"
                      class={`w-full border rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none transition ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                          : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                      }`}
                    />
                  </div>

                  <div>
                    <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                      Confirm New Password <span class="text-amber-600 dark:text-amber-400">*</span>
                    </label>
                    <input
                      type="password"
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      class={`w-full border rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none transition ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                          : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    class="w-full py-3.5 rounded-xl btn-premium-primary font-heading font-extrabold text-xs transition active:scale-95 disabled:opacity-50 mt-2 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    <span>{loading ? 'Verifying...' : 'Verify OTP & Reset Password'}</span>
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => { setActiveTab('login'); setError(''); setSuccessMessage(''); }}
                class="w-full flex items-center justify-center space-x-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white pt-2"
              >
                <ArrowLeft class="w-3.5 h-3.5" />
                <span>Back to Employee Login</span>
              </button>
            </div>
          )}

          </div>
        </div>
      </div>

      {/* Footer */}
      <div class={`w-full text-center text-xs font-medium pt-4 border-t ${
        isLight ? 'text-slate-500 border-slate-200' : 'text-[#8b949e] border-[#30363d]'
      }`}>
        INTER EXT WORKFLOW ERP &copy; 2026 Enterprise Edition &bull; High-Security Authentication System
      </div>

    </div>
  );
}

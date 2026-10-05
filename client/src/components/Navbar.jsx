import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Power, Moon, Sun, LogOut, ShieldCheck, ShieldAlert, User, Monitor, Code, Settings, Edit3, KeyRound, RotateCcw, RotateCw, Building2, ChevronDown, Mail, UserCheck, History, Search, Keyboard, Briefcase } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Logo from './Logo';

function getUserInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Navbar({ 
  currentUser, 
  onLogout, 
  onOpenStartupGuide, 
  onOpenEditManagerModal, 
  onOpenEditProfile, 
  onOpenChangePasswordModal, 
  onOpenIpSecurityModal,
  theme, 
  toggleTheme, 
  onUndo, 
  onRedo, 
  canUndo, 
  canRedo,
  onOpenHistory,
  historyCount = 0,
  onOpenCommandPalette,
  onOpenKeyboardShortcuts,
  isLiveSyncConnected = true
}) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const goToRouteOrRefresh = (targetPath) => {
    const currentPath = location.pathname;
    if (currentPath === targetPath || (currentPath === '/' && (targetPath === '/dashboard' || targetPath === '/designer' || targetPath === '/developer'))) {
      window.location.reload();
    } else {
      navigate(targetPath);
    }
  };

  const handleBrandClick = () => {
    if (!currentUser) {
      goToRouteOrRefresh('/login');
    } else if (currentUser.role === 'director') {
      goToRouteOrRefresh('/director');
    } else if (currentUser.role === 'designer') {
      goToRouteOrRefresh('/designer');
    } else if (currentUser.role === 'developer') {
      goToRouteOrRefresh('/developer');
    } else {
      goToRouteOrRefresh('/dashboard');
    }
  };

  const isProjectManager = currentUser?.role === 'management' || (currentUser?.specialization && currentUser.specialization.toLowerCase().includes('project'));

  const getRoleBadge = (role) => {
    switch (role) {
      case 'director':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/30 flex items-center space-x-1">
            <Building2 class="w-3 h-3" />
            <span>Managing Director</span>
          </span>
        );
      case 'developer':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 flex items-center space-x-1">
            <Code class="w-3 h-3" />
            <span>Developer Admin</span>
          </span>
        );
      case 'management':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 flex items-center space-x-1">
            <Briefcase class="w-3 h-3" />
            <span>Project Manager (Management)</span>
          </span>
        );
      case 'manager':
        if (isProjectManager) {
          return (
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 flex items-center space-x-1">
              <Briefcase class="w-3 h-3" />
              <span>Project Manager (Management)</span>
            </span>
          );
        }
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center space-x-1">
            <ShieldCheck class="w-3 h-3" />
            <span>Front Office Manager</span>
          </span>
        );
      default:
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-[#21262d] dark:text-[#c9d1d9] border border-slate-200 dark:border-[#30363d] flex items-center space-x-1">
            <User class="w-3 h-3 text-blue-500" />
            <span>Designer Workstation</span>
          </span>
        );
    }
  };

  return (
    <header class={`w-full border-b transition-colors px-6 lg:px-8 py-3.5 sticky top-0 z-40 glass-panel ${
      isLight ? 'bg-white/85 border-slate-200/80 text-slate-900 shadow-sm' : 'bg-[#161b22]/85 border-[#30363d]/80 text-[#e6edf3] shadow-md'
    }`}>
      <div class="w-full flex items-center justify-between">
        
        {/* Brand & Multi-Page Navigation Tabs */}
        <div class="flex items-center space-x-6">
          <div 
            onClick={handleBrandClick}
            class="flex items-center space-x-3 cursor-pointer group"
            title="Go to Home Dashboard"
          >
            <Logo size={38} isLight={isLight} />
            <div class="flex items-center">
              <h1 class={`font-heading font-black text-lg tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Designer<span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-400 dark:to-indigo-400">TaskHub</span>
              </h1>
            </div>
          </div>
        </div>

        {/* Right User Actions & Controls */}
        <div class="flex items-center space-x-2 sm:space-x-3">
          
          {/* Quick Search Command Palette Trigger */}
          {onOpenCommandPalette && (
            <button
              onClick={onOpenCommandPalette}
              class={`hidden md:flex items-center space-x-3 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-sm ${
                isLight 
                  ? 'bg-slate-100/70 hover:bg-slate-200/60 border-slate-200 text-slate-500 hover:text-slate-900 shadow-inner' 
                  : 'bg-[#21262d]/80 hover:bg-[#30363d] border-white/10 text-[#8b949e] hover:text-white shadow-inner'
              }`}
              title="Global Quick Search (Ctrl + K)"
            >
              <Search class="w-3.5 h-3.5 text-blue-500" />
              <span class="text-xs">Search...</span>
              <kbd class={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tracking-tight border ${
                isLight ? 'bg-white border-slate-300 text-slate-600 shadow-xs' : 'bg-[#161b22] border-white/10 text-[#8b949e]'
              }`}>
                Ctrl K
              </kbd>
            </button>
          )}

          {/* Undo / Redo / History Action Buttons Pill */}
          {onUndo && (
            <div class={`flex items-center space-x-1 p-1 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <button
                onClick={onUndo}
                disabled={!canUndo}
                class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                  canUndo 
                    ? 'text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 active:scale-95 cursor-pointer' 
                    : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                title="Undo last action (Ctrl + Z)"
              >
                <RotateCcw class="w-3.5 h-3.5 shrink-0" />
                <span class="hidden sm:inline text-[11px] font-bold">Undo</span>
              </button>

              <div class="h-4 w-px bg-slate-200 dark:bg-slate-700"></div>

              <button
                onClick={onRedo}
                disabled={!canRedo}
                class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                  canRedo 
                    ? 'text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 active:scale-95 cursor-pointer' 
                    : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                title="Redo undone action (Ctrl + Y)"
              >
                <RotateCw class="w-3.5 h-3.5 shrink-0" />
                <span class="hidden sm:inline text-[11px] font-bold">Redo</span>
              </button>

              {onOpenHistory && (
                <>
                  <div class="h-4 w-px bg-slate-200 dark:bg-slate-700"></div>
                  <button
                    onClick={onOpenHistory}
                    class={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                      historyCount > 0
                        ? isLight
                          ? 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 active:scale-95 cursor-pointer'
                          : 'text-[#c9d1d9] hover:bg-[#30363d] hover:text-white active:scale-95 cursor-pointer'
                        : 'text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-[#30363d]'
                    }`}
                    title="View Action & Change History (Ctrl + H)"
                  >
                    <History class="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span class="hidden sm:inline text-[11px] font-bold">History</span>
                    {historyCount > 0 && (
                      <span class="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-blue-600 text-white leading-tight">
                        {historyCount}
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Keyboard Shortcuts Cheat Sheet */}
          {onOpenKeyboardShortcuts && (
            <button
              onClick={onOpenKeyboardShortcuts}
              class={`p-2 rounded-xl text-xs font-bold transition border ${
                isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
              }`}
              title="Keyboard Shortcuts Cheat Sheet (Ctrl + /)"
            >
              <Keyboard class="w-4 h-4 text-indigo-500" />
            </button>
          )}

          {/* Real-time Connection Indicator */}
          <div
            class={`hidden lg:flex items-center space-x-2 text-[11px] font-bold px-2.5 py-1 rounded-xl border transition-all ${
              isLiveSyncConnected 
                ? isLight ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-700 shadow-xs' : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400'
                : isLight ? 'bg-amber-50/80 border-amber-200/80 text-amber-700' : 'bg-amber-950/40 border-amber-800/40 text-amber-400'
            }`}
            title={isLiveSyncConnected ? 'Real-Time WebSocket Sync Active' : 'Connecting to Real-Time Server...'}
          >
            <div class="relative flex items-center justify-center">
              <div class={`w-2 h-2 rounded-full ${isLiveSyncConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {isLiveSyncConnected && (
                <div class="absolute w-2 h-2 rounded-full bg-emerald-500 animate-ping opacity-75" />
              )}
            </div>
            <span class="tracking-tight">{isLiveSyncConnected ? 'Live Sync' : 'Syncing...'}</span>
          </div>

          {/* Windows Auto-Start Guide */}
          <button
            onClick={onOpenStartupGuide}
            class={`p-2 rounded-xl text-xs font-bold transition-all border active:scale-95 cursor-pointer shadow-xs ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-700 hover:text-blue-600'
                : 'bg-[#21262d] hover:bg-[#30363d] border-white/10 text-[#c9d1d9] hover:text-white'
            }`}
            title="Windows Auto-Start Setup"
          >
            <Monitor class="w-4 h-4 text-blue-500" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            class={`p-2 rounded-xl border text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-700'
                : 'bg-[#21262d] hover:bg-[#30363d] border-white/10 text-amber-400'
            }`}
            title="Toggle Light / Dark Mode"
          >
            {isLight ? <Moon class="w-4 h-4 text-slate-700" /> : <Sun class="w-4 h-4 text-amber-400" />}
          </button>

          {/* Google-Style Circular Profile Avatar & Dropdown */}
          {currentUser && (
            <div class="relative" ref={profileMenuRef}>
              
              {/* Circular Avatar Trigger */}
              <button
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                class="flex items-center space-x-2 focus:outline-none group p-1 rounded-full transition"
                title={`Google Account: ${currentUser.name}`}
              >
                <div class="relative">
                  <div class="h-10 w-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-extrabold text-sm flex items-center justify-center shadow-md border-2 border-white dark:border-[#30363d] group-hover:ring-4 group-hover:ring-blue-500/20 transition-all active:scale-95">
                    {getUserInitials(currentUser.name)}
                  </div>
                  <div class="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#161b22]" />
                </div>

                <div class="hidden md:flex flex-col items-start text-left">
                  <span class={`text-xs font-extrabold line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    {currentUser.name}
                  </span>
                  <span class="text-[10px] text-slate-400 font-semibold flex items-center space-x-0.5">
                    <span>
                      {currentUser.role === 'director'
                        ? 'Managing Director'
                        : (currentUser.role === 'management' || isProjectManager)
                        ? 'Project Manager (Management)'
                        : currentUser.role === 'manager'
                        ? 'Front Office Manager'
                        : currentUser.role === 'developer'
                        ? 'Developer'
                        : 'Designer'}
                    </span>
                    <ChevronDown class="w-3 h-3 text-slate-400 group-hover:text-blue-500 transition" />
                  </span>
                </div>
              </button>

              {/* Google-Style Expanded Dropdown Card */}
              {isProfileMenuOpen && (
                <div class={`absolute right-0 top-12 z-50 w-80 rounded-3xl border shadow-2xl p-5 space-y-4 animate-modal-enter ${
                  isLight
                    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-slate-900/10'
                    : 'bg-[#161b22]/95 border-[#30363d] text-[#e6edf3] shadow-black/60'
                }`}>
                  
                  {/* Account Identity Card */}
                  <div class="flex items-center space-x-3.5 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                    <div class="h-14 w-14 rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white font-extrabold text-xl flex items-center justify-center shadow-lg shrink-0">
                      {getUserInitials(currentUser.name)}
                    </div>
                    <div class="overflow-hidden">
                      <h4 class="font-extrabold text-sm truncate">{currentUser.name}</h4>
                      <p class="text-xs text-blue-600 dark:text-blue-400 font-semibold flex items-center space-x-1 mt-0.5 truncate">
                        <Mail class="w-3 h-3 shrink-0" />
                        <span class="truncate">{currentUser.email || 'md@company.com'}</span>
                      </p>
                      <div class="mt-1.5 inline-block">
                        {getRoleBadge(currentUser.role)}
                      </div>
                    </div>
                  </div>

                  {/* Management Tier Oversight Card */}
                  {isProjectManager && (
                    <div class="p-2.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-700 dark:text-purple-300 font-semibold flex items-center space-x-2">
                      <Briefcase class="w-4 h-4 shrink-0 text-purple-600 dark:text-purple-400" />
                      <div>
                        <div class="font-bold text-slate-900 dark:text-white">Management Section</div>
                        <div class="text-[10px] text-slate-500 dark:text-slate-400">Supervising Front Office & Project Operations</div>
                      </div>
                    </div>
                  )}

                  {/* Dropdown Options List */}
                  <div class="space-y-1">
                    
                    {/* Edit Profile & Email */}
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        if (onOpenEditProfile) onOpenEditProfile();
                        else if (onOpenEditManagerModal) onOpenEditManagerModal(currentUser);
                      }}
                      class={`w-full text-left px-3.5 py-2.5 rounded-2xl transition flex items-center space-x-3 group ${
                        isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#e6edf3]'
                      }`}
                    >
                      <div class="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition shrink-0">
                        <Edit3 class="w-4 h-4" />
                      </div>
                      <div>
                        <div class="text-xs font-extrabold">Edit Profile & Email</div>
                        <div class="text-[10px] text-slate-400 font-medium">Update name, designation & email address</div>
                      </div>
                    </button>

                    {/* Change Password */}
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        onOpenChangePasswordModal();
                      }}
                      class={`w-full text-left px-3.5 py-2.5 rounded-2xl transition flex items-center space-x-3 group ${
                        isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#21262d] text-[#e6edf3]'
                      }`}
                    >
                      <div class="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition shrink-0">
                        <KeyRound class="w-4 h-4" />
                      </div>
                      <div>
                        <div class="text-xs font-extrabold">Change Password</div>
                        <div class="text-[10px] text-slate-400 font-medium">Secure password reset via OTP</div>
                      </div>
                    </button>

                    {/* M S Arjun / Super-Admin IP & Login Security Audit */}
                    {(currentUser.name === 'M S Arjun' || currentUser.role === 'developer' || currentUser.role === 'director') && (
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          if (currentUser.role === 'developer') {
                            navigate('/developer?tab=security');
                          } else if (onOpenIpSecurityModal) {
                            onOpenIpSecurityModal();
                          }
                        }}
                        class={`w-full text-left px-3.5 py-2.5 rounded-2xl transition flex items-center space-x-3 group ${
                          isLight ? 'hover:bg-purple-50 text-purple-900' : 'hover:bg-purple-950/40 text-purple-300'
                        }`}
                      >
                        <div class="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition shrink-0">
                          <ShieldAlert class="w-4 h-4" />
                        </div>
                        <div class="flex-1">
                          <div class="text-xs font-extrabold flex items-center justify-between">
                            <span>System IP & Login Security</span>
                            <span class="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-600 dark:text-purple-300">
                              Audit
                            </span>
                          </div>
                          <div class="text-[10px] text-slate-400 font-medium">View logged-in system IPs & intrusion alerts</div>
                        </div>
                      </button>
                    )}

                    {/* Sign Out / Logout */}
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        onLogout();
                        navigate('/login');
                      }}
                      class={`w-full text-left px-3.5 py-2.5 rounded-2xl transition flex items-center space-x-3 group ${
                        isLight ? 'hover:bg-rose-50 text-rose-600' : 'hover:bg-rose-950/40 text-rose-400'
                      }`}
                    >
                      <div class="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 group-hover:bg-rose-600 group-hover:text-white transition shrink-0">
                        <LogOut class="w-4 h-4" />
                      </div>
                      <div>
                        <div class="text-xs font-extrabold text-rose-600 dark:text-rose-400">Sign Out</div>
                        <div class="text-[10px] text-rose-500/70 font-medium">End workstation session</div>
                      </div>
                    </button>

                  </div>

                </div>
              )}

            </div>
          )}

        </div>
      </div>
    </header>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Power, Moon, Sun, LogOut, ShieldCheck, ShieldAlert, User, Users, Code, Settings, Edit3, KeyRound, RotateCcw, RotateCw, Building2, ChevronDown, Mail, UserCheck, History, Search, Keyboard, Briefcase, Receipt, Bell, BellOff, Truck, ShoppingBag, ClipboardList, CalendarDays, FileText, Wrench, Inbox, Layers } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import Logo from './Logo';
import { isAccountsUser, isSourcingUser, isAjeeshUser, isSreejaUser, isSajithaUser, isComplaintsAllowedUser } from '../App';
import ShinyText from './ios/ShinyText';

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
  isLiveSyncConnected = true,
  onRequestNotifications,
  notificationPermission = 'default'
}) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();

  const userRole = (currentUser?.role || '').toLowerCase();
  const isDirector = userRole === 'director';
  const isDeveloper = userRole === 'developer';
  const isManagementOrManager = ['manager', 'management', 'admin'].includes(userRole);
  const isPrivileged = isDirector || isDeveloper || isManagementOrManager;
  const isShahanaUser = Boolean(currentUser && (Number(currentUser.id) === 10 || (currentUser.name || '').trim().toLowerCase().includes('shahana')));

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const subBarContainerRef = useRef(null);

  // Auto-scroll the active tab into view in the sub-bar on mobile/narrow screens
  useEffect(() => {
    if (subBarContainerRef.current) {
      const activeBtn = subBarContainerRef.current.querySelector('[data-active="true"]');
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [location.pathname, location.search]);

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
    if (currentPath === targetPath || (currentPath === '/' && (targetPath === '/dashboard' || targetPath === '/designer' || targetPath === '/developer' || targetPath.startsWith('/accounts') || targetPath.startsWith('/sourcing') || targetPath.startsWith('/management')))) {
      window.location.reload();
    } else {
      navigate(targetPath);
    }
  };

  const handleBrandClick = () => {
    if (!currentUser) {
      goToRouteOrRefresh('/login');
    } else if (isSreejaUser(currentUser)) {
      goToRouteOrRefresh('/accounts/purchases');
    } else if (isAccountsUser(currentUser)) {
      goToRouteOrRefresh('/accounts/daily-tasks');
    } else if (isSourcingUser(currentUser)) {
      goToRouteOrRefresh('/sourcing/allocations');
    } else if (currentUser.role === 'director') {
      goToRouteOrRefresh('/director');
    } else if (currentUser.role === 'designer') {
      goToRouteOrRefresh('/designer');
    } else if (currentUser.role === 'developer') {
      goToRouteOrRefresh('/developer');
    } else if (currentUser.role === 'management') {
      goToRouteOrRefresh('/management/executives');
    } else if (currentUser.role === 'employee') {
      goToRouteOrRefresh('/workstation');
    } else {
      goToRouteOrRefresh('/dashboard');
    }
  };

  const isProjectManager = currentUser?.role === 'management' || (currentUser?.specialization && currentUser.specialization.toLowerCase().includes('project'));

  const getRoleBadge = (role) => {
    if (isSourcingUser(currentUser)) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
          <Truck className="w-3 h-3 text-amber-500" />
          <span>{currentUser?.specialization || 'Material Sourcing Manager'}</span>
        </span>
      );
    }
    if (isAccountsUser(currentUser)) {
      return (
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
          <Briefcase class="w-3 h-3 text-amber-500" />
          <span>{currentUser?.specialization || 'Accounts & Finance'}</span>
        </span>
      );
    }
    switch (role) {
      case 'director':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
            <Building2 class="w-3 h-3" />
            <span>Managing Director</span>
          </span>
        );
      case 'developer':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-orange-500/20 text-orange-700 dark:text-orange-300 border border-orange-500/30 flex items-center space-x-1">
            <Code class="w-3 h-3" />
            <span>Developer Admin</span>
          </span>
        );
      case 'accounts':
      case 'accountant':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
            <Briefcase class="w-3 h-3 text-amber-500" />
            <span>{currentUser?.specialization || 'Accounts & Finance'}</span>
          </span>
        );
      case 'management':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
            <Briefcase class="w-3 h-3" />
            <span>{currentUser?.specialization || 'Management'}</span>
          </span>
        );
      case 'manager':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
            <ShieldCheck class="w-3 h-3 text-amber-500" />
            <span>{currentUser?.specialization || 'Front Office Manager'}</span>
          </span>
        );
      case 'employee':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center space-x-1">
            <ClipboardList className="w-3 h-3 text-amber-500" />
            <span>{currentUser?.specialization || 'Employee Workstation'}</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-[#21262d] dark:text-[#c9d1d9] border border-slate-200 dark:border-[#30363d] flex items-center space-x-1">
            <User className="w-3 h-3 text-amber-500" />
            <span>Designer Workstation</span>
          </span>
        );
    }
  };

  return (
    <header className={`w-full border-b transition-colors px-3 sm:px-6 lg:px-8 py-2 sticky top-0 z-40 ios-glass ${
      isLight ? 'text-slate-900 shadow-[0_2px_12px_rgba(0,0,0,0.03)]' : 'text-[#e6edf3] shadow-[0_4px_24px_rgba(0,0,0,0.4)]'
    }`}>
      <div className="w-full flex items-center justify-between gap-1.5 sm:gap-3">
        
        {/* Brand & Multi-Page Navigation Tabs */}
                {/* Brand */}
        <div 
          onClick={handleBrandClick}
          className="flex items-center space-x-1.5 sm:space-x-2.5 cursor-pointer group shrink-0 ios-btn-spring"
          title="Go to Home Dashboard"
        >
          <Logo size={28} className="sm:w-[32px] sm:h-[32px] shrink-0 transition-transform duration-300 group-hover:scale-105" isLight={isLight} />
          <div className="flex items-center shrink-0">
            <h1 className={`font-heading font-black text-xs sm:text-sm lg:text-base tracking-tight select-none whitespace-nowrap shrink-0 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              INTER EXT <span className="font-heading font-black text-amber-500">WORKFLOW ERP</span>
            </h1>
          </div>
        </div>

        {/* Right User Actions & Controls (Guaranteed Pin to Right, Never Cropped) */}
        <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0 ml-auto z-10">
          
          {/* Quick Search Command Palette Trigger (Always sleek & compact icon button) */}
          {onOpenCommandPalette && (
            <button
              onClick={onOpenCommandPalette}
              className={`p-1.5 sm:p-2 rounded-xl border text-xs font-semibold transition-all shadow-sm active:scale-95 cursor-pointer ${
                isLight 
                  ? 'bg-slate-100/70 hover:bg-slate-200/60 border-slate-200 text-slate-500 hover:text-slate-900 shadow-inner' 
                  : 'bg-[#21262d]/80 hover:bg-[#30363d] border-white/10 text-[#8b949e] hover:text-white shadow-inner'
              }`}
              title="Global Quick Search (Ctrl + K)"
            >
              <Search className="w-4 h-4 text-amber-500 shrink-0" />
            </button>
          )}

          {/* Undo / Redo / History Action Buttons Pill (Ultra-compact icon capsule) */}
          {onUndo && (
            <div className={`flex items-center space-x-0.5 p-0.5 sm:p-1 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <button
                onClick={onUndo}
                disabled={!canUndo}
                className={`p-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                  canUndo 
                    ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 active:scale-95 cursor-pointer' 
                    : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                title="Undo last action (Ctrl + Z)"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              </button>

              <div className="h-3.5 w-px bg-slate-200 dark:bg-slate-700"></div>

              <button
                onClick={onRedo}
                disabled={!canRedo}
                className={`p-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                  canRedo 
                    ? 'text-orange-600 dark:text-orange-400 hover:bg-orange-500/15 active:scale-95 cursor-pointer' 
                    : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                title="Redo undone action (Ctrl + Y)"
              >
                <RotateCw className="w-3.5 h-3.5 shrink-0" />
              </button>

              {onOpenHistory && (
                <>
                  <div className="h-3.5 w-px bg-slate-200 dark:bg-slate-700"></div>
                  <button
                    onClick={onOpenHistory}
                    className={`p-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1 ${
                      historyCount > 0
                        ? isLight
                          ? 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 active:scale-95 cursor-pointer'
                          : 'text-[#c9d1d9] hover:bg-[#30363d] hover:text-white active:scale-95 cursor-pointer'
                        : 'text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-[#30363d]'
                    }`}
                    title="View Action & Change History (Ctrl + H)"
                  >
                    <History className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    {historyCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-500 text-slate-950 leading-tight">
                        {historyCount}
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Keyboard Shortcuts Cheat Sheet (Wide Desktop Only: >= 2xl) */}
          {onOpenKeyboardShortcuts && (
            <button
              onClick={onOpenKeyboardShortcuts}
              className={`hidden 2xl:flex p-2 rounded-xl text-xs font-bold transition border ${
                isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
              }`}
              title="Keyboard Shortcuts Cheat Sheet (Ctrl + /)"
            >
              <Keyboard className="w-4 h-4 text-amber-500" />
            </button>
          )}

          {/* Windows System Push Notification Bell Button */}
          {onRequestNotifications && (
            <button
              onClick={onRequestNotifications}
              className={`p-1.5 sm:p-2 rounded-xl border text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs relative ${
                notificationPermission === 'granted'
                  ? isLight
                    ? 'bg-amber-50 hover:bg-amber-100/80 border-amber-300 text-amber-700'
                    : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-400'
                  : isLight
                    ? 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-500'
                    : 'bg-[#21262d] hover:bg-[#30363d] border-white/10 text-slate-400'
              }`}
              title={
                notificationPermission === 'granted'
                  ? 'System Push Notifications Active (Click to test chime)'
                  : 'Enable Windows Desktop & Sound Notifications'
              }
            >
              {notificationPermission === 'granted' ? (
                <>
                  <Bell className="w-4 h-4 text-amber-500 animate-pulse" />
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500"></span>
                </>
              ) : (
                <BellOff className="w-4 h-4 opacity-70" />
              )}
            </button>
          )}

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-1.5 sm:p-2 rounded-xl border text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-700'
                : 'bg-[#21262d] hover:bg-[#30363d] border-white/10 text-amber-400'
            }`}
            title="Toggle Light / Dark Mode"
          >
            {isLight ? <Moon className="w-4 h-4 text-slate-700" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>

          {/* Google-Style Circular Profile Avatar & Dropdown */}
          {currentUser && (
            <div className="relative" ref={profileMenuRef}>
              
              {/* Circular Avatar Trigger */}
              <button
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center space-x-1.5 sm:space-x-2 focus:outline-none group p-0.5 sm:p-1 rounded-full transition"
                title={`Google Account: ${currentUser.name}`}
              >
                <div className="relative">
                  <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-md border-2 border-white dark:border-[#30363d] group-hover:ring-4 group-hover:ring-amber-500/20 transition-all active:scale-95">
                    {getUserInitials(currentUser.name)}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#161b22]" />
                </div>

                <div className="hidden 2xl:flex flex-col items-start text-left">
                  <span className={`text-xs font-extrabold line-clamp-1 ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    {currentUser.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold flex items-center space-x-0.5">
                    <span className="truncate max-w-[150px]">
                      {currentUser.specialization || (
                        currentUser.role === 'director'
                          ? 'Managing Director'
                          : currentUser.role === 'management'
                          ? 'Management'
                          : currentUser.role === 'manager'
                          ? 'Front Office Manager'
                          : currentUser.role === 'developer'
                          ? 'Developer'
                          : currentUser.role === 'employee'
                          ? 'Staff Workstation'
                          : 'Designer'
                      )}
                    </span>
                    <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-amber-500 transition shrink-0" />
                  </span>
                </div>
              </button>

              {/* Google-Style Expanded Dropdown Card */}
              {isProfileMenuOpen && (
                <div class={`absolute right-0 top-11 sm:top-12 z-50 w-[calc(100vw-24px)] max-w-xs sm:w-80 rounded-3xl border shadow-2xl p-4 sm:p-5 space-y-4 animate-modal-enter ${
                  isLight
                    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-slate-900/10'
                    : 'bg-[#161b22]/95 border-[#30363d] text-[#e6edf3] shadow-black/60'
                }`}>
                  
                  {/* Account Identity Card */}
                  <div class="flex items-center space-x-3.5 pb-4 border-b border-slate-200 dark:border-[#30363d]">
                    <div class="h-14 w-14 rounded-full bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white font-extrabold text-xl flex items-center justify-center shadow-lg shrink-0">
                      {getUserInitials(currentUser.name)}
                    </div>
                    <div class="overflow-hidden">
                      <h4 class="font-extrabold text-sm truncate">{currentUser.name}</h4>
                      <p class="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center space-x-1 mt-0.5 truncate">
                        <Mail class="w-3 h-3 shrink-0" />
                        <span class="truncate">{currentUser.email || 'md@company.com'}</span>
                      </p>
                      <div class="mt-1.5 inline-block">
                        {getRoleBadge(currentUser.role)}
                      </div>
                    </div>
                  </div>

                  {/* Management Tier Oversight Card */}
                  {(currentUser.role === 'management' || isProjectManager) && !isAccountsUser(currentUser) && !isAjeeshUser(currentUser) && (
                    <div class="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center space-x-2">
                      <Briefcase class="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <div>
                        <div class="font-bold text-slate-900 dark:text-white">Management Section</div>
                        <div class="text-[10px] text-slate-500 dark:text-slate-400">
                          {currentUser.specialization ? `${currentUser.specialization} & Operations Oversight` : 'Supervising Front Office & Project Operations'}
                        </div>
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
                      <div class="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition shrink-0">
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
                          isLight ? 'hover:bg-amber-50 text-amber-900' : 'hover:bg-amber-950/40 text-amber-300'
                        }`}
                      >
                        <div class="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition shrink-0">
                          <ShieldAlert class="w-4 h-4" />
                        </div>
                        <div class="flex-1">
                          <div class="text-xs font-extrabold flex items-center justify-between">
                            <span>System IP & Login Security</span>
                            <span class="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300">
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

      {/* Sub-Bar: Section Switching Options (Moved to under top navbar, left-aligned) */}
      {currentUser && currentUser.role !== 'employee' && !isSreejaUser(currentUser) && !isAccountsUser(currentUser) && !isSajithaUser(currentUser) && (
        <div ref={subBarContainerRef} className="w-full pt-2 pb-0.5 border-t border-slate-200/50 dark:border-white/[0.06] mt-2 flex items-center justify-start overflow-x-auto no-scrollbar scroll-smooth animate-fadeIn">
          <div className={`flex items-center p-0.5 sm:p-1 rounded-2xl shrink min-w-0 overflow-x-auto no-scrollbar transition-all ${
              isLight 
                ? 'bg-slate-200/60 border border-slate-300/60 shadow-inner' 
                : 'bg-white/[0.06] border border-white/[0.08] shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)]'
            }`}>
              {/* Enquiry Register Tab (Top of Funnel: All Enquiries, Lead Management & Pipeline) */}
              {!isSourcingUser(currentUser) && currentUser.role !== 'employee' && !isSreejaUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/enquiries')}
                  onClick={() => goToRouteOrRefresh('/enquiries')}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                    location.pathname.startsWith('/enquiries')
                      ? isLight
                        ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                        : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                  }`}
                  title="Enquiry Register & Connected Workflow Hub"
                >
                  <Inbox className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="hidden sm:inline">Enquiry Register</span>
                  <span className="inline sm:hidden">Enquiries</span>
                </button>
              )}

              {/* Design Section Tab (Hidden for Employees, Ajeesh Vijayan / Sourcing Profile, Accounts) */}
              {!isSourcingUser(currentUser) && currentUser.role !== 'employee' && (
                <button
                  type="button"
                  data-active={
                    !location.pathname.startsWith('/accounts') && 
                    !location.pathname.startsWith('/management') && 
                    !location.pathname.startsWith('/sourcing') && 
                    !location.pathname.startsWith('/users') &&
                    !location.pathname.startsWith('/schedule') &&
                    !location.pathname.startsWith('/calendar') &&
                    !location.pathname.startsWith('/complaints') &&
                    !location.pathname.startsWith('/enquiries') &&
                    !location.pathname.startsWith('/signage-overview')
                  }
                  onClick={() => goToRouteOrRefresh(currentUser.role === 'designer' ? '/designer' : (currentUser.role === 'director' ? '/director' : '/dashboard'))}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                    !location.pathname.startsWith('/accounts') && 
                    !location.pathname.startsWith('/management') && 
                    !location.pathname.startsWith('/sourcing') && 
                    !location.pathname.startsWith('/users') &&
                    !location.pathname.startsWith('/schedule') &&
                    !location.pathname.startsWith('/calendar') &&
                    !location.pathname.startsWith('/complaints') &&
                    !location.pathname.startsWith('/enquiries') &&
                    !location.pathname.startsWith('/signage-overview')
                      ? isLight
                        ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                        : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                  }`}
                  title="Go to Designer Section"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="hidden sm:inline">Designer Section</span>
                  <span className="inline sm:hidden">Designers</span>
                </button>
              )}

              {/* Shahana Jabbar Dedicated Signage Overview Top Section */}
              {isShahanaUser && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/signage-overview')}
                  onClick={() => goToRouteOrRefresh('/signage-overview')}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                    location.pathname.startsWith('/signage-overview')
                      ? isLight
                        ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                        : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                  }`}
                  title="Signage Overview: Designs, Material Estimation, Production, Print & Outsourcing"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="hidden sm:inline">Signage Overview</span>
                  <span className="inline sm:hidden">Signage</span>
                </button>
              )}

              {/* Reporting System / Management Section Tab */}
              {isPrivileged && !isAjeeshUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/management')}
                  onClick={() => goToRouteOrRefresh('/management/reports')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/management')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title="Go to Management Section"
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <span className="hidden sm:inline">Management Section</span>
                <span className="inline sm:hidden">Management</span>
              </button>
              )}

              {/* Material Sourcing & Fleet Tab */}
              {(isPrivileged || isSourcingUser(currentUser)) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/sourcing') && !location.pathname.startsWith('/sourcing/reports')}
                  onClick={() => goToRouteOrRefresh('/sourcing/allocations')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/sourcing') && !location.pathname.startsWith('/sourcing/reports')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title="Go to Material Sourcing & Fleet Section"
              >
                <Truck className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <span className="hidden sm:inline">Sourcing &amp; Fleet</span>
                <span className="inline sm:hidden">Sourcing</span>
              </button>
              )}

              {/* Work Reports Tab for Sourcing User */}
              {isSourcingUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/sourcing/reports')}
                  onClick={() => goToRouteOrRefresh('/sourcing/reports')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/sourcing/reports')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title="Go to Work Reports (Drivers & Sreeja)"
              >
                <FileText className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <span className="hidden sm:inline">Work Reports</span>
                <span className="inline sm:hidden">Reports</span>
              </button>
              )}

              {/* Accounts & Procurement / Purchases Tab */}
              {(isPrivileged || isAccountsUser(currentUser) || isSourcingUser(currentUser)) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/accounts')}
                  onClick={() => goToRouteOrRefresh(isSourcingUser(currentUser) ? '/accounts/purchases' : '/accounts/daily-tasks')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/accounts')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title={isSourcingUser(currentUser) ? "Go to Purchases & Tasks" : "Go to Accounts & Finance Section"}
              >
                {isSourcingUser(currentUser) ? (
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                ) : (
                  <Receipt className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                )}
                <span className="hidden sm:inline">{isSourcingUser(currentUser) ? 'Purchases & Tasks' : 'Accounts & Finance'}</span>
                <span className="inline sm:hidden">{isSourcingUser(currentUser) ? 'Purchases' : 'Accounts'}</span>
              </button>
              )}

              {/* Company Schedule & Monthly Calendar Tab */}
              {(isPrivileged || currentUser?.role === 'designer') && !isSreejaUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/schedule') || location.pathname.startsWith('/calendar') || location.search.includes('tab=schedule')}
                  onClick={() => goToRouteOrRefresh('/schedule')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/schedule') || location.pathname.startsWith('/calendar') || location.search.includes('tab=schedule')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title="Company Schedule & Monthly Master Calendar"
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <span className="hidden md:inline">Company Schedule and Calendar</span>
                <span className="inline md:hidden">Schedule</span>
              </button>
              )}

              {/* Complaints Register Tab */}
              {isComplaintsAllowedUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/complaints')}
                  onClick={() => goToRouteOrRefresh('/complaints')}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                    location.pathname.startsWith('/complaints')
                      ? isLight
                        ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                        : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                  }`}
                  title="Complaints Register & Resolution Tracking"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="hidden sm:inline">Complaints Register</span>
                  <span className="inline sm:hidden">Complaints</span>
                </button>
              )}

              {/* Users & Staff Directory Tab (Moved to Last) */}
              {(isDirector || isDeveloper || isManagementOrManager) && !isAjeeshUser(currentUser) && !isSreejaUser(currentUser) && (
                <button
                  type="button"
                  data-active={location.pathname.startsWith('/users')}
                  onClick={() => goToRouteOrRefresh('/users')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center space-x-1.5 ios-btn-spring cursor-pointer select-none whitespace-nowrap ${
                  location.pathname.startsWith('/users')
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/5 font-black'
                      : 'bg-white/[0.14] text-white shadow-[0_2px_12px_rgba(0,0,0,0.3)] ring-1 ring-white/15 font-black backdrop-blur-md'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-950 hover:bg-white/60 font-medium'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium'
                }`}
                title="Go to Corporate Users & Staff Directory"
              >
                <Users className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <span className="inline">Users</span>
              </button>
              )}
            </div>
        </div>
      )}
    </header>
  );
}

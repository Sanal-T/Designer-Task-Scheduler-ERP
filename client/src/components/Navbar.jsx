import React from 'react';
import { Sparkles, Power, Moon, Sun, LogOut, ShieldCheck, User, Monitor, Code, Settings, Edit3, KeyRound } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Navbar({ currentUser, onLogout, onOpenStartupGuide, onOpenEditManagerModal, onOpenChangePasswordModal, theme, toggleTheme }) {
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const location = useLocation();

  const getRoleBadge = (role) => {
    switch (role) {
      case 'developer':
        return (
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 flex items-center space-x-1">
            <Code class="w-3 h-3" />
            <span>Developer Admin</span>
          </span>
        );
      case 'manager':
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
    <header class={`w-full border-b transition-colors px-6 lg:px-12 py-3.5 sticky top-0 z-40 backdrop-blur-md ${
      isLight ? 'bg-white/90 border-slate-200 text-slate-900' : 'bg-[#161b22]/90 border-[#30363d] text-[#e6edf3]'
    }`}>
      <div class="w-full flex items-center justify-between">
        
        {/* Brand & Multi-Page Navigation Tabs */}
        <div class="flex items-center space-x-6">
          <div 
            onClick={() => navigate('/login')}
            class="flex items-center space-x-3 cursor-pointer group"
          >
            <div class="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Sparkles class="w-5 h-5 text-white" />
            </div>
            <div>
              <div class="flex items-center space-x-2">
                <h1 class={`font-extrabold text-lg tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  Designer<span class="text-blue-600 dark:text-blue-400">TaskHub</span>
                </h1>
              </div>
              <p class={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                Front Office Operations
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav class="hidden md:flex items-center space-x-1 border-l pl-6 border-slate-200 dark:border-[#30363d]">
            {currentUser?.role === 'manager' && (
              <button
                onClick={() => navigate('/dashboard')}
                class={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                  location.pathname === '/dashboard' || location.pathname === '/'
                    ? 'bg-blue-600 text-white'
                    : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-[#8b949e] hover:bg-[#21262d]'
                }`}
              >
                Manager Operations
              </button>
            )}

            {currentUser?.role === 'designer' && (
              <button
                onClick={() => navigate('/designer')}
                class={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                  location.pathname === '/designer' || location.pathname === '/'
                    ? 'bg-blue-600 text-white'
                    : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-[#8b949e] hover:bg-[#21262d]'
                }`}
              >
                My Task Station
              </button>
            )}

            {currentUser?.role === 'developer' && (
              <>
                <button
                  onClick={() => navigate('/developer')}
                  class={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    location.pathname === '/developer'
                      ? 'bg-purple-600 text-white'
                      : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-[#8b949e] hover:bg-[#21262d]'
                  }`}
                >
                  Developer Console
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  class={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    location.pathname === '/dashboard'
                      ? 'bg-blue-600 text-white'
                      : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-[#8b949e] hover:bg-[#21262d]'
                  }`}
                >
                  Manager Operations
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Right User Actions & Controls */}
        <div class="flex items-center space-x-3">
          
          {/* User Profile Badge */}
          {currentUser && (
            <div class={`flex items-center space-x-3 px-3.5 py-1.5 rounded-2xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
            }`}>
              <div class="text-right">
                <div class="flex items-center justify-end space-x-1.5">
                  <span class={`text-xs font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                    {currentUser.name}
                  </span>

                  {/* Change Password Button */}
                  <button
                    onClick={onOpenChangePasswordModal}
                    class="text-amber-500 hover:text-amber-600 p-0.5 transition"
                    title="Change Password via Email OTP"
                  >
                    <KeyRound class="w-3.5 h-3.5" />
                  </button>

                  {/* Edit Manager Name Button */}
                  {currentUser.role === 'manager' && onOpenEditManagerModal && (
                    <button
                      onClick={() => onOpenEditManagerModal(currentUser)}
                      class="text-blue-500 hover:text-blue-600 p-0.5 transition"
                      title="Edit Manager Personal Name"
                    >
                      <Edit3 class="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div class="mt-0.5 flex justify-end">
                  {getRoleBadge(currentUser.role)}
                </div>
              </div>
            </div>
          )}

          {/* Windows Auto-Start Guide */}
          <button
            onClick={onOpenStartupGuide}
            class={`p-2 rounded-xl text-xs font-bold transition border ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-[#c9d1d9]'
            }`}
            title="Windows Auto-Start Setup"
          >
            <Monitor class="w-4 h-4 text-blue-500" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            class={`p-2 rounded-xl border text-xs font-bold transition ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-[#21262d] hover:bg-[#30363d] border-[#30363d] text-amber-400'
            }`}
            title="Toggle Light / Dark Mode"
          >
            {isLight ? <Moon class="w-4 h-4 text-slate-700" /> : <Sun class="w-4 h-4 text-amber-400" />}
          </button>

          {/* Logout Button */}
          {currentUser && (
            <button
              onClick={() => {
                onLogout();
                navigate('/login');
              }}
              class="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-white bg-rose-50 dark:bg-[#231517] hover:bg-rose-600 dark:hover:bg-rose-600 border border-rose-200 dark:border-rose-800/40 rounded-xl transition active:scale-95"
              title="Logout Session"
            >
              <LogOut class="w-4 h-4" />
              <span class="hidden sm:inline">Logout</span>
            </button>
          )}

        </div>

      </div>
    </header>
  );
}

import React, { useState } from 'react';
import { UserCheck, AlertCircle, ShieldCheck, Mail, Briefcase, Lock, Eye, EyeOff, Key } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function EditManagerModal({ manager, currentUser, onClose, onMinimize, onSubmit, theme }) {
  const isLight = theme === 'light';
  const isDeveloper = currentUser?.role === 'developer';

  const [name, setName] = useState(manager?.name || '');
  const [specialization, setSpecialization] = useState(manager?.specialization || 'Front Office Manager');
  const [email, setEmail] = useState(manager?.email || '');
  const [password, setPassword] = useState(manager?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState(manager?.status || 'active');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter personal name for manager');
      return;
    }
    onSubmit(manager.id, {
      name: name.trim(),
      specialization: specialization.trim(),
      email: email.trim(),
      ...(isDeveloper ? { password: password.trim() } : {}),
      status
    });
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Edit Manager Profile</h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Update manager personal name and department details</p>
            </div>
          </div>

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            
            {/* Manager Personal Name */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Manager Personal Name <span class="text-blue-600 dark:text-blue-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anjali Sharma"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
                autoFocus
              />
            </div>

            {/* Department Role / Title */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Department Role / Title
              </label>
              <select
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              >
                <option value="Front Office Manager 1" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Manager 1</option>
                <option value="Front Office Manager 2" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Manager 2</option>
                <option value="HR & Front Office Manager" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>HR & Front Office Manager</option>
                <option value="Front Office Operations Lead" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Operations Lead</option>
              </select>
            </div>

            {/* Email / Contact */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Email / Contact Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. anjali@company.com"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
              />
            </div>

            {/* Work Status */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Work Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              >
                <option value="active" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>🟢 Active (Available)</option>
                <option value="on_leave" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>🟡 On Leave</option>
                <option value="inactive" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>🔴 Inactive</option>
              </select>
            </div>

            {/* Developer Password Override Field */}
            {isDeveloper && (
              <div class="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 space-y-2">
                <div class="flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-300">
                  <span class="flex items-center space-x-1.5">
                    <Key class="w-4 h-4" />
                    <span>Account Password (Super-Admin Control)</span>
                  </span>
                  <span class="text-[10px] uppercase tracking-wider bg-purple-500 text-white px-2 py-0.5 rounded-full">Developer Only</span>
                </div>

                <div class="relative">
                  <Lock class="w-4 h-4 text-purple-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Set manager password"
                    class={`w-full border rounded-xl pl-10 pr-10 py-2.5 text-xs font-mono font-bold focus:outline-none transition ${
                      isLight
                        ? 'bg-white border-purple-300 text-slate-900 focus:border-purple-600'
                        : 'bg-[#21262d] border-purple-800/50 text-[#e6edf3] focus:border-purple-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    class="absolute right-3.5 top-3 text-purple-400 hover:text-purple-600 dark:hover:text-white transition"
                  >
                    {showPassword ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons Footer */}
            <div class={`flex items-center justify-end space-x-3 pt-5 mt-6 border-t ${
              isLight ? 'border-slate-200' : 'border-[#30363d]'
            }`}>
              <button
                type="button"
                onClick={handleClose}
                class={`px-4 py-2.5 text-xs font-bold rounded-xl transition ${
                  isLight
                    ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                    : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
                }`}
              >
                Cancel
              </button>

              <button
                type="submit"
                class="px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
              >
                <UserCheck class="w-4 h-4" />
                <span>Save Manager Profile</span>
              </button>
            </div>

          </form>
        </>
      )}
    </AnimatedModal>
  );
}

import React, { useState } from 'react';
import { UserCheck, AlertCircle, ShieldCheck, Mail, Briefcase, Lock, Eye, EyeOff, Key, Trash2 } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

const PRESET_MANAGER_ROLES = [
  'Managing Director / Executive',
  'General Manager',
  'Marketing Manager',
  'Project Manager',
  'Material Cost Manager',
  'Material Sourcing Manager',
  'Front Office Manager 1',
  'Front Office Manager 2',
  'HR & Front Office Manager',
  'Front Office Operations Lead',
  'Management & Operations',
  'Operations Director',
  'Executive Management',
  'Accountant',
  'Senior Accountant',
  'Accounts Manager',
  'Finance Manager',
  'Billing & Accounts Executive',
  'Cashier & Accounts Assistant',
  'Welder',
  'Signage Welder',
  'Fabrication Manager',
  'Sign Technician',
  'CNC Operator',
  'Driver',
  'Site Supervisor',
  'Sales Executive',
  'House Keeping',
  'Staff'
];

export default function EditManagerModal({ manager, currentUser, onClose, onMinimize, onSubmit, onDelete, theme }) {
  const isLight = theme === 'light';
  const isDeveloper = currentUser?.role === 'developer';

  const [name, setName] = useState(manager?.name || '');
  const currentSpec = manager?.specialization || 'Front Office Manager 1';
  const isPreset = PRESET_MANAGER_ROLES.includes(currentSpec);

  const [selectedRole, setSelectedRole] = useState(isPreset ? currentSpec : 'custom');
  const [customRole, setCustomRole] = useState(isPreset ? '' : currentSpec);
  const [email, setEmail] = useState(manager?.email || '');
  const [phone, setPhone] = useState(manager?.phone || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState(manager?.status || 'active');
  const [error, setError] = useState('');

  const handleDelete = () => {
    if (onDelete) onDelete(manager);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter employee name');
      return;
    }

    const finalSpecialization = selectedRole === 'custom'
      ? customRole.trim()
      : selectedRole;

    if (selectedRole === 'custom' && !customRole.trim()) {
      setError('Please enter a custom designation title');
      return;
    }

    onSubmit(manager.id, {
      name: name.trim(),
      role: manager.role || 'manager',
      specialization: finalSpecialization,
      email: email.trim(),
      phone: phone.trim(),
      ...(isDeveloper && password.trim() ? { password: password.trim() } : {}),
      status
    });
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-6 h-6 text-amber-500" />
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
                Manager Personal Name <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anjali Sharma"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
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
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              >
                <optgroup label="Front Office & Management Designations">
                  <option value="Managing Director / Executive" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Managing Director / Executive</option>
                  <option value="Front Office Manager 1" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Manager 1</option>
                  <option value="Front Office Manager 2" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Manager 2</option>
                  <option value="HR & Front Office Manager" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>HR & Front Office Manager</option>
                  <option value="Front Office Operations Lead" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Front Office Operations Lead</option>
                  <option value="Management & Operations" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Management & Operations</option>
                  <option value="Project Manager" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Project Manager</option>
                </optgroup>
                <optgroup label="Accounts & Finance Designations">
                  <option value="Accountant" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Accountant</option>
                  <option value="Senior Accountant" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Accountant</option>
                  <option value="Accounts Manager" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Accounts Manager</option>
                  <option value="Finance Manager" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Finance Manager</option>
                  <option value="Billing & Accounts Executive" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Billing & Accounts Executive</option>
                  <option value="Cashier & Accounts Assistant" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Cashier & Accounts Assistant</option>
                </optgroup>
                <option value="custom" class={isLight ? 'bg-white text-amber-600 font-bold' : 'bg-[#161b22] text-amber-400 font-bold'}>Custom / Other Designation...</option>
              </select>

              {selectedRole === 'custom' && (
                <div class="mt-2.5">
                  <label class={`block text-[11px] font-bold mb-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                    Custom Designation Title <span class="text-amber-600 dark:text-amber-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g. Senior Front Office Manager, HR Director"
                    class={`w-full border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none transition ${
                      isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                        : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                    }`}
                    autoFocus
                  />
                </div>
              )}
            </div>

            {/* Contact Details (Email & Phone) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. anjali@company.com"
                  className={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Phone / Mobile
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                  }`}
                />
              </div>
            </div>

            {/* Work Status */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Work Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              >
                <option value="active" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Active (Available)</option>
                <option value="on_leave" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>On Leave</option>
                <option value="inactive" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Inactive</option>
              </select>
            </div>

            {/* Developer Password Override Field */}
            {isDeveloper && (
              <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                <div class="flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
                  <span class="flex items-center space-x-1.5">
                    <Key class="w-4 h-4" />
                    <span>Account Password (Super-Admin Control)</span>
                  </span>
                  <span class="text-[10px] uppercase tracking-wider bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">Developer Only</span>
                </div>

                <div class="relative">
                  <Lock class="w-4 h-4 text-amber-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Leave blank to keep current password"
                    class={`w-full border rounded-xl pl-10 pr-10 py-2.5 text-xs font-mono font-bold focus:outline-none transition ${
                      isLight
                        ? 'bg-white border-amber-300 text-slate-900 focus:border-amber-600'
                        : 'bg-[#21262d] border-amber-800/50 text-[#e6edf3] focus:border-amber-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    class="absolute right-3.5 top-3 text-amber-400 hover:text-amber-600 dark:hover:text-white transition"
                  >
                    {showPassword ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons Footer */}
            <div class={`flex flex-wrap items-center justify-between gap-3 pt-5 mt-6 border-t ${
              isLight ? 'border-slate-200' : 'border-[#30363d]'
            }`}>
              {onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  class="px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-white bg-rose-50 dark:bg-[#231517] hover:bg-rose-600 dark:hover:bg-rose-600 rounded-xl border border-rose-200 dark:border-rose-800/40 transition flex items-center space-x-1.5 active:scale-95"
                >
                  <Trash2 class="w-4 h-4" />
                  <span>Delete Profile</span>
                </button>
              )}

              <div class="flex items-center space-x-3 ml-auto">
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
                  class="px-5 py-2.5 text-xs font-bold text-white btn-premium-primary rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
                >
                  <UserCheck class="w-4 h-4" />
                  <span>Save Profile</span>
                </button>
              </div>
            </div>

          </form>
        </>
      )}
    </AnimatedModal>
  );
}

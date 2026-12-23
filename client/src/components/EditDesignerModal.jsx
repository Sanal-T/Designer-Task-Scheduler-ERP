import React, { useState } from 'react';
import { UserCheck, AlertCircle, Trash2, Lock, Eye, EyeOff, Key } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

const PRESET_SPECIALIZATIONS = [
  'Signage Designer',
  'Senior Signage Designer',
  'Graphic Designer',
  'Senior Graphic Designer',
  'Interior & Exterior Designer',
  'Senior Interior & Exterior Designer'
];

export default function EditDesignerModal({ designer, currentUser, onClose, onMinimize, onSubmit, onDelete, theme }) {
  const isLight = theme === 'light';
  const isDeveloper = currentUser?.role === 'developer';

  const rawName = designer?.name || '';
  const cleanName = rawName.replace(/\s*\([^)]*\)\s*/g, '').trim();

  const currentSpec = designer?.specialization || 'Signage Designer';
  const isPreset = PRESET_SPECIALIZATIONS.includes(currentSpec);

  const [name, setName] = useState(cleanName);
  const [selectedRole, setSelectedRole] = useState(isPreset ? currentSpec : 'custom');
  const [customRole, setCustomRole] = useState(isPreset ? '' : currentSpec);
  const [email, setEmail] = useState(designer?.email || '');
  const [phone, setPhone] = useState(designer?.phone || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState(designer?.status || 'active');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter designer name');
      return;
    }

    const finalSpecialization = selectedRole === 'custom'
      ? customRole.trim()
      : selectedRole;

    if (selectedRole === 'custom' && !customRole.trim()) {
      setError('Please enter a custom designation');
      return;
    }

    const isInterior = finalSpecialization.toLowerCase().includes('interior') || finalSpecialization.toLowerCase().includes('exterior');

    onSubmit(designer.id, {
      name: name.trim(),
      department: isInterior ? 'Interior & Exterior' : 'Signage',
      specialization: finalSpecialization,
      email: email.trim(),
      phone: phone.trim(),
      ...(isDeveloper && password.trim() ? { password: password.trim() } : {}),
      status
    });
  };

  const handleDelete = () => {
    if (onDelete) onDelete(designer);
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <UserCheck class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Edit Designer Profile</h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Update employee records and availability status</p>
            </div>
          </div>

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            
            {/* Full Name */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Designer Full Name <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ajith Reghunath"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                }`}
                autoFocus
              />
            </div>

            {/* Specialization & Work Status Grid */}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Specialization / Role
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
                  <optgroup label="Designer Designations">
                    <option value="Signage Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Signage Designer</option>
                    <option value="Senior Signage Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Signage Designer</option>
                    <option value="Graphic Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Graphic Designer</option>
                    <option value="Senior Graphic Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Graphic Designer</option>
                    <option value="Interior & Exterior Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Interior & Exterior Designer</option>
                    <option value="Senior Interior & Exterior Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Interior & Exterior Designer</option>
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
                      placeholder="e.g. 3D Visualizer, Motion Designer"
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
                  placeholder="e.g. ajith@company.com"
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
              <button
                type="button"
                onClick={handleDelete}
                class="px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-white bg-rose-50 dark:bg-[#231517] hover:bg-rose-600 dark:hover:bg-rose-600 rounded-xl border border-rose-200 dark:border-rose-800/40 transition flex items-center space-x-1.5 active:scale-95"
              >
                <Trash2 class="w-4 h-4" />
                <span>Delete Profile</span>
              </button>

              <div class="flex items-center space-x-3">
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

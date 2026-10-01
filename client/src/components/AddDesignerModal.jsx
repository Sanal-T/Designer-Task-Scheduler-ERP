import React, { useState } from 'react';
import { UserPlus, AlertCircle } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

const DESIGNER_ROLES = [
  'Signage Designer',
  'Senior Signage Designer',
  'Graphic Designer',
  'Senior Graphic Designer',
  'Interior & Exterior Designer',
  'Senior Interior & Exterior Designer'
];

const MANAGER_ROLES = [
  'Front Office Manager 1',
  'Front Office Manager 2',
  'HR & Front Office Manager',
  'Front Office Operations Lead'
];

const MANAGEMENT_ROLES = [
  'Management & Operations',
  'Project Manager',
  'Operations Director',
  'Executive Management'
];

export default function AddDesignerModal({ onClose, onMinimize, onSubmit, theme }) {
  const isLight = theme === 'light';

  const [accountRole, setAccountRole] = useState('designer'); // 'designer' | 'manager' | 'management'
  const [name, setName] = useState('');
  const [selectedRole, setSelectedRole] = useState('Signage Designer');
  const [customRole, setCustomRole] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');

  const handleAccountRoleChange = (newRole) => {
    setAccountRole(newRole);
    if (newRole === 'manager') {
      setSelectedRole('Front Office Manager 1');
    } else if (newRole === 'management') {
      setSelectedRole('Management & Operations');
    } else {
      setSelectedRole('Signage Designer');
    }
    setCustomRole('');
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

    const isInterior = finalSpecialization.toLowerCase().includes('interior') || finalSpecialization.toLowerCase().includes('exterior');

    onSubmit({
      name: name.trim(),
      role: accountRole === 'designer' ? 'designer' : accountRole === 'management' ? 'management' : 'manager',
      department: accountRole === 'designer' ? (isInterior ? 'Interior & Exterior' : 'Signage') : null,
      specialization: finalSpecialization,
      email: email.trim(),
      status
    });
  };

  const activePresets = accountRole === 'manager' 
    ? MANAGER_ROLES 
    : accountRole === 'management'
    ? MANAGEMENT_ROLES
    : DESIGNER_ROLES;

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserPlus class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Register New Staff Member</h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Add designer or front office manager profile</p>
            </div>
          </div>

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            
            {/* Account Role Selector */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Account System Role
              </label>
              <div class={`grid grid-cols-3 p-1 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('designer')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'designer'
                      ? isLight
                        ? 'bg-white text-blue-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-blue-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Designer Profile
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('manager')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'manager'
                      ? isLight
                        ? 'bg-white text-blue-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-blue-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Front Office Manager
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('management')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'management'
                      ? isLight
                        ? 'bg-white text-blue-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-blue-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Management
                </button>
              </div>
            </div>

            {/* Full Name */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Full Name <span class="text-blue-600 dark:text-blue-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={accountRole === 'management' ? "e.g. Director / Head of Ops" : accountRole === 'manager' ? "e.g. Neethu Shaiju" : "e.g. David Vance"}
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
                autoFocus
              />
            </div>

            {/* Specialization / Role Grid */}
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
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                  }`}
                >
                  {accountRole === 'designer' ? (
                    <optgroup label="Designer Designations">
                      {DESIGNER_ROLES.map((r) => (
                        <option key={r} value={r} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                          {r}
                        </option>
                      ))}
                    </optgroup>
                  ) : accountRole === 'manager' ? (
                    <optgroup label="Front Office Manager Designations">
                      {MANAGER_ROLES.map((r) => (
                        <option key={r} value={r} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                          {r}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <optgroup label="Management & Executive Designations">
                      {MANAGEMENT_ROLES.map((r) => (
                        <option key={r} value={r} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                          {r}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="custom" class={isLight ? 'bg-white text-blue-600 font-bold' : 'bg-[#161b22] text-blue-400 font-bold'}>Custom / Other Designation...</option>
                </select>

                {selectedRole === 'custom' && (
                  <div class="mt-2.5">
                    <label class={`block text-[11px] font-bold mb-1 uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-[#8b949e]'}`}>
                      Custom Designation Title <span class="text-blue-600 dark:text-blue-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={customRole}
                      onChange={(e) => setCustomRole(e.target.value)}
                      placeholder={accountRole === 'manager' ? "e.g. HR Director, Operations Lead" : "e.g. 3D Visualizer, Motion Designer"}
                      class={`w-full border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none transition ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                          : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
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
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                  }`}
                >
                  <option value="active" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Active (Available)</option>
                  <option value="on_leave" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>On Leave</option>
                  <option value="inactive" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Email / Contact Info
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. employee@company.com"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
              />
            </div>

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
                <UserPlus class="w-4 h-4" />
                <span>Add Profile</span>
              </button>
            </div>
          </form>
        </>
      )}
    </AnimatedModal>
  );
}

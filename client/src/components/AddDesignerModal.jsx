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
  'General Manager',
  'Marketing Manager',
  'Project Manager',
  'Material Cost Manager',
  'Material Sourcing Manager',
  'Management & Operations',
  'Operations Director',
  'Executive Management'
];

const ACCOUNTS_ROLES = [
  'Accountant',
  'Senior Accountant',
  'Accounts Manager',
  'Finance Manager',
  'Billing & Accounts Executive',
  'Cashier & Accounts Assistant'
];

const EMPLOYEE_ROLES = [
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

export default function AddDesignerModal({ onClose, onMinimize, onSubmit, theme, initialAccountRole = 'designer' }) {
  const isLight = theme === 'light';

  const [accountRole, setAccountRole] = useState(initialAccountRole); // 'designer' | 'manager' | 'management' | 'accounts'
  const [name, setName] = useState('');
  const [selectedRole, setSelectedRole] = useState(() => {
    if (initialAccountRole === 'manager') return 'Front Office Manager 1';
    if (initialAccountRole === 'management') return 'General Manager';
    if (initialAccountRole === 'accounts') return 'Accountant';
    return 'Signage Designer';
  });
  const [customRole, setCustomRole] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('active');
  const [reportsToId, setReportsToId] = useState('');
  const [supervisorsList, setSupervisorsList] = useState([]);
  const [error, setError] = useState('');

  // Fetch available reporting supervisors on mount
  React.useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(users => {
        if (Array.isArray(users)) {
          // Curate leadership list: Directors, Managers, Management, and Technical Architects like M S Arjun
          const leadership = users.filter(u => 
            u.role === 'director' || 
            u.role === 'manager' || 
            u.role === 'management' || 
            (u.name && u.name.toLowerCase().includes('arjun')) ||
            (u.specialization && (
              u.specialization.toLowerCase().includes('head') ||
              u.specialization.toLowerCase().includes('lead') ||
              u.specialization.toLowerCase().includes('manager') ||
              u.specialization.toLowerCase().includes('architect')
            ))
          );
          setSupervisorsList(leadership);
        }
      })
      .catch(() => {});
  }, []);

  const handleAccountRoleChange = (newRole) => {
    setAccountRole(newRole);
    if (newRole === 'manager') {
      setSelectedRole('Front Office Manager 1');
    } else if (newRole === 'management') {
      setSelectedRole('General Manager');
    } else if (newRole === 'accounts') {
      setSelectedRole('Accountant');
    } else if (newRole === 'employee') {
      setSelectedRole('Welder');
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
      role: accountRole,
      department: accountRole === 'designer' ? (isInterior ? 'Interior & Exterior' : 'Signage') : accountRole === 'accounts' ? 'Accounts & Finance' : null,
      specialization: finalSpecialization,
      email: email.trim(),
      ...(initialPassword ? { password: initialPassword } : {}),
      status,
      reports_to_id: reportsToId ? Number(reportsToId) : null
    });
  };

  const activePresets = accountRole === 'manager' 
    ? MANAGER_ROLES 
    : accountRole === 'management'
    ? MANAGEMENT_ROLES
    : accountRole === 'accounts'
    ? ACCOUNTS_ROLES
    : accountRole === 'employee'
    ? EMPLOYEE_ROLES
    : DESIGNER_ROLES;

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <UserPlus class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Register New Staff Member</h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Add designer, front office manager, or accounts profile</p>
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
              <div class={`grid grid-cols-2 sm:grid-cols-5 p-1 rounded-xl border text-xs font-bold gap-1 ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#161b22] border-[#30363d]'
              }`}>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('designer')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'designer'
                      ? isLight
                        ? 'bg-white text-amber-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-amber-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Designer
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('employee')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'employee'
                      ? isLight
                        ? 'bg-white text-amber-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-amber-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Staff / Technical
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('manager')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'manager'
                      ? isLight
                        ? 'bg-white text-amber-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-amber-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Front Office
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('management')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'management'
                      ? isLight
                        ? 'bg-white text-amber-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-amber-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Management
                </button>
                <button
                  type="button"
                  onClick={() => handleAccountRoleChange('accounts')}
                  class={`py-2 rounded-lg transition text-center ${
                    accountRole === 'accounts'
                      ? isLight
                        ? 'bg-white text-amber-600 shadow-sm font-extrabold'
                        : 'bg-[#21262d] text-amber-400 shadow-sm font-extrabold'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  Accounts
                </button>
              </div>
            </div>

            {/* Full Name */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Full Name <span class="text-amber-600 dark:text-amber-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={accountRole === 'accounts' ? "e.g. Sino V K / Rebeesh" : accountRole === 'management' ? "e.g. Director / Head of Ops" : accountRole === 'manager' ? "e.g. Neethu Shaiju" : "e.g. David Vance"}
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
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
                      ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                      : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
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
                  ) : accountRole === 'accounts' ? (
                    <optgroup label="Accounts & Finance Designations">
                      {ACCOUNTS_ROLES.map((r) => (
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
                      placeholder={accountRole === 'manager' ? "e.g. HR Director, Operations Lead" : "e.g. 3D Visualizer, Motion Designer"}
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
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-amber-500'
                }`}
              />
            </div>

            <label class="block text-xs font-bold">
              Initial password (optional)
              <input type="password" autoComplete="new-password" minLength={8}
                value={initialPassword} onChange={(e) => setInitialPassword(e.target.value)}
                class="mt-1 w-full border rounded-xl px-4 py-3 text-sm bg-transparent" />
              <span class="block mt-1 font-normal">If blank, use email reset or ask the developer to set a password.</span>
            </label>

            {/* Reporting Supervisor / Reports To */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Direct Reporting Supervisor (Org Hierarchy)
              </label>
              <select
                value={reportsToId}
                onChange={(e) => setReportsToId(e.target.value)}
                class={`w-full border rounded-xl px-3.5 py-3 text-sm font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              >
                <option value="">-- Auto (Default Flowchart Department Hierarchy) --</option>
                {supervisorsList.map((sup) => (
                  <option 
                    key={sup.id} 
                    value={sup.id}
                    class={isLight ? 'bg-white text-slate-900 font-bold' : 'bg-[#161b22] text-[#e6edf3] font-bold'}
                  >
                    {sup.name} ({sup.specialization || sup.role})
                  </option>
                ))}
              </select>
              <p class={`text-[10px] mt-1 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                Assigning a direct supervisor automatically places this employee in their hierarchy tree and routes daily work reports directly to them.
              </p>
            </div>

            <div class={`flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 pt-5 mt-6 border-t ${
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
                class="px-5 py-2.5 text-xs font-bold text-white btn-premium-primary rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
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

import React, { useState } from 'react';
import { UserPlus, AlertCircle } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function AddDesignerModal({ onClose, onMinimize, onSubmit, theme }) {
  const isLight = theme === 'light';

  const [name, setName] = useState('');
  const [specialization, setSpecialization] = useState('Graphic Designer');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter designer name');
      return;
    }
    onSubmit({
      name: name.trim(),
      specialization: specialization.trim(),
      email: email.trim(),
      status
    });
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserPlus class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Add New Designer</h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Register employee into task system</p>
            </div>
          </div>

          {error && (
            <div class="mb-5 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-2">
              <AlertCircle class="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Full Name <span class="text-blue-600 dark:text-blue-400">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. David Vance"
                class={`w-full border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-blue-500'
                }`}
                autoFocus
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  Specialization / Role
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
                  <option value="Graphic Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Graphic Designer</option>
                  <option value="Senior Graphic Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Graphic Designer</option>
                  <option value="Interior & Exterior Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Interior & Exterior Designer</option>
                  <option value="Senior Interior & Exterior Designer" class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>Senior Interior & Exterior Designer</option>
                </select>
              </div>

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
            </div>

            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Email / Contact Info
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. david@company.com"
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
                <span>Add Employee</span>
              </button>
            </div>
          </form>
        </>
      )}
    </AnimatedModal>
  );
}

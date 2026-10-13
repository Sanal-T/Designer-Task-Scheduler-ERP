import React, { useState } from 'react';
import { AlertTriangle, Send } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function ReportModal({ task, onClose, onMinimize, onSubmit, theme }) {
  const isLight = theme === 'light';

  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please provide a reason why this task could not be completed.');
      return;
    }
    onSubmit(task.id, reason.trim());
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-md" theme={theme}>
      {({ handleClose }) => (
        <>
          <div class="flex items-center space-x-3.5 mb-5">
            <div class="h-11 w-11 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>Report Incomplete Task</h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Front office will be notified immediately</p>
            </div>
          </div>

          {/* Task Summary */}
          <div class={`rounded-2xl p-4 mb-5 border ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#21262d] border-[#30363d]'
          }`}>
            <div class={`text-[11px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>Task Title</div>
            <div class={`text-sm font-extrabold ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>{task?.title}</div>
          </div>

          <form onSubmit={handleSubmit} class="space-y-4">
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Reason for Non-Completion <span class="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError('');
                }}
                placeholder="e.g. Awaiting missing client assets, software plugin license issue, client changed specs..."
                class={`w-full border rounded-2xl p-3.5 text-sm font-medium focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] placeholder-[#8b949e] focus:border-rose-500'
                }`}
                autoFocus
              />
              {error && <p class="text-xs text-rose-600 dark:text-rose-400 font-bold mt-1.5">{error}</p>}
            </div>

            <div class={`flex items-center justify-end flex-wrap gap-2.5 sm:gap-3 pt-4 border-t ${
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
                class="px-5 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-md flex items-center space-x-2 transition active:scale-95"
              >
                <Send class="w-3.5 h-3.5" />
                <span>Submit Report</span>
              </button>
            </div>
          </form>
        </>
      )}
    </AnimatedModal>
  );
}

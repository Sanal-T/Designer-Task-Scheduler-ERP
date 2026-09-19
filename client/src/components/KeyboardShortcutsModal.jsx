import React from 'react';
import { Keyboard, X, Sparkles } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function KeyboardShortcutsModal({ isOpen, onClose, theme = 'light' }) {
  const isLight = theme === 'light';

  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'History & Edit Recovery',
      shortcuts: [
        { keys: ['Ctrl', 'Z'], desc: 'Undo last change (tasks, profiles, statuses)' },
        { keys: ['Ctrl', 'Y'], desc: 'Redo undone change' },
        { keys: ['Ctrl', 'Shift', 'Z'], desc: 'Alternate redo shortcut' },
        { keys: ['Ctrl', 'H'], desc: 'Open interactive Action History timeline' },
      ]
    },
    {
      title: 'Navigation & Quick Commands',
      shortcuts: [
        { keys: ['Ctrl', 'K'], desc: 'Open Command Palette & Global Quick Search' },
        { keys: ['Ctrl', 'D'], desc: 'Toggle Light / Dark mode' },
        { keys: ['Ctrl', '/'], desc: 'Open this Keyboard Shortcuts cheat sheet' },
        { keys: ['Esc'], desc: 'Close any active modal, dialog, or search' },
      ]
    },
    {
      title: 'Workflow Actions',
      shortcuts: [
        { keys: ['N'], desc: 'Create new task (when not typing in an input)' },
        { keys: ['Enter'], desc: 'Confirm in modal dialogs' },
      ]
    }
  ];

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-lg" theme={theme}>
      {({ handleClose }) => (
        <div class="space-y-5">
          <div class="flex items-center space-x-3.5 pb-4 border-b border-slate-200 dark:border-[#30363d]">
            <div class="h-11 w-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Keyboard class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Keyboard Shortcuts
              </h3>
              <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                Boost your daily production efficiency with power-user hotkeys
              </p>
            </div>
          </div>

          <div class="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            {shortcutGroups.map((group, gIdx) => (
              <div key={gIdx} class="space-y-2">
                <h4 class={`text-[11px] font-extrabold uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-[#8b949e]'
                }`}>
                  {group.title}
                </h4>
                <div class={`rounded-2xl border divide-y overflow-hidden ${
                  isLight ? 'bg-slate-50/60 border-slate-200 divide-slate-200' : 'bg-[#21262d]/40 border-[#30363d] divide-[#30363d]'
                }`}>
                  {group.shortcuts.map((sc, sIdx) => (
                    <div key={sIdx} class="p-3 flex items-center justify-between text-xs">
                      <span class={`font-medium ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                        {sc.desc}
                      </span>
                      <div class="flex items-center space-x-1 shrink-0 ml-3">
                        {sc.keys.map((k, kIdx) => (
                          <kbd
                            key={kIdx}
                            class="px-2 py-1 text-[11px] font-mono font-extrabold rounded-lg border shadow-sm bg-white dark:bg-[#161b22] border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div class={`pt-3 border-t flex justify-end ${
            isLight ? 'border-slate-200' : 'border-[#30363d]'
          }`}>
            <button
              type="button"
              onClick={handleClose}
              class={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-[#c9d1d9]'
              }`}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </AnimatedModal>
  );
}

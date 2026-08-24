import React from 'react';
import { Maximize2, X, Plus, UserPlus, Edit3, Power, AlertTriangle } from 'lucide-react';

export default function FloatingDock({ minimizedItems, onRestoreItem, onCloseItem, theme }) {
  if (!minimizedItems || minimizedItems.length === 0) return null;
  const isLight = theme === 'light';

  const getItemIcon = (type) => {
    switch (type) {
      case 'task': return <Plus class="w-3.5 h-3.5 text-blue-500" />;
      case 'addDesigner': return <UserPlus class="w-3.5 h-3.5 text-emerald-500" />;
      case 'editDesigner': return <Edit3 class="w-3.5 h-3.5 text-amber-500" />;
      case 'startup': return <Power class="w-3.5 h-3.5 text-purple-500" />;
      case 'report': return <AlertTriangle class="w-3.5 h-3.5 text-rose-500" />;
      default: return <Maximize2 class="w-3.5 h-3.5 text-blue-500" />;
    }
  };

  return (
    <div class="fixed bottom-5 right-6 z-50 flex flex-col items-end space-y-2 animate-slide-up">
      <div class={`px-3 py-1.5 rounded-t-xl text-[10px] font-extrabold uppercase tracking-wider border border-b-0 ${
        isLight ? 'bg-slate-200 border-slate-300 text-slate-700' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
      }`}>
        Minimized Windows ({minimizedItems.length})
      </div>

      <div class="flex items-center space-x-2">
        {minimizedItems.map((item) => (
          <div
            key={item.id}
            class={`flex items-center space-x-2.5 px-3.5 py-2 rounded-2xl border shadow-lg transition-all duration-200 animate-bounce-dock ${
              isLight
                ? 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] hover:bg-[#21262d]'
            }`}
          >
            <div class="flex items-center space-x-2 cursor-pointer" onClick={() => onRestoreItem(item)}>
              {getItemIcon(item.type)}
              <span class="text-xs font-bold truncate max-w-[140px]">{item.title}</span>
              <Maximize2 class="w-3 h-3 text-slate-400 hover:text-blue-500 transition-colors" />
            </div>

            <button
              onClick={() => onCloseItem(item.id)}
              class="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition"
              title="Close Minimized Window"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

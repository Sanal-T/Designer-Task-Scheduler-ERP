import React from 'react';
import { Maximize2, X, Plus, UserPlus, Edit3, Power, AlertTriangle } from 'lucide-react';

export default function FloatingDock({ minimizedItems, onRestoreItem, onCloseItem, theme }) {
  if (!minimizedItems || minimizedItems.length === 0) return null;
  const isLight = theme === 'light';

  const getItemIcon = (type) => {
    switch (type) {
      case 'task': return <Plus class="w-3.5 h-3.5 text-amber-500" />;
      case 'addDesigner': return <UserPlus class="w-3.5 h-3.5 text-emerald-500" />;
      case 'editDesigner': return <Edit3 class="w-3.5 h-3.5 text-amber-500" />;
      case 'startup': return <Power class="w-3.5 h-3.5 text-orange-500" />;
      case 'report': return <AlertTriangle class="w-3.5 h-3.5 text-rose-500" />;
      default: return <Maximize2 class="w-3.5 h-3.5 text-amber-500" />;
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-6 z-50 flex flex-col items-end space-y-1.5 max-w-[calc(100vw-24px)] animate-slide-up">
      <div className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ios-glass shadow-xs ${
        isLight ? 'text-slate-600' : 'text-slate-300'
      }`}>
        Minimized Windows ({minimizedItems.length})
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 max-w-full overflow-x-auto">
        {minimizedItems.map((item) => (
          <div
            key={item.id}
            className={`flex items-center space-x-2.5 px-3.5 py-2 rounded-2xl border shadow-xl transition-all duration-200 ios-glass ios-card-interactive ${
              isLight
                ? 'text-slate-800 hover:border-amber-400/50'
                : 'text-[#e6edf3] hover:border-amber-400/40'
            }`}
          >
            <div className="flex items-center space-x-2 cursor-pointer" onClick={() => onRestoreItem(item)}>
              {getItemIcon(item.type)}
              <span className="text-xs font-bold truncate max-w-[140px]">{item.title}</span>
              <Maximize2 className="w-3 h-3 text-slate-400 hover:text-amber-500 transition-colors" />
            </div>

            <button
              onClick={() => onCloseItem(item.id)}
              className="p-1 rounded-full text-slate-400 hover:text-rose-500 transition ios-btn-spring hover:bg-black/[0.05] dark:hover:bg-white/10"
              title="Close Minimized Window"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

import React from 'react';
import { RotateCcw, RotateCw, History } from 'lucide-react';

export default function UndoRedoBar({
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenHistory,
  historyCount = 0,
  theme = 'light',
  showLabels = true,
  size = 'md',
  className = ''
}) {
  const isLight = theme === 'light';
  const isSm = size === 'sm';

  return (
    <div
      className={`inline-flex items-center p-0.5 sm:p-1 rounded-2xl border transition-all shadow-xs ${
        isLight
          ? 'bg-white/90 border-slate-200 text-slate-800'
          : 'bg-[#161b22]/90 border-[#30363d] text-[#e6edf3]'
      } ${className}`}
      title="Undo & Redo Action Controls"
    >
      {/* Undo Button */}
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        className={`px-2 sm:px-2.5 ${isSm ? 'py-1 text-[11px]' : 'py-1.5 text-xs'} rounded-xl font-extrabold transition-all flex items-center space-x-1.5 ${
          canUndo
            ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 active:scale-95 cursor-pointer hover:shadow-xs'
            : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
        }`}
        title="Undo last change (Ctrl + Z)"
      >
        <RotateCcw className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 stroke-[2.5]`} />
        {showLabels && <span className="inline font-heading font-black">Undo</span>}
      </button>

      <div className={`h-4 w-[1px] mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-[#30363d]'}`} />

      {/* Redo Button */}
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        className={`px-2 sm:px-2.5 ${isSm ? 'py-1 text-[11px]' : 'py-1.5 text-xs'} rounded-xl font-extrabold transition-all flex items-center space-x-1.5 ${
          canRedo
            ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 active:scale-95 cursor-pointer hover:shadow-xs'
            : 'text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
        }`}
        title="Redo undone change (Ctrl + Y)"
      >
        <RotateCw className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 stroke-[2.5]`} />
        {showLabels && <span className="inline font-heading font-black">Redo</span>}
      </button>

      {/* Optional History Button */}
      {onOpenHistory && (
        <>
          <div className={`h-4 w-[1px] mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-[#30363d]'}`} />
          <button
            type="button"
            onClick={onOpenHistory}
            className={`px-2 sm:px-2.5 ${isSm ? 'py-1 text-[11px]' : 'py-1.5 text-xs'} rounded-xl font-extrabold transition-all flex items-center space-x-1.5 cursor-pointer ${
              historyCount > 0
                ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 active:scale-95'
                : isLight
                ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
            title="View Interactive Action History Timeline (Ctrl + H)"
          >
            <History className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 text-amber-500`} />
            {showLabels && <span className="hidden sm:inline font-heading font-black">History</span>}
            {historyCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                {historyCount}
              </span>
            )}
          </button>
        </>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  History, RotateCcw, RotateCw, Trash2, CheckCircle2, UserCheck, 
  FileText, Clock, AlertTriangle, ArrowRight, ArrowRightLeft, ShieldCheck, UserPlus, 
  X, Layers, ChevronRight, CornerDownLeft, ShoppingBag, FolderArchive
} from 'lucide-react';
import AnimatedModal from './AnimatedModal';
import FuseButton from './FuseButton';

export default function ActionHistoryModal({
  isOpen,
  onClose,
  undoStack = [],
  redoStack = [],
  onUndo,
  onRedo,
  onJumpToHistory,
  onClearHistory,
  theme = 'light'
}) {
  const isLight = theme === 'light';

  if (!isOpen) return null;

  const totalActions = undoStack.length + redoStack.length;

  const getActionIcon = (type) => {
    switch (type) {
      case 'DELETE_USER':
        return <Trash2 class="w-4 h-4 text-rose-500" />;
      case 'UPDATE_USER':
        return <UserCheck class="w-4 h-4 text-amber-500" />;
      case 'CREATE_USER':
        return <UserPlus class="w-4 h-4 text-emerald-500" />;
      case 'DELETE_TASK':
        return <Trash2 class="w-4 h-4 text-rose-500" />;
      case 'UPDATE_TASK':
        return <FileText class="w-4 h-4 text-orange-500" />;
      case 'CREATE_TASK':
        return <FileText class="w-4 h-4 text-emerald-500" />;
      case 'UPDATE_STATUS':
        return <CheckCircle2 class="w-4 h-4 text-amber-500" />;
      case 'RESPOND_TRANSFER':
        return <ArrowRightLeft class="w-4 h-4 text-amber-500" />;
      case 'REQUEST_TRANSFER':
        return <ArrowRightLeft class="w-4 h-4 text-orange-500" />;
      case 'ACCOUNTS_CREATE_PURCHASE':
        return <ShoppingBag class="w-4 h-4 text-amber-500" />;
      case 'ACCOUNTS_CREATE_WORK':
        return <FolderArchive class="w-4 h-4 text-orange-500" />;
      case 'ACCOUNTS_CREATE_TASK':
        return <FileText class="w-4 h-4 text-emerald-500" />;
      case 'ACCOUNTS_TOGGLE_TASK':
        return <CheckCircle2 class="w-4 h-4 text-amber-500" />;
      case 'ACCOUNTS_DELETE_TASK':
        return <Trash2 class="w-4 h-4 text-rose-500" />;
      default:
        return <History class="w-4 h-4 text-amber-500" />;
    }
  };

  const getActionBadge = (type) => {
    switch (type) {
      case 'DELETE_USER':
        return { label: 'Profile Deleted', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
      case 'UPDATE_USER':
        return { label: 'Profile Updated', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
      case 'CREATE_USER':
        return { label: 'Designer Added', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
      case 'DELETE_TASK':
        return { label: 'Task Deleted', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
      case 'UPDATE_TASK':
        return { label: 'Task Edited', color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20' };
      case 'CREATE_TASK':
        return { label: 'Task Created', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
      case 'UPDATE_STATUS':
        return { label: 'Status Change', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
      case 'RESPOND_TRANSFER':
        return { label: 'Transfer Decision', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
      case 'REQUEST_TRANSFER':
        return { label: 'Transfer Requested', color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20' };
      case 'ACCOUNTS_CREATE_PURCHASE':
        return { label: 'Purchase Logged', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
      case 'ACCOUNTS_CREATE_WORK':
        return { label: 'Project Created', color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20' };
      case 'ACCOUNTS_CREATE_TASK':
        return { label: 'Accounts Task Created', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
      case 'ACCOUNTS_TOGGLE_TASK':
        return { label: 'Task Status Updated', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
      case 'ACCOUNTS_DELETE_TASK':
        return { label: 'Accounts Task Deleted', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
      default:
        return { label: 'Action', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' };
    }
  };

  return (
    <AnimatedModal onClose={onClose} maxWidth="max-w-2xl" theme={theme}>
      {({ handleClose }) => (
        <div class="space-y-5">
          {/* Header */}
          <div class="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#30363d]">
            <div class="flex items-center space-x-3.5">
              <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <History class="w-6 h-6" />
              </div>
              <div>
                <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                  Action & Change History
                </h3>
                <p class={`text-xs font-medium mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                  Live session audit log with single-click multi-step time travel
                </p>
              </div>
            </div>

            {totalActions > 0 && onClearHistory && (
              <FuseButton
                preset="clear"
                size="xs"
                label="Clear History"
                undoLabel="Undo Clear"
                doneLabel="Cleared"
                color={isLight ? '#e11d48' : '#fb7185'}
                background={isLight ? '#fff1f2' : 'rgba(225, 29, 72, 0.15)'}
                fuseColor="#f43f5e"
                radius={8}
                undoWindow={3500}
                commitOn="fuseEnd"
                onCommit={onClearHistory}
              />
            )}
          </div>

          {/* Quick Action Bar */}
          <div class={`flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl border ${
            isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#21262d]/50 border-[#30363d]'
          }`}>
            <div class="flex items-center space-x-2 text-xs">
              <span class="font-extrabold text-amber-600 dark:text-amber-400">{undoStack.length}</span>
              <span class={isLight ? 'text-slate-600' : 'text-[#8b949e]'}>undoable step{undoStack.length === 1 ? '' : 's'}</span>
              <span class="opacity-40">•</span>
              <span class="font-extrabold text-orange-600 dark:text-orange-400">{redoStack.length}</span>
              <span class={isLight ? 'text-slate-600' : 'text-[#8b949e]'}>redoable step{redoStack.length === 1 ? '' : 's'}</span>
            </div>

            <div class="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onUndo}
                disabled={undoStack.length === 0}
                class={`px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 ${
                  undoStack.length > 0
                    ? 'btn-premium-primary text-white shadow-sm active:scale-95'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <RotateCcw class="w-3.5 h-3.5" />
                <span>Undo<span class="hidden sm:inline"> Step (Ctrl+Z)</span></span>
              </button>

              <button
                type="button"
                onClick={onRedo}
                disabled={redoStack.length === 0}
                class={`px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 ${
                  redoStack.length > 0
                    ? 'btn-premium-primary text-white shadow-sm active:scale-95'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <RotateCw class="w-3.5 h-3.5" />
                <span>Redo<span class="hidden sm:inline"> Step (Ctrl+Y)</span></span>
              </button>
            </div>
          </div>

          {/* Timeline List */}
          <div class="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
            {totalActions === 0 ? (
              <div class="py-12 text-center">
                <div class="w-14 h-14 mx-auto mb-3 rounded-3xl bg-slate-100 dark:bg-[#21262d] flex items-center justify-center text-slate-400">
                  <History class="w-7 h-7" />
                </div>
                <h4 class={`text-sm font-extrabold ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                  No Change History Recorded Yet
                </h4>
                <p class={`text-xs mt-1 max-w-sm mx-auto ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                  Actions like creating/deleting tasks, status updates, and profile edits will appear here with instant undo & multi-step time travel.
                </p>
              </div>
            ) : (
              <div class="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                
                {/* Redoable Future Actions (Reversed so nearest redo is closest to HEAD) */}
                {redoStack.length > 0 && (
                  <div class="space-y-2 opacity-75">
                    <div class="flex items-center space-x-2 text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider pl-1">
                      <RotateCw class="w-3 h-3" />
                      <span>Redoable Ahead ({redoStack.length})</span>
                    </div>

                    {[...redoStack].reverse().map((action, revIdx) => {
                      // revIdx 0 is redoStack[redoStack.length - 1] (next to redo)
                      const origIndex = redoStack.length - 1 - revIdx;
                      const stepsForward = revIdx + 1;
                      const badge = getActionBadge(action.type);

                      return (
                        <div
                          key={`redo-${origIndex}-${action.timestamp || revIdx}`}
                          class={`p-3 rounded-2xl border transition relative group flex items-center justify-between ${
                            isLight
                              ? 'bg-orange-50/40 border-orange-200/70 hover:bg-orange-50'
                              : 'bg-orange-950/20 border-orange-900/40 hover:bg-orange-950/40'
                          }`}
                        >
                          <div class="flex items-center space-x-3 min-w-0 pr-3">
                            <div class="w-7 h-7 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                              {getActionIcon(action.type)}
                            </div>
                            <div class="min-w-0">
                              <div class="flex items-center space-x-2">
                                <span class={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badge.color}`}>
                                  {badge.label}
                                </span>
                                <span class="text-[10px] font-medium text-slate-400">
                                  {action.timeStr || 'Future Step'}
                                </span>
                              </div>
                              <p class={`text-xs font-bold mt-0.5 truncate ${isLight ? 'text-slate-800' : 'text-[#e6edf3]'}`}>
                                {action.label || action.taskTitle || 'Undone Action'}
                              </p>
                            </div>
                          </div>

                          {onJumpToHistory && (
                            <button
                              type="button"
                              onClick={() => onJumpToHistory(origIndex, true)}
                              class="opacity-0 group-hover:opacity-100 transition px-2.5 py-1 text-[11px] font-bold text-orange-600 hover:text-white bg-orange-100 hover:bg-orange-600 rounded-lg shrink-0 flex items-center space-x-1"
                              title={`Redo ${stepsForward} step${stepsForward > 1 ? 's' : ''} forward`}
                            >
                              <span>Redo to here</span>
                              <ChevronRight class="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* CURRENT SYSTEM STATE DIVIDER */}
                <div class="relative py-1 flex items-center space-x-3">
                  <div class="w-5 h-5 -ml-[23px] rounded-full btn-premium-primary border-2 border-white dark:border-[#161b22] flex items-center justify-center shadow-md">
                    <div class="w-1.5 h-1.5 rounded-full bg-white"></div>
                  </div>
                  <div class="flex items-center space-x-2">
                    <span class="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                      Current State (Live)
                    </span>
                    <span class="text-[11px] font-medium text-slate-400">
                      {undoStack.length === 0 ? 'No changes made yet' : 'Ready for undo / redo'}
                    </span>
                  </div>
                </div>

                {/* Undoable Past Actions (Reversed so most recent is closest to current HEAD) */}
                {undoStack.length > 0 && (
                  <div class="space-y-2">
                    <div class="flex items-center space-x-2 text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider pl-1">
                      <RotateCcw class="w-3 h-3" />
                      <span>Undoable Past ({undoStack.length})</span>
                    </div>

                    {[...undoStack].reverse().map((action, revIdx) => {
                      const origIndex = undoStack.length - 1 - revIdx;
                      const stepsBack = revIdx + 1;
                      const badge = getActionBadge(action.type);

                      return (
                        <div
                          key={`undo-${origIndex}-${action.timestamp || revIdx}`}
                          class={`p-3 rounded-2xl border transition relative group flex items-center justify-between ${
                            revIdx === 0
                              ? isLight 
                                ? 'bg-amber-50/70 border-amber-200' 
                                : 'bg-amber-950/30 border-amber-800/60'
                              : isLight
                              ? 'bg-white border-slate-200 hover:border-slate-300'
                              : 'bg-[#161b22] border-[#30363d] hover:border-slate-700'
                          }`}
                        >
                          <div class="flex items-center space-x-3 min-w-0 pr-3">
                            <div class={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                              revIdx === 0 
                                ? 'bg-amber-500/10 border-amber-500/20' 
                                : 'bg-slate-100 dark:bg-[#21262d] border-slate-200 dark:border-[#30363d]'
                            }`}>
                              {getActionIcon(action.type)}
                            </div>
                            <div class="min-w-0">
                              <div class="flex items-center space-x-2">
                                <span class={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badge.color}`}>
                                  {badge.label}
                                </span>
                                {revIdx === 0 && (
                                  <span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-600 text-white uppercase tracking-wider">
                                    Most Recent
                                  </span>
                                )}
                                <span class="text-[10px] font-medium text-slate-400">
                                  {action.timeStr || 'Recorded'}
                                </span>
                              </div>
                              <p class={`text-xs font-bold mt-0.5 truncate ${isLight ? 'text-slate-800' : 'text-[#e6edf3]'}`}>
                                {action.label || action.taskTitle || 'Recorded Action'}
                              </p>
                            </div>
                          </div>

                          {onJumpToHistory && (
                            <button
                              type="button"
                              onClick={() => onJumpToHistory(origIndex, false)}
                              class="opacity-0 group-hover:opacity-100 transition px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:text-white bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 dark:hover:bg-rose-600 rounded-lg shrink-0 flex items-center space-x-1"
                              title={`Revert ${stepsBack} step${stepsBack > 1 ? 's' : ''} to before this action`}
                            >
                              <CornerDownLeft class="w-3.5 h-3.5" />
                              <span>Revert to here</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

              </div>
            )}
          </div>

          {/* Footer note */}
          <div class={`pt-3 border-t flex items-center justify-between text-xs ${
            isLight ? 'border-slate-200 text-slate-500' : 'border-[#30363d] text-[#8b949e]'
          }`}>
            <div class="flex items-center space-x-3">
              <span class="flex items-center space-x-1">
                <kbd class="px-1.5 py-0.5 text-[10px] font-mono rounded border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d]">Ctrl+Z</kbd>
                <span>Undo</span>
              </span>
              <span class="flex items-center space-x-1">
                <kbd class="px-1.5 py-0.5 text-[10px] font-mono rounded border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d]">Ctrl+Y</kbd>
                <span>Redo</span>
              </span>
              <span class="flex items-center space-x-1">
                <kbd class="px-1.5 py-0.5 text-[10px] font-mono rounded border bg-slate-100 dark:bg-[#21262d] border-slate-300 dark:border-[#30363d]">Ctrl+H</kbd>
                <span>History</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleClose}
              class={`px-4 py-2 font-bold text-xs rounded-xl transition ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-[#21262d] hover:bg-[#30363d] text-[#c9d1d9]'
              }`}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </AnimatedModal>
  );
}

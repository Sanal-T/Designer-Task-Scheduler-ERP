import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X, RotateCcw } from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';
import FuseButton from './FuseButton';

export default function ConfirmModal({
  isOpen,
  title = 'Confirmation Required',
  message = 'Are you sure you want to proceed with this action?',
  subMessage,
  confirmText = 'Confirm Delete',
  cancelText = 'Cancel',
  isDanger = true,
  icon: Icon = Trash2,
  useFuse = false,
  undoWindow = 3500,
  onConfirm,
  onClose,
  theme = 'light'
}) {
  const isLight = theme === 'light';
  const [isClosing, setIsClosing] = useState(false);

  // Lock background body scroll completely while confirm modal is open
  useScrollLock(isOpen);

  useEffect(() => {
    setIsClosing(false);
  }, [isOpen]);

  const handleClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 140);
  };

  const handleConfirm = () => {
    if (onConfirm) onConfirm();
  };

  // Close on Escape key press (registered in universal LIFO escape stack)
  useEscapeKey(handleClose, isOpen && !isClosing);

  // Quick Enter key trigger when not focused in input/textarea
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (tag !== 'button' && tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          handleConfirm();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onConfirm]);

  if (!isOpen) return null;

  const mouseDownTargetRef = useRef(null);

  const modalContent = (
    <div
      onMouseDown={(e) => {
        mouseDownTargetRef.current = e.target;
      }}
      onClick={(e) => {
        if (mouseDownTargetRef.current === e.currentTarget && e.target === e.currentTarget) {
          handleClose(e);
        }
      }}
      onWheel={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
      className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 modal-backdrop-overlay cursor-pointer overscroll-contain modal-scroll-lock ${
        isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`border rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-7 shadow-2xl relative cursor-default overscroll-contain ${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900 shadow-slate-900/10'
            : 'bg-[#161b22] border-[#30363d] text-[#e6edf3] shadow-black/40'
        }`}
      >
        {/* Close X */}
        <button
          type="button"
          onClick={handleClose}
          class={`absolute top-4 right-4 p-2 rounded-xl transition ${
            isLight
              ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
          }`}
          title="Cancel and Close"
        >
          <X class="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div class="flex items-start space-x-3.5 mb-4">
          <div
            class={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              isDanger
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
                : 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400'
            }`}
          >
            <Icon class="w-6 h-6" />
          </div>
          <div class="pt-0.5 pr-6">
            <h3 class={`font-extrabold text-lg leading-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
              {title}
            </h3>
            <p class={`text-xs font-medium mt-1 leading-relaxed ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
              {message}
            </p>
          </div>
        </div>

        {/* SubMessage or Undo Notice */}
        {subMessage && (
          <div
            class={`mb-5 p-3 rounded-2xl border text-xs flex items-center space-x-2.5 ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-600'
                : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'
            }`}
          >
            <RotateCcw class="w-4 h-4 shrink-0 text-blue-500 dark:text-blue-400" />
            <span class="font-medium">{subMessage}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div class="flex items-center justify-end flex-wrap gap-2 sm:gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleClose}
            class={`px-4 py-2.5 text-xs font-bold rounded-xl transition ${
              isLight
                ? 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                : 'text-[#c9d1d9] hover:text-white bg-[#21262d] hover:bg-[#30363d]'
            }`}
          >
            {cancelText}
          </button>

          {useFuse ? (
            <FuseButton
              preset={isDanger ? 'delete' : 'default'}
              size="md"
              label={confirmText}
              undoLabel="Undo"
              doneLabel="Confirmed"
              icon={<Icon className="w-4 h-4 shrink-0" />}
              color="#ffffff"
              background={isDanger ? '#e11d48' : '#2563eb'}
              fuseColor={isDanger ? '#fb7185' : '#60a5fa'}
              radius={14}
              undoWindow={undoWindow}
              commitOn="fuseEnd"
              onCommit={handleConfirm}
              onUndo={handleClose}
            />
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              class={`px-5 py-2.5 text-xs font-extrabold text-white rounded-xl shadow-md transition active:scale-95 flex items-center space-x-1.5 ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                  : 'btn-premium-primary shadow-amber-500/20'
              }`}
              autoFocus
            >
              <Icon class="w-4 h-4 shrink-0" />
              <span>{confirmText}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

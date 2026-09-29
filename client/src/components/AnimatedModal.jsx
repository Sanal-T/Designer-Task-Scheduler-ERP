import React, { useState, useEffect } from 'react';
import { X, Minus } from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';

export default function AnimatedModal({ 
  onClose, onMinimize, children, maxWidth = 'max-w-lg', theme 
}) {
  const isLight = theme === 'light';
  const [isClosing, setIsClosing] = useState(false);

  // Lock background body scroll completely while modal is open
  useScrollLock(true);

  // Soothing fast 140ms exit trigger (zero motion blur or eye discomfort)
  const handleClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 140);
  };

  // Soothing fast 140ms minimize trigger
  const handleMinimize = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      if (onMinimize) onMinimize();
    }, 140);
  };

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div 
      onClick={handleClose}
      onWheel={(e) => {
        // Prevent background scroll chaining if scrolling on backdrop padding
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm cursor-pointer overscroll-contain modal-scroll-lock ${
        isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`border rounded-3xl ${maxWidth} w-full p-6 sm:p-8 shadow-xl relative cursor-default overscroll-contain max-h-[90vh] overflow-y-auto ${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
        }`}
      >
        {/* Header Control Buttons */}
        <div class="absolute top-5 right-5 flex items-center space-x-1 z-10">
          {onMinimize && (
            <button
              type="button"
              onClick={handleMinimize}
              class={`p-2 rounded-xl transition ${
                isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100' : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
              }`}
              title="Minimize to Dock"
            >
              <Minus class="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            class={`p-2 rounded-xl transition ${
              isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100' : 'text-[#8b949e] hover:text-white hover:bg-[#21262d]'
            }`}
            title="Close Window"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        {/* Render Form Contents & pass handleClose for cancel buttons */}
        {typeof children === 'function' ? children({ handleClose, handleMinimize }) : children}

      </div>
    </div>
  );
}

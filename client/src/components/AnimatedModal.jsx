import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus } from 'lucide-react';
import { useScrollLock } from '../utils/scrollLock';
import { useEscapeKey } from '../utils/escapeStack';

export default function AnimatedModal({ 
  onClose, onMinimize, children, maxWidth = 'max-w-lg', theme, zIndex = 'z-50'
}) {
  const isLight = theme === 'light';
  const [isClosing, setIsClosing] = useState(false);
  const scrollRef = useRef(null);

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

  // Close on Escape key press (registered in universal LIFO escape stack)
  useEscapeKey(handleClose, !isClosing);

  // Soothing fast 140ms minimize trigger
  const handleMinimize = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      if (onMinimize) onMinimize();
    }, 140);
  };

  // Isolate mouse wheel event completely on the modal so underlying page NEVER scrolls
  const handleWheel = (e) => {
    e.stopPropagation();
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const isAtTop = scrollTop <= 0;
    const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1;
    if ((isAtTop && e.deltaY < 0) || (isAtBottom && e.deltaY > 0)) {
      e.preventDefault();
    }
  };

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
        // Prevent background scroll chaining if scrolling on backdrop padding
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`fixed inset-0 ${zIndex} flex items-center justify-center p-2 sm:p-4 md:p-6 modal-backdrop-overlay cursor-pointer overscroll-contain modal-scroll-lock ${
        isClosing ? 'animate-backdrop-exit' : 'animate-backdrop-fade'
      }`}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        onWheel={handleWheel}
        className={`rounded-[22px] sm:rounded-[28px] ${maxWidth} w-full shadow-2xl relative cursor-default flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden overscroll-contain modal-scroll-lock ios-glass ring-1 ring-black/10 dark:ring-white/10 ${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } ${
          isLight
            ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.2)]'
            : 'bg-[#161b22]/95 border-white/10 text-[#e6edf3] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)]'
        }`}
      >
        {/* Header Control Buttons */}
        <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-center space-x-1.5 z-20">
          {onMinimize && (
            <button
              type="button"
              onClick={handleMinimize}
              className={`p-1.5 sm:p-2 rounded-full transition ios-btn-spring ${
                isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-black/[0.05]' : 'text-[#8b949e] hover:text-white hover:bg-white/10'
              }`}
              title="Minimize to Dock"
            >
              <Minus className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            className={`p-1.5 sm:p-2 rounded-full transition ios-btn-spring ${
              isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-black/[0.05]' : 'text-[#8b949e] hover:text-white hover:bg-white/10'
            }`}
            title="Close Window"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content Container */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto overscroll-contain modal-scroll-lock p-3.5 sm:p-6 md:p-8"
        >
          {typeof children === 'function' ? children({ handleClose, handleMinimize }) : children}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

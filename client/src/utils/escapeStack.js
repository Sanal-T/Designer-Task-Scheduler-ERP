import { useEffect } from 'react';

// Global LIFO stack of active escape handlers for all modals, popups, and dialogs.
const escapeStack = [];

// Attach capture-phase listener to window once so Escape is intercepted before anything else
if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' || e.code === 'Escape' || e.keyCode === 27) {
        if (escapeStack.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          // Invoke the topmost active modal close handler
          const topHandler = escapeStack[escapeStack.length - 1];
          if (typeof topHandler === 'function') {
            topHandler(e);
          }
        }
      }
    },
    { capture: true }
  );
}

/**
 * Pushes an escape key handler onto the global modal stack.
 * Returns an unregister function to remove it when the modal closes or unmounts.
 */
export function pushEscapeHandler(handler) {
  if (typeof handler !== 'function') return () => {};
  escapeStack.push(handler);
  return () => {
    const idx = escapeStack.lastIndexOf(handler);
    if (idx !== -1) {
      escapeStack.splice(idx, 1);
    }
  };
}

/**
 * React hook to register an Escape key dismissal handler for any modal, pop-up, or overlay.
 * Automatically pushes when active is true and pops on unmount or when active becomes false.
 */
export function useEscapeKey(handler, active = true) {
  useEffect(() => {
    if (!active || typeof handler !== 'function') return;
    const cleanup = pushEscapeHandler(handler);
    return cleanup;
  }, [handler, active]);
}

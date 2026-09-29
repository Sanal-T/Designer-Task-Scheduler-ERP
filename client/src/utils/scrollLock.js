import { useEffect } from 'react';

let lockCount = 0;
let prevBodyOverflow = '';

/**
 * Locks background document scroll when a modal or dialog is open.
 * NEVER modifies documentElement overflow so window.scrollY is 100% preserved (no jump to top).
 * NEVER sets position: fixed on body so children and fixed dialogs are never pushed off-screen.
 */
export function lockScroll() {
  if (typeof document === 'undefined') return;
  lockCount++;
  if (lockCount === 1) {
    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';
  }
}

/**
 * Releases background body scroll lock when a modal closes.
 */
export function unlockScroll() {
  if (typeof document === 'undefined') return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = prevBodyOverflow;
    document.body.style.overscrollBehavior = '';
  }
}

/**
 * React hook to lock background scroll while `locked` is true.
 * Automatically cleans up on unmount.
 */
export function useScrollLock(locked = true) {
  useEffect(() => {
    if (!locked) return;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [locked]);
}

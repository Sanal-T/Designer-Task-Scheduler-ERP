import { useEffect } from 'react';

let lockCount = 0;
let savedScrollY = 0;

/**
 * Locks background document scroll when a modal or dialog is open.
 * Uses bulletproof position: fixed with negative scroll offset so the
 * background never jumps to the top and retains its exact scroll position.
 */
export function lockScroll() {
  if (typeof document === 'undefined') return;
  lockCount++;
  if (lockCount === 1) {
    // Record exact current scroll position before modifying any styles
    savedScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;

    // Fix body in place at the exact current scroll offset so background NEVER jumps to top
    document.body.style.position = 'fixed';
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
  }
}

/**
 * Releases background document scroll lock when a modal closes.
 * Restores the exact scroll position seamlessly without any visual jumps.
 */
export function unlockScroll() {
  if (typeof document === 'undefined') return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    const scrollY = savedScrollY;

    // Release fixed body styling
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';

    // Instantly restore exact previous scroll position
    window.scrollTo(0, scrollY);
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

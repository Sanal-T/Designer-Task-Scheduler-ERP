import { useEffect } from 'react';

let lockCount = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

/**
 * Locks background document scroll when a modal or dialog is open.
 * Uses reference counting so multiple stacked modals do not prematurely unlock scrolling.
 */
export function lockScroll() {
  if (typeof document === 'undefined') return;
  lockCount++;
  if (lockCount === 1) {
    const html = document.documentElement;
    const body = document.body;

    prevHtmlOverflow = html.style.overflow;
    prevBodyOverflow = body.style.overflow;
    prevBodyPaddingRight = body.style.paddingRight;

    // Calculate scrollbar width to prevent layout shift
    const scrollbarWidth = window.innerWidth - html.clientWidth;

    html.classList.add('modal-open');
    body.classList.add('modal-open');

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
}

/**
 * Releases background document scroll lock when a modal closes.
 */
export function unlockScroll() {
  if (typeof document === 'undefined') return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    html.classList.remove('modal-open');
    body.classList.remove('modal-open');

    html.style.overflow = prevHtmlOverflow;
    body.style.overflow = prevBodyOverflow;
    body.style.paddingRight = prevBodyPaddingRight;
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

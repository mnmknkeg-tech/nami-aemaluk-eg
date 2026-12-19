import React, { useEffect, useRef } from 'react';

// ---------------------------------------------------------------------------
// useModalDismiss — THE one dismiss discipline for every builder modal and
// bottom sheet: Escape closes, clicking the bare backdrop closes, Tab focus
// stays trapped inside while open, and background scroll is locked. Modals
// used to hand-roll none of this; accessibility and smoothness in one hook.
// ---------------------------------------------------------------------------

export interface UseModalDismissOptions {
  /** Lock background scroll while open (default true). */
  lockScroll?: boolean;
  /** Keep Tab focus cycling inside the container (default true). */
  trapFocus?: boolean;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useModalDismiss<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
  opts?: UseModalDismissOptions
) {
  const containerRef = useRef<T | null>(null);
  const lockScroll = opts?.lockScroll ?? true;
  const trapFocus = opts?.trapFocus ?? true;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // The modal wins over any builder-level Escape handling beneath it.
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !trapFocus || !containerRef.current) return;
      const focusables = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (active && !containerRef.current.contains(active)) {
        // Focus drifted outside (e.g. closed programmatically elsewhere).
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    let prevOverflow: string | undefined;
    if (lockScroll) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (lockScroll && prevOverflow !== undefined) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [open, onClose, lockScroll, trapFocus]);

  /** Spread on the backdrop element: closes only when the backdrop itself
      (not the content above it) is the click target. */
  const backdropProps = {
    onClick: (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) onClose();
    },
  };

  return { containerRef, backdropProps };
}

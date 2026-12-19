import { useEffect, useRef } from 'react';

// ---------------------------------------------------------------------------
// useClickAway — THE one outside-dismiss mechanic for popover-style UI (TopBar
// dropdowns, the mobile drawer): any pointer press outside the container — or
// Escape — closes it. The trigger button should live INSIDE the container so
// toggling never flickers; standalone triggers pass ignoreSelector instead.
// ---------------------------------------------------------------------------

export interface UseClickAwayOptions {
  /** Presses on elements matching this selector never count as "outside". */
  ignoreSelector?: string;
  /** Also close on Escape (default true). */
  closeOnEscape?: boolean;
}

export function useClickAway<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
  opts?: UseClickAwayOptions
) {
  const containerRef = useRef<T | null>(null);
  const ignoreSelector = opts?.ignoreSelector;
  const closeOnEscape = opts?.closeOnEscape ?? true;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as (Node & { closest?: (s: string) => Element | null }) | null;
      if (!containerRef.current) return;
      if (target && ignoreSelector && target.closest?.(ignoreSelector)) return;
      if (!containerRef.current.contains(target)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (closeOnEscape && event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    if (closeOnEscape) window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      if (closeOnEscape) window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, ignoreSelector, closeOnEscape]);

  return containerRef;
}

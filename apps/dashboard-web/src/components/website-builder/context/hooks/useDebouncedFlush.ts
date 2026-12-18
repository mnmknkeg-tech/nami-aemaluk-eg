import { useCallback, useEffect, useRef } from 'react';

// ---------------------------------------------------------------------------
// useDebouncedFlush — THE one pending-batch mechanic for the code pipelines.
//
// It used to be hand-copied twice with drifting details: the code
// environment's draft streaming (Map, 400ms, flush-on-unmount) and the
// visual-edit commit in BuilderContext (single slot, 700ms). The single slot
// silently DROPPED rapid edits on different files — the Map fixes that class
// permanently. Payloads stay keyed by path; the flusher owns the semantics.
// ---------------------------------------------------------------------------

export interface UseDebouncedFlushOptions {
  /** Run the flusher with whatever is pending when the owner unmounts. */
  flushOnUnmount?: boolean;
}

export function useDebouncedFlush<T>(
  delay: number,
  flush: (pending: Map<string, T>) => void,
  opts?: UseDebouncedFlushOptions
) {
  const pendingRef = useRef<Map<string, T>>(new Map());
  const timerRef = useRef<number | null>(null);
  // Keep the flusher current across renders without re-arming the timer.
  const flushRef = useRef(flush);
  flushRef.current = flush;

  const flushNow = useCallback((): boolean => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current.size === 0) return false;
    const pending = pendingRef.current;
    pendingRef.current = new Map();
    flushRef.current(pending);
    return true;
  }, []);

  const schedule = useCallback(
    (key: string, value: T) => {
      pendingRef.current.set(key, value);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        flushNow();
      }, delay);
    },
    [delay, flushNow]
  );

  // A pending timer must never fire into an unmounted owner.
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        if (opts?.flushOnUnmount) flushNow();
      }
    };
  }, [flushNow, opts?.flushOnUnmount]);

  return { schedule, flushNow, pendingRef };
}

// ---------------------------------------------------------------------------
// confirmStore — THE one destructive-action question for the whole builder.
// A module-level promise singleton: any layer (deep hooks included) can
// `await confirmDialog(...)` without context plumbing, and ConfirmHost
// renders the pending question with the shared modal discipline.
// ---------------------------------------------------------------------------

export interface ConfirmRequest {
  title: string;
  message?: string;
  /** Defaults to 'تأكيد'. */
  confirmLabel?: string;
  /** Defaults to 'إلغاء'. */
  cancelLabel?: string;
  /** Red destructive styling on the confirm action. */
  danger?: boolean;
}

export interface PendingConfirm extends ConfirmRequest {
  resolve: (ok: boolean) => void;
}

let pending: PendingConfirm | null = null;
const listeners = new Set<(request: PendingConfirm | null) => void>();

function emit(): void {
  listeners.forEach((listener) => listener(pending));
}

export function confirmDialog(opts: ConfirmRequest): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    // A new question politely cancels a still-unanswered one.
    if (pending) {
      const previous = pending.resolve;
      pending = null;
      previous(false);
    }
    pending = { ...opts, resolve };
    emit();
  });
}

/** Settle the pending question (buttons, Escape, backdrop). */
export function settleConfirm(ok: boolean): void {
  if (!pending) return;
  const resolve = pending.resolve;
  pending = null;
  emit();
  resolve(ok);
}

export function subscribeConfirm(listener: (request: PendingConfirm | null) => void): () => void {
  listeners.add(listener);
  listener(pending);
  return () => {
    listeners.delete(listener);
  };
}

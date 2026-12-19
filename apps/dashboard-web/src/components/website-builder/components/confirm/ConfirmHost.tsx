import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { settleConfirm, subscribeConfirm, type PendingConfirm } from './confirmStore';
import { useModalDismiss } from '../../context/hooks/useModalDismiss';

/**
 * Renders the pending confirm question above everything (z-10000 > modals
 * z-[999x]). Escape, backdrop click and the focus trap come from the ONE
 * useModalDismiss discipline — the native window.confirm it replaces had
 * none of the builder's look, RTL nuances or accessibility.
 */
export const ConfirmHost: React.FC = () => {
  const requestRef = React.useRef<PendingConfirm | null>(null);
  const [, forceRender] = React.useState(0);

  useEffect(
    () =>
      subscribeConfirm((request) => {
        requestRef.current = request;
        forceRender((v) => v + 1);
      }),
    []
  );

  const request = requestRef.current;
  const open = Boolean(request);
  const dismiss = React.useCallback(() => settleConfirm(false), []);
  const { containerRef, backdropProps } = useModalDismiss<HTMLDivElement>(open, dismiss);

  if (!request) return null;
  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
    >
      <div
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-label={request.title}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden"
      >
        <div className="px-5 py-4 flex items-start gap-3 border-b border-slate-100">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              request.danger ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
            }`}
          >
            <AlertTriangle className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 leading-snug">{request.title}</h3>
            {request.message && (
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">
                {request.message}
              </p>
            )}
          </div>
        </div>
        <div className="px-5 py-3 flex items-center justify-end gap-2 bg-slate-50/60">
          <button
            type="button"
            onClick={() => settleConfirm(false)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {request.cancelLabel || 'إلغاء'}
          </button>
          <button
            type="button"
            onClick={() => settleConfirm(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer ${
              request.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {request.confirmLabel || 'تأكيد'}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * MCPConnectModal.tsx — "وصّل الشات": the merchant-facing MCP onboarding.
 *
 * One button creates a per-shop connect key; the merchant pastes the MCP URL
 * into any MCP-capable chat (Claude, Cursor, …) and the chat can then read,
 * edit and publish their site — no technical knowledge needed.
 */

import React, { useEffect, useState } from 'react';
import { X, Cable, Loader2, Copy, Check, ShieldAlert, RefreshCw, Sparkles } from 'lucide-react';
import {
  getMCPTokenStatus,
  createMCPToken,
  revokeMCPToken,
  MCPTokenCreated,
} from '../../services/mcpConnectService';
import { confirmDialog } from '../confirm/confirmStore';
import { useModalDismiss } from '../../context/hooks/useModalDismiss';

interface MCPConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CopyRow: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div>
      {label && <p className="text-[11px] font-bold text-slate-500 mb-1">{label}</p>}
      <div dir="ltr" className="flex items-stretch gap-1.5">
        <code className="flex-1 min-w-0 truncate bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[11px] text-slate-700 font-mono">
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className={`shrink-0 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
            copied
              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
              : 'bg-slate-900 text-white border-slate-900 hover:bg-black'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'تم' : 'نسخ'}</span>
        </button>
      </div>
    </div>
  );
};

export const MCPConnectModal: React.FC<MCPConnectModalProps> = ({ isOpen, onClose }) => {
  const { containerRef: mcpDialogRef, backdropProps: mcpBackdropProps } =
    useModalDismiss<HTMLDivElement>(isOpen, onClose);
  const [checking, setChecking] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<string | null>(null);
  const [created, setCreated] = useState<MCPTokenCreated | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setChecking(true);
    setError(null);
    setCreated(null);
    getMCPTokenStatus()
      .then((s) => setActiveHint(s?.active ? s.hint || '••••' : null))
      .catch(() => setError('لم نتمكن من جلب حالة الاتصال — حاول مرة أخرى'))
      .finally(() => setChecking(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await createMCPToken();
      setCreated(res);
      setActiveHint(res.hint);
    } catch {
      setError('تعذر إنشاء المفتاح — تأكد من اتصالك ثم حاول مجددًا');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async () => {
    if (
      !(await confirmDialog({
        title: 'إلغاء مفتاح الاتصال',
        message: 'كل الشاتات الموصولة بموقعك ستتوقف فورًا، وستحتاج مفتاحًا جديدًا للربط من جديد.',
        confirmLabel: 'إلغاء المفتاح',
        danger: true,
      }))
    ) {
      return;
    }
    setRevoking(true);
    setError(null);
    try {
      await revokeMCPToken();
      setActiveHint(null);
      setCreated(null);
    } catch {
      setError('تعذر إلغاء المفتاح — حاول مجددًا');
    } finally {
      setRevoking(false);
    }
  };

  const mcpUrl = created?.mcpUrl || '';
  const desktopSnippet = mcpUrl
    ? JSON.stringify(
        { mcpServers: { 'my-site': { command: 'npx', args: ['-y', 'mcp-remote', mcpUrl] } } },
        null,
        2
      )
    : '';

  return (
    <div
      {...mcpBackdropProps}
      className="fixed inset-0 z-[9991] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
    >
      <div
        ref={mcpDialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="الاتصال بأدوات المطور"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
              <Cable className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                وصّل موقعك بأي شات ذكي (MCP)
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                كل منصات الذكاء الكبيرة تفتح منتجاتها هكذا — الآن منصتك كذلك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700">
            اربط موقعك بـ <b>Claude</b> أو <b>Cursor</b> أو أي مساعد يدعم MCP — وبعدها قل للشات
            مباشرة: «غيّر الألوان»، «ضيف قسم عروض»، «انشر الموقع» … وهو ينفذ فعلًا على موقعك أنت.
          </p>

          {checking && (
            <div className="flex items-center justify-center gap-2 py-6 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري فحص حالة الاتصال...</span>
            </div>
          )}

          {!checking && error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Active key exists but not freshly created in this session */}
          {!checking && !created && activeHint && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="text-xs font-bold text-emerald-800">
                لديك مفتاح اتصال نشط ينتهي بـ{' '}
                <code dir="ltr" className="font-mono">
                  {activeHint}
                </code>
              </p>
              <p className="text-[11px] text-emerald-700">
                لأمانك لا نظهر المفتاح كاملًا مرة أخرى — اضغط «إنشاء مفتاح جديد» لو فقدته، وسيتوقف
                القديم عن العمل فورًا.
              </p>
            </div>
          )}

          {/* Freshly created — show the secret exactly once */}
          {!checking && created && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                انسخ الرابط الآن — لن يظهر المفتاح كاملًا مرة أخرى (يمكنك دائمًا إنشاء مفتاح جديد).
              </div>
              <CopyRow label="رابط MCP — الصقه في أي شات يدعم MCP" value={mcpUrl} />
              <CopyRow label="إعداد Claude Desktop / Cursor (mcp.json)" value={desktopSnippet} />
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] leading-relaxed text-slate-700 space-y-1">
                <p className="font-bold text-slate-900">طريقة التوصيل بالخطوات:</p>
                <p>
                  1) في شات z.ai (الطريقة الأسهل): افتح المحادثة والصق رابط MCP واكتب «اتصل بموقعي
                  دي» — وابدأ اطلب تعديلاتك بالعربي.
                </p>
                <p>
                  2) في Claude على الويب: الإعدادات ← Connectors ← Add custom connector ← الصق
                  الرابط.
                </p>
                <p>
                  3) في Claude Desktop / Cursor: ضع الإعداد أعلاه في ملف mcp.json ثم أعد التشغيل.
                </p>
                <p>4) جرّب في الشات: «اعرض لي موقعي» ثم «غيّر اللون الأساسي وانشر».</p>
              </div>
            </div>
          )}

          {/* No key at all */}
          {!checking && !created && !activeHint && !error && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <Sparkles className="w-5 h-5 text-indigo-500 mx-auto" />
              <p className="text-xs text-slate-600">
                لا يوجد مفتاح اتصال بعد — أنشئ واحدًا ووصّل الشات خلال دقيقة.
              </p>
            </div>
          )}

          {/* Actions */}
          {!checking && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-black text-white shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Cable className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{activeHint ? 'إنشاء مفتاح جديد' : 'إنشاء مفتاح الاتصال'}</span>
              </button>
              {activeHint && (
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={revoking}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 transition-all cursor-pointer disabled:opacity-60"
                >
                  {revoking ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-red-500" />
                  )}
                  <span>إلغاء المفتاح الحالي</span>
                </button>
              )}
            </div>
          )}

          <p className="text-[10px] text-slate-400 leading-relaxed">
            الأمان: المفتاح يتيح للشات قراءة موقعك وتعديله ونشره فقط — لا يشمل الطلبات أو العملاء أو
            البيانات المالية، ويمكنك إلغاؤه في أي لحظة من هنا.
          </p>
        </div>
      </div>
    </div>
  );
};

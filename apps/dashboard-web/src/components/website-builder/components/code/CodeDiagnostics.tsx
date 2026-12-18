'use client';

// ---------------------------------------------------------------------------
// CodeDiagnostics — live "فحص الكود" panel for the code editor
//
// Sits between the file hint bar and the editor. Shows, for the ACTIVE file:
//   • size vs the publish limit (the same numbers the publish pipeline enforces)
//   • JS/JSON syntax errors while typing
//   • base64 payload weight (the #1 cause of blowing the HTML limit)
//   • insecure http:// resources
//   • the full-site runtime contract checklist (cart / checkout / menu bridge)
//   • an integration guide tab with copy-paste snippets
//
// Everything is advisory: publishing still runs the authoritative server-side
// validation. The point is to surface problems while typing, not after.
// ---------------------------------------------------------------------------

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Copy,
  FlaskConical,
  Info,
  XCircle,
} from 'lucide-react';
import { analyzeCodeFile, type DiagnosticIssue } from './codeDiagnostics';

const VIEWPORT_SNIPPET = [
  '/* عنصر ثابت أسفل الشاشة المرئية — جوه iframe أو بره، نفس الكود */',
  '.floating-bar {',
  '  position: absolute;',
  '  top: calc(var(--ray-top) + var(--ray-vh) - 64px);',
  '  /* JS اختياري: window.RaySite.viewport() أو حدث ray:viewport */',
  '}',
].join('\n');

const CART_SNIPPET = [
  '// أقل ربط سلة تشتغل مع الطلبات الحقيقية:',
  'var cart = [];',
  'window.cart = cart;               // المنصة بتقرا منه عند إتمام الطلب',
  'window.saveCart = function () {   // اختياري — استمرارية بعد الـrefresh',
  '  try { localStorage.setItem("my_cart", JSON.stringify(cart)); } catch (e) {}',
  '};',
  'window.renderCart = function () { /* ارسم السلة من cart */ };',
  'window.closeCart = function () { /* اقفل الدرج */ };',
  'window.toast = function (msg) { console.log(msg); };',
  'window.findDish = function (id) {',
  '  return (window.DISHES || []).filter(function (d) { return d.id === id; })[0] || null;',
  '};',
  '',
  '// زر الإتمام — المنصة بتوصّله بنافذة الطلبات الحقيقية تلقائيًا:',
  '<button id="checkoutBtn">إتمام الطلب ✅</button>',
].join('\n');

const ISSUE_STYLE: Record<DiagnosticIssue['level'], { icon: typeof Info; cls: string }> = {
  error: { icon: XCircle, cls: 'text-red-400' },
  warn: { icon: AlertTriangle, cls: 'text-amber-400' },
  info: { icon: Info, cls: 'text-sky-400' },
};

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        try {
          navigator.clipboard?.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          // clipboard unavailable — ignore
        }
      }}
      className="flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-cyan-600 hover:text-cyan-300"
      title="نسخ"
    >
      <Copy className="size-3" />
      {copied ? 'تم النسخ' : 'نسخ'}
    </button>
  );
}

export const CodeDiagnostics: React.FC<{
  path: string;
  language: string;
  content: string;
}> = ({ path, language, content }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'checks' | 'guide'>('checks');

  const diag = useMemo(() => analyzeCodeFile(path, language, content), [path, language, content]);
  const hasError = diag.issues.some((i) => i.level === 'error');
  const hasWarn = diag.issues.some((i) => i.level === 'warn');
  const statusCls = hasError ? 'text-red-400' : hasWarn ? 'text-amber-400' : 'text-emerald-400';
  const statusText = hasError ? 'فيه أخطاء' : hasWarn ? 'فيه تحذيرات' : 'الكود سليم';
  const usagePct = diag.limit ? Math.min(100, Math.round(diag.usage * 100)) : 0;
  const usageCls =
    diag.usage >= 1 ? 'bg-red-500' : diag.usage >= 0.8 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="shrink-0 border-b border-slate-800 bg-slate-900/80" dir="rtl">
      {/* Collapsed header — always visible */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-slate-900"
        aria-expanded={open}
      >
        <FlaskConical className={`size-3.5 shrink-0 ${statusCls}`} />
        <span className="text-[11px] font-black text-slate-200">فحص الكود</span>
        <span className={`text-[11px] font-bold ${statusCls}`}>— {statusText}</span>
        {diag.limit && (
          <span className="flex min-w-[110px] flex-1 items-center gap-2">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
              <span
                className={`block h-full rounded-full ${usageCls}`}
                style={{ width: `${usagePct}%` }}
              />
            </span>
            <span className="shrink-0 text-[10px] font-bold text-slate-500" dir="ltr">
              {diag.bytes.toLocaleString('en-US')}/{Math.round(diag.limit / 1024)}KB
            </span>
          </span>
        )}
        <span className="shrink-0 text-[10px] font-bold text-slate-500">
          {diag.issues.length > 0 ? `${diag.issues.length} ملاحظة` : 'مفيش ملاحظات'}
        </span>
        <ChevronDown
          className={`size-3.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-slate-800 px-3 py-2.5">
          {/* Tabs */}
          <div className="mb-2 flex gap-1.5">
            {(
              [
                ['checks', 'النتائج'],
                ['guide', 'دليل التكامل مع المنصة'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  tab === id ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                {id === 'guide' && <BookOpen className="size-3" />}
                {label}
              </button>
            ))}
          </div>

          {tab === 'checks' ? (
            <div className="space-y-1.5">
              {diag.issues.length === 0 && (
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                  <CheckCircle2 className="size-3.5" />
                  مفيش مشاكل — الحجم والمحتوى جاهزين للنشر.
                </p>
              )}
              {diag.issues.map((issue, i) => {
                const style = ISSUE_STYLE[issue.level];
                const Icon = style.icon;
                return (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2"
                  >
                    <p className={`flex items-center gap-1.5 text-[11px] font-black ${style.cls}`}>
                      <Icon className="size-3.5 shrink-0" />
                      {issue.title}
                    </p>
                    <p className="mt-0.5 pr-5 text-[10.5px] leading-5 text-slate-400">
                      {issue.detail}
                    </p>
                  </div>
                );
              })}

              {diag.contract && (
                <div className="mt-2 rounded-lg border border-cyan-900/70 bg-cyan-950/30 px-2.5 py-2">
                  <p className="text-[11px] font-black text-cyan-300">
                    عقد التكامل مع المنصة (السلة والطلبات والمنيو الحقيقي)
                  </p>
                  {diag.contract.found.length > 0 && (
                    <p className="mt-1 text-[10.5px] leading-5 text-emerald-300/90">
                      متوفر: {diag.contract.found.join(' · ')}
                    </p>
                  )}
                  {diag.contract.missing.length > 0 ? (
                    <ul className="mt-1 space-y-0.5">
                      {diag.contract.missing.map((m, i) => (
                        <li key={i} className="text-[10.5px] leading-5 text-slate-400">
                          <span className="text-amber-400">ناقص:</span> {m}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[10.5px] leading-5 text-emerald-300">
                      كل عناصر العقد موجودة — الطلبات الحقيقية والمنيو من اللوحة هيشتغلوا.
                    </p>
                  )}
                  <p className="mt-1.5 text-[10px] leading-5 text-slate-500">
                    التفاصيل والأمثلة الجاهزة في تاب «دليل التكامل مع المنصة».
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Integration guide */
            <div className="space-y-2.5 text-[11px] leading-6 text-slate-300">
              <p>
                الموقع بيتعرض كمستند مستقل مع{' '}
                <code className="rounded bg-slate-950 px-1 text-cyan-300">window.RaySite</code> —
                منتجات لوحتك بتتحقن في{' '}
                <code className="rounded bg-slate-950 px-1 text-cyan-300">window.DISHES</code> وزر
                إتمام الطلب بيصير طلب حقيقي على{' '}
                <code className="rounded bg-slate-950 px-1 text-cyan-300">/orders/public</code>.
              </p>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <p className="font-black text-slate-200">١ — تثبيت العناصر على الشاشة المرئية</p>
                  <CopyBtn text={VIEWPORT_SNIPPET} />
                </div>
                <p className="mb-1.5 text-[10.5px] text-slate-400">
                  position:fixed و100vh مش موثوقين جوه المعاينة — استخدم المتغيرات الرسمية أو
                  RaySite.viewport().
                </p>
                <pre
                  dir="ltr"
                  className="overflow-x-auto rounded-md bg-slate-950 p-2 text-[10px] text-emerald-300"
                >
                  {VIEWPORT_SNIPPET}
                </pre>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <p className="font-black text-slate-200">٢ — ربط السلة وإتمام الطلب الحقيقي</p>
                  <CopyBtn text={CART_SNIPPET} />
                </div>
                <pre
                  dir="ltr"
                  className="overflow-x-auto rounded-md bg-slate-950 p-2 text-[10px] text-emerald-300"
                >
                  {CART_SNIPPET}
                </pre>
              </div>

              <p className="text-[10px] leading-5 text-slate-500">
                التوثيق الكامل للعقد في مستودع المنصة:{' '}
                <code className="rounded bg-slate-950 px-1">docs/runtime-contract.md</code>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CodeDiagnostics;

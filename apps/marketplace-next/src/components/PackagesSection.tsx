'use client';

import { useState } from 'react';
import { BadgeCheck, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { apiPath } from '@/lib/api';

/** باقة اشتراك — نسخة خفيفة من SubscriptionPlan للعرض العام. */
export interface SubscriptionPlanLite {
  id: string;
  name: string;
  name_ar?: string | null;
  description?: string | null;
  billing_cycle: string;
  duration_days: number;
  price: number;
  currency: string;
  features?: string;
  is_featured: boolean;
}

interface PackagesSectionProps {
  shopId: string;
  plans: SubscriptionPlanLite[];
}

function errMsg(data: unknown, fallback: string): string {
  const d = data as Record<string, any>;
  return (
    d?.message || d?.error?.message || (typeof d?.error === 'string' ? d.error : '') || fallback
  );
}

const CYCLE_AR: Record<string, string> = {
  weekly: 'أسبوعيًا',
  monthly: 'شهريًا',
  quarterly: 'ربع سنويًا',
  yearly: 'سنويًا',
  custom: 'مخصص',
};

function formatPrice(price: number, currency?: string): string {
  const cur = currency === 'EGP' || !currency ? 'ج.م' : currency;
  return `${price.toLocaleString('ar-EG')} ${cur}`;
}

function parseFeatures(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return arr.map((f) => String(f)).filter(Boolean);
  } catch {}
  return [];
}

/**
 * PackagesSection — باقات الاشتراك في صفحة المتجر (جيم/نوادي/أي نشاط
 * بشاشات اشتراك). الباقات النشطة بتظهر من الراوت العام، والاشتراك بيتسجل
 * كضيف (/public/shops/:id/subscriptions/subscribe) والعميل بيوصل له تأكيد
 * برقم الموبايل — من غير حساب.
 */
export function PackagesSection({ shopId, plans }: PackagesSectionProps) {
  const [planId, setPlanId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const selected = plans.find((p) => p.id === planId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!name.trim() || phone.trim().length < 7) {
      setError('اكتب اسمك ورقم موبايل صحيح عشان نأكد الاشتراك');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(
        apiPath(`/public/shops/${encodeURIComponent(shopId)}/subscriptions/subscribe`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan_id: selected.id,
            plan_name: selected.name_ar || selected.name,
            plan_price: selected.price,
            customer_name: name.trim(),
            customer_phone: phone.trim(),
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errMsg(data, 'فشل تسجيل الاشتراك — حاول تاني'));
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'فشل تسجيل الاشتراك — حاول تاني'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-brand-orange transition-colors';

  return (
    <section className="bg-white rounded-3xl border border-slate-200/70 shadow-card p-5 md:p-6">
      <div className="flex items-center gap-2 mb-1">
        <span className="w-8 h-8 rounded-xl bg-brand-orange-soft flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-brand-orange-dark" />
        </span>
        <h3 className="text-lg md:text-xl font-black text-slate-900">باقات الاشتراك</h3>
      </div>
      <p className="text-xs font-bold text-slate-400 mb-4">
        اختار الباقة المناسبة وسجل بياناتك — والمحل هيتواصل معاك للتأكيد والدفع
      </p>

      {done ? (
        <div className="rounded-2xl bg-green-50 border border-green-200 p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
          <p className="font-black text-green-700">تم تسجيل اشتراكك بنجاح</p>
          <p className="text-xs font-semibold text-green-600/80 mt-2">
            {selected ? `باقة «${selected.name_ar || selected.name}» — ` : ''}المحل هيتواصل معاك
            لتأكيد الاشتراك وترتيب الدفع
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
            {plans.map((p) => {
              const active = planId === p.id;
              const feats = parseFeatures(p.features);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlanId(active ? '' : p.id)}
                  className={`text-right rounded-2xl border-2 p-4 transition-all ${
                    active
                      ? 'border-brand-orange bg-brand-orange-soft/40 shadow-card'
                      : 'border-slate-200 bg-white hover:border-brand-orange/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-black text-slate-900 text-sm">{p.name_ar || p.name}</span>
                    {p.is_featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[10px] font-black shrink-0">
                        <BadgeCheck className="w-3 h-3" />
                        الأكثر اختيارًا
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-black text-brand-orange-dark">
                      {formatPrice(p.price, p.currency)}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      / {CYCLE_AR[p.billing_cycle] || p.billing_cycle}
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-xs font-semibold text-slate-500 mt-1.5 leading-relaxed">
                      {p.description}
                    </p>
                  )}
                  {feats.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {feats.slice(0, 5).map((f, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-1.5 text-[11px] font-bold text-slate-600"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-brand-orange mt-0.5 shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                </button>
              );
            })}
          </div>

          {/* بيانات الاشتراك — تظهر بعد اختيار باقة */}
          {selected && (
            <form onSubmit={submit} className="rounded-2xl bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-black text-slate-500">
                اشتراك في باقة «{selected.name_ar || selected.name}» —{' '}
                {formatPrice(selected.price, selected.currency)}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="اسمك"
                  className={inputCls}
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="01xxxxxxxxx"
                  className={inputCls}
                />
              </div>
              {error && <p className="text-xs font-black text-red-500">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-brand-gradient text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'جاري التسجيل...' : 'تسجيل الاشتراك'}
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

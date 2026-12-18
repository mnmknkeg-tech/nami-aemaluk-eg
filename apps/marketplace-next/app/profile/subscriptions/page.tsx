'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgePercent, CalendarRange, RefreshCw, Store } from 'lucide-react';
import { api, extractList } from '@/lib/api';

interface MySubscription {
  id: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
  shopLogo: string;
  planName: string;
  billingCycle: string;
  price: number;
  currency: string;
  startDate: string;
  endDate: string;
  status: string;
  paymentStatus: string;
  autoRenew: boolean;
}

const STATUS_STYLES: Record<string, { label: string; cls: string }> = {
  active: {
    label: 'نشط',
    cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  },
  trial: {
    label: 'فترة تجريبية',
    cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  },
  frozen: {
    label: 'مجمّد',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  },
  pending: {
    label: 'قيد التفعيل',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  },
  expired: {
    label: 'منتهي',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  },
  cancelled: { label: 'ملغي', cls: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400' },
};

const CYCLE_LABELS: Record<string, string> = {
  monthly: 'شهري',
  yearly: 'سنوي',
  quarterly: 'ربع سنوي',
  weekly: 'أسبوعي',
  custom: 'مخصص',
};

function cycleLabel(cycle: string): string {
  return CYCLE_LABELS[cycle] || cycle;
}

/** «اشتراكاتي» — عضويات العميل في المتاجر (جيم، نادي، خدمات دورية...). */
export default function SubscriptionsPage() {
  const [subs, setSubs] = useState<MySubscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/me/subscriptions');
        setSubs(extractList<MySubscription>(res));
      } catch {
        setSubs([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[0, 1].map((i) => (
          <div key={i} className="h-32 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        ))}
      </div>
    );
  }

  if (subs.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-10 text-center">
        <BadgePercent className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          لا توجد اشتراكات بعد
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold mb-6 max-w-md mx-auto leading-relaxed">
          المتاجر اللي بتقدم اشتراكات عضوية (باقات شهرية أو سنوية) هتظهر اشتراكاتك فيها هنا مع حالة
          كل اشتراك وتاريخ تجديده.
        </p>
        <Link
          href="/dalil"
          className="inline-flex items-center gap-2 px-6 py-3 bg-brand-cyan text-black rounded-lg font-bold hover:bg-cyan-400 transition-colors"
        >
          <Store className="w-4 h-4" />
          ابدأ التسوق
        </Link>
      </div>
    );
  }

  const activeCount = subs.filter((s) => s.status === 'active' || s.status === 'trial').length;

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-5 text-white flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-cyan/20 flex items-center justify-center">
            <BadgePercent className="w-6 h-6 text-brand-cyan" />
          </div>
          <div>
            <div className="text-2xl font-black">
              {activeCount} <span className="text-sm font-bold text-white/60">اشتراك نشط</span>
            </div>
            <div className="text-xs text-white/60 font-semibold">
              من إجمالي {subs.length} {subs.length === 1 ? 'اشتراك' : 'اشتراكات'}
            </div>
          </div>
        </div>
        <BadgePercent className="w-8 h-8 text-white/20" />
      </div>

      <div className="space-y-4">
        {subs.map((sub) => {
          const status = STATUS_STYLES[sub.status] || {
            label: sub.status,
            cls: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
          };
          return (
            <div
              key={sub.id}
              className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  {sub.shopLogo ? (
                    <img
                      src={sub.shopLogo}
                      alt={sub.shopName}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-brand-cyan/10 flex items-center justify-center text-brand-cyan font-black">
                      {(sub.shopName || '؟').charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="font-black text-slate-900 dark:text-white">{sub.planName}</div>
                    <Link
                      href={`/shop/${sub.shopSlug}`}
                      className="text-xs text-slate-500 dark:text-slate-400 font-semibold hover:text-brand-cyan transition-colors"
                    >
                      {sub.shopName}
                    </Link>
                  </div>
                </div>
                <span className={`text-[11px] font-black rounded-full px-3 py-1 ${status.cls}`}>
                  {status.label}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400 font-bold mb-0.5">الباقة</div>
                  <div className="text-xs font-black text-slate-700 dark:text-slate-200">
                    {cycleLabel(sub.billingCycle)}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400 font-bold mb-0.5">السعر</div>
                  <div className="text-xs font-black text-slate-700 dark:text-slate-200">
                    {sub.price} {sub.currency === 'EGP' ? 'ج.م' : sub.currency}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400 font-bold mb-0.5">يبدأ</div>
                  <div className="text-xs font-black text-slate-700 dark:text-slate-200">
                    {sub.startDate ? new Date(sub.startDate).toLocaleDateString('ar-EG') : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400 font-bold mb-0.5">ينتهي</div>
                  <div className="text-xs font-black text-slate-700 dark:text-slate-200">
                    {sub.endDate ? new Date(sub.endDate).toLocaleDateString('ar-EG') : '—'}
                  </div>
                </div>
              </div>

              {sub.autoRenew && (
                <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-brand-cyan">
                  <RefreshCw className="w-3.5 h-3.5" />
                  تجديد تلقائي مفعّل
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-400 font-semibold flex items-center gap-1.5">
        <CalendarRange className="w-3.5 h-3.5" />
        تواريخ التجديد والأسعار من إعدادات كل متجر — للتغيير تواصل مع المتجر مباشرة.
      </p>
    </div>
  );
}

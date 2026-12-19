'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Wallet,
  Loader2,
  ChevronDown,
  Gift,
  History,
  Store,
  Sparkles,
  Stamp,
  Download,
} from 'lucide-react';
import { api, extractList } from '@/lib/api';

interface MyLoyaltyCard {
  customerId: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
  shopLogo: string;
  points: number;
  loyaltyEnabled: boolean;
  pointsPerCurrency: number;
  minRedeemPoints: number;
  /** أختام كروت الختم من اللوحة: cardId → عدد الأختام */
  stamps?: Record<string, number>;
  /** كروت الختم الحقيقية كما ضبطها التاجر في اللوحة (من إعدادات الولاء). */
  cards?: StampCardDef[];
  updatedAt: string;
}

type StampCardDef = {
  id: string;
  title: string;
  totalStamps: number;
  rewardText?: string;
  minSpendPerStamp?: number;
  color?: string;
};

interface LedgerEntry {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}

/** تعريفات كروت الختم الاحتياطية — نفس معرفات ونسخة اللوحة (DEFAULT_CARDS).
 * الأهم: كل بطاقة متجر بتجي من /me/loyalty معايا كروت التاجر الحقيقية
 * (card.cards) — بنستخدمها أولًا، والثابتة دي احتياط للبطاقات القديمة. */
const STAMP_CARDS: {
  id: string;
  title: string;
  totalStamps: number;
  rewardText: string;
  minSpendPerStamp: number;
  color: string;
}[] = [
  {
    id: 'card_coffee',
    title: 'كارت المشروبات والأختام',
    totalStamps: 6,
    rewardText: 'مشروب مجاني من اختيارك',
    minSpendPerStamp: 50,
    color: 'bg-amber-500',
  },
  {
    id: 'card_shopping',
    title: 'كارت التسوق الذهبي',
    totalStamps: 10,
    rewardText: 'خصم 100 ج.م فوري على الطلب',
    minSpendPerStamp: 200,
    color: 'bg-indigo-500',
  },
  {
    id: 'card_vip',
    title: 'كارت الولاء الماسي VIP',
    totalStamps: 8,
    rewardText: 'خصم 20% على إجمالي الفاتورة',
    minSpendPerStamp: 150,
    color: 'bg-emerald-500',
  },
];

const REASON_LABELS: Record<string, string> = {
  'earn:order': 'نقاط طلب',
  signup: 'نقاط التسجيل',
  redeem: 'استبدال نقاط',
  manual: 'تعديل يدوي',
};

function reasonLabel(reason: string): string {
  return REASON_LABELS[reason] || reason || 'حركة نقاط';
}

/**
 * «نقاطي وبطاقات الولاء» — محفظة العميل في التطبيق.
 * كل بطاقة = عضوية الولاء عند متجر: الرصيد + معدل الكسب + سجل الحركات.
 * الرابط /profile/loyalty?shop=<shopId> يفتح بطاقة متجر معين مباشرة
 * (يستخدمها التاجر من QR البطاقة الرقمية أو مشاركة الرابط).
 */
function LoyaltyWallet() {
  const [cards, setCards] = useState<MyLoyaltyCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string>('');
  const [ledger, setLedger] = useState<Record<string, LedgerEntry[]>>({});
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const focusRef = useRef<HTMLDivElement | null>(null);
  const searchParams = useSearchParams();
  const focusShop = searchParams.get('shop');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/me/loyalty');
        setCards(extractList<MyLoyaltyCard>(res));
      } catch {
        setCards([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // الرابط المباشر لبطاقة متجر: فتحها وتثبيت الأنظار عليها
  useEffect(() => {
    if (!loading && focusShop && cards.some((c) => c.shopId === focusShop)) {
      setExpanded(focusShop);
      setTimeout(
        () => focusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        150
      );
    }
  }, [loading, focusShop, cards]);

  const toggleCard = async (shopId: string) => {
    if (expanded === shopId) {
      setExpanded('');
      return;
    }
    setExpanded(shopId);
    if (!ledger[shopId]) {
      setLedgerLoading(true);
      try {
        const res = await api.get(`/me/loyalty/ledger?shopId=${encodeURIComponent(shopId)}`);
        setLedger((prev) => ({ ...prev, [shopId]: extractList<LedgerEntry>(res) }));
      } catch {
        setLedger((prev) => ({ ...prev, [shopId]: [] }));
      } finally {
        setLedgerLoading(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[0, 1].map((i) => (
          <div key={i} className="h-40 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-10 text-center">
        <Gift className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          لا توجد بطاقات ولاء بعد
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold mb-6 max-w-md mx-auto leading-relaxed">
          اتسوق من المتاجر اللي عندها برنامج ولاء — كل ما تطلب، هتتراكم نقاطك وهتلاقي بطاقاتك وكل
          نقاطك هنا في محفظتك.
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

  const totalPoints = cards.reduce((sum, c) => sum + (c.points || 0), 0);

  return (
    <div className="space-y-5">
      {/* ملخص المحفظة */}
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-5 text-white flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-400/20 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-black">
              {totalPoints.toLocaleString('ar-EG')}{' '}
              <span className="text-sm font-bold text-white/60">نقطة</span>
            </div>
            <div className="text-xs text-white/60 font-semibold">
              إجمالي نقاطك في {cards.length} {cards.length === 1 ? 'متجر' : 'متاجر'}
            </div>
          </div>
        </div>
        <Wallet className="w-8 h-8 text-white/20" />
      </div>

      {/* نزّل التطبيق — من مكانك على موبايلك */}
      <Link
        href="/download"
        className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-brand-cyan/40 bg-brand-cyan/5 text-brand-cyan text-sm font-bold hover:bg-brand-cyan/10 transition-colors"
      >
        <Download className="w-4 h-4" />
        نزّل تطبيق «من مكانك» على موبايلك — نقاطك وبطاقاتك معاك دايمًا
      </Link>

      {/* البطاقات */}
      {cards.map((card) => {
        const isOpen = expanded === card.shopId;
        const isFocused = focusShop === card.shopId;
        const stampDefs =
          Array.isArray(card.cards) && card.cards.length > 0 ? card.cards : STAMP_CARDS;
        // الكروت بتاعة المتجر تظهر دايمًا لما تكون مسجلة — حتى بصفر أختام
        // (زي أي تطبيق ولاء: بتشوف الكارت والتقدم فيه من أول لحظة).
        const hasStampCards = stampDefs.length > 0;
        return (
          <div
            key={card.customerId}
            ref={isFocused ? focusRef : undefined}
            className={`rounded-2xl overflow-hidden border transition-all ${
              isFocused
                ? 'border-amber-400 ring-2 ring-amber-400/40'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            {/* وجه البطاقة — ستايل بطاقة الولاء؛ الضغط يفتح/يقفل التفاصيل */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => toggleCard(card.shopId)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') toggleCard(card.shopId);
              }}
              className="relative bg-gradient-to-bl from-slate-900 via-slate-800 to-brand-black p-5 text-white cursor-pointer select-none"
            >
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-3">
                  {card.shopLogo ? (
                    <img
                      src={card.shopLogo}
                      alt={card.shopName}
                      className="w-11 h-11 rounded-xl object-cover border border-white/20 bg-white"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-brand-cyan/20 flex items-center justify-center text-brand-cyan font-black text-lg">
                      {(card.shopName || '؟').charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="font-black">{card.shopName}</div>
                    <div className="text-[11px] text-white/50 font-bold flex items-center gap-1">
                      <Wallet className="w-3 h-3" />
                      بطاقة ولاء
                      {!card.loyaltyEnabled && (
                        <span className="text-white/40">• البرنامج موقوف حاليًا</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-3xl font-black text-amber-400">
                    {(card.points || 0).toLocaleString('ar-EG')}
                  </div>
                  <div className="text-[11px] font-bold text-white/60">نقطة</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold bg-white/10 rounded-full px-3 py-1">
                  {card.pointsPerCurrency || 0} نقطة / 1 ج.م
                </span>
                {card.minRedeemPoints > 0 && (
                  <span className="text-[11px] font-bold bg-white/10 rounded-full px-3 py-1">
                    الاستبدال من {card.minRedeemPoints.toLocaleString('ar-EG')} نقطة
                  </span>
                )}
                {card.shopSlug && (
                  <Link
                    href={`/shop/${card.shopSlug}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-[11px] font-bold bg-brand-cyan/20 text-brand-cyan rounded-full px-3 py-1 hover:bg-brand-cyan/30 transition-colors"
                  >
                    زيارة المتجر
                  </Link>
                )}
                <span className="text-[11px] font-bold text-white/40 mr-auto flex items-center gap-1">
                  اضغط لعرض التفاصيل
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </span>
              </div>
            </div>

            {/* التفاصيل: أختام كروت الختم + سجل النقاط */}
            <div className="bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700">
              {isOpen && hasStampCards && (
                <div className="px-5 pt-4 space-y-3">
                  {stampDefs
                    .filter((def) => (def.totalStamps || 0) > 0)
                    .map((def) => {
                      const count = card.stamps?.[def.id] || 0;
                      const done = count >= def.totalStamps;
                      return (
                        <div
                          key={def.id}
                          className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <Stamp
                                className={`w-4 h-4 ${done ? 'text-emerald-500' : 'text-amber-500'}`}
                              />
                              <span className="text-sm font-black text-slate-900 dark:text-white">
                                {def.title}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] font-black rounded-full px-2.5 py-1 ${done ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400'}`}
                            >
                              {done
                                ? 'مكتمل — استبدل مكافأتك!'
                                : `${count.toLocaleString('ar-EG')} من ${def.totalStamps}`}
                            </span>
                          </div>
                          {/* ختم به ختم — filled بحسب عدّاد التاجر من اللوحة */}
                          <div className="flex flex-wrap gap-1.5 mb-2.5">
                            {Array.from({ length: def.totalStamps }).map((_, i) => (
                              <span
                                key={i}
                                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-black ${
                                  i < count
                                    ? `${def.color?.startsWith('bg-') ? def.color : 'bg-amber-500'} border-transparent text-white`
                                    : 'border-dashed border-slate-300 dark:border-slate-600 text-slate-300 dark:text-slate-600'
                                }`}
                              >
                                {i < count ? '✓' : i + 1}
                              </span>
                            ))}
                          </div>
                          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            المكافأة: {def.rewardText || 'هدية من المتجر'}
                            {def.minSpendPerStamp
                              ? ` • كل ختم بـ ${def.minSpendPerStamp} ج.م شراء`
                              : ''}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
              <button
                onClick={() => toggleCard(card.shopId)}
                className="w-full flex items-center justify-between px-5 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <History className="w-4 h-4 text-brand-cyan" />
                  سجل النقاط
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4">
                  {ledgerLoading && !ledger[card.shopId] ? (
                    <div className="flex items-center justify-center py-6 text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  ) : (ledger[card.shopId] || []).length === 0 ? (
                    <p className="text-center text-sm text-slate-400 font-semibold py-4">
                      لا توجد حركات نقاط بعد — اطلب من المتجر وابدأ بجمع النقاط
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {ledger[card.shopId].map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900 rounded-lg"
                        >
                          <div>
                            <div
                              className={`text-sm font-black ${
                                entry.delta > 0 ? 'text-green-600' : 'text-red-500'
                              }`}
                            >
                              {entry.delta > 0 ? '+' : ''}
                              {entry.delta.toLocaleString('ar-EG')} نقطة
                            </div>
                            <div className="text-[11px] text-slate-400 font-semibold">
                              {reasonLabel(entry.reason)} • الرصيد بعد:{' '}
                              {entry.balanceAfter.toLocaleString('ar-EG')}
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-400 font-semibold">
                            {new Date(entry.createdAt).toLocaleDateString('ar-EG')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function LoyaltyPage() {
  return (
    <Suspense
      fallback={<div className="h-40 bg-slate-200 dark:bg-slate-700 rounded-2xl animate-pulse" />}
    >
      <LoyaltyWallet />
    </Suspense>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Download,
  Smartphone,
  Share2,
  PlusSquare,
  Wallet,
  BadgePercent,
  ShoppingBag,
  MapPin,
  CheckCircle2,
  QrCode,
} from 'lucide-react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/**
 * صفحة تنزيل تطبيق «من مكانك» — PWA أولًا (تثبيت مباشر من المتصفح بضغطة
 * واحدة)، وأماكن المتاجر (Google Play / App Store) جاهزة للتغليف — راجع
 * docs/play-store-twa.md لخطوات النشر بعد التغليف بـ TWA.
 */
export default function DownloadPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setInstalled(checkStandalone());

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
    } finally {
      setInstalling(false);
      setDeferredPrompt(null);
    }
  };

  const canInstall = !!deferredPrompt && !installed;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* Hero */}
      <div className="bg-gradient-to-bl from-slate-900 via-slate-800 to-brand-black text-white py-14 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-brand-cyan/20 flex items-center justify-center mb-5">
            <Smartphone className="w-10 h-10 text-brand-cyan" />
          </div>
          <h1 className="text-3xl md:text-4xl font-black mb-3">نزّل تطبيق «من مكانك»</h1>
          <p className="text-white/70 font-semibold leading-relaxed mb-8 max-w-xl mx-auto">
            نقاطك وبطاقات ولائك واشتراكاتك وطلباتك — كلها معاك على موبايلك. ثبّت التطبيق دلوقتي
            بضغطة واحدة، بدون انتظار متاجر التطبيقات.
          </p>

          {installed ? (
            <div className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500/20 text-emerald-400 font-black">
              <CheckCircle2 className="w-5 h-5" />
              التطبيق مثبت عندك بالفعل — افتحه من شاشة موبايلك الرئيسية
            </div>
          ) : canInstall ? (
            <button
              onClick={handleInstall}
              disabled={installing}
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-brand-cyan text-black text-lg font-black hover:bg-cyan-400 transition-colors disabled:opacity-60"
            >
              <Download className="w-5 h-5" />
              {installing ? 'جاري التثبيت...' : 'تثبيت التطبيق الآن'}
            </button>
          ) : (
            <div className="inline-flex flex-col items-center gap-3">
              <div className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 font-bold text-white/80">
                <QrCode className="w-5 h-5" />
                ثبّت من قائمة المتصفح: «تثبيت التطبيق» / «إضافة إلى الشاشة الرئيسية»
              </div>
              <p className="text-white/50 text-xs font-semibold">
                الخطوات بالتفصيل تحت حسب نوع موبايلك
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        {/* خطوات التثبيت اليدوي */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Smartphone className="w-5 h-5 text-brand-cyan" />
              <h2 className="font-black text-slate-900 dark:text-white">أندرويد (كروم)</h2>
            </div>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 font-semibold list-decimal pr-5">
              <li>افتح موقع من مكانك من متصفح كروم</li>
              <li>اضغط قائمة النقاط الثلاثة (⋮) فوق</li>
              <li>اختَر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»</li>
              <li>أكِّد — والتطبيق هيظهر بأيقونته على موبايلك</li>
            </ol>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Share2 className="w-5 h-5 text-brand-cyan" />
              <h2 className="font-black text-slate-900 dark:text-white">آيفون (سفاري)</h2>
            </div>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 font-semibold list-decimal pr-5">
              <li>افتح موقع من مكانك من متصفح سفاري</li>
              <li>اضغط زر المشاركة (مربع والسهم لفوق)</li>
              <li>اختَر «إضافة إلى الشاشة الرئيسية»</li>
              <li>اضغط «إضافة» — والتطبيق هيظهر مع تطبيقاتك</li>
            </ol>
          </div>
        </div>

        {/* المتاجر — جاهزة للتغليف */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <h2 className="font-black text-slate-900 dark:text-white mb-4">من متاجر التطبيقات</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                Google Play
              </div>
              <span className="text-[11px] font-black rounded-full px-3 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
                قريبًا
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">App Store</div>
              <span className="text-[11px] font-black rounded-full px-3 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
                قريبًا
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-semibold mt-3">
            نسخة الويب المثبتة نفس التطبيق بالظبط — نفس الأيقونة ونفس الشاشة الكاملة وبدون شريط
            متصفح، وكل ما تتغلف للمتاجر هنحط الروابط هنا.
          </p>
        </div>

        {/* إيه اللي جوا التطبيق */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <h2 className="font-black text-slate-900 dark:text-white mb-4">إيه اللي جوّه التطبيق؟</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Wallet, label: 'نقاطي وبطاقات الولاء', href: '/profile/loyalty' },
              { icon: BadgePercent, label: 'اشتراكاتي', href: '/profile/subscriptions' },
              { icon: ShoppingBag, label: 'طلباتي وتتبعها', href: '/profile/orders' },
              { icon: MapPin, label: 'عناويني المحفوظة', href: '/profile/addresses' },
            ].map(({ icon: Icon, label, href }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center hover:border-brand-cyan transition-colors"
              >
                <Icon className="w-6 h-6 text-brand-cyan" />
                <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="text-center pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-brand-black text-white rounded-xl font-bold hover:bg-slate-800 transition-colors"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

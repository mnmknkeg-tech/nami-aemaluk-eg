'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  ShoppingBag,
  Star,
  Store,
} from 'lucide-react';
import { getShopAppBranding, type Shop, type Product } from '@/lib/services';
import { apiPath } from '@/lib/api';
import { trackShopVisit } from '@/lib/visitSession';
import { ShopProducts } from '@/components/ShopProducts';
import { ShopCard } from '@/components/ShopCard';
import {
  getMerchantExternalUrl,
  MERCHANT_LINK_TARGET,
  MERCHANT_LINK_REL,
} from '@/market/lib/merchantUrl';
import ShareButton from '@/components/ShareButton';
import { FollowButton } from '@/components/FollowButton';
import { ReviewsSection } from '@/components/ReviewsSection';
import { BookingsSection, type BookingServiceLite } from '@/components/BookingsSection';
import { PackagesSection, type SubscriptionPlanLite } from '@/components/PackagesSection';
import { PrescriptionSection } from '@/components/PrescriptionSection';

/**
 * UnifiedShopView — الثيم الموحد لتطبيق "من مكانك".
 *
 * كل المتاجر جوّه التطبيق بتظهر بنفس الهوية: خلفية كريمي دافئة، كروت بيضاء
 * مدوّرة، أزرار برتقالية — بعيد تمامًا عن ثيم موقع التاجر الأصلي (الشكل
 * الأصلي بيتفتح من نطاق التاجر المنفصل: زر «الموقع الرسمي» هنا أو pin
 * الخريطة للتاجر المنشور).
 *
 * محتوى التاجر (البنر، اللوجو، المنتجات) بيفضل بتاعه — لكن الإطار والألوان
 * كلها بتاعة التطبيق عشان هوية واحدة وثيم واحد.
 */

interface UnifiedShopViewProps {
  shop: Shop;
  products: Product[];
  /** خريطة المتجر النشطة — إن أعدّها التاجر من محرر الخريطة. */
  /** هل التاجر عنده موقع منشور؟ ساعتها بنضيف زر «الموقع الرسمي» يفتح الشكل الأصلي. */
  hasOfficialSite?: boolean;
  /** متاجر مقترحة تظهر آخر الصفحة — نفس النشاط أولاً. */
  suggestions?: Shop[];
}

export function UnifiedShopView({
  shop,
  products,
  hasOfficialSite,
  suggestions,
}: UnifiedShopViewProps) {
  const router = useRouter();

  // تتبع زيارة المتجر من التطبيق — جلسة واحدة لكل زيارة (الباكند بيمنع التكرار).
  useEffect(() => {
    if (shop?.id) trackShopVisit(shop.id, 'app');
  }, [shop?.id]);

  const design = (shop.pageDesign || {}) as Record<string, any>;
  const appBranding = getShopAppBranding(shop);
  const bannerUrl: string | undefined =
    design.bannerUrl || appBranding.banner || shop.coverImage || shop.banner;
  const bannerIsVideo: boolean = Boolean(design.bannerIsVideo);
  const logoUrl: string | undefined =
    shop.logo || shop.logoUrl || design.logoUrl || appBranding.logo;

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/');
  };

  const locationLabel = [shop.city, shop.district].filter(Boolean).join(' - ');

  // ─── أقسام النشاط: الحجز / الاشتراكات / الروشتة ───
  // البيانات بتتقرا من الراوتات العامة (خدمات الحجز بالـ slug والباقات بمعرف
  // المتجر)، والقسم بيظهر لو عنده محتوى فعلي — فتاجر بيعمل أكتر من نشاط
  // (دكتور + متجر + جيم) هيشوف الأقسام الثلاثة جنب بعض في نفس الصفحة.
  const [services, setServices] = useState<BookingServiceLite[] | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlanLite[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(apiPath(`/bookings/public/services?slug=${encodeURIComponent(shop.slug || '')}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        // /bookings/public/services بيرجّع {data:{services:[…],settings:…}}
        const payload = d?.data;
        setServices(
          Array.isArray(payload)
            ? payload
            : Array.isArray(payload?.services)
              ? payload.services
              : []
        );
      })
      .catch(() => {
        if (alive) setServices([]);
      });
    if (shop.id) {
      fetch(apiPath(`/public/shops/${encodeURIComponent(shop.id)}/subscriptions/plans`))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive) setPlans(Array.isArray(d?.data) ? d.data : []);
        })
        .catch(() => {
          if (alive) setPlans([]);
        });
    } else if (alive) {
      setPlans([]);
    }
    return () => {
      alive = false;
    };
  }, [shop.id, shop.slug]);

  const hasServices = (services?.length ?? 0) > 0;
  const hasPlans = (plans?.length ?? 0) > 0;
  // ─── النشاط هو اللي بيسمح بالأقسام، ومحتوى اللوحة هو اللي بيظهرها ───
  // قيم النشاط نصوص عربية من الاونبوردنج («مطعم / كافيه»، «حجوزات ومواعيد»،
  // «صيدلية / مستحضرات»...) — بنمشي على الكلمات المفتاحية.
  const activityText = (shop.activity || '').trim();
  // نشاط المطاعم/الكافيهات: منيو ومنتجات فقط — مفيش حجز ولا باقات حتى لو
  // فيه بيانات حجز/باقات في اللوحة (بيانات تجريبية أو وحدة مفعلة افتراضيًا).
  const isFoodActivity =
    /مطعم|كافيه|مقهى|حلويات|أكل|اكل|فطور|مشويات|بيتزا|برجر/.test(activityText) ||
    shop.category === 'RESTAURANT';
  // نشاط الحجز (عيادات/دكتور/صالون/جيم/نادي/سبا/برنامج إدارة حجوزات) —
  // قسم الحجز ظاهر دايمًا: بخدمات التاجر لو معرفها، وطلب زيارة سريع لو لأ.
  const isBookingActivity = /حجز|حجوزات|موعد|مواعيد|عياد|دكتور|صالون|جيم|نادي|سبا|كشف/.test(
    activityText
  );
  // نشاط الصيدلية — قسم إرسال الروشتة
  const isPharmacy = /صيدلي|مستحضر|روشت/.test(activityText);
  // الحجز: نشاط حجز → ظاهر دايمًا؛ غير كده يظهر بس لو التاجر فعلاً ضاف
  // خدمات حجز من اللوحة (ومش نشاط مطعم) — مربوط باللوحة تلقائيًا.
  const showBooking = !isFoodActivity && (isBookingActivity || hasServices);
  // الباقات: تظهر بس بمحتوى فعلي من اللوحة (باقات نشطة) — ومش لنشاط مطعم.
  const showPackages = !isFoodActivity && hasPlans;
  // المنتجات: تظهر بالمنتجات، وحالة «لا توجد منتجات» بس لو مفيش أي قسم
  // نشاط تاني — عشان صفحة الدكتور/الجيم متبوظش ببوكس فاضي.
  const showProductsSection = products.length > 0 || (!showBooking && !showPackages && !isPharmacy);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-gradient-to-b from-brand-orange-soft/70 via-brand-cream to-brand-cream text-brand-ink"
    >
      {/* ─── الشريط العلوي بهوية التطبيق ─── */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 md:px-6 h-14 flex items-center gap-3">
          <button
            onClick={goBack}
            aria-label="رجوع"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-brand-orange-soft flex items-center justify-center transition-colors shrink-0"
          >
            <ArrowRight className="w-5 h-5 text-slate-700" />
          </button>
          <h1 className="flex-1 min-w-0 font-black text-sm md:text-base truncate text-slate-900">
            {shop.name || 'متجر'}
          </h1>
          {/* ختم هوية التطبيق — المتجر داخل «من مكانك» */}
          <Link
            href="/"
            className="flex items-center gap-1.5 shrink-0 px-2.5 py-1.5 rounded-xl bg-brand-orange-soft/70 hover:bg-brand-orange-soft transition-colors"
            title="من مكانك"
          >
            <img src="/brand/logo.png" alt="من مكانك" className="w-5 h-5 rounded-md object-cover" />
            <span className="hidden sm:inline text-[10px] font-black text-brand-orange-dark">
              من مكانك
            </span>
          </Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4 md:py-6 space-y-3 sm:space-y-4 md:space-y-5">
        {/* ─── البنر + اللوجو: تركيبة موحدة نظيفة لكل المتاجر ─── */}
        <div className="relative rounded-3xl overflow-hidden shadow-card bg-slate-200 h-40 sm:h-48 md:h-64">
          {bannerUrl ? (
            bannerIsVideo ? (
              <video
                src={bannerUrl}
                autoPlay
                muted
                loop
                playsInline
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <Image
                src={bannerUrl}
                alt={shop.name || 'متجر'}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 1024px"
                className="object-cover"
              />
            )
          ) : (
            /* بديل البنر: تدرج الهوية بتاعة التطبيق مع أيقونة متجر شفافة */
            <div className="absolute inset-0 bg-brand-gradient">
              <Store
                className="absolute -bottom-6 -left-6 w-40 h-40 text-white/15"
                strokeWidth={1.2}
              />
              <Store
                className="absolute top-6 right-10 w-16 h-16 text-white/10"
                strokeWidth={1.2}
              />
            </div>
          )}
          {/* تدرّج خفيف أسفل البنر يبرز اللوجو */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
          {/* اللوجو: كارت أبيض مدوّر قاعد على حافة البنر — نفس تركيبة كارت المتجر في التطبيق */}
          <div className="absolute bottom-4 right-4 w-[72px] h-[72px] sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-2xl bg-white border border-white/60 shadow-lg p-1 flex items-center justify-center overflow-hidden">
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt={shop.name || 'متجر'}
                width={96}
                height={96}
                className="object-cover w-full h-full rounded-xl"
              />
            ) : (
              <Store className="w-9 h-9 text-brand-orange" />
            )}
          </div>
          {shop.isVerified && (
            <div className="absolute top-4 left-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 shadow text-[11px] font-black text-brand-orange-dark">
              <Star className="w-3.5 h-3.5 fill-brand-orange text-brand-orange" />
              متجر موثّق
            </div>
          )}
        </div>

        {/* ─── كارت معلومات المتجر ─── */}
        <section className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-card p-4 sm:p-5 md:p-6">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900">
              {shop.name}
            </h2>
            {shop.isVerified && (
              <span className="w-5 h-5 rounded-full bg-brand-gradient flex items-center justify-center shrink-0">
                <Star className="w-3 h-3 text-white fill-white" />
              </span>
            )}
          </div>

          {(appBranding.appBio || shop.bio) && (
            <p className="text-sm font-semibold text-slate-500 leading-relaxed mb-4 max-w-2xl">
              {appBranding.appBio || shop.bio}
            </p>
          )}

          {/* معلومات سريعة — شيبس بهوية التطبيق */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {locationLabel && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-orange-soft text-brand-orange-dark text-xs font-black">
                <MapPin className="w-3.5 h-3.5" />
                {locationLabel}
              </span>
            )}
            {shop.rating != null && shop.rating > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-600 text-xs font-black">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {shop.rating.toFixed(1)}
                {shop.reviewCount ? ` (${shop.reviewCount})` : ''}
              </span>
            )}
            {shop.followerCount != null && shop.followerCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-black">
                {shop.followerCount} متابع
              </span>
            )}
            {products.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-black">
                <ShoppingBag className="w-3.5 h-3.5" />
                {products.length} منتج
              </span>
            )}
          </div>

          {/* أزرار التواصل — نفس ستايل التطبيق */}
          <div className="flex flex-wrap items-center gap-2">
            {/* زر المتابعة بمحاذاة ارتفاع باقي الأزرار */}
            <div className="[&>button]:h-11 [&>button]:px-5 [&>button]:rounded-xl [&>button]:text-sm">
              <FollowButton shopId={shop.id} shopSlug={shop.slug} />
            </div>
            {shop.phone && (
              <a
                href={`tel:${shop.phone}`}
                aria-label="اتصل"
                title="اتصل"
                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-brand-orange-soft flex items-center justify-center transition-colors"
              >
                <Phone className="w-5 h-5 text-slate-700" />
              </a>
            )}
            {shop.whatsapp && (
              <a
                href={`https://wa.me/${shop.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="واتساب"
                title="واتساب"
                className="w-11 h-11 rounded-xl bg-green-50 hover:bg-green-100 flex items-center justify-center transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-green-500" />
              </a>
            )}
            <ShareButton
              path={`/shop/${shop.slug}`}
              title={shop.name}
              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-brand-orange-soft flex items-center justify-center transition-colors"
              iconClassName="w-5 h-5 text-slate-700"
            />
            {/* الرابط العام الحقيقي لموقع التاجر (دومين فرعي/مخصص من منشئ
                الصفحات) — الزر الصريح هو الوحيد الذي يفتح موقع التاجر
                المنشور خارج Marketplace. كل التنقلات الأخرى تظل داخل
                صفحة المتجر الموحدة بهوية من مكانك. */}
            {hasOfficialSite && (
              <a
                href={getMerchantExternalUrl(shop.slug)}
                target={MERCHANT_LINK_TARGET}
                rel={MERCHANT_LINK_REL}
                className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl border-2 border-brand-orange/30 text-brand-orange-dark text-xs font-black hover:bg-brand-orange-soft transition-colors"
              >
                <Globe className="w-4 h-4" />
                الموقع الرسمي
              </a>
            )}
          </div>
        </section>

        {/* ─── خريطة المتجر التفاعلية ─── */}

        {/* ─── الحجز — لأنشاط الحجز (عيادات/جيم/صالونات) أو تاجر ضاف خدمات ─── */}
        {showBooking && (
          <BookingsSection shopId={shop.id} shopSlug={shop.slug} services={services ?? []} />
        )}

        {/* ─── باقات الاشتراك — بس لو التاجر عرف باقات من لوحته ─── */}
        {showPackages && plans && <PackagesSection shopId={shop.id} plans={plans} />}

        {/* ─── المنتجات ─── */}
        {showProductsSection && (
          <section className="bg-white rounded-3xl border border-slate-200/70 shadow-card p-5 md:p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="flex items-center gap-2 text-lg md:text-xl font-black text-slate-900">
                <span className="w-8 h-8 rounded-xl bg-brand-orange-soft flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-brand-orange-dark" />
                </span>
                المنتجات
                {products.length > 0 && (
                  <span className="text-xs font-black text-slate-400">({products.length})</span>
                )}
              </h3>
              <Link
                href="/dalil"
                className="text-xs font-black text-brand-orange-dark hover:underline"
              >
                استكشف متاجر تانية
              </Link>
            </div>

            {products.length > 0 ? (
              <ShopProducts products={products} primaryColor="#F97316" />
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-brand-orange-soft flex items-center justify-center mx-auto mb-4">
                  <Store className="w-8 h-8 text-brand-orange" />
                </div>
                <p className="font-black text-slate-700">لا توجد منتجات بعد</p>
                <p className="text-xs font-semibold text-slate-400 mt-1.5">
                  كل منتجات المتجر هتظهر هنا بألوان التطبيق الموحدة
                </p>
              </div>
            )}
          </section>
        )}

        {/* ─── الروشتة — محلات الصيدلية ─── */}
        {isPharmacy && <PrescriptionSection shopId={shop.id} whatsapp={shop.whatsapp} />}

        {/* ─── التقييمات — مخفية افتراضيًا؛ التاجر بيظهرها من إعدادات متجره ─── */}
        {shop.layoutConfig?.storefront?.reviewsVisible === true && (
          <section className="bg-white rounded-3xl border border-slate-200/70 shadow-card p-5 md:p-6">
            <ReviewsSection type="shop" targetId={shop.id} />
          </section>
        )}

        {/* ─── متاجر تانية ممكن تعجبك ─── */}
        {suggestions && suggestions.length > 0 && (
          <section
            aria-label="متاجر مقترحة"
            className="bg-white rounded-3xl border border-slate-200/70 shadow-card p-5 md:p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-lg md:text-xl font-black text-slate-900">
                <span className="w-8 h-8 rounded-xl bg-brand-orange-soft flex items-center justify-center">
                  <Store className="w-4 h-4 text-brand-orange-dark" />
                </span>
                متاجر تانية ممكن تعجبك
              </h3>
              <Link
                href="/dalil"
                className="text-xs font-black text-brand-orange-dark hover:underline"
              >
                كل المتاجر
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] snap-x">
              {suggestions.map((s) => (
                <div key={s.id} className="shrink-0 w-[220px] md:w-[240px] snap-start">
                  <ShopCard shop={s} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ختم الهوية الموحدة أسفل الصفحة */}
        <p className="text-center text-[11px] font-black text-slate-400 pt-1 pb-2">
          متجر داخل تطبيق من مكانك
        </p>
      </div>
    </div>
  );
}

'use client';

// ---------------------------------------------------------------------------
// MarketCheckout — the MARKETPLACE cart checkout (two modes):
//   • /checkout          → the whole market cart, grouped by shop
//   • /shop/[slug]/checkout → the market cart filtered to that one shop
//
// The PUBLISHED MERCHANT SITE checkout (/site/[slug]/checkout) is a SEPARATE
// component (src/merchant-site/checkout/SiteCheckout.tsx) with its own guest
// flow and its own cart — it does NOT go through this file anymore. Keep the
// two decoupled: marketplace changes here must never affect the merchant
// site checkout, and merchant-site changes must never affect this file.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ShoppingBag,
  MapPin,
  CreditCard,
  Loader2,
  CheckCircle,
  Store,
  Banknote,
  UserRound,
  LockKeyhole,
} from 'lucide-react';
import { useCart } from '@/lib/cart';
import { formatPrice } from '@/lib/utils';
import { errorMessage, isSessionActive, jsonRequest } from '@/lib/api';
import { trackCartEvent } from '@/lib/cartEvents';
import { LocationPicker } from '@/components/LocationPicker';
import { playOrderNotifSound } from '@/lib/sounds';

async function getCheckoutIdempotencyKey(shopId: string, payload: Record<string, unknown>) {
  if (!crypto.subtle || !crypto.randomUUID) {
    throw new Error('متصفحك لا يدعم حماية إعادة إرسال الطلب. حدّث المتصفح ثم حاول مرة أخرى.');
  }
  const serialized = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest('SHA-256', serialized);
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
  const storageKey = `checkout-request:${shopId}:${fingerprint}`;
  try {
    const saved = window.sessionStorage.getItem(storageKey);
    if (saved) return { key: saved, storageKey };
    const key = crypto.randomUUID();
    window.sessionStorage.setItem(storageKey, key);
    return { key, storageKey };
  } catch {
    throw new Error('تعذر حفظ معرّف الطلب بأمان. فعّل تخزين الجلسة ثم حاول مرة أخرى.');
  }
}

/** تحويل أرقام الهاتف العربي (٠-٩ / ۰-۹) والأرقام غير الرقمية لرقم لاتيني مجرد. */
function toEgyptianPhoneDigits(raw: string): string {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  const eastern = '۰۱۲۳۴۵۶۷۸۹';
  let s = '';
  for (const ch of raw) {
    if (/[0-9]/.test(ch)) s += ch;
    else if (ch === '+') s += '+';
    else if (arabic.includes(ch)) s += String(arabic.indexOf(ch));
    else if (eastern.includes(ch)) s += String(eastern.indexOf(ch));
  }
  s = s.replace(/^\+/, '');
  if (s.startsWith('0020')) s = '0' + s.slice(4);
  else if ((s.length === 13 || s.length === 12) && s.startsWith('20')) s = '0' + s.slice(2);
  if (s.length === 10 && s.startsWith('1')) s = '0' + s;
  return s;
}

/** نفس قاعدة السيرفر: موبايل 11 رقم (01[0125]xxxxxxxx) أو أرضي 10 أرقام (0xx). */
function isValidEgyptianPhoneClient(p: string): boolean {
  if (p.length === 11 && p.startsWith('01') && ['0', '1', '2', '5'].includes(p[2])) return true;
  if (p.length === 10 && p.startsWith('0') && !p.startsWith('01')) return true;
  return false;
}

/** طلب مُنشأ كما تعيده نقطة /orders — الحقول التي تعرضها الواجهة فقط. */
interface CreatedOrder {
  id?: string;
  orderNumber?: string;
  shopSlug?: string;
  shopName?: string;
  shop?: { name?: string; slug?: string };
  [key: string]: unknown;
}

/** رد التحقق من الكوبون — الحقول التي يعتمد عليها checkout فقط. */
interface CouponValidateResponse {
  coupon?: { type?: string };
  discountAmount?: number;
  finalTotal?: number;
}

/** تصميم صفحة المتجر كما يرسلها الخادم — حقول التوصيل المستخدمة فقط. */
interface ShopDeliveryDesign {
  deliveryZones?: Array<{ id?: unknown; name?: unknown; fee?: unknown }>;
  deliveryFee?: unknown;
  freeDeliveryThreshold?: unknown;
}

interface ShopDeliveryResponse {
  shop?: { pageDesign?: ShopDeliveryDesign };
  data?: { shop?: { pageDesign?: ShopDeliveryDesign }; pageDesign?: ShopDeliveryDesign };
  pageDesign?: ShopDeliveryDesign;
}

/** إعدادات التوصيل لكل متجر بعد قراءة تصميم صفحته. */
interface DeliverySettingsEntry {
  zones: Array<{ id: string; name: string; fee: number }>;
  defaultFee: number;
  freeThreshold: number;
}

/** ملخص نجاح الدفع المعروض في شاشة تأكيد الطلب. */
interface CheckoutSuccess {
  orders: CreatedOrder[];
  count: number;
  isMerchantCheckout: boolean;
  merchantHomeUrl: string;
  merchantShopName: string;
  merchantSlug: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement | null>(null);
  const marketCart = useCart();

  // Two modes, resolved from the path:
  //  - /shop/[slug]/checkout → the MARKET cart filtered to that shop — shop
  //    storefronts add to the market cart, so reading the market cart here
  //    filtered by slug keeps the "إتمام الطلب" flow per merchant.
  //  - /checkout → the whole market cart (multi-shop grouped).
  //  (/site/[slug]/checkout is a SEPARATE component — see
  //  src/merchant-site/checkout/SiteCheckout.tsx — so site cart logic never
  //  enters this file.)
  const shopCheckoutMatch = (pathname || '').match(/^\/shop\/([^/]+)\/checkout\/?$/);
  const isShopCheckout = Boolean(shopCheckoutMatch);
  const isMerchantPath = isShopCheckout;
  const merchantSlug = shopCheckoutMatch?.[1] || '';

  const merchantShopName = isShopCheckout
    ? marketCart.items.find((i) => i.shopSlug === merchantSlug)?.shopName || ''
    : '';
  const merchantHomeUrl = merchantSlug
    ? `/shop/${merchantSlug}`
    : (pathname || '/').replace(/\/checkout\/?$/, '') || '/';
  const items = isShopCheckout
    ? marketCart.items.filter((i) => i.shopSlug === merchantSlug || !i.shopSlug)
    : marketCart.items;
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscounts, setCouponDiscounts] = useState<Record<string, number>>({});
  const [couponCodesByShop, setCouponCodesByShop] = useState<Record<string, string>>({});
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMessage, setCouponMessage] = useState('');
  const shopGroups = isShopCheckout
    ? { [String(items[0]?.shopId || merchantSlug)]: items }
    : marketCart.itemsByShop();
  const shopLookupKey = Object.entries(shopGroups)
    .map(([id, group]) => `${id}:${group[0]?.shopSlug || ''}`)
    .join('|');
  const [deliverySettings, setDeliverySettings] = useState<Record<string, DeliverySettingsEntry>>(
    {}
  );
  const [selectedDeliveryZones, setSelectedDeliveryZones] = useState<Record<string, string>>({});
  const [deliverySettingsLoading, setDeliverySettingsLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setDeliverySettingsLoading(true);
    const entries = shopLookupKey
      ? shopLookupKey.split('|').map((entry) => {
          const [shopId, slug = ''] = entry.split(':');
          return { shopId, slug };
        })
      : [];
    Promise.all(
      entries.map(async ({ shopId, slug }) => {
        if (!slug) return [shopId, { zones: [], defaultFee: 30, freeThreshold: 500 }] as const;
        try {
          const response = await jsonRequest<ShopDeliveryResponse>(
            `/shops/${encodeURIComponent(slug)}`
          );
          const shop = response?.shop || response?.data?.shop || response?.data || response;
          const design = shop?.pageDesign || {};
          const zones = Array.isArray(design.deliveryZones)
            ? design.deliveryZones
                .filter((z) => z && z.id && z.name)
                .map((z) => ({
                  id: String(z.id),
                  name: String(z.name),
                  fee: Math.max(0, Number(z.fee) || 0),
                }))
            : [];
          return [
            shopId,
            {
              zones,
              defaultFee: Math.max(0, Number(design.deliveryFee ?? 30) || 0),
              freeThreshold: Math.max(0, Number(design.freeDeliveryThreshold ?? 500) || 0),
            },
          ] as const;
        } catch {
          return [shopId, { zones: [], defaultFee: 30, freeThreshold: 500 }] as const;
        }
      })
    )
      .then((results) => {
        if (!active) return;
        const next = Object.fromEntries(results) as Record<string, DeliverySettingsEntry>;
        setDeliverySettings(next);
        setSelectedDeliveryZones((prev) => {
          const updated = { ...prev };
          for (const [shopId, config] of Object.entries(next)) {
            if (!updated[shopId] && config.zones.length) updated[shopId] = config.zones[0].id;
          }
          return updated;
        });
      })
      .finally(() => {
        if (active) setDeliverySettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shopLookupKey]);
  const deliveryTotal = Object.entries(shopGroups).reduce((sum, [shopId, group]) => {
    const config = deliverySettings[shopId];
    if (!config) return sum;
    const subtotal = group.reduce(
      (n, item) => n + Number(item.price || 0) * Number(item.quantity || 0),
      0
    );
    const zone = config.zones.find((z) => z.id === selectedDeliveryZones[shopId]);
    const fee = config.zones.length ? (zone?.fee ?? 0) : config.defaultFee;
    return sum + (config.freeThreshold > 0 && subtotal >= config.freeThreshold ? 0 : fee);
  }, 0);
  const couponDiscount = Object.values(couponDiscounts).reduce((sum, value) => sum + value, 0);
  const payableTotal =
    Object.entries(shopGroups).reduce((sum, [shopId, shopItems]) => {
      const subtotal = shopItems.reduce((shopSum, item) => shopSum + item.price * item.quantity, 0);
      return sum + Math.max(0, subtotal - (couponDiscounts[shopId] || 0));
    }, 0) + deliveryTotal;
  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code || couponLoading) return;

    setCouponLoading(true);
    setCouponMessage('');
    setCouponDiscounts({});
    setCouponCodesByShop({});

    const results = await Promise.all(
      Object.entries(shopGroups).map(async ([shopId, shopItems]) => {
        const subtotal = shopItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        try {
          const result = await jsonRequest<CouponValidateResponse>('/coupons/validate', {
            method: 'POST',
            body: JSON.stringify({ shopId, code, subtotal }),
          });
          // Do not present unsupported shipping / buy-X-get-Y coupons as
          // applied even while an older backend version is still deployed.
          if (!['percentage', 'fixed'].includes(result?.coupon?.type || '')) {
            throw new Error('نوع الكوبون غير مدعوم في Checkout حالياً');
          }
          return {
            shopId,
            shopName: shopItems[0]?.shopName || shopId,
            discount: Math.max(0, Number(result?.discountAmount) || 0),
            message: undefined,
            valid: true,
          };
        } catch (err) {
          return {
            shopId,
            shopName: shopItems[0]?.shopName || shopId,
            discount: 0,
            message: errorMessage(err, 'الكوبون غير صالح لهذا المتجر'),
            valid: false,
          };
        }
      })
    );

    const discounts: Record<string, number> = {};
    const codes: Record<string, string> = {};
    const accepted = results.filter((result) => result.valid);
    accepted.forEach((result) => {
      discounts[result.shopId] = result.discount;
      codes[result.shopId] = code;
    });
    setCouponDiscounts(discounts);
    setCouponCodesByShop(codes);

    const rejected = results.filter((result) => !result.valid);
    if (accepted.length > 0 && rejected.length === 0) {
      setCouponMessage('تم تطبيق الكوبون على جميع المتاجر.');
    } else if (accepted.length > 0) {
      setCouponMessage(
        `تم تطبيق الكوبون على ${accepted.length} متجر، ولم يُقبل في ${rejected.length} متجر.`
      );
    } else {
      setCouponMessage(rejected[0]?.message || 'الكوبون غير صالح للمتاجر الموجودة في السلة.');
    }
    setCouponLoading(false);
  };

  const clearCart = isShopCheckout
    ? () => {
        const shopId = String(items[0]?.shopId || '');
        if (shopId) marketCart.clearShopItems(shopId);
      }
    : marketCart.clearCart;
  // This checkout is always the Marketplace channel. Published merchant
  // websites use the dedicated SiteCheckout component and their own cart.
  const orderSource = 'marketplace';

  // Market cart items carry no shop logo — the merchant-site cart does, and
  // that checkout lives in its own component now.
  const headerShopName = isShopCheckout ? items[0]?.shopName || '' : '';
  const headerShopLogo = '';

  // Compact replacement for the market navbar, which is intentionally not
  // rendered on /checkout (see AppChrome). Keeps a clear way back and a
  // constant reminder of what is being ordered.
  const checkoutHeader = (title: string, count?: number) => (
    <header className="sticky top-0 z-[60] bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-4 md:px-6 h-14 flex items-center gap-3">
        <button
          type="button"
          onClick={() =>
            window.history.length > 1
              ? router.back()
              : router.push(isMerchantPath ? merchantHomeUrl : '/')
          }
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-brand-cyan transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          رجوع
        </button>
        <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
        {isMerchantPath && headerShopLogo && (
          <img
            src={headerShopLogo}
            alt={headerShopName || 'متجر'}
            className="h-8 w-8 rounded-lg object-cover"
          />
        )}
        <div className="min-w-0">
          {isMerchantPath && headerShopName && (
            <p className="truncate text-[11px] font-bold text-slate-500">{headerShopName}</p>
          )}
          <h1 className="truncate text-sm font-black text-slate-900 dark:text-white md:text-base">
            {title}
          </h1>
        </div>
        {!isMerchantPath && typeof count === 'number' && count > 0 && (
          <span className="mr-auto inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
            <ShoppingBag className="w-4 h-4" />
            {count} منتج
          </span>
        )}
      </div>
    </header>
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<CheckoutSuccess | null>(null);
  /** Phone stored on the logged-in account — offered as one-tap picks. */
  const [accountProfile, setAccountProfile] = useState<{
    name?: string;
    phone?: string;
    extraPhones?: string[];
  } | null>(null);
  /** دفتر العناوين المحفوظ على الحساب — chips اختيار سريع + تعبئة تلقائية. */
  const [savedAddresses, setSavedAddresses] = useState<
    {
      id: string;
      label?: string;
      governorate?: string;
      city?: string;
      street?: string;
      building?: string;
    }[]
  >([]);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const paymentMethod = 'cod' as const;
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Prefill name/phone from the logged-in account so returning customers
  // don't retype them — the chips below the phone field restore them too.
  // العناوين كمان: أول عنوان محفوظ يتعبّى تلقائيًا (المدينة/المنطقة/التفصيل)
  // عشان المستخدم المسجل مايكتبش بياناته من الأول كل مرة.
  useEffect(() => {
    if (!isSessionActive()) return;
    jsonRequest<any>('/users/me')
      .then((body) => {
        const user = body?.data || body?.user || body;
        const profile = {
          name: user?.name || undefined,
          phone: user?.phone || undefined,
          extraPhones: Array.isArray(user?.extraPhones) ? user.extraPhones : [],
        };
        setAccountProfile(profile);
        setCustomerName((prev) => prev || profile.name || '');
        setPhone((prev) => prev || profile.phone || '');

        // دفتر العناوين (deliveryAddresses من /users/me) — نفس شكل
        // صفحة العناوين في الملف الشخصي: محافظة + مدينة + شارع + مبنى.
        const addresses = Array.isArray(user?.deliveryAddresses)
          ? user.deliveryAddresses.filter((a: any) => a && (a.governorate || a.city || a.street))
          : [];
        setSavedAddresses(addresses);
        const first = addresses[0];
        if (first) {
          setCity((prev) => prev || first.governorate || first.city || '');
          setDistrict((prev) => prev || (first.governorate && first.city ? first.city : ''));
          setAddress(
            (prev) => prev || [first.street, first.building].filter(Boolean).join(' ').trim()
          );
        }
      })
      .catch(() => {});
  }, []);

  // حالة الجلسة — الطلب في الماركت (‎/checkout و‎/shop/…) للمسجلين بس؛
  // فحص الجلسة بعد التحميل عشان مايحصلش خلاف hydration بين السيرفر والمتصفح.
  const [sessionState, setSessionState] = useState<'loading' | 'guest' | 'authed'>('loading');
  useEffect(() => {
    const sync = () => setSessionState(isSessionActive() ? 'authed' : 'guest');
    sync();
    window.addEventListener('ray-session-changed', sync);
    return () => window.removeEventListener('ray-session-changed', sync);
  }, []);
  /** مسارات الماركت بتشترط حساب — التاجر المنشور (‎/site/…) له checkout منفصل بيسمح للضيف. */
  const marketAuthRequired = true;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    // حارس التكرار: زر التأكيد متعطّل أثناء الإرسال، لكن ضغطة Enter داخل أي
    // حقل بتسلّم الفورم وتتخطى الـ disabled — من غير الحارس ده الدالة تتشغّل
    // مرتين متوازيين، وـ finally بتاعة التانية تفتح الأزرار وهو الأول لسه ماشي.
    if (loading) return;
    if (items.length === 0) return;
    if (deliverySettingsLoading) {
      setError('جاري تحميل مناطق ورسوم التوصيل، حاول بعد لحظات.');
      return;
    }
    setLoading(true);
    setError('');

    // Abandoned-cart funnel: the customer reached the checkout submit.
    trackCartEvent('checkout_started', items);

    // تحقق من رقم الهاتف المصري قبل الإرسال — نفس قاعدة التحقق على السيرفر،
    // مع تطبيع الأرقام العربية ومقدمة +20 عشان مايبانش خطأ غامض بعد الرفع.
    const normalizedPhone = toEgyptianPhoneDigits(phone);
    if (!isValidEgyptianPhoneClient(normalizedPhone)) {
      setError('رقم الهاتف غير صحيح — اكتب رقم موبايل مصري مثل 010xxxxxxxx');
      setLoading(false);
      return;
    }

    // أسماء المتاجر اللي اتبنى لها طلب بنجاح — تظهر في رسالة الخطأ لو فشل
    // متجر من متاجر متعددة بعد ما الأول كان خلص، بدل ما المستخدم يتصور إن
    // مفيش أي طلب اتبنى ويعيد الطلب فيتكرر.
    const succeededShops: string[] = [];

    try {
      // checkout الماركت بيتطلب حساب — الـ guest endpoint هنا ما بيستخدمش
      // (الـ guest flow بتاع موقع التاجر المنشور في SiteCheckout.tsx).
      const endpoint = '/orders';

      const orders: CreatedOrder[] = [];
      const completedRequestKeys: string[] = [];
      const shopEntries = Object.entries(shopGroups);

      for (const [shopId, shopItems] of shopEntries) {
        const shopDelivery = deliverySettings[shopId];
        if (shopDelivery?.zones.length && !selectedDeliveryZones[shopId]) {
          throw new Error(`اختر منطقة التوصيل لمتجر ${shopItems[0]?.shopName || ''}`);
        }
        const payload = {
          shopId,
          items: shopItems.map((i) => ({
            // Cart productId may include a ::variant/addon suffix to distinguish configured lines.
            // The API requires the real products.id; variant/addon selections travel separately below.
            productId: i.productId.split('::', 1)[0],
            quantity: i.quantity,
            addons: i.addons || undefined,
            variantSelection: i.variantSelection || undefined,
          })),
          customerName: customerName.trim() || undefined,
          customer: {
            name: customerName.trim() || undefined,
            phone: normalizedPhone || undefined,
            city: city || undefined,
            district: district || undefined,
            address: address || undefined,
            notes: notes.trim() || undefined,
            lat: coords?.lat,
            lng: coords?.lng,
          },
          customerNote: notes.trim() || undefined,
          notes: notes.trim() || undefined,
          // Coupon validation is shop-scoped: only send the code to shops
          // where the customer successfully validated it in this checkout.
          couponCode: couponCodesByShop[shopId] || undefined,
          deliveryAddressManual: [city, district, address].filter(Boolean).join('، ') || undefined,
          deliveryLat: coords?.lat,
          deliveryLng: coords?.lng,
          deliveryNote: notes.trim() || undefined,
          paymentMethod: paymentMethod === 'cod' ? 'COD' : 'CARD',
          source: orderSource,
          salesChannel: 'marketplace',
          deliveryZoneId: shopDelivery?.zones.length ? selectedDeliveryZones[shopId] : undefined,
        };
        const requestKey = await getCheckoutIdempotencyKey(shopId, payload);
        const order = await jsonRequest<CreatedOrder>(endpoint, {
          method: 'POST',
          headers: { 'X-Idempotency-Key': requestKey.key },
          body: JSON.stringify(payload),
        }).catch((err) => {
          throw new Error(errorMessage(err, `فشل إنشاء الطلب من ${shopItems[0]?.shopName}`));
        });

        orders.push(order);
        if (requestKey.storageKey) completedRequestKeys.push(requestKey.storageKey);
        succeededShops.push(shopItems[0]?.shopName || shopId);
      }

      for (const storageKey of completedRequestKeys) {
        window.sessionStorage.removeItem(storageKey);
      }
      const finalShopSlug = merchantSlug || orders[0]?.shopSlug || '';
      const finalShopName = orders[0]?.shopName || orders[0]?.shop?.name || merchantShopName || '';
      const isActuallyMerchant = Boolean(finalShopSlug);
      const targetHomeUrl = finalShopSlug
        ? `/shop/${finalShopSlug}`
        : pathname
          ? pathname.replace(/\/checkout\/?$/, '') || '/'
          : '/';

      clearCart();
      // Abandoned-cart funnel: payment completed — the backend auto-recovers
      // this session's earlier add_to_cart / checkout_started events, so the
      // merchant's abandoned list only shows carts that never converted.
      trackCartEvent('payment_completed', items);
      setSuccess({
        orders,
        count: orders.length,
        isMerchantCheckout: isActuallyMerchant,
        merchantHomeUrl: targetHomeUrl,
        merchantShopName: finalShopName,
        merchantSlug: finalShopSlug,
      });
      playOrderNotifSound();
    } catch (err) {
      const partialNote =
        succeededShops.length > 0
          ? `تم إنشاء طلب من ${succeededShops.join('، ')} بنجاح ولن يتكرر عند إعادة المحاولة. `
          : '';
      setError(partialNote + errorMessage(err, 'فشل إنشاء الطلب'));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    const isMerchant = Boolean(success.isMerchantCheckout);
    const resolvedShopSlug = success.merchantSlug || merchantSlug;
    const homeUrl =
      success.merchantHomeUrl ||
      (resolvedShopSlug
        ? `/shop/${resolvedShopSlug}`
        : isMerchant && pathname
          ? pathname.replace(/\/checkout\/?$/, '')
          : '/');
    const shopName =
      success.merchantShopName ||
      merchantShopName ||
      success.orders?.[0]?.shopName ||
      success.orders?.[0]?.shop?.name ||
      '';

    return (
      <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/40">
        {checkoutHeader('تم الطلب')}
        <div className="max-w-2xl mx-auto px-4 md:px-6 py-16 md:py-24 text-center">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-3xl font-bold mb-3">تم إنشاء طلبك بنجاح!</h2>
          <p className="text-slate-500 font-semibold mb-8">
            {isMerchant && shopName
              ? `تم استلام طلبك في متجر ${shopName}، وسيتم التواصل معك قريباً لتأكيد الطلب`
              : success.count > 1
                ? `تم إنشاء ${success.count} طلبات من متاجر مختلفة`
                : 'سيتم التواصل معك قريباً لتأكيد الطلب'}
          </p>
          <div className="space-y-3 mb-8">
            {success.orders.map((o) => (
              <div
                key={String(o?.id || Math.random())}
                className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4"
              >
                <div className="flex items-center gap-3">
                  <Store className="w-5 h-5 text-brand-purple" />
                  <div className="text-right">
                    <div className="font-bold text-sm">
                      طلب #
                      {String(o?.id || o?.orderNumber || '')
                        .slice(0, 8)
                        .toUpperCase()}
                    </div>
                    <div className="text-xs text-slate-500">
                      {o?.shopName || o?.shop?.name || shopName}
                    </div>
                  </div>
                </div>
                <Link
                  href={`/track/${o?.id || o?.orderNumber || ''}${isMerchant ? `?from=${encodeURIComponent(homeUrl)}` : ''}`}
                  className="text-brand-cyan font-bold text-sm hover:underline"
                >
                  تتبع الطلب
                </Link>
              </div>
            ))}
          </div>
          <div className="flex gap-3 justify-center">
            <Link
              href={homeUrl}
              className="px-6 py-3 rounded-xl bg-brand-gradient text-white font-bold text-sm"
            >
              {isMerchant
                ? shopName
                  ? `العودة إلى متجر ${shopName}`
                  : 'العودة إلى المتجر'
                : 'العودة للرئيسية'}
            </Link>
            {isMerchant ? (
              <Link
                href={homeUrl}
                className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-sm"
              >
                متابعة التسوق
              </Link>
            ) : (
              <Link
                href="/dalil"
                className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-sm"
              >
                متابعة التسوق
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/40">
        {checkoutHeader('إتمام الطلب')}
        <div className="max-w-2xl mx-auto px-4 md:px-6 py-16 md:py-24 text-center">
          <ShoppingBag className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">سلتك فارغة</h2>
          <p className="text-slate-500 font-semibold mb-6">أضف منتجات قبل إتمام الطلب</p>
          <Link
            href={isMerchantPath ? (pathname || '/').replace(/\/checkout\/?$/, '') : '/dalil'}
            className="px-6 py-3 rounded-xl bg-brand-gradient text-white font-bold text-sm"
          >
            {isMerchantPath ? 'العودة إلى المتجر' : 'تصفح المتاجر'}
          </Link>
        </div>
      </div>
    );
  }

  // حالة تحميل الجلسة — بونص بسيط عشان فورم التوصيل مايظهرش وميض للزائر
  if (marketAuthRequired && sessionState === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/40">
        {checkoutHeader('إتمام الطلب', totalItems)}
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-brand-cyan" />
        </div>
      </div>
    );
  }

  // بوابة "الطلب محتاج حساب" — الزائر على checkout الماركت ما يقدرش يطلب
  // من غير تسجيل برقم الموبايل؛ ملخص السلة يفضل ظاهر عشان يعرف هيطلب إيه.
  if (marketAuthRequired && sessionState === 'guest') {
    const returnTo = encodeURIComponent(pathname || '/checkout');
    return (
      <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/40">
        {checkoutHeader('إتمام الطلب', totalItems)}
        <div className="max-w-2xl mx-auto px-4 md:px-6 py-10">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-brand-cyan/10 flex items-center justify-center mx-auto mb-4">
              <LockKeyhole className="w-8 h-8 text-brand-cyan" />
            </div>
            <h2 className="text-2xl font-bold mb-2">الطلب محتاج حساب</h2>
            <p className="text-slate-500 dark:text-slate-400 font-semibold mb-6 leading-relaxed text-sm">
              الطلب في الماركت متاح للحسابات المسجلة بس — سجل برقم موبايلك (بكود الدولة +20
              تلقائياً) عشان نقدر نأكد طلبك ونوصل معاك بسهولة.
            </p>
            <div className="flex gap-3 justify-center flex-wrap">
              <Link
                href={`/login?returnTo=${returnTo}`}
                className="px-6 py-3 rounded-xl bg-brand-gradient text-white font-bold text-sm"
              >
                تسجيل الدخول
              </Link>
              <Link
                href={`/signup?returnTo=${returnTo}`}
                className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-sm text-slate-700 dark:text-slate-200"
              >
                إنشاء حساب جديد
              </Link>
            </div>
          </div>

          <div className="mt-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-brand-cyan" />
              سلتك مستنية ({totalItems} منتج)
            </h3>
            <ul className="space-y-2">
              {items.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className="flex justify-between gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  <span className="truncate">
                    {item.name}
                    {item.shopName ? (
                      <span className="text-slate-400"> — {item.shopName}</span>
                    ) : null}{' '}
                    × {item.quantity}
                  </span>
                  <span className="flex-shrink-0">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            {items.length > 6 && (
              <p className="text-[11px] text-slate-400 font-semibold mt-2">
                و{items.length - 6} منتجات تانية…
              </p>
            )}
            <div className="border-t border-slate-100 dark:border-slate-800 mt-3 pt-3 flex justify-between text-sm font-bold">
              <span>الإجمالي</span>
              <span>{formatPrice(totalPrice)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/40">
      {checkoutHeader('إتمام الطلب', totalItems)}

      <div className="max-w-[1200px] mx-auto px-3 sm:px-4 md:px-6 py-6 md:py-10">
        <form
          ref={formRef}
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8"
        >
          {/* Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Delivery Info */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 md:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold mb-5">
                <MapPin className="w-5 h-5 text-brand-cyan" />
                بيانات التوصيل
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    الاسم الكامل *
                  </label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors"
                    placeholder="الاسم"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    رقم الهاتف *
                  </label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors"
                    placeholder="01xxxxxxxxx"
                  />
                  {(() => {
                    const savedPhones = [
                      ...(accountProfile?.phone ? [accountProfile.phone] : []),
                      ...(accountProfile?.extraPhones || []),
                    ].filter((p) => p && p !== phone);
                    if (savedPhones.length === 0) return null;
                    return (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {savedPhones.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              setPhone(p);
                              if (accountProfile?.name)
                                setCustomerName((prev) => prev || accountProfile.name!);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-brand-cyan/40 bg-brand-cyan/5 text-[11px] font-bold text-brand-cyan hover:bg-brand-cyan/10 transition-colors"
                          >
                            <UserRound className="w-3 h-3" />
                            <span dir="ltr">{p}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">المدينة *</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors"
                    placeholder="القاهرة، الإسكندرية..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">المنطقة</label>
                  <input
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors"
                    placeholder="المنطقة / الحي"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    العنوان بالتفصيل *
                  </label>
                  <textarea
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={2}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors resize-none"
                    placeholder="الشارع، رقم المبنى، الشقة..."
                  />
                  {/* عناويني المحفوظة — ضغطة واحدة تعبّي المدينة والمنطقة والتفصيل */}
                  {savedAddresses.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                        عناويني المحفوظة — اضغط للاستخدام:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((saved) => (
                          <button
                            key={saved.id}
                            type="button"
                            onClick={() => {
                              setCity(saved.governorate || saved.city || '');
                              setDistrict(saved.governorate && saved.city ? saved.city : district);
                              setAddress(
                                [saved.street, saved.building].filter(Boolean).join(' ').trim()
                              );
                            }}
                            className="inline-flex items-center gap-1.5 max-w-full px-3 py-1.5 rounded-full bg-brand-cyan/10 text-brand-cyan text-[11px] font-bold hover:bg-brand-cyan/20 transition-colors truncate"
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {saved.label ? `${saved.label}: ` : ''}
                              {[saved.governorate, saved.city, saved.street]
                                .filter(Boolean)
                                .join(' ')}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="md:col-span-2">
                  <LocationPicker
                    initialCoords={coords}
                    onLocationSelect={(lat, lng) => setCoords({ lat, lng })}
                    onAddressResolved={(addr) => {
                      if (addr.city) setCity(addr.city);
                      if (addr.district) setDistrict(addr.district);
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    ملاحظات (اختياري)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-semibold text-sm outline-none focus:border-brand-cyan transition-colors resize-none"
                    placeholder="أي ملاحظات إضافية..."
                  />
                </div>
              </div>
            </section>

            {/* Payment Method */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold mb-5">
                <Banknote className="w-5 h-5 text-brand-cyan" />
                طريقة الدفع
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-4 rounded-xl border-2 border-brand-cyan bg-brand-cyan/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-brand-cyan/10 flex items-center justify-center">
                      <Banknote className="w-6 h-6 text-brand-cyan" />
                    </div>
                    <div>
                      <span className="font-bold text-sm block">الدفع عند الاستلام (COD)</span>
                      <span className="text-xs text-slate-500">
                        ادفع نقداً للمندوب عند استلام طلبك ومطابقته
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-brand-cyan/20 text-brand-cyan">
                    مفعل
                  </span>
                </div>

                <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 opacity-60 bg-slate-50 dark:bg-slate-800/40 cursor-not-allowed">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-slate-400" />
                    </div>
                    <div>
                      <span className="font-bold text-sm block text-slate-500">
                        البطاقات البنكية والدفع الإلكتروني
                      </span>
                      <span className="text-xs text-slate-400">
                        فيزا / ماستركارد / ميزة / محافظ إلكترونية
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500">
                    قريباً
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 sticky top-20">
              <h2 className="text-lg font-bold mb-5">ملخص الطلب</h2>

              {/* Items by shop */}
              <div className="space-y-4 mb-5 max-h-[300px] overflow-y-auto">
                {Object.entries(shopGroups).map(([shopId, shopItems]) => (
                  <div key={shopId}>
                    <div className="flex items-center gap-2 mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <Store className="w-4 h-4 text-brand-purple" />
                      <span className="font-bold text-xs text-slate-600 dark:text-slate-400">
                        {shopItems[0].shopName}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {shopItems.map((item) => (
                        <div key={item.id} className="flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 flex-shrink-0">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={item.name}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            ) : (
                              <ShoppingBag
                                className="w-5 h-5 text-slate-400 absolute inset-0 m-auto"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-xs line-clamp-1">{item.name}</p>
                            <p className="text-xs text-slate-500">
                              {item.quantity} × {formatPrice(item.price)}
                            </p>
                          </div>
                          <span className="font-bold text-xs">
                            {formatPrice(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        منطقة التوصيل
                      </label>
                      {deliverySettingsLoading ? (
                        <p className="text-xs text-slate-400">جاري تحميل مناطق التوصيل...</p>
                      ) : deliverySettings[shopId]?.zones.length ? (
                        <select
                          value={selectedDeliveryZones[shopId] || ''}
                          onChange={(e) =>
                            setSelectedDeliveryZones((prev) => ({
                              ...prev,
                              [shopId]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                        >
                          <option value="">اختر المنطقة</option>
                          {deliverySettings[shopId].zones.map((zone) => (
                            <option key={zone.id} value={zone.id}>
                              {zone.name} — {formatPrice(zone.fee)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-xs text-slate-500">
                          رسوم التوصيل الافتراضية:{' '}
                          {formatPrice(deliverySettings[shopId]?.defaultFee || 0)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon — validated separately for every shop in a multi-shop cart. */}
              <div className="mb-4 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <label
                  htmlFor="market-coupon-code"
                  className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2"
                >
                  كود الخصم
                </label>
                <div className="flex gap-2">
                  <input
                    id="market-coupon-code"
                    value={couponCode}
                    onChange={(event) => {
                      setCouponCode(event.target.value);
                      setCouponDiscounts({});
                      setCouponCodesByShop({});
                      setCouponMessage('');
                    }}
                    className="min-w-0 flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus:border-brand-cyan"
                    placeholder="اكتب كود الخصم"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={couponLoading || !couponCode.trim()}
                    className="px-3 py-2 rounded-lg bg-brand-cyan text-white text-xs font-bold disabled:opacity-50"
                  >
                    {couponLoading ? 'جاري التحقق...' : 'تطبيق'}
                  </button>
                </div>
                {couponMessage && (
                  <p className="mt-2 text-[11px] font-semibold text-slate-500" role="status">
                    {couponMessage}
                  </p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex justify-between text-sm font-semibold text-slate-500">
                  <span>عدد المنتجات</span>
                  <span>{totalItems}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-sm font-bold text-green-600">
                    <span>خصم الكوبون</span>
                    <span>-{formatPrice(couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-semibold text-slate-500">
                  <span>الشحن</span>
                  <span>{formatPrice(deliveryTotal)}</span>
                </div>
                <div className="flex justify-between text-lg font-black pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>الإجمالي</span>
                  <span className="text-brand-cyan">{formatPrice(payableTotal)}</span>
                </div>
              </div>

              {error && (
                <div className="mt-4 p-3 bg-red-500/10 rounded-xl text-red-500 text-xs font-bold text-center">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="hidden lg:w-full mt-5 py-4 bg-brand-gradient text-white rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60 lg:flex"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle className="w-5 h-5" />
                )}
                {loading ? 'جاري إنشاء الطلب...' : 'تأكيد الطلب'}
              </button>

              <Link
                href="/dalil"
                className="w-full mt-3 py-3 flex items-center justify-center gap-2 text-sm font-bold text-slate-500 hover:text-brand-cyan transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                متابعة التسوق
              </Link>
            </div>
          </div>
        </form>
      </div>

      {/* شريط دفع ثابت للموبايل: الإجمالي وزر التأكيد يفضلوا ظاهرين طول
          وقت إدخال البيانات بدل ما الليزر يوصل بعيد عن الشاشة. */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-[70] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] pb-[env(safe-area-inset-bottom)]">
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold text-slate-500">الإجمالي</span>
            <span className="text-base font-black text-brand-cyan leading-tight">
              {formatPrice(payableTotal)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => formRef.current?.requestSubmit()}
            disabled={loading}
            className="mr-auto flex-1 py-3.5 bg-brand-gradient text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition-transform"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle className="w-4 h-4" />
            )}
            {loading ? 'جاري إنشاء الطلب...' : `تأكيد الطلب (${totalItems})`}
          </button>
        </div>
      </div>

      {/* مساحة احتياطية حتى لا يغطي الشريط الثابت آخر حقل في النموذج */}
      <div className="lg:hidden h-24" aria-hidden="true" />
    </div>
  );
}

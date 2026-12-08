'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { productStockState } from '@/lib/stock';
import {
  Check,
  Minus,
  Plus,
  ShoppingCart,
  Flame,
  Clock,
  Scale,
  FileDown,
  Calendar,
  Sparkles,
  Layers,
  Utensils,
  StickyNote,
  Package,
} from 'lucide-react';
import { useCart, type CartVariantSelection } from '@/lib/cart';
import { formatPrice } from '@/lib/utils';
import type { Product } from '@/lib/services';

interface VariantOption {
  id: string;
  name?: string;
  label?: string;
  price?: number;
}

interface MenuVariantGroup {
  id: string;
  name: string;
  sizes?: VariantOption[];
}

interface AddonOption {
  id: string;
  name: string;
  price?: number;
  imageUrl?: string;
  variants?: Array<{ id: string; label: string; price: number }>;
}

/** قراءة حقل خام غير معلن في الواجهة — توافق مع أسماء snake_case القديمة فقط. */
const rawField = (p: Product, key: string): unknown =>
  (p as unknown as Record<string, unknown>)[key];

export function MarketProductConfigurator({
  product,
  buttonColor,
  suggestions,
}: {
  product: Product;
  buttonColor?: string;
  /** منتجات من نفس المتجر تُعرض كاقتراحات «ضيف على طلبك». */
  suggestions?: Product[];
}) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [customerNote, setCustomerNote] = useState('');
  const [quickAdded, setQuickAdded] = useState<Record<string, boolean>>({});

  const unavailable = product.isAvailable === false;
  // أصناف التجزئة بتتبع المخزون → نفاد يمنع الطلب والعدّاد بسقف المتبقي.
  // أصناف المنيو/الخدمات (trackStock=false) مفتوحة بلا سقف.
  const stockState = productStockState(product);
  const soldOut = stockState.soldOut;
  const maxQuantity = stockState.maxQuantity;

  // 1. استخراج مجموعات الأحجام/الأنواع (menuVariants / sizes / colors)
  //    مع توحيد الأسماء: بعض محررات اللوحة بتبعت أحجام بدون id — بنولّد
  //    id مستقر من الترتيب عشان الاختيار والسعر يشتغلوا صح دايمًا.
  const menuVariants: MenuVariantGroup[] = useMemo(() => {
    // النوع يقصَر عند حدود التطبيع فقط — باقي المكون يتعامل مع أنواع نظيفة.
    const raw = (product.menuVariants || rawField(product, 'menu_variants')) as
      Array<Record<string, any>> | undefined;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    return raw.map((grp, gi) => ({
      ...grp,
      id: String(grp?.id ?? `group-${gi}`),
      name: String(grp?.name ?? grp?.label ?? ''),
      sizes: Array.isArray(grp?.sizes)
        ? grp.sizes.map((s: Record<string, any>, si: number) => ({
            ...s,
            id: String(s?.id ?? s?.label ?? `size-${gi}-${si}`),
          }))
        : undefined,
    }));
  }, [product]);

  /**
   * أحجام مُسعّرة — محررات اللوحة (مقهى/مطعم/ملابس/تجزئة) بتبعت objects
   * فيها سعر لكل حجم: {label, price} أو {id, label, price}. بنوحّد الشكل
   * ونعرضها كبطاقات زي المنيو بالظبط — السعر بيتباع الاختيار.
   */
  const pricedSizes: VariantOption[] = useMemo(() => {
    const raw = product.sizes;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    return raw
      .filter(
        (s): s is { id?: string; label?: string; name?: string; price?: number } =>
          typeof s === 'object' &&
          s &&
          Number.isFinite(Number(s.price)) &&
          Number(s.price) > 0 &&
          Boolean(s.label || s.name || s.id)
      )
      .map((s, i) => ({
        id: String(s.id ?? s.label ?? s.name ?? `size-${i}`),
        label: String(s.label ?? s.name ?? s.id),
        price: Number(s.price),
      }));
  }, [product]);

  /** مقاسات نصية بسيطة (من غير أسعار) — بتظهر كشيبس صغيرة. */
  const simpleSizes: string[] = useMemo(() => {
    const raw = product.sizes;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    return raw
      .filter(
        (s) =>
          !(s && typeof s === 'object' && Number.isFinite(Number(s.price)) && Number(s.price) > 0)
      )
      .map((s) => (typeof s === 'string' ? s : s?.name || s?.label || String(s)))
      .filter(Boolean);
  }, [product]);

  /**
   * باقات/عبوات — محرر التجزئة والملابس بيبعت packOptions: [{qty, unit, price}].
   * العبوة الأكبر بتيجي كخيار بسعره الكامل (سعر الباقة كلها).
   */
  const packs: Array<{ id: string; label: string; price: number; qty: number; unit?: string }> =
    useMemo(() => {
      const raw = (product.packOptions || rawField(product, 'pack_options')) as
        Array<Record<string, any>> | undefined;
      if (!Array.isArray(raw) || raw.length === 0) return [];
      return raw
        .filter(
          (p) =>
            p &&
            Number.isFinite(Number(p.qty)) &&
            Number(p.qty) > 0 &&
            Number.isFinite(Number(p.price)) &&
            Number(p.price) > 0
        )
        .map((p, i) => {
          const qty = Number(p.qty);
          const unit = p.unit ? String(p.unit) : undefined;
          return {
            id: String(p.id ?? `pack-${i}`),
            qty,
            unit,
            price: Number(p.price),
            label: `${qty}${unit ? ` ${unit}` : ''}`,
          };
        })
        .sort((a, b) => a.qty - b.qty);
    }, [product]);

  /** ألوان — من اللوحة بتوصل {name, value} فبنعرض دايرة بلون حقيقي لما نقدر. */
  const colors: Array<{ name: string; value?: string }> = useMemo(() => {
    const raw = product.colors;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    return raw
      .map((c) =>
        typeof c === 'string'
          ? { name: c }
          : {
              name: String(c?.name || c?.label || ''),
              value: c?.value || c?.hex || undefined,
            }
      )
      .filter((c) => c.name);
  }, [product]);

  const isColorValue = (v?: string): boolean =>
    !!v &&
    (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.trim()) ||
      /^(rgb|hsl)a?\(/i.test(v.trim()));

  // 2. استخراج الإضافات (addons)
  const normalizedAddons: AddonOption[] = useMemo(() => {
    const raw = (product.addons || rawField(product, 'extras')) as
      Array<Record<string, any>> | undefined;
    if (!Array.isArray(raw) || raw.length === 0) return [];

    const list: AddonOption[] = [];
    raw.forEach((item: Record<string, any>) => {
      if (item?.options && Array.isArray(item.options)) {
        item.options.forEach((opt: Record<string, any>) => {
          if (opt && (opt.name || opt.title)) {
            list.push({
              id: String(opt.id || opt.name),
              name: String(opt.name || opt.title),
              price: Number(opt.price || 0),
              imageUrl: opt.imageUrl,
              variants: Array.isArray(opt.variants) ? opt.variants : undefined,
            });
          }
        });
      } else if (item && (item.name || item.title)) {
        list.push({
          id: String(item.id || item.name),
          name: String(item.name || item.title),
          price: Number(item.price || 0),
          imageUrl: item.imageUrl,
          variants: Array.isArray(item.variants) ? item.variants : undefined,
        });
      }
    });
    return list;
  }, [product]);

  // 3. الحالة المحددة (Selected state)
  const [selectedGroupIdx, setSelectedGroupIdx] = useState(0);
  const currentGroup = menuVariants[selectedGroupIdx] || menuVariants[0];

  const defaultSize = useMemo(() => {
    if (currentGroup?.sizes && currentGroup.sizes.length > 0) {
      return currentGroup.sizes[0];
    }
    return null;
  }, [currentGroup]);

  const [selectedSizeId, setSelectedSizeId] = useState<string>(() => defaultSize?.id || '');
  const [selectedPricedSizeId, setSelectedPricedSizeId] = useState<string>(
    () => pricedSizes[0]?.id || ''
  );
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [selectedSimpleSize, setSelectedSimpleSize] = useState<string>(() => simpleSizes[0] || '');
  const [selectedColor, setSelectedColor] = useState<string>(() => colors[0]?.name || '');

  // لما مجموعات الأحجام تتغيّر (منتج مختلف مثلًا) نرجّع الاختيار لأول حجم
  useEffect(() => {
    if (currentGroup?.sizes?.length) {
      const exists = currentGroup.sizes.some((s) => s.id === selectedSizeId);
      if (!exists) setSelectedSizeId(currentGroup.sizes[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentGroup?.id]);

  // نفس الحكاية للأحجام المُسعّرة والألوان — منتج مختلف = اختيار أولي جديد
  useEffect(() => {
    if (pricedSizes.length > 0 && !pricedSizes.some((s) => s.id === selectedPricedSizeId)) {
      setSelectedPricedSizeId(pricedSizes[0].id);
    }
    if (colors.length > 0 && !colors.some((c) => c.name === selectedColor)) {
      setSelectedColor(colors[0].name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricedSizes, colors]);

  // الإضافات المختارة: خريطة addonId -> { name, price, variantLabel? }
  const [selectedAddons, setSelectedAddons] = useState<
    Record<string, { name: string; price: number; variantLabel?: string }>
  >({});

  // 4. حساب السعر الفعلي
  const basePrice = Number(product.price || 0);

  const activeSizePrice = useMemo(() => {
    // الباقة المختارة بتحدد السعر الكامل للوحدة (سعر العبوة كلها)
    const pack = packs.find((p) => p.id === selectedPackId);
    if (pack) return pack.price;
    if (currentGroup?.sizes && currentGroup.sizes.length > 0) {
      const found =
        currentGroup.sizes.find((s) => s.id === selectedSizeId) || currentGroup.sizes[0];
      if (found && typeof found.price === 'number' && found.price > 0) {
        return found.price;
      }
    }
    // حجم مُسعّر من محررات اللوحة (مقهى/مطعم/ملابس/تجزئة)
    const priced = pricedSizes.find((s) => s.id === selectedPricedSizeId);
    if (priced && typeof priced.price === 'number' && priced.price > 0) return priced.price;
    return basePrice;
  }, [
    currentGroup,
    selectedSizeId,
    selectedPackId,
    packs,
    pricedSizes,
    selectedPricedSizeId,
    basePrice,
  ]);

  const addonsTotal = useMemo(() => {
    return Object.values(selectedAddons).reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  }, [selectedAddons]);

  const unitTotal = activeSizePrice + addonsTotal;
  const grandTotal = unitTotal * quantity;

  // 5. تبديل اختيار الإضافة
  const toggleAddon = (
    addon: AddonOption,
    variant?: { id: string; label: string; price: number }
  ) => {
    setSelectedAddons((prev) => {
      const next = { ...prev };
      const key = addon.id;
      if (next[key] && (!variant || next[key].variantLabel === variant.label)) {
        delete next[key];
      } else {
        const finalPrice = variant?.price ?? addon.price ?? 0;
        next[key] = {
          name: addon.name,
          price: finalPrice,
          variantLabel: variant?.label,
        };
      }
      return next;
    });
  };

  // 6. إضافة للسلة
  const handleAddToCart = () => {
    if (unavailable) return;

    let variantSelection: CartVariantSelection | null = null;
    const selectedPack = packs.find((p) => p.id === selectedPackId);
    if (selectedPack) {
      variantSelection = {
        pack: selectedPack.label,
        qty: selectedPack.qty,
        label: `باقة ${selectedPack.label}`,
        price: selectedPack.price,
        ...(selectedColor ? { color: selectedColor } : {}),
      };
    } else if (currentGroup?.sizes && currentGroup.sizes.length > 0) {
      const curSize =
        currentGroup.sizes.find((s) => s.id === selectedSizeId) || currentGroup.sizes[0];
      const typeLabel = currentGroup.id !== 'base' ? currentGroup.name : '';
      const sizeLabel = curSize?.label || curSize?.name || '';
      variantSelection = {
        type: typeLabel,
        size: sizeLabel,
        typeLabel,
        sizeLabel,
        label: [typeLabel, sizeLabel].filter(Boolean).join(' - '),
        price: curSize?.price,
      };
    } else if (pricedSizes.length > 0) {
      const priced = pricedSizes.find((s) => s.id === selectedPricedSizeId) || pricedSizes[0];
      variantSelection = {
        size: priced.label,
        sizeLabel: priced.label,
        label: [priced.label, selectedColor].filter(Boolean).join(' / '),
        price: priced.price,
        ...(selectedColor ? { color: selectedColor } : {}),
      };
    } else if (selectedSimpleSize || selectedColor) {
      variantSelection = {
        size: selectedSimpleSize || undefined,
        color: selectedColor || undefined,
        label: [selectedSimpleSize, selectedColor].filter(Boolean).join(' / '),
      };
    }

    const addonsPayload = Object.values(selectedAddons).map((a) => ({
      name: a.name,
      price: a.price,
      variant: a.variantLabel || undefined,
    }));

    if (customerNote.trim()) {
      // سقف عملي لملاحظة الصنف: يمنع نصوصاً ضخمة من السفر داخل السلة إلى كل
      // شاشات الطلب والتقارير. الحقن كإضافة سعرها صفر يبقى مسار التوافق
      // الخلفي حتى يتسع الرد الخلفي لحقل ملاحظات مستقل.
      const note = customerNote.trim().slice(0, 200);
      addonsPayload.push({
        name: `ملاحظة: ${note}`,
        price: 0,
        variant: undefined,
      });
    }

    addItem(product, quantity, true, {
      variantSelection: variantSelection || undefined,
      addons: addonsPayload.length > 0 ? addonsPayload : undefined,
      calculatedPrice: unitTotal,
    });

    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  };

  // 7. إضافة سريعة لمنتج مقترح (من غير فتح السلة) — أسلوب تطبيقات الطلبات
  const handleQuickAdd = (suggestion: Product) => {
    if (suggestion.isAvailable === false) return;
    addItem(suggestion, 1, false);
    setQuickAdded((prev) => ({ ...prev, [suggestion.id]: true }));
    window.setTimeout(() => setQuickAdded((prev) => ({ ...prev, [suggestion.id]: false })), 2000);
  };

  const extra = product.extraData || {};
  const isDigital =
    product.unit === 'digital' || Boolean(extra.digital) || Boolean(extra.digitalProduct);
  const isBooking =
    product.unit === 'booking' || Boolean(extra.booking) || Boolean(extra.bookingDetails);
  const calories = extra.calories;
  const prepTime = extra.preparationTime || extra.prepTime;
  const weight = extra.weight;
  const brand = product.brand || extra.brand;

  /** اقتراحات «ضيف على طلبك» — من نفس المتجر بدون المنتج الحالي. */
  const upsellItems = (suggestions || []).filter(
    (s) => s.id !== product.id && s.isAvailable !== false
  );

  const addRow = (
    <div className="flex flex-wrap items-center gap-3">
      {/* عداد الكمية */}
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setQuantity((value) => Math.max(1, value - 1))}
          className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition hover:bg-slate-200 dark:hover:bg-slate-600"
          aria-label="تقليل الكمية"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-7 text-center text-base font-black text-slate-900 dark:text-white">
          {quantity}
          {maxQuantity ? (
            <span className="block text-[10px] font-bold text-slate-400">متاح {maxQuantity}</span>
          ) : null}
        </span>
        <button
          type="button"
          onClick={() =>
            setQuantity((value) => (maxQuantity ? Math.min(value + 1, maxQuantity) : value + 1))
          }
          className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition hover:bg-slate-200 dark:hover:bg-slate-600"
          aria-label="زيادة الكمية"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* زر الإضافة للسلة */}
      <button
        type="button"
        onClick={handleAddToCart}
        className="flex-1 inline-flex min-h-14 items-center justify-between gap-3 rounded-2xl px-6 font-black text-white shadow-lg transition hover:-translate-y-0.5 active:translate-y-0"
        style={{ backgroundColor: buttonColor || '#F97316' }}
      >
        <span className="flex items-center gap-2 text-sm">
          {added ? <Check className="h-5 w-5" /> : <ShoppingCart className="h-5 w-5" />}
          {added ? 'تمت الإضافة للسلة!' : 'إضافة إلى السلة'}
        </span>
        <span className="text-base font-black tabular-nums">{formatPrice(grandTotal)}</span>
      </button>
    </div>
  );

  return (
    <div className="w-full space-y-6 pt-2 pb-24 lg:pb-0">
      {/* ── شارات المواصفات السريعة (سعرات، تحضير، وزن، ماركة) ── */}
      {(calories || prepTime || weight || brand) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {brand && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              الماركة: {brand}
            </span>
          )}
          {calories && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-bold border border-orange-100 dark:border-orange-900/50">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              {calories} سعرة حرارية
            </span>
          )}
          {prepTime && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-100 dark:border-blue-900/50">
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              تجهيز: {prepTime} دقيقة
            </span>
          )}
          {weight && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold">
              <Scale className="w-3.5 h-3.5 text-slate-500" />
              الوزن: {weight} كجم
            </span>
          )}
        </div>
      )}

      {/* ── بطاقة المنتج الرقمي إن وجد ── */}
      {isDigital && (
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 space-y-2">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-extrabold text-sm">
            <FileDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>منتج رقمي (تحميل وتفعيل فوري)</span>
          </div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 leading-relaxed">
            {extra.digital?.instructions ||
              extra.instructions ||
              'يتم تسليم وتوفير رابط تحميل الملف أو كود الترخيص مباشرة بعد إتمام عملية الطلب.'}
          </p>
          {extra.digital?.fileType && (
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
              صيغة الملف: {String(extra.digital.fileType).toUpperCase()}
            </span>
          )}
        </div>
      )}

      {/* ── بطاقة الحجوزات والخدمات إن وجد ── */}
      {isBooking && (
        <div className="p-4 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/50 space-y-2">
          <div className="flex items-center gap-2 text-violet-800 dark:text-violet-300 font-extrabold text-sm">
            <Calendar className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            <span>تفاصيل الحجز والخدمة</span>
          </div>
          <p className="text-xs font-semibold text-violet-700 dark:text-violet-400 leading-relaxed">
            {extra.booking?.duration
              ? `مدة الجلسة / الحجز: ${extra.booking.duration}`
              : 'خدمة حجز مسبق — يتم تنسيق وتأكيد الموعد المناسب بعد الطلب مباشرة.'}
          </p>
          {extra.booking?.capacity && (
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-300 text-[11px] font-bold">
              السعة: {extra.booking.capacity} أفراد
            </span>
          )}
        </div>
      )}

      {/* ── اختيار النوع (menuVariants) ── */}
      {menuVariants.length > 1 && (
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
            <Layers className="w-3.5 h-3.5 text-brand-purple" />
            اختر الصنف / النوع:
          </label>
          <div className="flex flex-wrap gap-2">
            {menuVariants.map((grp, idx) => {
              const active = idx === selectedGroupIdx;
              return (
                <button
                  key={grp.id || idx}
                  type="button"
                  onClick={() => {
                    setSelectedGroupIdx(idx);
                    if (grp.sizes && grp.sizes[0]) {
                      setSelectedSizeId(grp.sizes[0].id);
                    }
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                    active
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {grp.name || `نوع ${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── اختيار الحجم (Sizes) ── */}
      {currentGroup?.sizes && currentGroup.sizes.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
              <Utensils className="w-3.5 h-3.5 text-amber-500" />
              اختر الحجم:
            </label>
            <span className="text-[11px] font-bold text-slate-400">مطلوب تحديد الحجم</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {currentGroup.sizes.map((s) => {
              const active = s.id === (selectedSizeId || currentGroup.sizes?.[0]?.id);
              const sizePrice = typeof s.price === 'number' && s.price > 0 ? s.price : basePrice;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSizeId(s.id)}
                  className={`p-3 rounded-2xl text-right transition-all border flex flex-col justify-between ${
                    active
                      ? 'border-brand-cyan bg-brand-cyan/10 ring-2 ring-brand-cyan/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                    {s.label || s.name || s.id}
                  </span>
                  <span className="text-xs font-black text-brand-cyan mt-1">
                    {formatPrice(sizePrice)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── أحجام مُسعّرة من اللوحة (مقهى/مطعم/ملابس/تجزئة) ──
          نفس ستايل بطاقات المنيو: الاسم فوق والسعر تحت — والسعر بيتحدث مع الاختيار */}
      {menuVariants.length === 0 && pricedSizes.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
              <Utensils className="w-3.5 h-3.5 text-amber-500" />
              اختر الحجم / المقاس:
            </label>
            <span className="text-[11px] font-bold text-slate-400">مطلوب تحديد الحجم</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {pricedSizes.map((s) => {
              const active = s.id === (selectedPricedSizeId || pricedSizes[0]?.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedPricedSizeId(s.id)}
                  className={`p-3 rounded-2xl text-right transition-all border flex flex-col justify-between ${
                    active
                      ? 'border-brand-cyan bg-brand-cyan/10 ring-2 ring-brand-cyan/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                    {s.label}
                  </span>
                  <span className="text-xs font-black text-brand-cyan mt-1">
                    {formatPrice(s.price!)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── باقات / عبوات (packOptions من اللوحة) ── */}
      {packs.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
              <Package className="w-3.5 h-3.5 text-brand-purple" />
              اختر الباقة / العبوة:
            </label>
            <span className="text-[11px] font-bold text-slate-400">وفّر مع الباقات الأكبر</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {/* خيار الوحدة العادية (بدون باقة) */}
            <button
              type="button"
              onClick={() => setSelectedPackId('')}
              className={`p-3 rounded-2xl text-right transition-all border flex flex-col justify-between ${
                selectedPackId === ''
                  ? 'border-brand-cyan bg-brand-cyan/10 ring-2 ring-brand-cyan/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
              }`}
            >
              <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                وحدة واحدة
              </span>
              <span className="text-xs font-black text-brand-cyan mt-1">
                {formatPrice(basePrice)}
              </span>
            </button>
            {packs.map((p) => {
              const active = p.id === selectedPackId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPackId(p.id)}
                  className={`p-3 rounded-2xl text-right transition-all border flex flex-col justify-between ${
                    active
                      ? 'border-brand-cyan bg-brand-cyan/10 ring-2 ring-brand-cyan/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                    {p.label}
                  </span>
                  <span className="text-xs font-black text-brand-cyan mt-1">
                    {formatPrice(p.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── مقاسات بسيطة إن وجدت ── */}
      {menuVariants.length === 0 && simpleSizes.length > 0 && (
        <div className="space-y-2">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 block">
            اختر المقاس:
          </label>
          <div className="flex flex-wrap gap-2">
            {simpleSizes.map((sz) => {
              const active = sz === selectedSimpleSize;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSimpleSize(sz)}
                  className={`min-w-11 h-10 px-3 rounded-xl text-xs font-extrabold border transition-all ${
                    active
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── ألوان إن وجدت — دواير بألوان حقيقية لما القيمة متاحة ── */}
      {colors.length > 0 && (
        <div className="space-y-2.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 block">
            اختر اللون:
            <span className="text-slate-400 font-bold mr-1.5">{selectedColor}</span>
          </label>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((c) => {
              const active = c.name === selectedColor;
              const swatch = isColorValue(c.value) ? c.value : null;
              if (swatch) {
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    aria-label={c.name}
                    aria-pressed={active}
                    title={c.name}
                    className={`relative w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 transition-all ${
                      active
                        ? 'ring-2 ring-brand-cyan ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105'
                        : 'hover:scale-105'
                    }`}
                  >
                    <span
                      className="absolute inset-1 rounded-full"
                      style={{ backgroundColor: swatch }}
                    />
                    {active && (
                      <Check className="absolute inset-0 m-auto w-4 h-4 text-white mix-blend-difference" />
                    )}
                  </button>
                );
              }
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedColor(c.name)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    active
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── الإضافات (Addons) ── */}
      {normalizedAddons.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-500" />
              إضافات على الطلب (اختياري):
            </label>
            <span className="text-[11px] font-bold text-slate-400">يمكنك اختيار أكثر من إضافة</span>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {normalizedAddons.map((addon) => {
              const isSelected = Boolean(selectedAddons[addon.id]);
              const hasSubVariants = Array.isArray(addon.variants) && addon.variants.length > 0;

              return (
                <div
                  key={addon.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 shadow-xs'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          // إلغاء التحديد يحذف الاختيار الحالي أياً كان الخيار المختار —
                          // تمرير الخيار الأول هنا كان يبدّله بصمت بدل حذفه.
                          if (isSelected) {
                            toggleAddon(addon);
                          } else if (hasSubVariants && addon.variants?.[0]) {
                            toggleAddon(addon, addon.variants[0]);
                          } else {
                            toggleAddon(addon);
                          }
                        }}
                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 rounded border-slate-300 dark:border-slate-600"
                      />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {addon.name}
                      </span>
                    </label>

                    {!hasSubVariants && (
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        {addon.price && addon.price > 0
                          ? `+ ${formatPrice(addon.price)}`
                          : 'مجاناً'}
                      </span>
                    )}
                  </div>

                  {hasSubVariants && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-wrap gap-2 mr-7">
                      {addon.variants?.map((v) => {
                        const isSubActive =
                          isSelected && selectedAddons[addon.id]?.variantLabel === v.label;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => toggleAddon(addon, v)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
                              isSubActive
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:border-slate-400'
                            }`}
                          >
                            {v.label} (+ {formatPrice(v.price)})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── ملاحظة العميل على الصنف ── */}
      <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
          <StickyNote className="w-3.5 h-3.5 text-slate-400" />
          ملاحظة على هذا الصنف (اختياري):
        </label>
        <input
          type="text"
          value={customerNote}
          onChange={(e) => setCustomerNote(e.target.value)}
          maxLength={200}
          placeholder="مثال: كاتشب زيادة، بدون بصل، خفيف شطة..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold placeholder:text-slate-400 outline-none focus:border-brand-cyan transition-colors"
        />
        {customerNote.length > 160 && (
          <p className="text-[10px] text-amber-500 font-semibold text-left" dir="ltr">
            {customerNote.length}/200
          </p>
        )}
      </div>

      {/* ── اقتراحات «ضيف على طلبك» — من نفس المتجر ── */}
      {upsellItems.length > 0 && (
        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-orange" />
              ضيف على طلبك — من نفس المتجر
            </label>
            <span className="text-[11px] font-bold text-slate-400">ضغطة واحدة وتتضاف للسلة</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1.5 [scrollbar-width:thin]">
            {upsellItems.slice(0, 10).map((s) => {
              const isQuickAdded = Boolean(quickAdded[s.id]);
              const img = s.imageUrl || s.images?.[0];
              return (
                <div
                  key={s.id}
                  className="shrink-0 w-[150px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden"
                >
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-700">
                    {img ? (
                      <Image
                        src={img}
                        alt={s.name || 'منتج'}
                        fill
                        sizes="150px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ShoppingCart className="w-6 h-6 text-slate-300" />
                      </div>
                    )}
                  </div>
                  <div className="p-2.5 space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 line-clamp-1">
                      {s.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-brand-orange-dark">
                        {formatPrice(s.price ?? 0, s.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(s)}
                        aria-label={`إضافة ${s.name || ''} للسلة`}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                          isQuickAdded
                            ? 'bg-green-500 text-white'
                            : 'bg-brand-cyan text-black hover:opacity-85'
                        }`}
                      >
                        {isQuickAdded ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── الحالة النهائية: غير متوفر / نفدت الكمية / صفوف الإضافة ── */}
      {unavailable ? (
        <p
          role="status"
          className="rounded-xl bg-slate-100 dark:bg-slate-800 p-4 font-bold text-slate-500 text-center"
        >
          المنتج غير متوفر حالياً
        </p>
      ) : soldOut ? (
        <p
          role="status"
          className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-4 font-bold text-amber-600 dark:text-amber-400 text-center"
        >
          نفدت الكمية — متاح تاني لما التاجر يحدّث المخزون
        </p>
      ) : (
        <>
          {/* صف الإضافة على الديسكتوب */}
          <div className="hidden lg:block pt-2">{addRow}</div>
          {/* شريط ثابت أسفل الشاشة على الموبايل — كال تطبيقات الطلبات */}
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-[110] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)]">
            {addRow}
          </div>
        </>
      )}
    </div>
  );
}

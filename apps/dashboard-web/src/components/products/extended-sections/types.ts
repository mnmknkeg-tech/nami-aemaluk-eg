/**
 * Types, default values and section catalog for the extended product form.
 * Extracted verbatim from ExtendedProductSections.tsx (decomposition wave 2)
 * so the main component file stays readable; the public API is re-exported
 * from ExtendedProductSections.tsx unchanged.
 */
import type { OrderFormField } from '../OrderFormFieldsBuilder';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type CustomField = { id: string; key: string; value: string };

export type ProductOption = { id: string; name: string; values: string[] };

export type DigitalProductFile = {
  id: string;
  name: string;
  url?: string;
  fileSize?: string;
  downloadLimit?: number | null;
  expiryDays?: number | null;
};

export type ProductExtraData = {
  // الملفات الرقمية
  digitalFiles?: DigitalProductFile[];
  // نموذج الطلب (للخدمات)
  orderFormFields?: OrderFormField[];
  // أساسيات موسّعة (تُحفظ في extra_data)
  costPrice?: number | null;
  brand?: string;
  googleCategory?: string;
  localCategory?: string;
  youtubeUrl?: string;
  // المعلومات المتقدمة
  calories?: number | null; // السعرات الحرارية
  subtitle?: string; // العنوان الفرعي
  promoTitle?: string; // العنوان الترويجي
  // التخفيضات
  discountPrice?: number | null;
  discountStart?: string; // yyyy-mm-dd
  discountEnd?: string;
  // قنوات عرض المنتج
  channelWebsite?: boolean; // default true
  channelApp?: boolean; // default false
  // خيارات شراء المنتج
  allowFileAttachment?: boolean;
  allowCustomerNote?: boolean;
  vatApplicable?: boolean; // المنتج خاضع لضريبة القيمة المضافة
  // الوسوم
  tags?: string[];
  // الشحن
  requiresShipping?: boolean; // default true
  // المخزون
  trackInventory?: boolean; // تتبع مخزون الباقة
  stockQuantity?: number | null;
  weightGrams?: number | null;
  weightUnit?: 'جرام' | 'كيلوجرام' | 'رطل' | 'أونصة'; // default 'جرام'
  maxQtyPerCustomer?: number | null;
  sku?: string;
  barcode?: string;
  mpn?: string;
  gtin?: string;
  allowQtySelector?: boolean; // تحديد كمية الشراء (default true)
  // بيانات SEO
  seoTitle?: string;
  seoSlug?: string;
  seoDescription?: string;
  // الكميات
  unlimitedStock?: boolean; // كمية لا محدودة (default true)
  warehouseQty?: number | null; // كمية الفرع الرئيسي (للعرض فقط)
  // خيارات المنتج
  productOptions?: ProductOption[];
  // الحقول المخصصة
  customFields?: CustomField[];
  // الإشعارات
  lowStockNotifyQty?: number | null; // نبهني عند وصول الكمية إلى
  backInStockMinQty?: number | null; // default 15
  backInStockPercent?: number | null; // default 100
};

/** القيم الافتراضية للبيانات الموسّعة للمنتج */
export function defaultExtraData(): ProductExtraData {
  return {
    channelWebsite: true,
    channelApp: false,
    requiresShipping: true,
    vatApplicable: true,
    allowQtySelector: true,
    unlimitedStock: true,
    warehouseQty: 0,
    productOptions: [],
    orderFormFields: [],
    customFields: [],
    digitalFiles: [],
    backInStockMinQty: 15,
    backInStockPercent: 100,
    tags: [],
    weightGrams: null,
    weightUnit: 'جرام',
  };
}

export type VarChip = { label: string; variable: string };

/** شرائح المتغيرات تحت العنوان الفرعي والعنوان الترويجي */
export const PROMO_VAR_CHIPS: VarChip[] = [
  { label: 'نسبة الخصم: {percent}', variable: '{percent}' },
  { label: 'مبلغ الخصم: {discount}', variable: '{discount}' },
  { label: 'العلامة التجارية: {brand}', variable: '{brand}' },
];

/** شرائح المتغيرات تحت عنوان الصفحة ووصف الصفحة */
export const PAGE_VAR_CHIPS: VarChip[] = [
  { label: '{Name}', variable: '{Name}' },
  { label: '{Category}', variable: '{Category}' },
  { label: '{Brand}', variable: '{Brand}' },
];

/** شرائح المتغيرات تحت الرابط المخصص */
export const SLUG_VAR_CHIPS: VarChip[] = [...PAGE_VAR_CHIPS, { label: '{SKU}', variable: '{SKU}' }];

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export const SECTION_TITLES = [
  'المعلومات المتقدمة',
  'التخفيضات',
  'قنوات عرض المنتج',
  'خيارات شراء المنتج',
  'الوسوم',
  'الشحن',
  'المخزون',
  'بيانات SEO',
  'الكميات',
  'الخيارات',
  'نموذج الطلب',
  'الملفات',
  'الحقول المخصصة',
  'الإشعارات',
] as const;

export type SectionId = (typeof SECTION_TITLES)[number];

import type { PagePlacementMode } from '../../../types/builder';

// ─── المرحلة 4 من خطة التبسيط: عقد لوحة الصفحات ────────────────────────────
// بيانات نية مشتركة بين معالج الإضافة وإعدادات الصفحة وشارات القائمة،
// مستخرجة من ثلاث نسخ مكررة كانت متنافرة (افتراضي الإضافة standalone
// بينما وعد الخطة بأن كل صفحة جديدة تظهر في الهيدر تلقائيًا).

/** كل صفحة جديدة تظهر كرابط في الهيدر تلقائيًا (عقد المرحلة 4)؛
 * يمكن للتاجر تغيير الموضع لاحقًا من إعدادات الصفحة. */
export const DEFAULT_PAGE_PLACEMENT: PagePlacementMode = 'header_direct';

/** توليد المسار من الاسم — نفس القاعدة التي كانت مكررة في أربعة مواضع. */
export function slugFromName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}

export interface PlacementOptionMeta {
  mode: PagePlacementMode;
  label: string;
  description: string;
}

/** أنماط موضع الصفحة الأربعة بنفس الصياغة الظاهرة للتاجر في كل الشاشات. */
export const PLACEMENT_OPTIONS: readonly PlacementOptionMeta[] = [
  {
    mode: 'header_direct',
    label: 'رابط مباشر في شريط الهيدر',
    description: 'يظهر كزر/رابط رئيسي علوي مباشر بجانب روابط القائمة',
  },
  {
    mode: 'header_dropdown',
    label: 'داخل قائمة منسدلة لقسم في الهيدر',
    description: 'يضاف كعنصر فرعي أنيق داخل إحدى قوائم الأقسام المنسدلة',
  },
  {
    mode: 'standalone',
    label: 'صفحة مستقلة فقط (بدون رابط بالهيدر)',
    description: 'صفحة هبوط أو صفحة ترويجية خاصة يتم التوجيه لها برابط مباشر',
  },
  {
    mode: 'header_and_footer',
    label: 'في الهيدر والفوتر معاً',
    description: 'تظهر في شريط التنقل العلوي وأسفل الموقع في روابط الفوتر',
  },
];

/** وصف عربي قصير لموضع الصفحة — نص شارة القائمة وملخص المراجعة. */
export function describePlacement(mode?: PagePlacementMode, parentTitle?: string): string {
  switch (mode) {
    case 'header_dropdown':
      return parentTitle ? `منسدلة (${parentTitle})` : 'منسدلة';
    case 'standalone':
      return 'صفحة مستقلة';
    case 'header_and_footer':
      return 'هيدر وفوتر';
    default:
      return 'رابط بالهيدر';
  }
}

export type PageTemplateId =
  | 'blank'
  | 'hero_services'
  | 'catalog_grid'
  | 'contact_form'
  | 'landing_page'
  | 'product_page'
  | 'login_page'
  | 'register_page'
  | 'booking_page'
  | 'subscriptions_page';

export interface PageTemplateOption {
  id: PageTemplateId;
  label: string;
  hint?: string;
  /** يملأ الاسم تلقائيًا إذا ترك التاجر حقل الاسم فارغًا. */
  presetName?: string;
  presetSlug?: string;
}

/** قوالب الصفحة الثمانية — بلا آثار جانبية خفية على الموضع (عقد المرحلة 4). */
export const PAGE_TEMPLATE_OPTIONS: readonly PageTemplateOption[] = [
  {
    id: 'landing_page',
    label: 'صفحة هبوط جاهزة بنقرة واحدة',
    hint: 'هيرو + مميزات + أرقام + آراء عملاء + زر طلب',
    presetName: 'عرض ترويجي خاص',
    presetSlug: 'promo',
  },
  { id: 'catalog_grid', label: 'معرض / منتجات' },
  { id: 'hero_services', label: 'خدمات ومزايا' },
  { id: 'contact_form', label: 'تواصل ونموذج' },
  { id: 'product_page', label: 'صفحة منتج وتفاصيل' },
  { id: 'login_page', label: 'تسجيل الدخول', presetName: 'تسجيل الدخول', presetSlug: 'login' },
  { id: 'register_page', label: 'إنشاء حساب', presetName: 'إنشاء حساب', presetSlug: 'register' },
  {
    id: 'booking_page',
    label: 'حجز مواعيد (عيادات ومراكز)',
    hint: 'نموذج حجز + مواعيد عمل + خدمات + أسئلة شائعة',
    presetName: 'حجز موعد',
    presetSlug: 'booking',
  },
  {
    id: 'subscriptions_page',
    label: 'باقات واشتراكات',
    hint: 'باقات أسعار + أسئلة شائعة + دعوة اشتراك',
    presetName: 'الاشتراكات والباقات',
    presetSlug: 'subscriptions',
  },
  { id: 'blank', label: 'صفحة فارغة' },
];

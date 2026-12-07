import type { PagePlacementMode } from '../../../types/builder';
import type { PageTemplateId } from './pagePanelUtils';

// ─── سجل مخططات الصفحات — المصدر الوحيد لقوالب الإضافة السريعة ──────────────
// كان كل زر إضافة سريعة يحمل خياراته مرمّزة يدويًا داخل المكوّن (اسم/مسار/
// موضع/قالب)، فتشتتت المعرفة بين المكوّن وسجل PAGE_TEMPLATE_OPTIONS.
// الآن مخطط واحد = بطاقة واحدة تُرسم من البيانات، والموضع يتبع عقد المرحلة 4:
// الصفحات الرئيسية تظهر في الهيدر تلقائيًا، والصفحات الخاصة تبقى مستقلة.

export type PageBlueprintCategory = 'essential' | 'services' | 'commerce' | 'legal';

export type PageBlueprintIcon =
  'rocket' | 'calendar' | 'badge' | 'phone' | 'shopping' | 'building' | 'user' | 'shield' | 'plus';

export interface PageBlueprint {
  id: string;
  /** اسم الصفحة الافتراضي — يغيّره التاجر لاحقًا من إعدادات الصفحة. */
  name: string;
  slug: string;
  headerTitle: string;
  pageTemplate: PageTemplateId;
  placement: PagePlacementMode;
  /** وصف سطر واحد يظهر تحت اسم المخطط في البطاقة. */
  description: string;
  /** ماذا يبني القالب تلقائيًا — نص التلميح أسفل اسم البطاقة. */
  highlights: string;
  icon: PageBlueprintIcon;
  /** المخططات المميزة تظهر ببطاقات عريضة أعلى القائمة. */
  featured?: boolean;
  /** شارة "جديد" للمخططات المضافة حديثًا. */
  isNew?: boolean;
  category: PageBlueprintCategory;
}

export const BLUEPRINT_CATEGORY_LABELS: Record<PageBlueprintCategory, string> = {
  essential: 'صفحات أساسية',
  services: 'خدمات وحجوزات',
  commerce: 'تجارة وبيع',
  legal: 'قانونية ومستقلة',
};

export const PAGE_BLUEPRINTS: readonly PageBlueprint[] = [
  {
    id: 'promo',
    name: 'عرض ترويجي خاص',
    slug: 'promo',
    headerTitle: 'عرض خاص',
    pageTemplate: 'landing_page',
    placement: 'standalone',
    description: 'صفحة هبوط كاملة لنشرة أو حملة توجّه لها برابط مباشر',
    highlights: 'هيرو + مميزات + أرقام موثوقية + آراء عملاء + زر طلب',
    icon: 'rocket',
    featured: true,
    category: 'essential',
  },
  {
    id: 'booking',
    name: 'حجز موعد',
    slug: 'booking',
    headerTitle: 'حجز موعد',
    pageTemplate: 'booking_page',
    placement: 'header_direct',
    description: 'استقبال طلبات الحجز للعيادات والمراكز والعيادات المتعددة التخصصات',
    highlights: 'نموذج حجز + مواعيد العمل + شبكة الخدمات + أسئلة شائعة',
    icon: 'calendar',
    featured: true,
    isNew: true,
    category: 'services',
  },
  {
    id: 'subscriptions',
    name: 'الاشتراكات والباقات',
    slug: 'subscriptions',
    headerTitle: 'الاشتراكات',
    pageTemplate: 'subscriptions_page',
    placement: 'header_direct',
    description: 'باقات عضوية بأسعار متدرجة للجيم والنوادي وخدمات الاشتراك',
    highlights: 'ثلاث باقات أسعار + أسئلة شائعة + دعوة اشتراك ختامية',
    icon: 'badge',
    featured: true,
    isNew: true,
    category: 'services',
  },
  {
    id: 'store',
    name: 'المتجر والكتالوج',
    slug: 'catalog',
    headerTitle: 'المتجر',
    pageTemplate: 'catalog_grid',
    placement: 'header_and_footer',
    description: 'واجهة البيع: تصنيفات + شبكة منتجات + عروض خاصة',
    highlights: 'تبويبات فلترة + شبكة منتجات قابلة للربط بمخزونك',
    icon: 'shopping',
    category: 'commerce',
  },
  {
    id: 'contact',
    name: 'اتصل بنا وفروعنا',
    slug: 'contact',
    headerTitle: 'اتصل بنا',
    pageTemplate: 'contact_form',
    placement: 'header_direct',
    description: 'نموذج تواصل سريع مع بيانات الفروع والواتساب',
    highlights: 'نموذج + بيانات الاتصال + زر واتساب',
    icon: 'phone',
    category: 'essential',
  },
  {
    id: 'about',
    name: 'من نحن وقصتنا',
    slug: 'about',
    headerTitle: 'من نحن',
    pageTemplate: 'hero_services',
    placement: 'header_direct',
    description: 'نبذة عن الشركة وفريق العمل ومزايا الخدمة',
    highlights: 'شبكة مزايا + أرقام ثقة',
    icon: 'building',
    category: 'essential',
  },
  {
    id: 'login',
    name: 'تسجيل الدخول / حسابي',
    slug: 'login',
    headerTitle: 'حسابي',
    pageTemplate: 'login_page',
    placement: 'standalone',
    description: 'بوابة حساب العميل لمتابعة الطلبات والاشتراكات',
    highlights: 'نموذج دخول مستقل + مزايا العضوية',
    icon: 'user',
    category: 'essential',
  },
  {
    id: 'privacy',
    name: 'سياسة الخصوصية والشروط',
    slug: 'privacy-policy',
    headerTitle: 'الخصوصية والشروط',
    pageTemplate: 'blank',
    placement: 'standalone',
    description: 'صفحة قانونية جاهزة للتعبئة — بدون رابط في الهيدر',
    highlights: 'هيرو بسيط + محتوى حر',
    icon: 'shield',
    category: 'legal',
  },
  {
    id: 'blank',
    name: 'صفحة فارغة',
    slug: 'blank-page',
    headerTitle: 'صفحة جديدة',
    pageTemplate: 'blank',
    placement: 'standalone',
    description: 'ابدأ من الصفر وتخصّص كل شيء بنفسك',
    highlights: 'بدون أقسام مبدئية',
    icon: 'plus',
    category: 'legal',
  },
];

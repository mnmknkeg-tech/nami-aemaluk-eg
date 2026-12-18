import { Website, ComponentNode, DesignTokens } from '../../../types/builder';
import { getMergedThemeTokens } from '../../defaultTheme';
import { ActivityTemplateMeta } from '../allActivities/types';
import { megaBusinessActivities } from './megaActivities';
import { moreBusinessActivities } from './moreActivities';
import {
  applyFontPair,
  applyPaletteShift,
  applyShapeFamily,
  deriveDesignDNA,
  isDarkHexColor,
  mixHexColors,
  EXTRA_FEATURES,
  type DesignDNA,
} from './designDNA';
import { getMerchantStorefrontUrl } from '@ray-eg/shared/merchant/siteUrls';

/**
 * Resolve the DNA hero tone into a concrete LIGHT background color from the
 * activity's theme tokens. All four treatments stay light because the hero
 * renderer's text styles assume dark text.
 */
function heroBackground(dna: DesignDNA, colors: DesignTokens['colors']): string {
  switch (dna.heroTone) {
    case 'tinted':
      return mixHexColors(colors.surface, colors.primary, 0.1);
    case 'accent-wash':
      return mixHexColors(colors.surface, colors.accent, 0.16);
    case 'plain':
      return colors.background;
    case 'surface':
    default:
      return colors.surface;
  }
}

export const generateActivityWebsite = (meta: ActivityTemplateMeta, variant = 0): Website => {
  // Design DNA: deterministic per (activityId, variant) — variant 0 keeps the
  // catalog stable while making every activity LOOK different; higher variants
  // ("شكل آخر" re-roll) derive a coherent, different design for the SAME activity.
  const dna = deriveDesignDNA(meta.id, variant);
  const baseTheme = getMergedThemeTokens(meta.themeKey);
  const theme = applyPaletteShift(
    applyShapeFamily(applyFontPair(baseTheme, dna.fontPair), dna.shape),
    dna.paletteShift
  );
  const colors = theme.colors;
  const heroBg = heroBackground(dna, colors);
  const heroBorder = mixHexColors(colors.border, colors.primary, 0.06);
  const footerText = isDarkHexColor(colors.secondary) ? '#f8fafc' : '#0f172a';
  const metaSlug = meta.id.replace('site_', '');
  let storefrontHost = '';
  try {
    storefrontHost = new URL(getMerchantStorefrontUrl(metaSlug)).host;
  } catch {
    storefrontHost = '';
  }
  const matchedDetail = [...megaBusinessActivities, ...moreBusinessActivities].find(
    (a) => a.id === meta.id
  );

  const heroBadge = matchedDetail?.hero.badge || `${meta.badge} | ${dna.badgeText}`;
  const heroTitle = matchedDetail?.hero.title || `أفضل خدمات ومنتجات ${meta.name}`;
  const heroHighlight = matchedDetail?.hero.highlightTitle || `بأعلى معايير الجودة والضمان`;
  const heroDesc = matchedDetail?.hero.description || meta.description;
  const heroImg =
    matchedDetail?.hero.heroImage ||
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop&q=80';

  // الأنشطة الطبية (عيادات/مستشفيات/أسنان/طبيعي/عيون/بيطرة) تبيع "حجز موعد"
  // لا "منتجًا في سلة": نخفي زر الإضافة للسلة ونخلي زر البطاقة حجزًا يوصل
  // لصفحة التواصل والحجز. الصيدليات استثناء — تجارة حقيقية تحتفظ بالسلة.
  const bookingMode = meta.bookingMode === true || matchedDetail?.bookingMode === true;
  const bookingCardOverrides = bookingMode
    ? {
        // buyButtonMode 'hidden' يُقرأ من resolveProductCardOptions في الكانفس
        // والموقع المنشور معًا — فيختفي زر "إضافة للسلة" من الاثنين.
        buyButtonMode: 'hidden' as const,
        ctaText: 'احجز الآن',
      }
    : {};

  const items = matchedDetail?.items || [
    {
      id: `${meta.id}_item_1`,
      title: `باقة ${meta.tags[0] || 'الخدمات الأساسية'} من ${meta.name}`,
      subtitle: `خيار مثالي يلبي احتياجات عملائنا في ${meta.category} مع ضمان وخدمة ما بعد البيع`,
      price: 'السعر حسب الطلب',
      badge: 'الأكثر طلباً',
      imageUrl: heroImg,
      features: ['ضمان معتمد', 'توصيل وتركيب فوري', 'دعم فني 24/7', 'تقسيط بدون فوائد'],
      buttonText: 'طلب الخدمة / الحجز',
    },
    {
      id: `${meta.id}_item_2`,
      title: meta.tags[1] ? `عرض ${meta.tags[1]} المتكامل` : 'الباقة الفاخرة المتكاملة',
      subtitle: `حل شامل ومخصص للمشاريع والمؤسسات في ${meta.category} بأعلى المواصفات`,
      price: 'عرض سعر مخصص',
      badge: 'متكامل',
      imageUrl:
        'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=800&auto=format&fit=crop&q=80',
      features: ['شامل التركيب والمواد', 'مواصفات حصرية', 'إشراف فني متخصص', 'خصم خاص على الكميات'],
      buttonText: 'طلب تسعير',
    },
    {
      id: `${meta.id}_item_3`,
      title: meta.tags[2] ? `خدمة ${meta.tags[2]} السريعة` : 'الخدمة الاقتصادية السريعة',
      subtitle: 'خدمة سريعة في نفس اليوم بجودة عالية وأسعار تنافسية',
      price: 'استفسر عن السعر',
      badge: 'عرض خاص',
      imageUrl:
        'https://images.unsplash.com/photo-1558997519-83ea9252edf8?w=800&auto=format&fit=crop&q=80',
      features: ['إنجاز في نفس اليوم', 'فنيين معتمدين', 'فاتورة وضمان رسمي', 'دفع عند الاستلام'],
      buttonText: 'حجز فوري',
    },
  ];

  // Real header navigation: bullet labels are resolved by the renderers against
  // this array, so every generated template gets CLICKABLE page links in the
  // canvas, on the published site, in the mobile drawer, and in the PagesPanel
  // nav editor — instead of a dead text paragraph.
  const generatedNavItems = [
    { label: 'الرئيسية', destination: { type: 'page' as const, pageId: 'page_home' } },
    { label: 'الخدمات والمنتجات', destination: { type: 'page' as const, pageId: 'page_services' } },
    { label: 'من نحن وقصتنا', destination: { type: 'page' as const, pageId: 'page_about' } },
    { label: 'تواصل معنا والحجز', destination: { type: 'page' as const, pageId: 'page_contact' } },
  ];

  // Section order varies per DNA so two businesses don't share one rhythm.
  const homeSections =
    dna.sectionOrder === 'items-first'
      ? ['gen_header', 'gen_hero', 'gen_items_grid', 'gen_features', 'gen_form', 'gen_footer']
      : ['gen_header', 'gen_hero', 'gen_features', 'gen_items_grid', 'gen_form', 'gen_footer'];

  const components: Record<string, ComponentNode> = {
    page_root: {
      id: 'page_root',
      name: `الصفحة الرئيسية - ${meta.name}`,
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: homeSections,
      props: {},
      styles: {
        desktop: {
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          minHeight: '100vh',
          backgroundColor: colors.background,
          textColor: colors.textPrimary,
        },
      },
    },
    gen_header: {
      id: 'gen_header',
      name: 'ترويسة الموقع',
      type: 'header',
      category: 'section',
      parentId: 'page_root',
      childrenIds: ['gen_header_inner'],
      isGlobal: true,
      props: { sticky: true },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          backdropBlur: '12px',
          borderBottomWidth: '1px',
          borderColor: colors.border,
          paddingTop: '16px',
          paddingBottom: '16px',
          position: 'sticky',
          top: '0px',
          zIndex: 50,
        },
      },
    },
    gen_header_inner: {
      id: 'gen_header_inner',
      name: 'حاوية الترويسة',
      type: 'container',
      category: 'layout',
      parentId: 'gen_header',
      childrenIds: ['gen_brand_badge', 'gen_nav_items', 'gen_header_cta'],
      props: {},
      styles: {
        desktop: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: '1280px',
          marginLeft: 'auto',
          marginRight: 'auto',
          paddingLeft: '24px',
          paddingRight: '24px',
        },
        mobile: {
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          paddingLeft: '12px',
          paddingRight: '12px',
          gap: '8px',
          overflow: 'hidden',
        },
      },
    },
    gen_brand_badge: {
      id: 'gen_brand_badge',
      name: 'شعار وهوية المنشأة',
      type: 'heading',
      category: 'typography',
      parentId: 'gen_header_inner',
      childrenIds: [],
      props: { text: `${meta.icon} ${meta.name}`, level: 'h3' },
      styles: {
        desktop: { fontSize: '20px', fontWeight: '800', textColor: colors.primary },
        mobile: {
          fontSize: '13px',
          fontWeight: '800',
          textColor: colors.primary,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          flexShrink: 1,
        },
      },
    },
    gen_nav_items: {
      id: 'gen_nav_items',
      name: 'روابط الترويسة',
      type: 'paragraph',
      category: 'navigation',
      parentId: 'gen_header_inner',
      childrenIds: [],
      props: {
        text: 'الرئيسية • الخدمات والمنتجات • من نحن وقصتنا • تواصل معنا والحجز',
        navigationItems: generatedNavItems,
      },
      styles: {
        desktop: { fontSize: '14px', fontWeight: '600', textColor: '#475569' },
        mobile: { display: 'none' },
      },
    },
    gen_header_cta: {
      id: 'gen_header_cta',
      name: 'زر الاتصال والحجز',
      type: 'button',
      category: 'action',
      parentId: 'gen_header_inner',
      childrenIds: [],
      props: { label: dna.ctaPair.secondary, variant: 'primary', linkUrl: '#contact' },
      styles: {
        desktop: {
          backgroundColor: colors.primary,
          textColor: '#ffffff',
          paddingLeft: '20px',
          paddingRight: '20px',
          paddingTop: '10px',
          paddingBottom: '10px',
          borderRadius: '10px',
          fontWeight: '700',
        },
        mobile: {
          backgroundColor: colors.primary,
          textColor: '#ffffff',
          paddingLeft: '10px',
          paddingRight: '10px',
          paddingTop: '6px',
          paddingBottom: '6px',
          borderRadius: '8px',
          fontSize: '11px',
          fontWeight: '700',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        },
      },
    },
    gen_hero: {
      id: 'gen_hero',
      name: 'القسم الترويجي الرئيسي (Hero)',
      type: 'hero',
      category: 'section',
      parentId: 'page_root',
      childrenIds: [],
      props: {
        badge: heroBadge,
        title: heroTitle,
        highlightTitle: heroHighlight,
        description: heroDesc,
        primaryCtaText: dna.ctaPair.primary,
        primaryCtaLink: '#items',
        secondaryCtaText: dna.ctaPair.secondary,
        secondaryCtaLink: '#contact',
        imageUrl: heroImg,
        // Service commitments — NOT fabricated numbers. Generated sites used to
        // publish fake "‎+5,000 عميل" / "4.9 ★" stats for brand-new stores.
        // The DNA picks an honest set per design (empty array hides the row).
        stats: dna.showStats ? dna.statsSet : [],
      },
      styles: {
        desktop: {
          width: '100%',
          backgroundColor: heroBg,
          textAlign: dna.heroCentered ? 'center' : 'right',
          paddingTop: '64px',
          paddingBottom: '64px',
          borderBottomWidth: '1px',
          borderColor: heroBorder,
        },
        mobile: {
          width: '100%',
          backgroundColor: heroBg,
          textAlign: dna.heroCentered ? 'center' : 'right',
          paddingTop: '28px',
          paddingBottom: '28px',
          paddingLeft: '14px',
          paddingRight: '14px',
          borderBottomWidth: '1px',
          borderColor: heroBorder,
        },
      },
    },
    gen_features: {
      id: 'gen_features',
      name: 'مميزات المنشأة والضمانات',
      type: 'features',
      category: 'section',
      parentId: 'page_root',
      childrenIds: [],
      props: {
        title: `لماذا يختارنا عملاء ${meta.name}؟`,
        subtitle: `التزامنا في ${meta.category}: دقة في المواعيد، حرفية في التنفيذ، وخدمة ما بعد البيع`,
        features: [
          {
            title: 'جودة وضمان معتمد رسمي',
            description: `شهادات فحص وضمانات موثقة على كل ${meta.tags[0] || 'خدمة'} نقدمها.`,
            iconName: 'ShieldCheck',
          },
          {
            title: 'فريق مهني متخصص ومحترف',
            description: 'كوادر مؤهلة بخبرات عريقة وتقنيات متطورة تضمن تنفيذ أعمالك بدقة.',
            iconName: 'Users',
          },
          {
            title: 'أسعار تنافسية وخطط دفع مرنة',
            description: 'أفضل قيمة مقابل السعر مع إمكانية التقسيط الميسر عبر الدفع عند الاستلام.',
            iconName: 'CreditCard',
          },
          ...EXTRA_FEATURES.slice(0, dna.extraFeatureCount),
        ],
      },
      styles: {
        desktop: {
          width: '100%',
          backgroundColor: colors.background,
          paddingTop: '64px',
          paddingBottom: '64px',
        },
        mobile: {
          width: '100%',
          backgroundColor: colors.background,
          paddingTop: '28px',
          paddingBottom: '28px',
          paddingLeft: '14px',
          paddingRight: '14px',
        },
      },
    },
    gen_items_grid: {
      id: 'gen_items_grid',
      name: 'قسم المنتجات والخدمات المعروضة',
      type: 'grid',
      category: 'section',
      parentId: 'page_root',
      childrenIds: [],
      props: {
        title: `أبرز عروض وخدمات ${meta.name}`,
        subtitle: bookingMode
          ? 'اختر الخدمة المناسبة واحجز موعدك — التفاصيل والأسعار توضيحية قبل الكشف'
          : 'اختر الخدمة أو المنتج المناسب مع تفاصيل دقيقة للأسعار والمواصفات',
        ...bookingCardOverrides,
        items,
      },
      styles: {
        desktop: {
          width: '100%',
          backgroundColor: colors.surface,
          paddingTop: '64px',
          paddingBottom: '64px',
          borderTopWidth: '1px',
          borderBottomWidth: '1px',
          borderColor: colors.border,
        },
        mobile: {
          width: '100%',
          backgroundColor: colors.surface,
          paddingTop: '28px',
          paddingBottom: '28px',
          paddingLeft: '14px',
          paddingRight: '14px',
          borderTopWidth: '1px',
          borderBottomWidth: '1px',
          borderColor: colors.border,
        },
      },
    },
    gen_form: {
      id: 'gen_form',
      name: 'نموذج الحجز والتواصل السريع',
      type: 'form',
      category: 'forms',
      parentId: 'page_root',
      childrenIds: [],
      props: {
        title: dna.formIntro.title,
        subtitle: dna.formIntro.subtitle,
        buttonText: 'تأكيد إرسال الطلب',
        fields: [
          {
            name: 'name',
            label: 'الاسم الكريم',
            type: 'text',
            placeholder: 'مثال: محمود السيد',
            required: true,
          },
          {
            name: 'phone',
            label: 'رقم الجوال للتواصل والواتساب',
            type: 'tel',
            placeholder: '01xxxxxxxxx',
            required: true,
          },
          {
            name: 'service_needed',
            label: 'الخدمة أو الاستفسار المطلوب',
            type: 'text',
            placeholder: 'اكتب تفاصيل طلبك...',
            required: true,
          },
        ],
      },
      styles: {
        desktop: {
          width: '100%',
          backgroundColor: colors.background,
          paddingTop: '64px',
          paddingBottom: '64px',
        },
        mobile: {
          width: '100%',
          backgroundColor: colors.background,
          paddingTop: '28px',
          paddingBottom: '28px',
          paddingLeft: '14px',
          paddingRight: '14px',
        },
      },
    },
    gen_footer: {
      id: 'gen_footer',
      name: 'تذييل الموقع',
      type: 'footer',
      category: 'section',
      parentId: 'page_root',
      childrenIds: [],
      props: {
        brandName: meta.name,
        description: `${meta.name} — ${dna.footerTagline}`,
        // Empty by default: a placeholder email the merchant does not own must
        // never be published (was contact@<slug>.com).
        phone: '',
        email: '',
        address: '',
      },
      styles: {
        desktop: {
          width: '100%',
          backgroundColor: colors.secondary,
          textColor: footerText,
          paddingTop: '48px',
          paddingBottom: '32px',
        },
        mobile: {
          width: '100%',
          backgroundColor: colors.secondary,
          textColor: footerText,
          paddingTop: '24px',
          paddingBottom: '24px',
          paddingLeft: '14px',
          paddingRight: '14px',
          fontSize: '11px',
          textAlign: 'center',
        },
      },
    },
    page_services_root: {
      id: 'page_services_root',
      name: `صفحة الخدمات والمنتجات - ${meta.name}`,
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: [
        'gen_header__services',
        'gen_items_grid__services',
        'gen_form__services',
        'gen_footer__services',
      ],
      props: {},
      styles: {
        desktop: {
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          minHeight: '100vh',
          backgroundColor: colors.background,
          textColor: colors.textPrimary,
        },
      },
    },
    page_about_root: {
      id: 'page_about_root',
      name: `صفحة من نحن - ${meta.name}`,
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: [
        'gen_header__about',
        'gen_features__about',
        'gen_form__about',
        'gen_footer__about',
      ],
      props: {},
      styles: {
        desktop: {
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          minHeight: '100vh',
          backgroundColor: colors.background,
          textColor: colors.textPrimary,
        },
      },
    },
    page_contact_root: {
      id: 'page_contact_root',
      name: `صفحة التواصل والحجز - ${meta.name}`,
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: ['gen_header__contact', 'gen_form__contact', 'gen_footer__contact'],
      props: {},
      styles: {
        desktop: {
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          minHeight: '100vh',
          backgroundColor: colors.background,
          textColor: colors.textPrimary,
        },
      },
    },
  };

  // Each page owns its node instances. Sharing generated IDs between pages makes
  // selection and edits leak across pages in the builder.
  const clonePageNodes = (pageKey: string, rootId: string, nodeIds: string[]) => {
    for (const nodeId of nodeIds) {
      const source = components[nodeId];
      if (!source) continue;
      const cloneId = `${nodeId}__${pageKey}`;
      components[cloneId] = {
        ...source,
        id: cloneId,
        parentId: source.parentId === 'page_root' ? rootId : `${source.parentId}__${pageKey}`,
        childrenIds: source.childrenIds.map((childId) => `${childId}__${pageKey}`),
      };
    }
  };

  clonePageNodes('services', 'page_services_root', [
    'gen_header',
    'gen_header_inner',
    'gen_brand_badge',
    'gen_nav_items',
    'gen_header_cta',
    'gen_items_grid',
    'gen_form',
    'gen_footer',
  ]);
  clonePageNodes('about', 'page_about_root', [
    'gen_header',
    'gen_header_inner',
    'gen_brand_badge',
    'gen_nav_items',
    'gen_header_cta',
    'gen_features',
    'gen_form',
    'gen_footer',
  ]);
  clonePageNodes('contact', 'page_contact_root', [
    'gen_header',
    'gen_header_inner',
    'gen_brand_badge',
    'gen_nav_items',
    'gen_header_cta',
    'gen_form',
    'gen_footer',
  ]);

  const pages = [
    {
      id: 'page_home',
      name: 'الرئيسية',
      slug: 'home',
      rootNodeId: 'page_root',
      metadata: {
        title: `${meta.name} | ${meta.badge}`,
        description: meta.description,
        slug: 'home',
        isHomePage: true,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'page_services',
      name: 'الخدمات والمنتجات',
      slug: 'services',
      rootNodeId: 'page_services_root',
      metadata: {
        title: `الخدمات والمنتجات | ${meta.name}`,
        description: `تصفح أرقى الخدمات والمنتجات المقدمة من ${meta.name}`,
        slug: 'services',
        isHomePage: false,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'page_about',
      name: 'من نحن وقصتنا',
      slug: 'about',
      rootNodeId: 'page_about_root',
      metadata: {
        title: `من نحن وقصتنا | ${meta.name}`,
        description: `تعرف على مسيرة وقيم وخبرات فريق ${meta.name}`,
        slug: 'about',
        isHomePage: false,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'page_contact',
      name: 'تواصل معنا والحجز',
      slug: 'contact',
      rootNodeId: 'page_contact_root',
      metadata: {
        title: `تواصل معنا والحجز | ${meta.name}`,
        description: `تواصل مباشرة مع ${meta.name} للحجز والاستفسارات`,
        slug: 'contact',
        isHomePage: false,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  return {
    id: meta.id,
    tenantId: meta.tenantId,
    name: meta.name,
    domain: storefrontHost,
    subdomain: metaSlug,
    activity: 'general' as any,
    language: 'ar',
    defaultDirection: 'rtl',
    theme: theme as any,
    currentDraftVersion: 1,
    pages,
    components,
  };
};

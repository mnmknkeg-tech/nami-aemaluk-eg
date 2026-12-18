import { ThemePreset } from '../types';
import { defaultDesignTokens } from '../defaultTokens';

/**
 * Presets referenced by catalog meta themeKeys that did NOT exist until now —
 * getMergedThemeTokens silently fell back to defaultDesignTokens for all of
 * them, so ~47 of the 85 generated catalog templates rendered with the same
 * royal-blue theme (the "كل القوالب شبه بعضها" complaint). Keys here MUST stay
 * in sync with data/templates/catalog/metaList.ts + megaActivities + moreActivities.
 */
export const variantPresets: Record<string, ThemePreset> = {
  // ×21 meta templates (automotive) — dark carbon + racing red + amber accent.
  automotiveCarbon: {
    name: 'Automotive Carbon',
    nameAr: 'كاربون سيارات — أحمر رياضي على فحمي داكن',
    category: 'commercial',
    descriptionAr: 'ثيم رياضي داكن لمعارض السيارات ومركز الصيانة وقطع الغيار.',
    preview: { bg: '#171717', card: '#262626' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#dc2626',
        primaryHover: '#b91c1c',
        secondary: '#171717',
        accent: '#f59e0b',
        background: '#fafafa',
        surface: '#f5f5f5',
        textPrimary: '#171717',
        border: '#e5e5e5',
      },
      typography: {
        fontHeading: 'IBM Plex Sans Arabic, sans-serif',
        fontBody: 'Cairo, sans-serif',
        scaleRatio: 1.2,
        baseFontSize: '16px',
      },
      radius: { sm: '4px', md: '8px', lg: '12px', xl: '16px', full: '9999px' },
    },
  },
  // ×9 (contracting/construction) — construction orange over warm stone.
  contractorOrange: {
    name: 'Contractor Orange',
    nameAr: 'برتقالي مقاولات — حفر وإسمنت وسترة سلامة',
    category: 'services',
    descriptionAr: 'ثيم قوي للبرتقالي بمزاج مواقع البناء والمقاولات والإنشاءات.',
    preview: { bg: '#fff7ed', card: '#ffffff' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#ea580c',
        primaryHover: '#c2410c',
        secondary: '#1c1917',
        accent: '#eab308',
        surface: '#fff7ed',
        border: '#ffedd5',
      },
      typography: {
        fontHeading: 'Tajawal, sans-serif',
        fontBody: 'Cairo, sans-serif',
        scaleRatio: 1.25,
        baseFontSize: '16px',
      },
      radius: { sm: '2px', md: '6px', lg: '10px', xl: '14px', full: '9999px' },
    },
  },
  // ×7 — off-white charcoal with a sage-green accent, extra-soft corners.
  minimalNordic: {
    name: 'Minimal Nordic',
    nameAr: 'نورديك هادئ — فحمي على أبيض ثلجي بأكسنت أخضر',
    category: 'modern',
    descriptionAr: 'ثيم هادئ جدًا بمسافات واسعة وحواف دائرية للاستوديوهات والخدمات الراقية.',
    preview: { bg: '#f8fafc', card: '#ffffff' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#334155',
        primaryHover: '#1e293b',
        secondary: '#0f172a',
        accent: '#65a30d',
        surface: '#f8fafc',
        border: '#e2e8f0',
      },
      typography: {
        fontHeading: 'Almarai, sans-serif',
        fontBody: 'Tajawal, sans-serif',
        scaleRatio: 1.333,
        baseFontSize: '16px',
      },
      radius: { sm: '10px', md: '16px', lg: '24px', xl: '32px', full: '9999px' },
      shadows: {
        sm: '0 1px 2px rgba(15, 23, 42, 0.04)',
        md: '0 4px 16px rgba(15, 23, 42, 0.06)',
        lg: '0 16px 40px rgba(15, 23, 42, 0.08)',
        glow: '0 0 0 1px rgba(51, 65, 85, 0.16)',
      },
    },
  },
  // ×5 (grocery/food retail) — market green on cream.
  freshGrocery: {
    name: 'Fresh Grocery',
    nameAr: 'أخضر بقالة طازجة — كالخس على كريمي',
    category: 'food',
    descriptionAr: 'ثيم أخضر منعش لأسواق البقالة والخضار ومحلات الطبيعية.',
    preview: { bg: '#f7fee7', card: '#ffffff' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#16a34a',
        primaryHover: '#15803d',
        secondary: '#14532d',
        accent: '#f59e0b',
        surface: '#f7fee7',
        border: '#dcfce7',
      },
      typography: {
        fontHeading: 'Almarai, sans-serif',
        fontBody: 'Cairo, sans-serif',
        scaleRatio: 1.25,
        baseFontSize: '16px',
      },
      radius: { sm: '8px', md: '14px', lg: '20px', xl: '28px', full: '9999px' },
    },
  },
  // ×3 (marble/tiles/high-end) — near-black with antique gold, serif headings.
  luxuryDark: {
    name: 'Luxury Dark Gold',
    nameAr: 'فخم داكن — ذهبي عتيق على أسود ليلي بخط أميري',
    category: 'luxury',
    descriptionAr: 'ثيم أسود فخم بذهب عتيق وخط سيريف للرخام والمجوهرات والمعارض الراقية.',
    preview: { bg: '#0a0a0a', card: '#171717' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#d4af37',
        primaryHover: '#c9a227',
        secondary: '#0a0a0a',
        accent: '#f0d98c',
        background: '#0a0a0a',
        surface: '#171717',
        textPrimary: '#f5f5f4',
        textSecondary: '#d6d3d1',
        textMuted: '#a8a29e',
        border: '#292524',
      },
      typography: {
        fontHeading: 'Amiri, serif',
        fontBody: 'Cairo, sans-serif',
        scaleRatio: 1.333,
        baseFontSize: '16px',
      },
      radius: { sm: '2px', md: '4px', lg: '8px', xl: '12px', full: '9999px' },
      shadows: {
        sm: '0 1px 2px rgba(0, 0, 0, 0.5)',
        md: '0 6px 20px rgba(0, 0, 0, 0.55)',
        lg: '0 20px 48px rgba(0, 0, 0, 0.6)',
        glow: '0 0 24px rgba(212, 175, 55, 0.28)',
      },
    },
  },
  // ×2 (academies/courses) — deep sky blue, distinct from default royal blue.
  educationBlue: {
    name: 'Education Sky',
    nameAr: 'أزرق تعليمي — سماء عميقة بهواء مشرق',
    category: 'modern',
    descriptionAr: 'ثيم أزرق سماوي واثق للأكاديميات والدورات والمراكز التعليمية.',
    preview: { bg: '#f0f9ff', card: '#ffffff' },
    tokens: {
      colors: {
        ...defaultDesignTokens.colors,
        primary: '#0369a1',
        primaryHover: '#075985',
        secondary: '#0c4a6e',
        accent: '#22d3ee',
        surface: '#f0f9ff',
        border: '#e0f2fe',
      },
      typography: {
        fontHeading: 'Tajawal, sans-serif',
        fontBody: 'Cairo, sans-serif',
        scaleRatio: 1.25,
        baseFontSize: '16px',
      },
    },
  },
};

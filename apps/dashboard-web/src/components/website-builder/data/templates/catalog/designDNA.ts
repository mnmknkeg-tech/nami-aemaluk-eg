import { DesignTokens } from '../../../types/builder';

// ---------------------------------------------------------------------------
// designDNA — the creativity engine for generated templates
//
// generateActivityWebsite used to emit the SAME skeleton, colors, fonts and
// copy for every business: same #f8fafc hero, same #0f172a footer, same badge
// text, same three packages. 85 activities → ~5 distinct-looking sites.
//
// This module derives a deterministic "Design DNA" from (activityId, variant):
//   • variant 0  → stable per activity (the catalog looks varied, replayable)
//   • variant N  → a DIFFERENT coherent design for the same activity
//     (?template=X&variant=N / the gallery's "شكل آخر" re-roll)
//
// Every axis is curated (no random soup): hero treatments, section order,
// shape families, Arabic font pairs already loaded by the platform, honest
// copy pools, and SUBTLE palette shifts around the activity's theme tokens so
// the brand color stays recognizable while no two sites look alike.
// ---------------------------------------------------------------------------

export type HeroTone = 'surface' | 'tinted' | 'plain' | 'accent-wash';
export type SectionOrder = 'features-first' | 'items-first';
export type ShapeFamily = 'sharp' | 'soft' | 'pill' | 'editorial';

export interface DesignDNA {
  seed: string;
  variant: number;
  /**
   * How the hero background is treated. All tones are LIGHT backgrounds
   * derived from the theme tokens — the hero renderer's text styles assume
   * dark text on light, so no dark hero treatments here.
   */
  heroTone: HeroTone;
  /** Center the hero text (overlay feel) or keep the default start alignment. */
  heroCentered: boolean;
  /** Hero stats row visibility (renderer hides empty stats arrays safely). */
  showStats: boolean;
  /** Which section leads after the hero on the home page. */
  sectionOrder: SectionOrder;
  /** Extra feature cards (3 → 4) from the pool. */
  extraFeatureCount: 0 | 1;
  shape: ShapeFamily;
  fontPair: { heading: string; body: string; scaleRatio: number };
  /** Subtle hue/sat/light shifts applied to the resolved theme tokens. */
  paletteShift: { hue: number; sat: number; light: number };
  badgeText: string;
  ctaPair: { primary: string; secondary: string };
  formIntro: { title: string; subtitle: string };
  footerTagline: string;
  statsSet: Array<{ label: string; value: string }>;
}

/* ---------- seeded RNG (mulberry32) + string hash ---------- */

function hashSeed(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, pool: readonly T[]): T {
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/* ---------- curated option pools ---------- */

const HERO_TONES: readonly HeroTone[] = ['surface', 'tinted', 'plain', 'accent-wash'];
const SECTION_ORDERS: readonly SectionOrder[] = ['features-first', 'items-first'];
const SHAPES: readonly ShapeFamily[] = ['sharp', 'soft', 'pill', 'editorial'];

/** Font pairs use ONLY families the platform already loads (see polish.ts). */
const FONT_PAIRS: readonly DesignDNA['fontPair'][] = [
  { heading: 'Tajawal, sans-serif', body: 'Cairo, sans-serif', scaleRatio: 1.25 },
  { heading: 'IBM Plex Sans Arabic, sans-serif', body: 'Cairo, sans-serif', scaleRatio: 1.2 },
  { heading: 'Almarai, sans-serif', body: 'Tajawal, sans-serif', scaleRatio: 1.25 },
  { heading: 'Cairo, sans-serif', body: 'Tajawal, sans-serif', scaleRatio: 1.25 },
  { heading: 'Amiri, serif', body: 'Cairo, sans-serif', scaleRatio: 1.333 },
];

const BADGES: readonly string[] = [
  'خبرة وجودة معتمدة',
  'خدمة احترافية موثوقة',
  'من الأوائل في مجاله',
  'جودة عالية وأسعار تنافسية',
  'التزام بالمواعيد والجودة',
  'فريق متخصص بخبرة طويلة',
  'حلول متكاملة تحت سقف واحد',
];

const CTA_PAIRS: readonly DesignDNA['ctaPair'][] = [
  { primary: 'استكشف الخدمات والأسعار', secondary: 'طلب استشارة فورية' },
  { primary: 'تعرف على خدماتنا', secondary: 'تواصل معنا الآن' },
  { primary: 'ابدأ طلبك الآن', secondary: 'احجز استشارتك' },
  { primary: 'شاهد العروض الحالية', secondary: 'اطلب عرض سعر' },
  { primary: 'استعرض الأعمال والخدمات', secondary: 'تحدث مع فريقنا' },
];

const FORM_INTROS: readonly DesignDNA['formIntro'][] = [
  {
    title: 'احجز موعدك أو اطلب عرض سعر فوري',
    subtitle: 'سيتواصل معك فريق خدمة العملاء خلال 15 دقيقة لتأكيد كافة التفاصيل وتجهيز طلبك',
  },
  {
    title: 'خلي رقمك ونتصل بك',
    subtitle: 'فريقنا متاح يوميًا للرد على استفساراتك وتأكيد الطلبات في أسرع وقت',
  },
  {
    title: 'تواصل مباشر بدون وسطاء',
    subtitle: 'أرسل تفاصيل طلبك وسنجيبك بالأسعار والمواعيد المتاحة بكل شفافية',
  },
  {
    title: 'استشارة مجانية قبل البدء',
    subtitle: 'نساعدك في اختيار الأنسب لاحتياجك — بدون أي التزام مالي',
  },
];

const FOOTER_TAGLINES: readonly string[] = [
  'حلول وخدمات موثوقة مصممة لتلبية احتياجات عملائك.',
  'جودة تستحقها — خدمة تتوقعها، في كل مرة.',
  'نبني علاقة طويلة الأمد مع كل عميل، مش صفقة واحدة.',
  'خبرتك أمانة — ونسلمها في الموعد وبالمواصفات.',
  'من الفكرة للتنفيذ: فريق واحد يتابع كل التفاصيل.',
];

/** Honest service commitments (no fabricated numbers — same policy as before). */
const STATS_POOL: Array<ReadonlyArray<{ label: string; value: string }>> = [
  [
    { label: 'تأكيد الحجوزات', value: 'فوري' },
    { label: 'الضمان وجودة العمل', value: 'معتمد' },
    { label: 'خدمة العملاء', value: 'يوميًا' },
  ],
  [
    { label: 'الرد على الطلبات', value: 'سريع' },
    { label: 'فحص الجودة', value: 'لكل طلب' },
    { label: 'الدعم بعد التسليم', value: 'متواصل' },
  ],
  [
    { label: 'عرض السعر', value: 'مجاني' },
    { label: 'المواد والتجهيزات', value: 'معتمدة' },
    { label: 'مواعيد التنفيذ', value: 'مرنة' },
  ],
  [
    { label: 'حالة الطلب', value: 'متابعة لحظية' },
    { label: 'الفريق', value: 'متخصص' },
    { label: 'الأسعار', value: 'شفافة' },
  ],
];

export const EXTRA_FEATURES: Array<{ title: string; description: string; iconName: string }> = [
  {
    title: 'شفافية كاملة في الأسعار',
    description: 'السعر اللي تشوفه هو اللي تدفعه — بدون رسوم مفاجئة ولا مصاريف مخفية.',
    iconName: 'BadgeCheck',
  },
  {
    title: 'متابعة بعد التسليم',
    description: 'علاقتنا مش بتخلص مع التسليم — متابعة ودعم بعد التنفيذ لأي ملاحظات.',
    iconName: 'HeartHandshake',
  },
];

/* ---------- color math (hex ↔ HSL, subtle shifts only) ---------- */

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const f = (n: number): string => {
    const k = (n + hue / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const v = l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(255 * clamp01(v))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * Shift a hex color by small degrees/saturation/lightness steps. Colors that
 * aren't plain 6-digit hex (rgba(), var(), gradients) pass through untouched.
 */
export function shiftHexColor(
  hex: string,
  shift: { hue: number; sat: number; light: number }
): string {
  const hsl = hexToHsl(hex);
  if (!hsl) return hex;
  return hslToHex(hsl.h + shift.hue, clamp01(hsl.s + shift.sat), clamp01(hsl.l + shift.light));
}

/**
 * Mix two hex colors (t=0 → a, t=1 → b). Non-hex values pass through as a.
 * Used for renderer-safe light tints (hero tones, washes).
 */
export function mixHexColors(a: string, b: string, t: number): string {
  const parse = (hex: string): [number, number, number] | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    return [
      parseInt(m[1].slice(0, 2), 16),
      parseInt(m[1].slice(2, 4), 16),
      parseInt(m[1].slice(4, 6), 16),
    ];
  };
  const ca = parse(a);
  const cb = parse(b);
  if (!ca || !cb) return a;
  const mix2 = (x: number, y: number): number => Math.round(x + clamp01(t) * (y - x));
  const cl = (v: number): string => Math.min(255, Math.max(0, v)).toString(16).padStart(2, '0');
  return `#${cl(mix2(ca[0], cb[0]))}${cl(mix2(ca[1], cb[1]))}${cl(mix2(ca[2], cb[2]))}`;
}

/** Perceived-luminance darkness test (WCUG approximation) for contrast picking. */
export function isDarkHexColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return false;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.55;
}

const SHIFTABLE_KEYS = ['primary', 'primaryHover', 'accent'] as const;

/** Apply the DNA palette shift to a resolved tokens object (returns a new one). */
export function applyPaletteShift(
  theme: DesignTokens,
  shift: { hue: number; sat: number; light: number }
): DesignTokens {
  if (!shift.hue && !shift.sat && !shift.light) return theme;
  const colors = { ...theme.colors } as Record<string, string>;
  for (const key of SHIFTABLE_KEYS) {
    colors[key] = shiftHexColor(colors[key], shift);
  }
  // hover follows its primary EXACTLY (already shifted above — re-shifting
  // the shifted value would drift the hover away from the primary).
  colors.primaryHover = colors.primary;
  return { ...theme, colors: colors as unknown as DesignTokens['colors'] };
}

const SHAPE_RADIUS: Record<ShapeFamily, DesignTokens['radius']> = {
  sharp: { sm: '2px', md: '4px', lg: '8px', xl: '12px', full: '9999px' },
  soft: { sm: '8px', md: '14px', lg: '20px', xl: '28px', full: '9999px' },
  pill: { sm: '10px', md: '18px', lg: '26px', xl: '9999px', full: '9999px' },
  editorial: { sm: '0px', md: '2px', lg: '4px', xl: '6px', full: '9999px' },
};

/** All axes derived deterministically from (seed, variant). */
export function deriveDesignDNA(seed: string, variant = 0): DesignDNA {
  const rng = mulberry32(hashSeed(`${seed}::ray-dna::v${variant}`));

  const heroTone = pick(rng, HERO_TONES);
  const heroCentered = rng() < 0.34;
  const showStats = rng() < 0.72;
  const sectionOrder = pick(rng, SECTION_ORDERS);
  const extraFeatureCount = (rng() < 0.4 ? 1 : 0) as 0 | 1;
  const shape = pick(rng, SHAPES);
  const fontPair = { ...pick(rng, FONT_PAIRS) };
  const paletteShift = {
    hue: Math.round((rng() * 2 - 1) * 16),
    sat: Number(((rng() * 2 - 1) * 0.08).toFixed(3)),
    light: Number(((rng() * 2 - 1) * 0.05).toFixed(3)),
  };
  const badgeText = pick(rng, BADGES);
  const ctaPair = { ...pick(rng, CTA_PAIRS) };
  const formIntro = { ...pick(rng, FORM_INTROS) };
  const footerTagline = pick(rng, FOOTER_TAGLINES);
  const statsSet = pick(rng, STATS_POOL).map((s) => ({ ...s }));

  return {
    seed,
    variant,
    heroTone,
    heroCentered,
    showStats,
    sectionOrder,
    extraFeatureCount,
    shape,
    fontPair,
    paletteShift,
    badgeText,
    ctaPair,
    formIntro,
    footerTagline,
    statsSet,
  };
}

/** Resolve the DNA's shape family into concrete radius tokens. */
export function applyShapeFamily(theme: DesignTokens, shape: ShapeFamily): DesignTokens {
  return { ...theme, radius: { ...SHAPE_RADIUS[shape] } };
}

/** Resolve the DNA's font pair into typography tokens. */
export function applyFontPair(theme: DesignTokens, pair: DesignDNA['fontPair']): DesignTokens {
  return {
    ...theme,
    typography: {
      ...theme.typography,
      fontHeading: pair.heading,
      fontBody: pair.body,
      scaleRatio: pair.scaleRatio,
    },
  };
}

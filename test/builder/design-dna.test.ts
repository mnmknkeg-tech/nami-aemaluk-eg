// ---------------------------------------------------------------------------
// Design DNA + generator variety tests — pins the "every template looks
// different" contract. All values are deterministic, so thresholds verified
// once stay stable forever (no flakiness possible).
// ---------------------------------------------------------------------------

import {
  deriveDesignDNA,
  applyFontPair,
  applyPaletteShift,
  applyShapeFamily,
  mixHexColors,
  isDarkHexColor,
  shiftHexColor,
} from '@/components/website-builder/data/templates/catalog/designDNA';
import { generateActivityWebsite } from '@/components/website-builder/data/templates/catalog/generator';
import { all85ActivitiesMeta } from '@/components/website-builder/data/templates/catalog/metaList';
import { getMergedThemeTokens } from '@/components/website-builder/data/defaultTheme';
import { defaultDesignTokens } from '@/components/website-builder/data/themes/defaultTokens';

const HERO_TONES = ['surface', 'tinted', 'plain', 'accent-wash'];
const SECTION_ORDERS = ['features-first', 'items-first'];
const SHAPES = ['sharp', 'soft', 'pill', 'editorial'];
const LOADED_FONT_HEADINGS = [
  'Tajawal, sans-serif',
  'IBM Plex Sans Arabic, sans-serif',
  'Almarai, sans-serif',
  'Cairo, sans-serif',
  'Amiri, serif',
];

describe('designDNA derivation', () => {
  it('is deterministic per (seed, variant)', () => {
    expect(deriveDesignDNA('site_al_majd_auto', 0)).toEqual(
      deriveDesignDNA('site_al_majd_auto', 0)
    );
    expect(deriveDesignDNA('site_contracting_builders', 7)).toEqual(
      deriveDesignDNA('site_contracting_builders', 7)
    );
  });

  it('only ever emits curated, renderer-safe values', () => {
    for (const meta of all85ActivitiesMeta) {
      for (const variant of [0, 1, 2, 3]) {
        const dna = deriveDesignDNA(meta.id, variant);
        expect(HERO_TONES).toContain(dna.heroTone);
        expect(SECTION_ORDERS).toContain(dna.sectionOrder);
        expect(SHAPES).toContain(dna.shape);
        expect(LOADED_FONT_HEADINGS).toContain(dna.fontPair.heading);
        expect(dna.badgeText.length).toBeGreaterThan(0);
        expect(dna.ctaPair.primary.length).toBeGreaterThan(0);
        expect(dna.formIntro.title.length).toBeGreaterThan(0);
        expect(Math.abs(dna.paletteShift.hue)).toBeLessThanOrEqual(16);
        expect(['features-first', 'items-first']).toContain(dna.sectionOrder);
      }
    }
  });

  it('gives the SAME activity a DIFFERENT design on re-roll variants', () => {
    for (const seed of [
      'site_al_majd_auto',
      'site_contracting_builders',
      'site_afaq_real_estate',
    ]) {
      const base = deriveDesignDNA(seed, 0);
      const differs = [1, 2, 3, 4, 5, 6, 7, 8].some((v) => {
        const dna = deriveDesignDNA(seed, v);
        return (
          dna.heroTone !== base.heroTone ||
          dna.fontPair.heading !== base.fontPair.heading ||
          dna.shape !== base.shape ||
          dna.sectionOrder !== base.sectionOrder ||
          dna.badgeText !== base.badgeText ||
          dna.ctaPair.primary !== base.ctaPair.primary
        );
      });
      expect(differs).toBe(true);
    }
  });

  it('differentiates activities even before any variant', () => {
    const looks = new Set(
      all85ActivitiesMeta.map((meta) => {
        const dna = deriveDesignDNA(meta.id, 0);
        return JSON.stringify([
          dna.heroTone,
          dna.fontPair.heading,
          dna.shape,
          dna.sectionOrder,
          dna.badgeText,
        ]);
      })
    );
    // 85 activities must not collapse into a handful of identical looks.
    expect(looks.size).toBeGreaterThanOrEqual(40);
  });

  it('applies font pair, shape family and palette shift onto tokens', () => {
    const theme = getMergedThemeTokens('modernBlue');
    const dna = deriveDesignDNA('site_x', 1);
    const withFonts = applyFontPair(theme, dna.fontPair);
    expect(withFonts.typography.fontHeading).toBe(dna.fontPair.heading);
    const withShape = applyShapeFamily(withFonts, dna.shape);
    expect(withShape.radius).toBeDefined();
    const shifted = applyPaletteShift(withShape, { hue: 12, sat: 0.04, light: 0 });
    expect(shifted.colors.primary).not.toBe(withShape.colors.primary);
    // hover follows the shifted primary
    expect(shifted.colors.primaryHover).toBe(shifted.colors.primary);
  });

  it('color helpers behave (mix/isDark/shift)', () => {
    expect(mixHexColors('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(isDarkHexColor('#0f172a')).toBe(true);
    expect(isDarkHexColor('#f8fafc')).toBe(false);
    // non-hex values pass through untouched
    expect(shiftHexColor('rgba(1,2,3,0.5)', { hue: 90, sat: 0.1, light: 0.1 })).toBe(
      'rgba(1,2,3,0.5)'
    );
    expect(mixHexColors('linear-gradient(x)', '#ffffff', 0.2)).toBe('linear-gradient(x)');
  });
});

describe('generated catalog variety (generateActivityWebsite)', () => {
  const generated = all85ActivitiesMeta.slice(0, 24).map((meta) => ({
    meta,
    site: generateActivityWebsite(meta, 0),
  }));

  it('themes the skeleton from tokens instead of hardcoded colors', () => {
    for (const { meta, site } of generated) {
      const footer = site.components['gen_footer'];
      expect(footer.styles.desktop.backgroundColor).toBe(site.theme.colors.secondary);
      // dark secondary → light text, light secondary → dark text
      const isDark = isDarkHexColor(site.theme.colors.secondary);
      expect(footer.styles.desktop.textColor).toBe(isDark ? '#f8fafc' : '#0f172a');
      expect(site.components['gen_features'].styles.desktop.backgroundColor).toBe(
        site.theme.colors.background
      );
    }
  });

  it('produces visibly different sites across activities', () => {
    const signatures = new Set(
      generated.map(({ meta, site }) => {
        const hero = site.components['gen_hero'];
        return JSON.stringify([
          site.theme.typography.fontHeading,
          site.theme.radius,
          hero.styles.desktop.backgroundColor,
          hero.styles.desktop.textAlign,
          hero.props.primaryCtaText,
          hero.props.stats.length > 0,
          site.components['page_root'].childrenIds.join('>'),
          site.components['gen_features'].props.features.length,
        ]);
      })
    );
    // 24 activities must produce many distinct visual signatures.
    expect(signatures.size).toBeGreaterThanOrEqual(14);
  });

  it('re-roll variant changes the rendered output of the same activity', () => {
    const meta = all85ActivitiesMeta.find((m) => m.themeKey === 'automotiveCarbon')!;
    const v0 = generateActivityWebsite(meta, 0);
    const variants = [1, 2, 3, 4, 5].map((v) => generateActivityWebsite(meta, v));
    const sig = (site: ReturnType<typeof generateActivityWebsite>) =>
      JSON.stringify([
        site.theme.typography.fontHeading,
        site.components['gen_hero'].props.primaryCtaText,
        site.components['gen_hero'].styles.desktop.backgroundColor,
        site.components['page_root'].childrenIds.join('>'),
      ]);
    expect(variants.some((site) => sig(site) !== sig(v0))).toBe(true);
  });

  it('keeps honest stats and hides the row when the DNA says so', () => {
    const hidden = all85ActivitiesMeta
      .map((meta) => generateActivityWebsite(meta, 0))
      .find((site) => site.components['gen_hero'].props.stats.length === 0);
    expect(hidden).toBeDefined(); // showStats=false must yield an EMPTY array, not fake numbers
  });

  it('no longer fabricates domains (saassite.com etc.)', () => {
    for (const { site } of generated) {
      expect(site.domain).not.toContain('saassite');
      expect(site.domain).not.toContain('mysite');
    }
  });
});

describe('the 47 broken themeKey presets now resolve', () => {
  const previouslyMissing = [
    'automotiveCarbon',
    'contractorOrange',
    'minimalNordic',
    'freshGrocery',
    'luxuryDark',
    'educationBlue',
  ];

  it.each(previouslyMissing)('%s resolves to its own palette, not the default blue', (key) => {
    const tokens = getMergedThemeTokens(key);
    expect(tokens.colors.primary).not.toBe(defaultDesignTokens.colors.primary);
    expect(tokens.colors.primary).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('unknown keys still fall back safely', () => {
    expect(getMergedThemeTokens('not_a_preset').colors.primary).toBe(
      defaultDesignTokens.colors.primary
    );
  });
});

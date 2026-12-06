/**
 * عقد التوازي بين محركي الرندر (المرحلة 2 من خريطة تبسيط المنشئ):
 *  - المحرك المشترك: PublicSiteRenderer (packages/shared/src/builder/NodeView — ~30 نوع عقدة)
 *  - محرك الواجهة المنشورة القديم: BuilderTreeRenderer (storefront — 15 نوع فقط)
 *
 * المنهجية: لكل نوع عقدة نُركّب موقعًا بأخرى واحدة فقط، ونُرندره SSR على المحركين،
 * ونفحص وجود علامات نصية مميزة (MKR_*) في نص كل محرك.
 *
 *  PASS_LIST = أنواع ثبت توازيها الكامل — أي تراجع فيها يفشل الاختبار.
 *  GAP_LIST  = أنواع بها فجوة موثقة في docs/builder-parity-report.md —
 *              لو اختفت الفجوة عمليًا فيفشل الاختبار عمدًا ليتم ترقيتها إلى PASS_LIST.
 *
 * توليد التقرير الكامل:  PARITY_REPORT=1 npx jest -t "engine parity"
 */
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// الرندر خارج App Router: بديل موجهات Next حتى لا يقذف useRouter أثناء SSR اليدوي
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));
import { PublicSiteRenderer } from '../../../packages/shared/src/builder/PublicSiteRenderer';
import { BuilderTreeRenderer } from '../src/merchant-site/components/BuilderTreeRenderer';

// ─── بناء الموقع الأدق (نفس نمط test/published-site-renderer.test.ts) ─────────

function makeNode(
  id: string,
  type: string,
  parentId: string | null,
  childrenIds: string[] = [],
  props: Record<string, unknown> = {},
  category = type === 'container' ? 'layout' : 'section'
) {
  return {
    id,
    name: id,
    type,
    category,
    parentId,
    childrenIds,
    props,
    styles: { desktop: { display: 'block', width: '100%' }, mobile: { width: '100%' } },
  };
}

function makeWebsite(children: string[], extra: Record<string, any> = {}) {
  return {
    id: 'website_parity_test',
    name: 'Parity test',
    defaultDirection: 'rtl',
    pages: [
      {
        id: 'page_home',
        name: 'MKR_page الرئيسية',
        slug: '',
        rootNodeId: 'root',
        metadata: { isHomePage: true },
      },
    ],
    components: {
      root: makeNode('root', 'container', null, children),
      ...extra,
    },
    theme: {
      colors: {
        primary: '#2563eb',
        secondary: '#1e40af',
        accent: '#f59e0b',
        background: '#ffffff',
        textPrimary: '#0f172a',
      },
      typography: { fontBody: 'Cairo', fontHeading: 'Cairo' },
      radius: { sm: '6px', md: '12px', lg: '20px', full: '9999px' },
    },
    settings: { cart: { businessType: 'services', showCartIcon: false } },
  } as any;
}

const SHOP = {
  id: 'shop_test',
  name: 'MKR_shop متجر الاختبار',
  slug: 'mkr-shop',
  whatsapp: '201000000000',
  phone: '01000000000',
  address: 'MKR_addr القاهرة',
} as any;

const PRODUCTS = [
  { id: 'catalog-1', title: 'MKR_product منتج حقيقي', price: 100, image: '' },
] as any;

// ─── الحالات: 15 نوعًا يعالجها BuilderTreeRenderer صراحةً ──────────────────────

interface ParityCase {
  type: string;
  props: Record<string, unknown>;
  /** العلامة المطلوبة في HTML الخام (للأنواع التي محتواها داخل سمات وليس نصًا). */
  markerHtml?: string;
}

const CASES: ParityCase[] = [
  { type: 'heading', props: { text: 'MKR_heading عنوان' } },
  { type: 'paragraph', props: { text: 'MKR_paragraph نص' } },
  { type: 'badge', props: { text: 'MKR_badge' } },
  { type: 'image', props: { src: 'MKR_IMG_SRC', alt: 'MKR_image' }, markerHtml: 'MKR_IMG_SRC' },
  { type: 'button', props: { text: 'MKR_button', link: '#mkr' } },
  {
    type: 'hero',
    props: {
      title: 'MKR_hero',
      subtitle: 'MKR_hero_sub',
      description: 'MKR_hero_desc',
      badge: 'MKR_hero_badge',
    },
  },
  { type: 'products', props: { title: 'MKR_products' } },
  {
    type: 'testimonials',
    props: {
      title: 'MKR_testimonials',
      items: [{ name: 'MKR_t_name', quote: 'MKR_quote', text: 'MKR_quote', rating: 5 }],
    },
  },
  {
    type: 'features',
    props: {
      title: 'MKR_features',
      items: [{ title: 'MKR_f_item', description: 'MKR_f_desc', icon: 'sparkles' }],
    },
  },
  {
    type: 'pricing',
    props: {
      title: 'MKR_pricing',
      tiers: [{ name: 'MKR_plan', price: 100, period: 'شهر', features: ['MKR_plan_f'] }],
    },
  },
  { type: 'card', props: { title: 'MKR_card', description: 'MKR_card_desc' } },
  { type: 'contact', props: { title: 'MKR_contact' } },
  { type: 'footer', props: { copyright: 'MKR_copyright' } },
  { type: 'mobile_footer', props: {} },
  { type: 'custom-code', props: { code: '<div>MKR_code</div>' }, markerHtml: 'MKR_code' },
];

// العلامة النصية المستنتجة من الـ props (أول MKR_ في المجموعة)
function markerTextOf(c: ParityCase): string | undefined {
  const m = JSON.stringify(c.props).match(/MKR_[a-z_A-Z]+/);
  return m ? m[0] : undefined;
}

// ─── الرندر ────────────────────────────────────────────────────────────────────

function renderShared(website: any) {
  return renderToStaticMarkup(
    React.createElement(PublicSiteRenderer, {
      website,
      shop: SHOP,
      products: PRODUCTS,
      onAddToCart: () => undefined,
    } as any)
  );
}

function renderLegacy(website: any) {
  return renderToStaticMarkup(
    React.createElement(BuilderTreeRenderer, {
      website,
      shop: SHOP,
      products: PRODUCTS,
    } as any)
  );
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── التنفيذ والتجميع ──────────────────────────────────────────────────────────

interface CaseResult {
  type: string;
  sharedLength: number;
  legacyLength: number;
  sharedHasMarker: boolean;
  legacyHasMarker: boolean;
  sharedError?: string;
  legacyError?: string;
}

const results: CaseResult[] = [];

beforeAll(() => {
  for (const c of CASES) {
    const id = `node_${c.type.replace(/-/g, '_')}`;
    const website = makeWebsite([id], { [id]: makeNode(id, c.type, 'root', [], c.props) });
    const markerHtml = c.markerHtml;
    const markerText = markerTextOf(c);
    const r: CaseResult = {
      type: c.type,
      sharedLength: 0,
      legacyLength: 0,
      sharedHasMarker: false,
      legacyHasMarker: false,
    };
    try {
      const html = renderShared(website);
      r.sharedLength = html.length;
      r.sharedHasMarker = markerHtml
        ? html.includes(markerHtml)
        : markerText
          ? visibleText(html).includes(markerText)
          : true;
    } catch (e: any) {
      r.sharedError = String(e?.message || e).slice(0, 200);
    }
    try {
      const html = renderLegacy(website);
      r.legacyLength = html.length;
      r.legacyHasMarker = markerHtml
        ? html.includes(markerHtml)
        : markerText
          ? visibleText(html).includes(markerText)
          : true;
    } catch (e: any) {
      r.legacyError = String(e?.message || e).slice(0, 200);
    }
    results.push(r);
  }
});

// القوائم المجمّدة — مثبتة على الواقع المقاس في 2026-12-06 (13/15 متوازي).
// PASS_LIST تنمو مع كل إصلاح توازٍ (انظر docs/builder-parity-report.md).
// card/custom-code: كلا المحركين لا يعرضان علامة الـ props المختبرة — فجوة
// عقد props موثقة، وليست اختلاف سلوك بين المحركين.
const PASS_LIST = [
  'heading',
  'paragraph',
  'badge',
  'image',
  'button',
  'hero',
  'products',
  'testimonials',
  'features',
  'pricing',
  'contact',
  'footer',
  'mobile_footer',
];
const GAP_LIST = ['card', 'custom-code'];

function byType(t: string): CaseResult | undefined {
  return results.find((r) => r.type === t);
}

describe('builder engine parity', () => {
  test('both engines render every BTR node type without throwing and non-empty', () => {
    for (const r of results) {
      expect({ type: r.type, sharedError: r.sharedError }).toEqual({
        type: r.type,
        sharedError: undefined,
      });
      expect({ type: r.type, legacyError: r.legacyError }).toEqual({
        type: r.type,
        legacyError: undefined,
      });
      expect(r.sharedLength).toBeGreaterThan(200);
      expect(r.legacyLength).toBeGreaterThan(200);
    }
  });

  test('PASS_LIST: marker visible in BOTH engines (regression guard)', () => {
    for (const t of PASS_LIST) {
      const r = byType(t);
      expect(r).toBeDefined();
      expect(r!.sharedHasMarker).toBe(true);
      expect(r!.legacyHasMarker).toBe(true);
    }
  });

  test('GAP_LIST: documented gaps only — if a gap closes, promote it to PASS_LIST', () => {
    for (const t of GAP_LIST) {
      const r = byType(t);
      expect(r).toBeDefined();
      // لا يُسمح بأن يصبح نوع GAP متوازيًا دون ترقيته صريحًا إلى PASS_LIST:
      const closed = r!.sharedHasMarker && r!.legacyHasMarker;
      expect({ type: t, gapStillOpen: !closed }).toEqual({ type: t, gapStillOpen: true });
    }
  });

  test('full template: both engines render the catalog template without throwing', () => {
    // نفس القالب الجاهز يُمرر للمحركين — حارس ضد الانهيار على أشجار حقيقية
    let full: any = null;
    try {
      const mod = require('../../../apps/dashboard-web/src/components/website-builder/data/registry');
      const fn = mod.loadFullWebsiteTemplate;
      full = fn('catalog') || fn();
    } catch {
      full = null;
    }
    if (!full) return; // القالب غير متاح في هذه البيئة — الاختبار السابق يغطي الأنواع
    const sharedHtml = renderShared(full, undefined);
    const legacyHtml = renderLegacy(full);
    expect(sharedHtml.length).toBeGreaterThan(1000);
    expect(legacyHtml.length).toBeGreaterThan(1000);
  });
});

// ─── توليد التقرير ─────────────────────────────────────────────────────────────

afterAll(() => {
  if (process.env.PARITY_REPORT !== '1') return;
  const fs = require('fs');
  const path = require('path');
  const lines: string[] = [];
  lines.push('# تقرير التوازي بين محركي الرندر (PublicSiteRenderer ↔ BuilderTreeRenderer)');
  lines.push('');
  lines.push(
    '> مولد آليًا من `apps/merchant-storefront/__tests__/builder-engine-parity.test.ts` بـ `PARITY_REPORT=1`.'
  );
  lines.push(
    '> لكل نوع عقدة يعرضها BuilderTreeRenderer: هل تظهر علامة المحتوى (MKR_*) في نص كل محرك؟'
  );
  lines.push('');
  lines.push(
    '| النوع | المحرك المشترك يعرضه | BTR يعرضه | طول HTML المشترك | طول HTML القديم | الحكم |'
  );
  lines.push('|---|---|---|---|---|---|');
  for (const r of results) {
    const both = r.sharedHasMarker && r.legacyHasMarker;
    const verdict = both
      ? '✅ متوازٍ'
      : r.sharedHasMarker
        ? '⚠️ المشترك فقط'
        : r.legacyHasMarker
          ? '⚠️ القديم فقط'
          : '❌ لا يعرضان العلامة';
    lines.push(
      `| \`${r.type}\` | ${r.sharedHasMarker ? 'نعم' : 'لا'} | ${r.legacyHasMarker ? 'نعم' : 'لا'} | ${r.sharedLength} | ${r.legacyLength} | ${verdict} |`
    );
  }
  lines.push('');
  const passNow = results.filter((r) => r.sharedHasMarker && r.legacyHasMarker).map((r) => r.type);
  lines.push(
    `**الأنواع المتوازية فعليًا الآن:** ${passNow.length}/${results.length} — ${passNow.map((t) => `\`${t}\``).join('، ')}`
  );
  lines.push('');
  lines.push(
    '**الخطوة التالية (المرحلة 2):** إصلاح الأنواع غير المتوازية في المحرك المشترك أو ترحيل الـ props،'
  );
  lines.push(
    'ثم ترقيتها إلى PASS_LIST في الاختبار، وعند اكتمال القائمة يُستبدل BuilderTreeRenderer (965 سطرًا) بـ PublicSiteRenderer (473 سطرًا) الذي يغطي ~30 نوعًا.'
  );
  const out = path.join(__dirname, '..', '..', '..', 'docs', 'builder-parity-report.md');
  fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
  console.error('PARITY_REPORT written to docs/builder-parity-report.md');
});

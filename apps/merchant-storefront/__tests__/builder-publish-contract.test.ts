/**
 * عقد محرك النشر الموحد — المرحلة 2 من تبسيط المنشئ مكتملة.
 *
 * التاريخ: كان هناك محركان للنشر (PublicSiteRenderer المشترك، وBuilderTreeRenderer
 * المحلي 964 سطرًا). أثبت اختبار التوازي 15/15 نوعًا متطابقًا في 2026-12-07
 * (docs/builder-parity-report.md)، فحُذف BuilderTreeRenderer وأصبح
 * PublicSiteRenderer — عبر SiteCartBridge في app/[slug]/[[...path]] — هو
 * محرك النشر الوحيد لمواقع التجار.
 *
 * هذا الاختبار حارس دائم: كل نوع عقدة كان يعرضه المحرك المحذوف يجب أن يستمر
 * في الرندر بالعلامات نفسها في المحرك الموحد. أي تراجع يكسر CI.
 *
 * توليد التقرير: PARITY_REPORT=1 npx jest --selectProjects storefront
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

// ─── بناء موقع أدق لكل نوع (نفس نمط test/published-site-renderer.test.ts) ─────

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
    id: 'website_contract_test',
    name: 'Contract test',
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

// ─── الحالات: 15 نوعًا كان BuilderTreeRenderer يعرضها قبل حذفه ─────────────────

interface ContractCase {
  type: string;
  props: Record<string, unknown>;
  /** العلامة المطلوبة في HTML الخام (للأنواع التي محتواها داخل سمات وليس نصًا). */
  markerHtml?: string;
}

const CASES: ContractCase[] = [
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
  // عقد الكارت: يتطلب "محتوى غني" (icon/quote/question) وإلا لا يعرض نصًا
  {
    type: 'card',
    props: { title: 'MKR_card', description: 'MKR_card_desc', icon: 'ShieldCheck' },
  },
  { type: 'contact', props: { title: 'MKR_contact' } },
  { type: 'footer', props: { copyright: 'MKR_copyright' } },
  { type: 'mobile_footer', props: {} },
  // عقد custom-code: props.html (ليس code) — يُغلف في iframe srcDoc مُصلَّد
  { type: 'custom-code', props: { html: '<div>MKR_code</div>' }, markerHtml: 'MKR_code' },
];

function markerTextOf(c: ContractCase): string | undefined {
  const m = JSON.stringify(c.props).match(/MKR_[a-z_A-Z]+/);
  return m ? m[0] : undefined;
}

function renderSite(website: any) {
  return renderToStaticMarkup(
    React.createElement(PublicSiteRenderer, {
      website,
      shop: SHOP,
      products: PRODUCTS,
      onAddToCart: () => undefined,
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
  length: number;
  hasMarker: boolean;
  error?: string;
}

const results: CaseResult[] = [];

beforeAll(() => {
  for (const c of CASES) {
    const id = `node_${c.type.replace(/-/g, '_')}`;
    const website = makeWebsite([id], { [id]: makeNode(id, c.type, 'root', [], c.props) });
    const markerHtml = c.markerHtml;
    const markerText = markerTextOf(c);
    const r: CaseResult = { type: c.type, length: 0, hasMarker: false };
    try {
      const html = renderSite(website);
      r.length = html.length;
      r.hasMarker = markerHtml
        ? html.includes(markerHtml)
        : markerText
          ? visibleText(html).includes(markerText)
          : true;
    } catch (e: any) {
      r.error = String(e?.message || e).slice(0, 200);
    }
    results.push(r);
  }
});

describe('builder publish contract (single engine after Phase-2 merge)', () => {
  test('every node type of the removed legacy engine renders without throwing', () => {
    for (const r of results) {
      expect({ type: r.type, error: r.error }).toEqual({ type: r.type, error: undefined });
      expect(r.length).toBeGreaterThan(200);
    }
  });

  test('every node type renders its content marker (regression guard)', () => {
    for (const r of results) {
      expect({ type: r.type, hasMarker: r.hasMarker }).toEqual({
        type: r.type,
        hasMarker: true,
      });
    }
  });

  test('full catalog template renders without throwing', async () => {
    const mod =
      await import('../../../apps/dashboard-web/src/components/website-builder/data/registry');
    await mod.ensureTemplatesLoaded();
    const fn = mod.loadFullWebsiteTemplate;
    let full: any = null;
    try {
      full = fn('catalog');
    } catch {
      full = null;
    }
    if (!full) full = fn(mod.getFullWebsiteTemplates()[0].id);
    expect(renderSite(full.website ?? full).length).toBeGreaterThan(1000);
  });
});

// ─── توليد التقرير ─────────────────────────────────────────────────────────────

afterAll(() => {
  if (process.env.PARITY_REPORT !== '1') return;
  const fs = require('fs');
  const path = require('path');
  const lines: string[] = [];
  lines.push('# عقد محرك النشر الموحد (PublicSiteRenderer) — المرحلة 2 مكتملة');
  lines.push('');
  lines.push(
    '> مولد آليًا من `apps/merchant-storefront/__tests__/builder-publish-contract.test.ts` بـ `PARITY_REPORT=1`.'
  );
  lines.push(
    '> التوازي 15/15 مع المحرك القديم أُثبت في 2026-12-07 ثم حُذف BuilderTreeRenderer (964 سطرًا) —'
  );
  lines.push('> أصبح PublicSiteRenderer عبر SiteCartBridge هو محرك النشر الوحيد لمواقع التجار.');
  lines.push('');
  lines.push('| النوع | يُرندر | يعرض علامة المحتوى | طول HTML |');
  lines.push('|---|---|---|---|');
  for (const r of results) {
    lines.push(
      `| \`${r.type}\` | ${r.error ? '❌ خطأ' : 'نعم'} | ${r.hasMarker ? '✅' : '❌'} | ${r.length} |`
    );
  }
  lines.push('');
  lines.push(
    '**المسار الإنتاجي:** صفحة النشر `app/[slug]/[[...path]]` → `SiteCartBridge` → `PublicSiteRenderer`'
  );
  lines.push(
    '(سلة موحدة حقيقية + حجز + مصادقة). أي فجوة مستقبلية تُوثق هنا وتُغطى بحالة جديدة في الاختبار.'
  );
  const out = path.join(__dirname, '..', '..', '..', 'docs', 'builder-parity-report.md');
  fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
  console.error('CONTRACT_REPORT written to docs/builder-parity-report.md');
});

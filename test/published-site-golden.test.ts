/**
 * اختبار العقد الذهبي للنشر — العقد الخامس من خطة التبسيط.
 * بيانات موقع تجريبي ثابتة في المستودع تُرندر عبر المحرك الموحد
 * (PublicSiteRenderer) وتُقارن حرفيًا بنسخة مرجعية ملتزمة.
 * أي تغيير غير مقصود في شكل الموقع المنشور يفشل هنا قبل الدمج.
 *
 * تحديث النسخة المرجعية عمدًا (بعد مراجعة الفرق بصريًا):
 *   GOLDEN_UPDATE=1 npx jest --silent -- test/published-site-golden.test.ts
 * ثم ارفع الملف المحدث test/golden/published-site.golden.html في الكوميت نفسه.
 */
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

import { PublicSiteRenderer } from '../packages/shared/src/builder/PublicSiteRenderer';

const GOLDEN_PATH = path.join(__dirname, 'golden', 'published-site.golden.html');

function node(
  id: string,
  type: string,
  props: Record<string, unknown> = {},
  childrenIds: string[] = []
) {
  return {
    id,
    name: id,
    type,
    category: type === 'container' ? 'layout' : 'section',
    parentId: null,
    childrenIds,
    props,
    styles: { desktop: { display: 'block', width: '100%' }, mobile: { width: '100%' } },
  };
}

/** موقع التجريبي الثابت — كل الأنواع الـ 15 التي كان المحرك القديم يعرضها. */
function buildGoldenWebsite(): any {
  const ids = [
    ['heading', { text: 'MKR_heading عنوان ذهبي' }],
    ['paragraph', { text: 'MKR_paragraph نص ذهبي' }],
    ['badge', { text: 'MKR_badge' }],
    ['image', { src: 'MKR_IMG_SRC', alt: 'MKR_image' }],
    ['button', { text: 'MKR_button', url: '#mkr' }],
    ['hero', { title: 'MKR_hero', subtitle: 'MKR_hero_sub', badge: 'MKR_hero_badge' }],
    ['products', { title: 'MKR_products' }],
    ['testimonials', { title: 'MKR_testimonials' }],
    ['features', { title: 'MKR_features' }],
    ['pricing', { title: 'MKR_pricing' }],
    ['card', { title: 'MKR_card', description: 'MKR_card_desc', icon: 'ShieldCheck' }],
    ['contact', { title: 'MKR_contact' }],
    ['footer', { copyright: 'MKR_copyright' }],
  ] as const;
  const components: Record<string, any> = {
    root: node(
      'root',
      'container',
      {},
      ids.map(([id]) => id)
    ),
  };
  for (const [id, props] of ids) components[id] = node(id, id, { ...props });
  return {
    id: 'website_golden',
    name: 'الموقع الذهبي',
    defaultDirection: 'rtl',
    pages: [
      {
        id: 'page_home',
        name: 'الرئيسية',
        slug: '',
        rootNodeId: 'root',
        metadata: { isHomePage: true },
      },
    ],
    components,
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
  };
}

const SHOP = {
  id: 'shop_golden',
  name: 'MKR_shop متجر ذهبي',
  slug: 'mkr-shop',
  whatsapp: '201000000000',
  phone: '01000000000',
  address: 'MKR_addr القاهرة',
} as any;

const PRODUCTS = [
  { id: 'catalog-1', title: 'MKR_product منتج ذهبي', price: 100, image: '' },
] as any;

function renderGoldenSite(): string {
  return renderToStaticMarkup(
    React.createElement(PublicSiteRenderer, {
      website: buildGoldenWebsite(),
      shop: SHOP,
      products: PRODUCTS,
      onAddToCart: () => undefined,
    } as any)
  );
}

describe('published-site golden snapshot (contract #5)', () => {
  const html = renderGoldenSite();

  it('الرندر غير فارغ ويحمل علامات المحتوى الأساسية (صحة النسخة)', () => {
    expect(html.length).toBeGreaterThan(1000);
    for (const marker of ['MKR_heading', 'MKR_hero', 'MKR_products', 'MKR_card']) {
      expect(html).toContain(marker);
    }
  });

  it('يطابق النسخة المرجعية الملتزمة حرفيًا', () => {
    if (process.env.GOLDEN_UPDATE === '1') {
      fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
      fs.writeFileSync(GOLDEN_PATH, html, 'utf8');
      console.error(`GOLDEN updated: ${GOLDEN_PATH} (${html.length} bytes)`);
      return;
    }
    expect(fs.existsSync(GOLDEN_PATH)).toBe(true);
    const golden = fs.readFileSync(GOLDEN_PATH, 'utf8');
    if (golden !== html) {
      let diffAt = -1;
      const min = Math.min(golden.length, html.length);
      for (let i = 0; i < min; i++) {
        if (golden[i] !== html[i]) {
          diffAt = i;
          break;
        }
      }
      const around =
        diffAt >= 0 ? html.slice(Math.max(0, diffAt - 60), diffAt + 60) : '(طول مختلف فقط)';
      fail(
        `الرندر المنشور تغير عن النسخة المرجعية: golden=${golden.length} الحالي=${html.length} ` +
          `أول اختلاف عند ${diffAt}:\n…${around}…\n` +
          'إن كان التغيير مقصودًا حدّث النسخة المرجعية: GOLDEN_UPDATE=1 ثم راجع الفرق بصريًا.'
      );
    }
    expect(html).toBe(golden);
  });
});

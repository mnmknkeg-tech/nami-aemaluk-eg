/**
 * اختبارات شفاء مواقع الكود الكاملة — مبنية على الشكل الحقيقي لبيانات التاجر
 * (متجر "الاسلام" — lavilla): recovered_root + node موقع كامل يحمل كود
 * body-level بلا وسوم <style> (197K)، وكل الستايلات في settings.branding.
 * customCss (222K)، وcustomBodyCode فاضي بعد التوحيد.
 *
 * العطابات التي كانت سارية قبل الإصلاح:
 *  - /app المنشور كان يقرأ customBodyCode فقط → 404 لموقع موحد.
 *  - الredirect في مسار الشجرة نفس القصة → صفحة منشورة فارغة.
 *  - buildFullSiteDocument ما كانش يحمل siteCss → كانفاس ونشر بلا ستايل.
 *  - صفحات البناء ما كانتش مرئية لكود التاجر → لا ربط.
 */
import {
  buildFullSiteDocument,
  buildFullSiteStylesheet,
  resolvePageFullSiteCode,
  type FullSitePageRef,
  type Website,
} from '../packages/shared/src/builder';

// كود التاجر الحقيقي: body-level، بلا <style> و<b>body</b> — يفشل في isFullSiteCode
// (بدون وسوم style) لكنه صحيح كموقع كامل عبر علامة customCode.fullSite.
const MERCHANT_BODY_LEVEL_CODE = `<div class="topband" aria-hidden="true">
  <div class="track"><span>توصيل سريع لحد باب البيت ✦ مكونات طازة كل يوم</span></div>
</div>
<header id="siteHeader"><div class="wrap nav"><a class="brand" href="#/home">الاسلام</a></div></header>
<main id="appRoot"></main>
<footer id="siteFooter"><span>من سنة 1998</span></footer>
<script>
(function () {
  var DISHES = [{ id: 'd1', name: 'كريب دجاج', price: 45 }];
  function router() { var h = location.hash || '#/home'; document.title = 'مطعم الاسلام ' + h; }
  function renderAll() { document.getElementById('appRoot').textContent = DISHES.length + ' أطباق'; }
  window.addEventListener('hashchange', router);
  router(); renderAll();
})();
</script>`;

const MERCHANT_CSS = `@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
:root { --brand: #ea580c; }
body { font-family: 'Cairo', sans-serif; background: #fff7ed; margin: 0; }
.topband { background: var(--brand); color: #fff; padding: 8px; }
.siteFooter { border-top: 1px solid #fde68a; }`;

const MERCHANT_WEBSITE = {
  name: 'مطعم ومقهى لافيلا جورميه',
  subdomain: 'lavilla',
  domain: 'lavilla.saassite.com',
  theme: { colors: { primary: '#ea580c', background: '#ffffff', accent: '#f59e0b' } },
  settings: { branding: { customCss: MERCHANT_CSS, logoUrl: '' } },
  pages: [
    {
      id: 'page_home',
      name: 'الرئيسية',
      slug: 'home',
      rootNodeId: 'recovered_root_page_home',
      metadata: {
        title: 'مطعم ومقهى لافيلا جورميه',
        description: '',
        slug: 'home',
        isHomePage: true,
      },
      customBodyCode: '',
      customHeadCode: '',
    },
    {
      id: 'page_menu',
      name: 'المنيو الكامل',
      slug: 'menu',
      rootNodeId: 'root_page_menu',
      metadata: {
        title: 'المنيو',
        description: '',
        slug: 'menu',
        isHomePage: false,
        placement: 'header_direct',
      },
      customBodyCode: '',
      customHeadCode: '',
    },
  ],
  components: {
    recovered_root_page_home: {
      id: 'recovered_root_page_home',
      name: 'Recovered page root (الرئيسية)',
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: ['site_code_mxeqzjzo'],
      props: {},
      styles: { desktop: {} },
    },
    site_code_mxeqzjzo: {
      id: 'site_code_mxeqzjzo',
      name: 'كود الموقع الكامل',
      type: 'custom-code',
      category: 'interactive',
      parentId: 'recovered_root_page_home',
      childrenIds: [],
      props: { html: MERCHANT_BODY_LEVEL_CODE, title: 'مطعم الاسلام' },
      styles: { desktop: {} },
      customCode: { enabled: true, tsxSnippet: MERCHANT_BODY_LEVEL_CODE, fullSite: true },
    },
    root_page_menu: {
      id: 'root_page_menu',
      name: 'root (المنيو)',
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: [],
      props: {},
      styles: { desktop: {} },
    },
  },
} as unknown as Website;

const LEGACY_BODY_FULL_SITE = `<!DOCTYPE html>
<!-- full-site-code -->
<html lang="ar"><head><style>body{background:#fff7ed}</style></head>
<body><div class="hero">مطعم الاسلام</div><script>console.log('x');</script></body></html>`;

describe('resolvePageFullSiteCode — الكود أينما عاش', () => {
  it('الموقع الموحد: يقرأ كود الـnode عبر العلامة (وليس هيورستك style/script)', () => {
    const code = resolvePageFullSiteCode(MERCHANT_WEBSITE, MERCHANT_WEBSITE.pages[0]);
    expect(code).toContain('topband');
    expect(code).toContain("location.hash || '#/home'");
  });

  it('الشكل القديم: كود مستند كامل على مستوى الصفحة', () => {
    const legacy = {
      ...MERCHANT_WEBSITE,
      pages: [{ ...MERCHANT_WEBSITE.pages[0], customBodyCode: LEGACY_BODY_FULL_SITE }],
    } as unknown as Website;
    expect(resolvePageFullSiteCode(legacy, legacy.pages[0])).toContain('مطعم الاسلام');
  });

  it('صفحة أقسام عادية → نص فارغ (لا redirect للمواقع القسمية)', () => {
    const sectionSite = {
      ...MERCHANT_WEBSITE,
      components: { root_page_menu: MERCHANT_WEBSITE.components['root_page_menu'] },
    } as unknown as Website;
    expect(resolvePageFullSiteCode(sectionSite, sectionSite.pages[1])).toBe('');
  });

  it('صفحة بلا كود ولا node → نص فارغ', () => {
    expect(resolvePageFullSiteCode(MERCHANT_WEBSITE, MERCHANT_WEBSITE.pages[1])).toBe('');
  });
});

describe('buildFullSiteStylesheet — ستايلات التاجر كما كتبها', () => {
  it('يجمع theme vars + customCss الخام (بدون parser يضيع @import)', () => {
    const css = buildFullSiteStylesheet(MERCHANT_WEBSITE);
    expect(css).toContain("@import url('https://fonts.googleapis.com/css2?family=Cairo");
    expect(css).toContain('.topband { background: var(--brand)');
    expect(css).toContain(':root, .ray-site-root {'); // متغيرات الثيم
  });
});

describe('buildFullSiteDocument — الوثيقة المنشورة تشيل كل حاجة', () => {
  const pages: FullSitePageRef[] = MERCHANT_WEBSITE.pages.map((p: any) => ({
    name: p.name,
    slug: p.slug,
    url: p.metadata.isHomePage ? '/' : `/${p.slug}`,
    isHome: Boolean(p.metadata.isHomePage),
  }));
  const doc = buildFullSiteDocument(
    MERCHANT_BODY_LEVEL_CODE,
    'مطعم الاسلام',
    'https://lavilla.saassite.com',
    { shop: { id: 'shop1', slug: 'lavilla', name: 'الاسلام' }, products: [] },
    { editor: false, siteCss: buildFullSiteStylesheet(MERCHANT_WEBSITE), pages }
  );

  it('ستايلات التاجر في head (ray-site-css) مع @import سليم', () => {
    expect(doc).toContain('<style id="ray-site-css">');
    expect(doc).toContain("@import url('https://fonts.googleapis.com/css2?family=Cairo");
    expect(doc).toContain('.topband { background: var(--brand)');
  });

  it('صفحات البناء معروضة للكود عبر window.__RAY_PAGES__ بروابط صحيحة', () => {
    expect(doc).toContain('<script id="ray-pages-data">window.__RAY_PAGES__ = ');
    const match = doc.match(/window\.__RAY_PAGES__ = (\[.*?\]);<\/script>/s);
    expect(match).toBeTruthy();
    const refs = JSON.parse(match![1]);
    expect(refs).toEqual([
      { name: 'الرئيسية', slug: 'home', url: '/', isHome: true },
      { name: 'المنيو الكامل', slug: 'menu', url: '/menu', isHome: false },
    ]);
  });

  it('كود التاجر كامل في الجسم + الرونتايم + عنوان واحد', () => {
    expect(doc).toContain("location.hash || '#/home'");
    expect(doc).toContain('<script id="ray-site-runtime">');
    expect((doc.match(/<title>/g) || []).length).toBe(1);
    expect(doc).toContain('مطعم الاسلام');
  });

  it('escape الـ</style> لا يكسر الوثيقة لو CSS التاجر جابه وسم إغلاق', () => {
    const tricky = {
      ...MERCHANT_WEBSITE,
      settings: {
        branding: { customCss: '.a::before{content:"</style><script>alert(1)</script>"}' },
      },
    } as unknown as Website;
    const safe = buildFullSiteDocument(MERCHANT_BODY_LEVEL_CODE, 'x', undefined, undefined, {
      siteCss: buildFullSiteStylesheet(tricky),
    });
    // الوسم الخبيث اتحوّل لنص لا يفتح وسمًا حقيقيًا داخل الستايل
    expect(safe).toContain('<\\/style><script>');
  });
});

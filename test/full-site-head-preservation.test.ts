/**
 * اختبار انحدار: حذف عنصر صغير من موقع كود كامل ⇒ الصفحة فقدت كل الستايل.
 *
 * القصة الحقيقية (تقرير التاجر): حذف عنصر التقييم الصغير من المعاينة — أول
 * عملية بصرية ناجحة على الموقع — فنجح commit وswap الـwebsite، وشغّل التأثير
 * autoNormalizeCodePages فنقل الكود لـnode موقع كامل، وصار الكانفاس يرسم عبر
 * buildFullSiteDocument… التي كانت ترمي <head> التاجر (كل الستايلات والخطوط)
 * عبر unwrapFullSiteBody، فتعرض الصفحة بمظهر المتصفح الخام.
 *
 * بيئة jsdom توفّر DOMParser حقيقيًا للطبقة الخالصة (نفس محرك المتصفح).
 *
 * @jest-environment jsdom
 */
import { applyCodeEditOp } from '../packages/shared/src/builder/fullSiteVisual';
import {
  buildFullSiteDocument,
  isFullSiteCode,
  unwrapFullSiteBody,
} from '../packages/shared/src/builder/fullSite';
import { normalizeWebsiteCodePages } from '../packages/shared/src/builder/siteCodeNodes';
import type { Website } from '../packages/shared/src/builder/types';

const MERCHANT_SITE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <!-- full-site-code -->
  <title>مطعم الاسلام</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Cairo', sans-serif; background: #fff7ed; color: #1f2937; }
    .hero h1 { font-size: 42px; color: #b45309; }
    .rating-badge { background: #fbbf24; border-radius: 8px; padding: 2px 8px; }
    a { color: #2563eb; text-decoration: none; }
  </style>
</head>
<body>
  <header class="hero"><h1>مطعم الاسلام… الطعم اللي بيفضل في الذاكرة</h1></header>
  <section class="meta">
    <span class="rating-badge">★ 4.5 — 45 تقييم</span>
    <a href="tel:01000000000">اتصل بنا</a>
  </section>
  <main><img src="crepe.jpg" alt="طبق رئيسي"></main>
  <script>document.title = 'مطعم الاسلام';</script>
</body>
</html>`;

describe('حذف عنصر من موقع كود كامل يجب ألا يمس الستايلات', () => {
  it('الطبقة الخالصة: عملية الحذف تحفظ head التاجر بايت ببايت', () => {
    const result = applyCodeEditOp(MERCHANT_SITE, {
      kind: 'remove',
      path: [1, 0], // header(0) → section.meta(1) → span.rating-badge(0)
      tagChain: ['BODY', 'SECTION', 'SPAN'],
    });
    expect(result.error).toBeUndefined();
    expect(result.code).toContain('.hero h1'); // ستايلات سالمة
    expect(result.code).toContain('<head');
    expect(result.code).not.toContain('rating-badge"'); // العنصر اتمسح فعلًا
    expect(result.code).toContain('fonts.googleapis.com');
  });

  it('التوحيد: normalize ينقل الكود لـnode كما هو (المخزن سليم)', () => {
    expect(isFullSiteCode(MERCHANT_SITE)).toBe(true);
    const page = {
      id: 'p1',
      name: 'الرئيسية',
      slug: 'home',
      rootNodeId: 'root1',
      metadata: { title: 'x', description: '', slug: 'home', isHomePage: true },
      customBodyCode: MERCHANT_SITE,
    } as unknown as Website['pages'][number];
    const website = {
      pages: [page],
      components: {
        root1: {
          id: 'root1',
          name: 'root',
          type: 'container',
          category: 'layout',
          parentId: null,
          childrenIds: [],
          props: {},
          styles: { desktop: {} },
        },
      },
    } as unknown as Website;

    const { website: next, pageIds } = normalizeWebsiteCodePages(website);
    expect(pageIds).toEqual(['p1']);
    const node = Object.values(next.components || {}).find((n) => n.customCode?.fullSite);
    expect(node).toBeTruthy();
    expect(node!.props.html).toContain('.hero h1'); // المخزن سليم بالكامل
  });

  it('العرض (العطل المُبلغ): buildFullSiteDocument يحمل ستايلات head التاجر', () => {
    const doc = buildFullSiteDocument(MERCHANT_SITE, 'الموقع', undefined, undefined, {
      editor: true,
      editorNodeId: 'site_code_x',
    });
    expect(doc).toContain('.hero h1 { font-size: 42px'); // ← كان يفشل قبل الإصلاح
    expect(doc).toContain('fonts.googleapis.com'); // خطوط التاجر
    expect(doc).toContain('ray-editor-bridge'); // الجسر موجود
    expect(doc).toContain('ray-site-runtime'); // والرونتايم
    // تأكيد DOM حقيقي (نفس محرك المتصفح) بدل فحص نصي هش:
    const parsed = new DOMParser().parseFromString(doc, 'text/html');
    expect(parsed.querySelector('body > html')).toBeNull(); // مفيش مستند متداخل
    expect(parsed.querySelector('body > head')).toBeNull();
    expect(parsed.querySelectorAll('title')).toHaveLength(1); // بلا تكرار
    const headStyles = Array.from(parsed.querySelectorAll('head style'))
      .map((el) => el.textContent || '')
      .join('\n');
    expect(headStyles).toContain('.hero h1 { font-size: 42px'); // ستايلات التاجر في الhead
  });

  it('غلاف بدون body صريح: head يُنقل ووسوم المستند تُنظف من الجسم', () => {
    const shell = MERCHANT_SITE.replace('<body>', '<div class="page">').replace(
      '</body>',
      '</div>'
    );
    const doc = buildFullSiteDocument(shell, 'الموقع');
    expect(doc).toContain('.hero h1 { font-size: 42px');
    const parsed = new DOMParser().parseFromString(doc, 'text/html');
    expect(parsed.querySelector('body > html')).toBeNull();
    expect(parsed.querySelector('body > head')).toBeNull();
    expect(parsed.querySelectorAll('title')).toHaveLength(1);
    const headStyles = Array.from(parsed.querySelectorAll('head style'))
      .map((el) => el.textContent || '')
      .join('\n');
    expect(headStyles).toContain('.hero h1 { font-size: 42px');
  });
});

/**
 * اختبارات التحكم البصري في عناصر الكود (الإصلاح: "أحدد ومش بيتغير").
 * التغطية: op الستايل (فشل آمن بيئة node)، حقن بيانات الستايل في جسر المحرر،
 * خيار الخلفية الشفافة للمكونات، وقراءة ملف المكوّن لما tsxSnippet فاضي
 * (المكوّن القديم اللي الكود فيه في props.html بس).
 */
import {
  applyCodeEditOp,
  RAY_CODE_EDITOR_BRIDGE_JS,
} from '../packages/shared/src/builder/fullSiteVisual';
import { buildFullSiteDocument } from '../packages/shared/src/builder/fullSite';
import {
  nodeFilePath,
  readWebsiteFile,
  writeWebsiteFile,
} from '../packages/shared/src/builder/codeFiles';
import type { Website } from '../packages/shared/src/builder/types';

const buildWebsite = (codeNodeOverrides: Partial<Website['components'][string]> = {}): Website =>
  ({
    id: 'site_1',
    tenantId: 'tenant_1',
    name: 'موقع تجريبي',
    domain: '',
    subdomain: '',
    activity: 'grocery',
    language: 'ar',
    defaultDirection: 'rtl',
    pages: [
      {
        id: 'page_home',
        name: 'الرئيسية',
        slug: 'home',
        rootNodeId: 'root',
        metadata: { title: 'الرئيسية', slug: 'home', isHomePage: true },
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ],
    components: {
      root: {
        id: 'root',
        name: 'الصفحة',
        type: 'container',
        category: 'layout',
        parentId: null,
        childrenIds: ['comp_code'],
        props: {},
        styles: { desktop: {} },
      },
      comp_code: {
        id: 'comp_code',
        name: 'مكوّن مخصص',
        type: 'custom-code',
        category: 'interactive',
        parentId: 'root',
        childrenIds: [],
        props: { html: '<section class="x"><h2>عنوان</h2></section>', title: 'مكوّن' },
        styles: { desktop: {} },
        customCode: { enabled: true, tsxSnippet: '' },
        ...codeNodeOverrides,
      },
    },
    theme: undefined,
  }) as unknown as Website;

describe('readNodeSnippet — tsxSnippet الفاضي مش بيطغى على props.html', () => {
  it('يرجع props.html لما tsxSnippet فاضي (المكوّنات القديمة)', () => {
    const website = buildWebsite();
    const node = website.components['comp_code'];
    const path = nodeFilePath(node, 'html');
    expect(readWebsiteFile(website, path)).toBe('<section class="x"><h2>عنوان</h2></section>');
  });

  it('tsxSnippet غير الفاضي بيفضل الأولوية (عقدة السنك موحّدة)', () => {
    const website = buildWebsite({
      customCode: { enabled: true, tsxSnippet: '<p>السنك الموحّد</p>' },
    });
    const node = website.components['comp_code'];
    expect(readWebsiteFile(website, nodeFilePath(node, 'html'))).toBe('<p>السنك الموحّد</p>');
  });

  it('الكتابة بتسنك الاتنين (tsxSnippet + props.html) زي ما كانت', () => {
    const website = buildWebsite();
    const node = website.components['comp_code'];
    const path = nodeFilePath(node, 'html');
    const result = writeWebsiteFile(website, path, '<p>معدّل</p>');
    expect(result && 'error' in result ? false : true).toBe(true);
    const written = result && !('error' in result) ? result.website : website;
    const next = written.components['comp_code'];
    expect(next.customCode?.tsxSnippet).toBe('<p>معدّل</p>');
    expect(next.props?.html).toBe('<p>معدّل</p>');
  });
});

describe('op الستايل (بيئة node بلا DOMParser — فشل آمن)', () => {
  const ref = { path: [0, 0], tagChain: ['BODY', 'SECTION', 'H2'] };

  it('يفشل بأمان وبرجّع الكود زي ما هو بدون رمي', () => {
    const code = '<section><h2>عنوان</h2></section>';
    const result = applyCodeEditOp(code, {
      kind: 'style',
      stylePatch: { color: '#ff0000' },
      ...ref,
    });
    expect(result.error).toBeTruthy();
    expect(result.code).toBe(code);
  });

  it('باتش فاضي برضه بيمر بمسار التحليل الآمن', () => {
    const result = applyCodeEditOp('<p>نص</p>', {
      kind: 'style',
      stylePatch: {},
      path: [0],
      tagChain: ['BODY', 'P'],
    });
    expect(result.error).toBeTruthy();
  });
});

describe('جسر المحرر — بيانات الستايل والتحقق للستور', () => {
  it('الجسر بيبعت stylesText و hidden مع التحديد', () => {
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('stylesText');
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain("el.style.display === 'none'");
  });

  it('الجسر بيتحقق من tagChain قبل استعادة التحديد (chainOk)', () => {
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('function chainOk');
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('chainOk(el, d.tagChain)');
  });
});

describe('خيار الخلفية الشفافة للمكوّنات داخل الصفحة', () => {
  it('بيحقن style شفاف لما transparentBody مفعّل', () => {
    const doc = buildFullSiteDocument('<p>مكوّن</p>', 'مكوّن', undefined, undefined, {
      transparentBody: true,
    });
    expect(doc).toContain('html,body{background:transparent;');
  });

  it('مفيش حقن بدون الخيار (صفحات الكود الكاملة بيضاء زي الموقع المنشور)', () => {
    const doc = buildFullSiteDocument('<p>قسم</p>', 'قسم');
    expect(doc).not.toContain('background:transparent;');
  });
});

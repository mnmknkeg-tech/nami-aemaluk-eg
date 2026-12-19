/**
 * اختبارات شفاء الحفظ — الحذف كان يترك حالة بيفشل حفظها للأبد:
 * 1) صفحة معلقة على root محذوف → الخادم يرفض invalid_website_tree، وnormalize
 *    كان بعمل continue صامت بدل الترقيع.
 * 2) وضع التحرير المعلن كان بينزل visual بعد حذف node الكود بينما الكود لسه
 *    ماشي في حقول تانية → سياسة الوضع على الخادم ترفض كل حفظ.
 */
import {
  normalizeWebsiteTree,
  websiteHasAnyCodeContent,
  type Website,
} from '../packages/shared/src/builder';

const healthyPage = {
  id: 'page_home',
  name: 'الرئيسية',
  slug: 'home',
  rootNodeId: 'root_home',
  metadata: { title: 'x', description: '', slug: 'home', isHomePage: true },
};

const baseWebsite = {
  name: 'متجري',
  theme: { colors: { primary: '#ea580c' } },
  settings: { branding: { customCss: '' } },
  pages: [healthyPage],
  components: {
    root_home: {
      id: 'root_home',
      name: 'root',
      type: 'container',
      category: 'layout',
      parentId: null,
      childrenIds: ['sec_1'],
      props: {},
      styles: { desktop: {} },
    },
    sec_1: {
      id: 'sec_1',
      name: 'قسم',
      type: 'paragraph',
      category: 'typography',
      parentId: 'root_home',
      childrenIds: [],
      props: { text: 'أهلاً' },
      styles: { desktop: {} },
    },
  },
} as unknown as Website;

describe('normalizeWebsiteTree — شفاء root الصفحة المفقود', () => {
  it('root محذوف (معلق على id مش موجود) → الصفحة تتأرجح على recovered root موجود فعلاً', () => {
    const broken = {
      ...baseWebsite,
      pages: [{ ...healthyPage, rootNodeId: 'ghost_root_deleted' }],
    } as unknown as Website;
    const healed = normalizeWebsiteTree(broken);
    const page = healed.pages[0];
    expect(page.rootNodeId).not.toBe('ghost_root_deleted');
    expect(page.rootNodeId).toMatch(/^recovered_root_/);
    expect(healed.components[page.rootNodeId]).toBeTruthy();
    expect(healed.components[page.rootNodeId].type).toBe('container');
    expect(healed.components[page.rootNodeId].name).toContain('Recovered page root');
  });

  it('صفحة من غير rootNodeId خالص → تتأرجح على recovered root (الخادم كان يرفض)', () => {
    const broken = {
      ...baseWebsite,
      pages: [{ ...healthyPage, rootNodeId: undefined }],
    } as unknown as Website;
    const healed = normalizeWebsiteTree(broken);
    expect(healed.pages[0].rootNodeId).toMatch(/^recovered_root_/);
    expect(healed.components[healed.pages[0].rootNodeId]).toBeTruthy();
  });

  it('الصفحات السليمة محدوش يلمسها — الroot محفوظ كما هو', () => {
    const healed = normalizeWebsiteTree(baseWebsite);
    expect(healed.pages[0].rootNodeId).toBe('root_home');
    expect(healed.components['root_home'].childrenIds).toEqual(['sec_1']);
    expect(Object.keys(healed.components).sort()).toEqual(['root_home', 'sec_1']);
  });

  it('صفحتين: واحدة سليمة وواحدة معلقة → السليمة تفضل، المعلقة تتعالج', () => {
    const broken = {
      ...baseWebsite,
      pages: [
        healthyPage,
        {
          ...healthyPage,
          id: 'page_menu',
          slug: 'menu',
          isHomePage: false,
          rootNodeId: 'root_gone',
        },
      ],
    } as unknown as Website;
    const healed = normalizeWebsiteTree(broken);
    expect(healed.pages[0].rootNodeId).toBe('root_home');
    expect(healed.pages[1].rootNodeId).toMatch(/^recovered_root_/);
    expect(healed.components[healed.pages[1].rootNodeId]).toBeTruthy();
  });
});

describe('websiteHasAnyCodeContent — الوضع المعلن يطابق الpayload', () => {
  it('node كود كامل → true', () => {
    const site = {
      ...baseWebsite,
      components: {
        ...baseWebsite.components,
        code_1: {
          id: 'code_1',
          type: 'custom-code',
          parentId: 'root_home',
          childrenIds: [],
          props: {},
          styles: { desktop: {} },
          customCode: { enabled: true, tsxSnippet: '<div>مرحبا</div>', fullSite: true },
        },
      },
    } as unknown as Website;
    expect(websiteHasAnyCodeContent(site)).toBe(true);
  });

  it('ويدجت كود عادي (cssSnippet بلا fullSite) → true — ده اللي كان بينزل الوضع غلط', () => {
    const site = {
      ...baseWebsite,
      components: {
        ...baseWebsite.components,
        widget_1: {
          id: 'widget_1',
          type: 'custom-code',
          parentId: 'root_home',
          childrenIds: [],
          props: {},
          styles: { desktop: {} },
          customCode: { enabled: true, cssSnippet: '.a{color:red}' },
        },
      },
    } as unknown as Website;
    expect(websiteHasAnyCodeContent(site)).toBe(true);
  });

  it('كود على مستوى الصفحة (customBodyCode) → true', () => {
    const site = {
      ...baseWebsite,
      pages: [{ ...healthyPage, customBodyCode: '<div>legacy</div>' }],
    } as unknown as Website;
    expect(websiteHasAnyCodeContent(site)).toBe(true);
  });

  it('موقع أقسام نظيف من غير أي كود → false', () => {
    expect(websiteHasAnyCodeContent(baseWebsite)).toBe(false);
  });

  it('props.html على node عادي → true (الخادم بيتحقق منها وpassthrough بتغطيها)', () => {
    const site = {
      ...baseWebsite,
      components: {
        ...baseWebsite.components,
        w: {
          id: 'w',
          type: 'custom-code',
          parentId: 'root_home',
          childrenIds: [],
          props: { html: '<b>x</b>' },
          styles: { desktop: {} },
        },
      },
    } as unknown as Website;
    expect(websiteHasAnyCodeContent(site)).toBe(true);
  });
});

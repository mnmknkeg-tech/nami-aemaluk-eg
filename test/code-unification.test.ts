/**
 * اختبارات التوحيد الاحترافي (توحيد المهام المتكررة في منظومة الكود).
 * التغطية: المُوحِّد الواحد لأولوية قراءة كود العقدة، مصنع سكربت الارتفاع،
 * ثوابت بروتوكول الجسر، مصدر الحقيقة الواحد للإخفاء، ومركّب الستايل المشترك.
 */
import {
  resolveNodeCode,
  codeActiveFileToExt,
  CUSTOM_CODE_STARTER_HTML,
  FULL_SITE_SECTION_STARTER_HTML,
  isNodeHidden,
  type ComponentNode,
} from '@ray-eg/shared/builder';
import {
  buildHeightReporterJs,
  CODE_HEIGHT_MESSAGE_TYPE,
  RAY_CONTENT_HEIGHT_JS,
} from '@ray-eg/shared/builder';
import {
  RAY_BRIDGE_SOURCE,
  RAY_EDITOR_SOURCE,
  RAY_CODE_EDITOR_BRIDGE_JS,
} from '@ray-eg/shared/builder';
import { computeNodeViewStyles } from '@ray-eg/shared/builder';
import { buildSandboxHtml } from '../packages/shared/src/builder/CustomCodeFrame';

const makeNode = (over: Partial<ComponentNode> = {}): ComponentNode =>
  ({
    id: 'n1',
    name: 'مكوّن',
    type: 'custom-code',
    category: 'interactive',
    parentId: null,
    childrenIds: [],
    props: {},
    styles: { desktop: {} },
    ...over,
  }) as ComponentNode;

describe('resolveNodeCode — أولوية واحدة للجميع', () => {
  it('السنك أولاً (html)', () => {
    const node = makeNode({
      props: { html: '<p>البروبس</p>' },
      customCode: { enabled: true, tsxSnippet: '<p>السنك</p>' },
    });
    expect(resolveNodeCode(node, 'html')).toBe('<p>السنك</p>');
  });

  it('tsxSnippet الفاضي مش بيطغى — بيرجع props.html (حماية الظل)', () => {
    const node = makeNode({
      props: { html: '<p>الحقيقي</p>' },
      customCode: { enabled: true, tsxSnippet: '' },
    });
    expect(resolveNodeCode(node, 'html')).toBe('<p>الحقيقي</p>');
  });

  it('بيرجع لـ props.customHtml لما مفيش سنك ولا html (توافق قديم)', () => {
    const node = makeNode({ props: { customHtml: '<b>قديم</b>' } });
    expect(resolveNodeCode(node, 'html')).toBe('<b>قديم</b>');
  });

  it('CSS/JS: السنك أولاً فوق الاسم القديم (موحد مع نظام الملفات)', () => {
    const node = makeNode({
      customCode: {
        enabled: true,
        css: '.a{color:red}',
        cssSnippet: '.a{color:blue}',
        js: 'old()',
        jsSnippet: 'new()',
      },
    });
    expect(resolveNodeCode(node, 'css')).toBe('.a{color:blue}');
    expect(resolveNodeCode(node, 'js')).toBe('new()');
  });

  it('كله فاضي → سلسلة فارغة (مفيش placeholder مفتعل)', () => {
    expect(resolveNodeCode(makeNode(), 'html')).toBe('');
    expect(resolveNodeCode(makeNode(), 'css')).toBe('');
    expect(resolveNodeCode(makeNode(), 'js')).toBe('');
  });

  it('السكربت الموحّد للمصّند (published) بيقرأ بنفس الأولوية', () => {
    const node = makeNode({
      props: { html: '<p>بروبس بس</p>', customHtml: '<p>قديم</p>' },
      customCode: { enabled: true },
    });
    const html = buildSandboxHtml(node);
    expect(html).toContain('<p>بروبس بس</p>');
    expect(html).not.toContain('<p>قديم</p>');
  });
});

describe('buildHeightReporterJs — مصنع واحد بدل 3 نسخ منسوخة', () => {
  it('بيحط الآID مهرب بشكل آمن + مفيش interval افتراضيًا', () => {
    const js = buildHeightReporterJs('node"x');
    expect(js).toContain('"node\\"x"');
    expect(js).not.toContain('setInterval');
    expect(js).toContain(`type: '${CODE_HEIGHT_MESSAGE_TYPE}'`);
  });

  it('intervalMs بيضيف إعادة التقرير الدورية (صفحات full-site)', () => {
    expect(buildHeightReporterJs('n', { intervalMs: 1500 })).toContain(
      'setInterval(reportHeight, 1500)'
    );
  });

  it('نوع رسالة الارتفاع موحّد + دالة القياس متوفرة للسكربت', () => {
    expect(CODE_HEIGHT_MESSAGE_TYPE).toBe('custom-code-height');
    expect(RAY_CONTENT_HEIGHT_JS).toContain('function rayContentHeight()');
  });
});

describe('بروتوكول الجسر — ثوابت بدل نصوص متناثرة', () => {
  it('الثابتين بقيم البروتوكول المعروفة', () => {
    expect(RAY_BRIDGE_SOURCE).toBe('ray-code-bridge');
    expect(RAY_EDITOR_SOURCE).toBe('ray-code-editor');
  });

  it('الجسر بيستخدم الثابتين (SEND_SOURCE/EDIT_SOURCE داخل السكربت)', () => {
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('var SEND_SOURCE');
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('var EDIT_SOURCE');
    // JSON.stringify يطلع نص مزدوج الاقتباس داخل السكربت المبني
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain('"ray-code-bridge"');
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain("'ray-code-bridge'");
  });

  it('الجسر بيمنع auxclick (الكليك الأوسط كان بيفتح لينكات التاجر في وضع التحرير)', () => {
    expect(RAY_CODE_EDITOR_BRIDGE_JS).toContain("addEventListener('auxclick'");
  });
});

describe('isNodeHidden — مصدر حقيقة واحد للإخفاء', () => {
  it('أي من العلمين يخفي، والاتنين معًا يخفوا، وولا واحد يظهر', () => {
    expect(isNodeHidden({ isHidden: true })).toBe(true);
    expect(isNodeHidden({ props: { hidden: true } })).toBe(true);
    expect(isNodeHidden({ isHidden: true, props: { hidden: true } })).toBe(true);
    expect(isNodeHidden({ isHidden: false, props: { hidden: false } })).toBe(false);
    expect(isNodeHidden({})).toBe(false);
    expect(isNodeHidden(null)).toBe(false);
    expect(isNodeHidden(undefined)).toBe(false);
  });
});

describe('codeActiveFileToExt — خريطة واحدة بدل اتنين', () => {
  it('المعرّفات الجديدة (بعد إعادة تسمية E3) بتترجم مباشرة', () => {
    expect(codeActiveFileToExt('html')).toBe('.html');
    expect(codeActiveFileToExt('css')).toBe('.css');
    expect(codeActiveFileToExt('js')).toBe('.js');
  });

  it('الأسماء القديمة لسه مقبولة (توافق مع الاستدعاءات القديمة)', () => {
    expect(codeActiveFileToExt('component.tsx')).toBe('.html');
    expect(codeActiveFileToExt('styles.css')).toBe('.css');
    expect(codeActiveFileToExt('interactions.ts')).toBe('.js');
    expect(codeActiveFileToExt('schema.json')).toBe('.html');
  });
});

describe('computeNodeViewStyles — مركّب واحد للمحرر والمنشور', () => {
  const node = makeNode({ styles: { desktop: { paddingTop: '8px' } } });

  it('بيدمج ستايل العقدة + متغيرات الثيم', () => {
    const styles = computeNodeViewStyles(
      node,
      'desktop',
      { typography: { fontBody: 'Cairo' } } as never,
      undefined,
      false
    );
    expect(styles.paddingTop).toBe('8px');
    expect(typeof styles).toBe('object');
  });

  it('جذر الصفحة بياخد position:relative + الخلفية', () => {
    const styles = computeNodeViewStyles(
      node,
      'desktop',
      undefined,
      { background: { enabled: false } },
      true
    );
    expect(styles.position).toBe('relative');
  });

  it('الثيم المفقود مش بيكسر (undefined-safe)', () => {
    expect(() => computeNodeViewStyles(node, 'mobile', undefined, undefined, false)).not.toThrow();
  });
});

describe('الثوابت الجاهزة — مصدر واحد لبدايات الكود', () => {
  it('المحتوى متطابق مع اللي كان منسوخ داخل المحرر', () => {
    expect(CUSTOM_CODE_STARTER_HTML).toContain('<section class="custom-section">');
    expect(FULL_SITE_SECTION_STARTER_HTML).toContain('full-site-code');
    expect(FULL_SITE_SECTION_STARTER_HTML).toContain('ray-full-site-section');
  });
});

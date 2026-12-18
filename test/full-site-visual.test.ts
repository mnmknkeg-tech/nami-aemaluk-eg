/**
 * اختبارات التحرير البصري لمواقع الكود (full-site visual editing).
 * التغطية: محدد العناصر الهيكلي (walkCodeTree)، سلوك applyCodeEditOp الآمن
 * بيئة node (بدون DOMParser)، حقن جسر المحرر في المعاينة فقط، وأقسام
 * المحرر الجاهزة (بدون سكربتات خارجية + خطافات منتجات اللوحة).
 */
import {
  walkCodeTree,
  applyCodeEditOp,
  CODE_SECTION_BLOCKS,
  type CodeTreeNode,
} from '../packages/shared/src/builder/fullSiteVisual';
import { buildFullSiteDocument, isFullSiteCode } from '../packages/shared/src/builder/fullSite';

const tree = (tagName: string, children: CodeTreeNode[] = []): CodeTreeNode => ({
  tagName,
  children,
});

describe('walkCodeTree (locator)', () => {
  const root = tree('BODY', [
    tree('HEADER', [tree('DIV', [tree('IMG')])]),
    tree('MAIN', [tree('H2'), tree('P')]),
  ]);

  it('يصل للعنصر الصحيح عبر المسار وسلسلة الوسوم', () => {
    const node = walkCodeTree(root, [0, 0], ['BODY', 'HEADER', 'DIV']);
    expect(typeof node).toBe('object');
    expect((node as CodeTreeNode).tagName).toBe('DIV');
  });

  it('يرفض mismatch الوسم (الكود اتغير بعد التحديد)', () => {
    const result = walkCodeTree(root, [0, 0], ['BODY', 'HEADER', 'SPAN']);
    expect(typeof result).toBe('string');
    expect(result).toContain('اتغيّر');
  });

  it('يرفض index خارج النطاق', () => {
    const result = walkCodeTree(root, [5], ['BODY', 'MAIN']);
    expect(typeof result).toBe('string');
    expect(result).toContain('مش موجود');
  });

  it('يرفض شكل مرجع غير صالح', () => {
    expect(typeof walkCodeTree(root, [0], ['BODY', 'MAIN', 'H2'])).toBe('string');
    expect(typeof walkCodeTree(root, [] as number[], [])).toBe('string');
  });
});

describe('applyCodeEditOp (بيئة node بلا DOMParser)', () => {
  it('يفشل بأمان (لا يرمي) عندما يتعذر تحليل الكود', () => {
    const result = applyCodeEditOp('<p>مرحبا</p>', {
      kind: 'text',
      text: 'new',
      path: [0],
      tagChain: ['BODY', 'P'],
    });
    expect(result.code).toBe('<p>مرحبا</p>');
    expect(typeof result.error).toBe('string');
  });

  it('يفشل بأمان مع insert-section أيضًا', () => {
    const result = applyCodeEditOp('<section>موجود</section>', {
      kind: 'insert-section',
      position: 'append',
      anchor: null,
      html: '<section class="raysec">جديد</section>',
    });
    expect(result.error).toBeTruthy();
  });
});

describe('buildFullSiteDocument — جسر المحرر', () => {
  const filler = Array.from({ length: 40 }, (_, i) => `<p>سطر ${i}</p>`).join('');
  const code = `<!-- full-site-code --><header><h1>مطعم الاسلام</h1></header>${filler}<style>h1{color:red}</style><script>var x=1;</script>`;

  it('المعاينة (editor) تحمل الجسر + وضع المحرر + الرون تايم', () => {
    const doc = buildFullSiteDocument(code, 'الموقع', undefined, undefined, { editor: true });
    expect(doc).toContain('id="ray-editor-bridge"');
    expect(doc).toContain('__RAY_EDITOR_MODE__');
    expect(doc).toContain('id="ray-site-runtime"');
    expect(doc).toContain('مطعم الاسلام');
  });

  it('المستند المنشور لا يحمل الجسر أبدًا', () => {
    const doc = buildFullSiteDocument(code, 'الموقع', 'https://x.example', {
      shop: { id: 'shop1', name: 'مطعم' },
      products: [],
    });
    expect(doc).not.toContain('ray-editor-bridge');
    // The runtime READS __RAY_EDITOR_MODE__ (its error trap is preview-only);
    // what matters for published documents is that editor mode is never SET
    // here and the bridge script never ships.
    expect(doc).not.toMatch(/__RAY_EDITOR_MODE__\s*=\s*(true|!0)/);
    expect(doc).toContain('__SITE_DATA__');
    expect(doc).toContain('id="ray-site-runtime"');
  });

  it('بيانات المتجر تُحقن JSON آمن داخل المستند', () => {
    const doc = buildFullSiteDocument(code, 'الموقع', undefined, {
      shop: { id: 's1' },
      products: [{ id: 'p1', name: '<script>alert(1)</script>', price: 10 }],
    });
    expect(doc).toContain('\\u003c');
    expect(doc).not.toContain('<script>alert(1)</script>');
  });

  it('isFullSiteCode ما زال يتعرف على الموقع الكامل', () => {
    expect(isFullSiteCode('<!-- full-site-code -->\n' + code)).toBe(true);
    expect(isFullSiteCode(code)).toBe(true); // نسخة طويلة تفوق 2000 حرف
    expect(isFullSiteCode('<p>قسم صغير</p>')).toBe(false);
  });
});

describe('CODE_SECTION_BLOCKS (الأقسام الجاهزة)', () => {
  it('لكل قسم معرف واسم وHTML بهوية القسم', () => {
    expect(CODE_SECTION_BLOCKS.length).toBeGreaterThanOrEqual(5);
    for (const block of CODE_SECTION_BLOCKS) {
      expect(block.html).toContain('data-ray-section');
      expect(block.html).not.toMatch(/<script[\s>]/i);
      expect(block.html).not.toMatch(/javascript:/i);
    }
  });

  it('قسم المنتجات يحمل خطافات منتجات اللوحة', () => {
    const products = CODE_SECTION_BLOCKS.find((b) => b.id === 'products');
    expect(products).toBeTruthy();
    expect(products!.html).toContain('data-ray-products-grid');
    expect(products!.html).toContain('data-ray-products-filters');
  });

  it('الأقسام معلّمة RTL وجاهزة للنشر مع الكود', () => {
    const footer = CODE_SECTION_BLOCKS.find((b) => b.id === 'footer');
    expect(footer!.html).toContain('raysec-footer');
    for (const block of CODE_SECTION_BLOCKS) {
      expect(block.html.startsWith('<style')).toBe(true);
    }
  });
});

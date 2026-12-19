/**
 * اختبارات الشفاء الذاتي لمحدد عناصر الكود (الجولة 4).
 * المشكلة: سكربتات صفحة التاجر تحقن عناصر وقت التشغيل (sliders/counters)
 * فتنزيح فهارس المسار الملتقط → "الكود اتغيّر بعد التحديد" وبصورة حلقة
 * لا نهائية عند إعادة التحديد. الحل: بصمة العنصر + إعادة التثبيت بعد كل
 * عملية. الأشجار هنا كائنات خالصة تفي بتجريد CodeTreeNode (نفس نمط
 * اختبارات walkCodeTree) — بلا DOMParser.
 */
import {
  locateByFingerprint,
  refOfNode,
  walkCodeTree,
  type CodeElementFingerprint,
  type CodeTreeNode,
} from '../packages/shared/src/builder/fullSiteVisual';

const node = (
  tagName: string,
  children: CodeTreeNode[] = [],
  extra: Partial<{ id: string; className: string; textContent: string }> = {}
): CodeTreeNode =>
  ({
    tagName,
    children,
    ...extra,
  }) as CodeTreeNode;

const fp = (over: Partial<CodeElementFingerprint>): CodeElementFingerprint => ({
  tag: 'DIV',
  id: '',
  classes: [],
  text: '',
  matchOrdinal: 0,
  ...over,
});

describe('locateByFingerprint — إيجاد العنصر بعد انزياح المسار', () => {
  const root = node('BODY', [
    node('HEADER', [node('DIV', [], { className: 'card featured', textContent: 'عنوان الهيدر' })]),
    node('MAIN', [
      node('DIV', [], { className: 'card', textContent: 'منتج أول' }),
      node('DIV', [], { className: 'card', textContent: 'منتج ثاني' }),
      node('SPAN', [], { id: 'counter', className: 'num', textContent: '42' }),
    ]),
  ]);

  it('id مطابق يفوز فورًا حتى لو الكلاسات اختلفت', () => {
    const target = (root.children[1] as CodeTreeNode).children[2] as CodeTreeNode;
    const hit = locateByFingerprint(root, fp({ tag: 'SPAN', id: 'counter', classes: ['wrong'] }));
    expect(hit).toBe(target);
  });

  it('كلاسات + نص فريد يحدد العنصر الوحيد', () => {
    const target = (root.children[1] as CodeTreeNode).children[0] as CodeTreeNode;
    const hit = locateByFingerprint(root, fp({ tag: 'DIV', classes: ['card'], text: 'منتج أول' }));
    expect(hit).toBe(target);
  });

  it('شبكة كروت بنص متطابق: matchOrdinal يحسم بين المتطابقات', () => {
    const second = (root.children[1] as CodeTreeNode).children[1] as CodeTreeNode;
    const hit = locateByFingerprint(
      root,
      fp({ tag: 'DIV', classes: ['card'], text: 'منتج ثاني', matchOrdinal: 1 })
    );
    expect(hit).toBe(second);
  });

  it('نص الالتقاط المقتطع (snapshot مبتور) يحسب تطابق جزئي', () => {
    const first = (root.children[1] as CodeTreeNode).children[0] as CodeTreeNode;
    const hit = locateByFingerprint(
      root,
      fp({ tag: 'DIV', classes: ['card'], text: 'منتج', matchOrdinal: 0 })
    );
    // النصان يبدآن بـ"منتج" → تعادل → الترتيب يفصل
    expect(hit).toBe(first);
  });

  it('بلا بصمة نصية وبلا ترتيب صالح والمرشحون متعددون → يرفض (لا تخمين أبدًا)', () => {
    const hit = locateByFingerprint(root, fp({ tag: 'DIV', classes: ['card'], matchOrdinal: 9 }));
    expect(hit).toBeNull();
  });

  it('لا مرشحين مطابقين → null ويبقى خطأ المسار الصارم كما هو', () => {
    expect(locateByFingerprint(root, fp({ tag: 'SECTION', classes: ['missing'] }))).toBeNull();
  });

  it('وسم BODY أو فارغ مرفوض', () => {
    expect(locateByFingerprint(root, fp({ tag: 'BODY' }))).toBeNull();
    expect(locateByFingerprint(root, fp({ tag: '' }))).toBeNull();
  });
});

describe('refOfNode — إعادة تثبيت المرجع بعد كل عملية', () => {
  it('يحسب المسار وسلسلة الوسوم ويقرأه walkCodeTree للخلف', () => {
    const target = node('IMG');
    const root = node('BODY', [node('HEADER', [node('DIV', [target])]), node('MAIN')]);
    const ref = refOfNode(root, target);
    // BODY→HEADER→DIV→IMG: خطوة لكل مستوى بما فيها عنصر الهدف نفسه
    expect(ref).toEqual({ path: [0, 0, 0], tagChain: ['BODY', 'HEADER', 'DIV', 'IMG'] });
    const walked = walkCodeTree(root, ref!.path, ref!.tagChain);
    expect(walked).toBe(target);
  });

  it('جذر الصفحة نفسه: مسار فارق وسلسلة BODY', () => {
    const root = node('BODY', [node('DIV')]);
    expect(refOfNode(root, root)).toEqual({ path: [], tagChain: ['BODY'] });
  });

  it('عنصر خارج الشجرة → null', () => {
    const root = node('BODY', [node('DIV')]);
    expect(refOfNode(root, node('DIV'))).toBeNull();
  });

  it('السيناريو الحقيقي: حقن سكربت شريط قبل القسم → المرجع القديم يفشل، البصمة تجد العنصر، والمرجع الجديد يعمل', () => {
    const card = node('DIV', [], { className: 'card', textContent: 'منتج أول' });
    const section = node('SECTION', [card]);
    const originalRoot = node('BODY', [node('HEADER'), section]);

    // الالتقاط الأصلي (المسار وقت التحديد)
    const originalRef = refOfNode(originalRoot, card);
    expect(originalRef).toEqual({ path: [1, 0], tagChain: ['BODY', 'SECTION', 'DIV'] });

    // سكربت الصفحة حقن slider قبل القسم في المعاينة الحية
    const driftedRoot = node('BODY', [
      node('HEADER'),
      node('DIV', [], { className: 'slider js-injected' }),
      section,
    ]);

    // المسار القديم لا يقف على العنصر الغلط أبدًا — حارس سلسلة الوسوم
    // يرفض ويطلع خطأ الانزياح: هذا هو الخطأ الذي كان يضرب التاجر
    const wrong = walkCodeTree(driftedRoot, originalRef!.path, originalRef!.tagChain);
    expect(typeof wrong).toBe('string');
    expect(wrong as string).toContain('اتغيّر');

    // الشفاء: البصمة الملتقطة تعيد إيجاد نفس العنصر بالهوية
    const healed = locateByFingerprint(
      driftedRoot,
      fp({ tag: 'DIV', classes: ['card'], text: 'منتج أول', matchOrdinal: 0 })
    );
    expect(healed).toBe(card);

    // إعادة التثبيت: المرجع الجديد صالح في الكود المنزيح
    const reRef = refOfNode(driftedRoot, card);
    expect(reRef).toEqual({ path: [2, 0], tagChain: ['BODY', 'SECTION', 'DIV'] });
    expect(walkCodeTree(driftedRoot, reRef!.path, reRef!.tagChain)).toBe(card);
  });
});

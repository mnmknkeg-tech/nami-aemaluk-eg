/**
 * وحدة اختبار مصادق الحفظ — عقد المرحلة الثانية (تحقق عند الحفظ لا عند العرض).
 * validateWebsiteForSave يمشي على شجرة الموقع ويصادق props كل نوع معروف
 * على مخططه، مع بقاء الأنواع المجهولة والقديمة متسامحة (قاعدة الأدلة لا السلطة).
 */
import { validateWebsiteForSave, validatePropsAgainstSchema } from '../packages/shared/src/builder';

function node(
  id: string,
  type: string,
  props: Record<string, unknown> = {},
  extra: Record<string, unknown> = {}
) {
  return { id, name: id, type, parentId: null, childrenIds: [], props, styles: {}, ...extra };
}

describe('validateWebsiteForSave', () => {
  it('يقبل موقعًا سليمًا بلا أي مخالفة', () => {
    const website = {
      components: {
        root: node('root', 'container'),
        hero: node('hero', 'hero', { title: 'أهلًا', subtitle: 'بسرعة' }),
        button: node('button', 'button', { text: 'اطلب', url: 'https://example.com' }),
      },
    };
    expect(validateWebsiteForSave(website as any)).toEqual([]);
  });

  it('يرفض رابطًا خارجيًا غير آمن (unsafe-url)', () => {
    const website = {
      components: { btn: node('btn', 'button', { text: 'x', url: 'javascript:alert(1)' }) },
    };
    const violations = validateWebsiteForSave(website as any);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({
      nodeId: 'btn',
      nodeType: 'button',
      code: 'unsafe-url',
    });
    expect(violations[0].message).toContain('https://');
  });

  it('يرفض حقلًا مطلوبًا فارغًا (required)', () => {
    const website = {
      components: { btn: node('btn', 'button', { text: '   ', url: '#' }) },
    };
    const violations = validateWebsiteForSave(website as any);
    expect(violations.some((v) => v.code === 'required')).toBe(true);
  });

  it('يرفض سعرًا سالبًا (min)', () => {
    const issues = validatePropsAgainstSchema('pricing', { price: -5 });
    expect(issues.some((i) => i.code === 'min')).toBe(true);
  });

  it('يتسامح مع الأنواع المجهولة والأسماء القديمة (لا يرفض مستندات قديمة)', () => {
    const website = {
      components: {
        legacy: node('legacy', 'someLegacyType', { anything: 'javascript:alert(1)' }),
        alias: node('alias', 'oldHeroAlias', { url: 'not-a-url' }),
      },
    };
    expect(validateWebsiteForSave(website as any)).toEqual([]);
  });

  it('يتخطى العقد التالفة بأمان (props غير كائن / type مفقود)', () => {
    const website = {
      components: {
        broken1: { id: 'broken1', type: 'button', props: 'not-an-object' },
        broken2: { id: 'broken2', props: {} },
        broken3: null,
        good: node('good', 'button', { text: 'سليم', url: '#section' }),
      },
    };
    expect(validateWebsiteForSave(website as any)).toEqual([]);
  });

  it('يعيد مصفوفة فارغة لموقع فارغ أو null', () => {
    expect(validateWebsiteForSave(null)).toEqual([]);
    expect(validateWebsiteForSave(undefined)).toEqual([]);
    expect(validateWebsiteForSave({ components: {} } as any)).toEqual([]);
  });
});

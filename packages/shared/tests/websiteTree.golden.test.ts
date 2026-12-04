// الاختبار الذهبي لشجرة الموقع — بيانات ثابتة في المستودع، والمخرجات مجمّدة.
// أي تغيير في سلوك normalizeWebsiteTree (تنظيف، ترتيب، قص، نسخ) يفشل هنا أولًا،
// قبل أن يصل إلى أي موقع تاجر منشور.
//
// سلوك مُراجَع ومجمّد بتاريخ 2026-12-04:
//   - المراجع المكررة والمفقودة في childrenIds تُقص (root: hero مرة واحدة، missing يُحذف).
//   - styles تُنظّف من المفاتيح غير المسموحة (bogusStyle وcolor خارج القائمة يُحذفان).
//   - العقدة اليتيمة (لا يصلها مسار من جذر صفحة) تُحفظ كما هي بـ parentId: null.
//   - المدخلات غير الكائنية (notAnObject) تُحذف من components.
//   - العقدة بلا id تأخذ id مفتاحها (text).
import { describe, expect, it } from 'vitest';
import { normalizeWebsiteTree } from '../src/builder/websiteTree';

const GOLDEN_WEBSITE = {
  shop: { slug: 'golden-shop', name: 'Golden Shop' },
  components: {
    root: {
      id: 'root',
      type: 'page',
      props: { title: 'الرئيسية' },
      childrenIds: ['hero', 'btn', 'missing', 'hero'],
    },
    hero: {
      id: 'hero',
      type: 'hero',
      props: { title: 'أهلاً بك' },
      styles: { color: '#ff0000', bogusStyle: 123 },
      childrenIds: ['text'],
    },
    text: {
      type: 'text',
      props: { body: 'نص ترحيبي' },
    },
    btn: {
      id: 'btn',
      type: 'button',
      props: { label: 'اطلب الآن' },
    },
    orphan: {
      id: 'orphan',
      type: 'text',
      props: { body: 'لا يصلني مسار من أي صفحة' },
    },
    notAnObject: 'garbage-entry',
  },
  pages: [{ id: 'p1', slug: 'home', rootNodeId: 'root' }],
} as any;

const GOLDEN_SNAPSHOT = {
  shop: { slug: 'golden-shop', name: 'Golden Shop' },
  components: {
    root: {
      id: 'root',
      type: 'page',
      props: { title: 'الرئيسية' },
      childrenIds: ['hero', 'btn'],
      parentId: null,
      styles: {},
    },
    hero: {
      id: 'hero',
      type: 'hero',
      props: { title: 'أهلاً بك' },
      styles: {},
      childrenIds: ['text'],
      parentId: 'root',
    },
    text: {
      type: 'text',
      props: { body: 'نص ترحيبي' },
      id: 'text',
      parentId: 'hero',
      childrenIds: [],
      styles: {},
    },
    btn: {
      id: 'btn',
      type: 'button',
      props: { label: 'اطلب الآن' },
      parentId: 'root',
      childrenIds: [],
      styles: {},
    },
    orphan: {
      id: 'orphan',
      type: 'text',
      props: { body: 'لا يصلني مسار من أي صفحة' },
      parentId: null,
      childrenIds: [],
      styles: {},
    },
  },
  pages: [{ id: 'p1', slug: 'home', rootNodeId: 'root' }],
};

describe('اختبار العقد الذهبي: normalizeWebsiteTree', () => {
  it('الموقع الثابت يتطابق مع المخرجات الذهبية المجمّدة', () => {
    const normalized = normalizeWebsiteTree(GOLDEN_WEBSITE);
    expect(normalized).toEqual(GOLDEN_SNAPSHOT);
  });
});

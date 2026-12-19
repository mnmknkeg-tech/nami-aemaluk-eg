/**
 * اختبارات مخزن تأكيد المنشئ confirmStore — بديل window.confirm الموحّد.
 * منطق الوعد الخالص: الحسم، الإلغاء بالهروب، إلغاء السؤال السابق عند سؤال
 * جديد، والاشتراك/إلغاء الاشتراك للhost. بلا React ولا renderer.
 */
import {
  confirmDialog,
  settleConfirm,
  subscribeConfirm,
  type PendingConfirm,
} from '../apps/dashboard-web/src/components/website-builder/components/confirm/confirmStore';

beforeEach(() => {
  settleConfirm(false); // تأكد أن مفيش سؤال معلق من اختبار سابق
});

describe('confirmDialog — السؤال الموحّد للعمليات الهدمية', () => {
  it('يحسم بـtrue عند التأكيد', async () => {
    const promise = confirmDialog({ title: 'مسح', danger: true });
    settleConfirm(true);
    await expect(promise).resolves.toBe(true);
  });

  it('يحسم بـfalse عند الإلغاء (زر إلغاء / Escape / الخلفية — كلها settle(false))', async () => {
    const promise = confirmDialog({ title: 'مسح' });
    settleConfirm(false);
    await expect(promise).resolves.toBe(false);
  });

  it('سؤال جديد يلغي السؤال المعلق سابقًا بـfalse (ولا وعد معلق يتيم)', async () => {
    const first = confirmDialog({ title: 'الأول' });
    const second = confirmDialog({ title: 'الثاني' });
    await expect(first).resolves.toBe(false);
    settleConfirm(true);
    await expect(second).resolves.toBe(true);
  });

  it('الحسم بلا سؤال معلق = noop آمن', () => {
    expect(() => settleConfirm(true)).not.toThrow();
    expect(() => settleConfirm(false)).not.toThrow();
  });

  it('subscribeConfirm بيبعت الحالة الحالية فورًا وبيستقبل الجديد', async () => {
    const seen: Array<PendingConfirm | null> = [];
    const unsub = subscribeConfirm((r) => seen.push(r));
    expect(seen).toHaveLength(1); // الإرسال الفوري بالحالة (null)

    const promise = confirmDialog({ title: 'سؤال', message: 'رسالة' });
    expect(seen).toHaveLength(2);
    expect(seen[1]?.title).toBe('سؤال');
    expect(seen[1]?.message).toBe('رسالة');

    settleConfirm(true);
    await promise;
    expect(seen).toHaveLength(3);
    expect(seen[2]).toBeNull(); // مسح بعد الحسم

    unsub();
    const orphan = confirmDialog({ title: 'بعد إلغاء الاشتراك' });
    expect(seen).toHaveLength(3); // مش جميل جديد
    settleConfirm(false);
    await expect(orphan).resolves.toBe(false);
  });
});

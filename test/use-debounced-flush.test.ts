/**
 * اختبارات hook التوحيد useDebouncedFlush (D6).
 * بيئة jest هنا node بدون renderer، فبنجهّز React بأقل shims (ref/callback/
 * effect) ونشغّل الhook مباشرة — الهدف اختبار آليات الدفعة المعلّقة:
 * الدمج، آخر قيمة لكل مسار، المسارات المتعددة، الفور، والمسح عند الخروج.
 */
jest.mock('react', () => {
  const effectFactories: Array<() => () => void> = [];
  return {
    __effectFactories: effectFactories,
    useRef: (initial: unknown) => ({ current: initial }),
    useCallback: (fn: unknown) => fn,
    useEffect: (factory: () => () => void) => {
      effectFactories.push(factory);
    },
  };
});

import * as ReactModule from 'react';
import { useDebouncedFlush } from '../apps/dashboard-web/src/components/website-builder/context/hooks/useDebouncedFlush';

const { __effectFactories: effectFactories } = ReactModule as unknown as {
  __effectFactories: Array<() => () => void>;
};

/** يبني hook جديد لكل حالة (كل استدعاء = تركيب واحد). */
function useTestHook<T>(
  delay: number,
  flush: (pending: Map<string, T>) => void,
  opts?: { flushOnUnmount?: boolean }
) {
  effectFactories.length = 0;
  const hook = useDebouncedFlush<T>(delay, flush, opts);
  const mountEffects = () => effectFactories.map((factory) => factory());
  return { hook, mountEffects };
}

beforeAll(() => {
  // الhook بيستخدم window.set/clearTimeout — في node بنربطه لـglobalThis
  (globalThis as unknown as { window: unknown }).window = globalThis;
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useDebouncedFlush — آلية الدفعة المعلّقة الموحّدة', () => {
  it('الجدولة المتكررة لنفس المفتاح بتحتفظ بآخر قيمة بس (trailing)', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook } = useTestHook<string>(400, (p) => flushed.push(new Map(p)));
    hook.schedule('a.html', 'v1');
    hook.schedule('a.html', 'v2');
    hook.schedule('a.html', 'v3');
    jest.advanceTimersByTime(400);
    expect(flushed).toHaveLength(1);
    expect(flushed[0].get('a.html')).toBe('v3');
    expect(hook.pendingRef.current.size).toBe(0);
  });

  it('المسارات المختلفة كلها بتوصل (إصلاح الـslot الواحد اللي كان بيسقط تعديلات)', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook } = useTestHook<string>(700, (p) => flushed.push(new Map(p)));
    hook.schedule('pages/home/body.html', 'A');
    hook.schedule('components/hero--x.html', 'B');
    jest.advanceTimersByTime(700);
    expect(flushed).toHaveLength(1);
    expect(flushed[0].get('pages/home/body.html')).toBe('A');
    expect(flushed[0].get('components/hero--x.html')).toBe('B');
  });

  it('flushNow بيصبّر فورًا ويلغي المؤقت — التايمر اللاحق مالوش حاجة', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook } = useTestHook<string>(400, (p) => flushed.push(new Map(p)));
    hook.schedule('x', '1');
    expect(hook.flushNow()).toBe(true);
    expect(flushed).toHaveLength(1);
    jest.advanceTimersByTime(1000);
    expect(flushed).toHaveLength(1); // مفيش تدفق تاني بعد الفور
  });

  it('flushNow على دفعة فاضية بيرجع false من غير نداء', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook } = useTestHook<string>(400, (p) => flushed.push(new Map(p)));
    expect(hook.flushNow()).toBe(false);
    expect(flushed).toHaveLength(0);
  });

  it('flushOnUnmount: الخروج بيفضّل الدفعة المعلّقة (بيئة الكود مش بترمي تعديلات)', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook, mountEffects } = useTestHook<string>(400, (p) => flushed.push(new Map(p)), {
      flushOnUnmount: true,
    });
    hook.schedule('css', '.a{}');
    const cleanups = mountEffects();
    for (const cleanup of cleanups) cleanup();
    expect(flushed).toHaveLength(1);
    expect(flushed[0].get('css')).toBe('.a{}');
    jest.advanceTimersByTime(1000);
    expect(flushed).toHaveLength(1);
  });

  it('من غير flushOnUnmount: الخروج بيلغي المؤقت فقط (سلوك البيلدر — المسودة بتفضل محفوظة)', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook, mountEffects } = useTestHook<string>(700, (p) => flushed.push(new Map(p)));
    hook.schedule('x', '1');
    const cleanups = mountEffects();
    for (const cleanup of cleanups) cleanup();
    jest.advanceTimersByTime(2000);
    expect(flushed).toHaveLength(0);
  });

  it('الجدولة بعد فور بتفتح دفعة جديدة عادية', () => {
    const flushed: Array<Map<string, string>> = [];
    const { hook } = useTestHook<string>(400, (p) => flushed.push(new Map(p)));
    hook.schedule('a', '1');
    hook.flushNow();
    hook.schedule('a', '2');
    jest.advanceTimersByTime(400);
    expect(flushed).toHaveLength(2);
    expect(flushed[1].get('a')).toBe('2');
  });
});

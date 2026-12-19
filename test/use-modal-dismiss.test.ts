/**
 * اختبارات hook الانضباط الموحّد للنوافذ useModalDismiss (الجولة 3).
 * بيئة node بدون renderer — shims دنيا لـReact وwindow/document، والهدف:
 * Escape يغلق، قفل تمرير الخلفية، مصيدة التركيز، وسلوك الضغط على الخلفية.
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
import { useModalDismiss } from '../apps/dashboard-web/src/components/website-builder/context/hooks/useModalDismiss';

const { __effectFactories: effectFactories } = ReactModule as unknown as {
  __effectFactories: Array<() => () => void>;
};

let keyHandlers: Array<(event: Record<string, unknown>) => void> = [];
const bodyStyle = { overflow: '' as string };

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    addEventListener: (_t: string, h: (event: Record<string, unknown>) => void) =>
      keyHandlers.push(h),
    removeEventListener: (_t: string, h: (event: Record<string, unknown>) => void) => {
      const i = keyHandlers.indexOf(h);
      if (i >= 0) keyHandlers.splice(i, 1);
    },
  };
  (globalThis as unknown as { document: unknown }).document = {
    body: { style: bodyStyle },
    activeElement: null,
  };
});

beforeEach(() => {
  keyHandlers = [];
  bodyStyle.overflow = '';
});

/** يشغّل الhook ويجمع الـcleanup — open=true افتراضيًا. */
function useTestDismiss(
  open = true,
  onClose: () => void = () => {},
  opts?: { lockScroll?: boolean; trapFocus?: boolean }
) {
  effectFactories.length = 0;
  const hook = useModalDismiss<HTMLDivElement>(open, onClose, opts);
  const cleanups = effectFactories.map((factory) => factory());
  const unmount = () => cleanups.forEach((cleanup) => cleanup?.());
  return { hook, unmount };
}

describe('useModalDismiss — انضباط النوافذ الموحّد', () => {
  it('Escape بيغلق ويوقف الانتشار (النافذة بتغلب معالجات المنشئ تحتها)', () => {
    const onClose = jest.fn();
    useTestDismiss(true, onClose);
    expect(keyHandlers).toHaveLength(1);
    const stopPropagation = jest.fn();
    keyHandlers[0]({ key: 'Escape', stopPropagation });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
  });

  it('قفل تمرير الخلفية بيتفعل والتنظيف بيرجّع الحالة الأصلية', () => {
    bodyStyle.overflow = 'auto';
    const { unmount } = useTestDismiss();
    expect(bodyStyle.overflow).toBe('hidden');
    unmount();
    expect(bodyStyle.overflow).toBe('auto');
  });

  it('lockScroll:false مش بيلمس الـbody', () => {
    useTestDismiss(true, () => {}, { lockScroll: false });
    expect(bodyStyle.overflow).toBe('');
  });

  it('open=false مبيسجلش أي مستمع ومبيقفلش تمرير', () => {
    useTestDismiss(false);
    expect(keyHandlers).toHaveLength(0);
    expect(bodyStyle.overflow).toBe('');
  });

  it('مصيدة التركيز: Tab في آخر عنصر بيرجّع لأول عنصر', () => {
    const { hook } = useTestDismiss();
    const first = { focus: jest.fn() };
    const last = { focus: jest.fn() };
    hook.containerRef.current = {
      contains: (el: unknown) => el === first || el === last,
      querySelectorAll: () => [first, last] as unknown as NodeListOf<HTMLElement>,
    } as unknown as HTMLDivElement;
    (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement =
      last;
    keyHandlers[0]({ key: 'Tab', shiftKey: false, preventDefault: jest.fn() });
    expect(first.focus).toHaveBeenCalledTimes(1);
    expect(last.focus).not.toHaveBeenCalled();
  });

  it('التركيز تاه برّه الحاوية → أول عنصر بياخد التركيز', () => {
    const { hook } = useTestDismiss();
    const first = { focus: jest.fn() };
    const stranger = { focus: jest.fn() };
    hook.containerRef.current = {
      contains: (el: unknown) => el !== stranger,
      querySelectorAll: () => [first] as unknown as NodeListOf<HTMLElement>,
    } as unknown as HTMLDivElement;
    (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement =
      stranger;
    keyHandlers[0]({ key: 'Tab', shiftKey: false, preventDefault: jest.fn() });
    expect(first.focus).toHaveBeenCalledTimes(1);
  });

  it('backdropProps: الضغط على الخلفية نفسها بيقفل — الضغط جوه المحتوى لأ', () => {
    const onClose = jest.fn();
    const { hook } = useTestDismiss(true, onClose);
    hook.backdropProps.onClick({
      target: 'backdrop',
      currentTarget: 'backdrop',
    } as unknown as React.MouseEvent);
    expect(onClose).toHaveBeenCalledTimes(1);
    hook.backdropProps.onClick({
      target: 'content',
      currentTarget: 'backdrop',
    } as unknown as React.MouseEvent);
    expect(onClose).toHaveBeenCalledTimes(1); // لم يتغير
  });
});

/**
 * اختبارات useClickAway — خروج المنبثقات (القوائم المنسدلة ودرج الموبايل)
 * على الضغط خارجها أو Escape. shims دنيا لأن بيئة jest هنا node.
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
import { useClickAway } from '../apps/dashboard-web/src/components/website-builder/context/hooks/useClickAway';

const { __effectFactories: effectFactories } = ReactModule as unknown as {
  __effectFactories: Array<() => () => void>;
};

let pointerHandlers: Array<(event: Record<string, unknown>) => void> = [];
let keyHandlers: Array<(event: Record<string, unknown>) => void> = [];

beforeAll(() => {
  (globalThis as unknown as { document: unknown }).document = {
    addEventListener: (_t: string, h: (event: Record<string, unknown>) => void) =>
      pointerHandlers.push(h),
    removeEventListener: (_t: string, h: (event: Record<string, unknown>) => void) => {
      const i = pointerHandlers.indexOf(h);
      if (i >= 0) pointerHandlers.splice(i, 1);
    },
  };
  (globalThis as unknown as { window: unknown }).window = {
    addEventListener: (_t: string, h: (event: Record<string, unknown>) => void) =>
      keyHandlers.push(h),
    removeEventListener: (_t: string, h: (event: Record<string, unknown>) => void) => {
      const i = keyHandlers.indexOf(h);
      if (i >= 0) keyHandlers.splice(i, 1);
    },
  };
});

beforeEach(() => {
  pointerHandlers = [];
  keyHandlers = [];
});

function useTestClickAway(
  open = true,
  onClose: () => void = () => {},
  opts?: { ignoreSelector?: string; closeOnEscape?: boolean }
) {
  effectFactories.length = 0;
  const hook = useClickAway<HTMLDivElement>(open, onClose, opts);
  effectFactories.forEach((factory) => factory());
  return hook;
}

describe('useClickAway — خروج المنبثقات الموحّد', () => {
  it('ضغط خارج الحاوية بيغلق', () => {
    const onClose = jest.fn();
    const ref = useTestClickAway(true, onClose);
    ref.current = {
      contains: () => false,
    } as unknown as HTMLDivElement;
    pointerHandlers[0]({ target: { closest: () => null } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('الضغط جوه الحاوية (زر الفتح مثلًا) مش بيغلق — مفيش وميض إعادة فتح', () => {
    const onClose = jest.fn();
    const ref = useTestClickAway(true, onClose);
    ref.current = {
      contains: () => true,
    } as unknown as HTMLDivElement;
    pointerHandlers[0]({ target: { closest: () => null } });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignoreSelector: الضغط على زر الفتح المستقل (هامبرغر الموبايل) مستثنى', () => {
    const onClose = jest.fn();
    const ref = useTestClickAway(true, onClose, { ignoreSelector: '[data-mobile-menu-trigger]' });
    ref.current = {
      contains: () => false,
    } as unknown as HTMLDivElement;
    pointerHandlers[0]({
      target: { closest: (sel: string) => (sel === '[data-mobile-menu-trigger]' ? {} : null) },
    });
    expect(onClose).not.toHaveBeenCalled();
    pointerHandlers[0]({ target: { closest: () => null } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape بيغلق افتراضيًا، وcloseOnEscape:false يلغيه', () => {
    const onClose = jest.fn();
    useTestClickAway(true, onClose);
    keyHandlers[0]({ key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    keyHandlers = []; // افصل نصف الاختبار من مستمعي النصف الأول
    const onClose2 = jest.fn();
    useTestClickAway(true, onClose2, { closeOnEscape: false });
    expect(keyHandlers).toHaveLength(0);
  });

  it('open=false مبيسجلش أي مستمعين', () => {
    useTestClickAway(false);
    expect(pointerHandlers).toHaveLength(0);
    expect(keyHandlers).toHaveLength(0);
  });
});

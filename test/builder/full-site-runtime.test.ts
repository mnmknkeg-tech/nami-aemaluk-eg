// ---------------------------------------------------------------------------
// Full-site runtime contract tests — pins the platform↔merchant-code contract
// described in docs/runtime-contract.md. If one of these fails, a merchant's
// published code site would silently lose products/orders wiring.
// ---------------------------------------------------------------------------

import {
  FULL_SITE_RUNTIME_JS,
  RAY_CONTENT_HEIGHT_JS,
  buildFullSiteDocument,
  isFullSiteCode,
} from '@ray-eg/shared/builder';
import {
  analyzeCodeFile,
  SIZE_LIMITS,
} from '@/components/website-builder/components/code/codeDiagnostics';

/** The runtime string is injected verbatim inside a <script> tag — a literal
 *  closing tag anywhere in it would terminate the script early. */
const NO_SCRIPT_CLOSE = [FULL_SITE_RUNTIME_JS, RAY_CONTENT_HEIGHT_JS] as const;

describe('full-site runtime contract', () => {
  it.each(NO_SCRIPT_CLOSE)('never contains a literal closing script tag', (js) => {
    expect(js).not.toContain('</script');
  });

  it('exposes the documented RaySite API surface', () => {
    for (const marker of [
      'window.RaySite',
      'version: 2',
      'products: function',
      'dishes: function',
      'cart: function',
      'addToCart: function',
      'openCheckout: function',
      'viewport: function',
    ]) {
      expect(FULL_SITE_RUNTIME_JS).toContain(marker);
    }
  });

  it('bridges the classic menu engine globals', () => {
    for (const marker of ['window.DISHES', 'renderMenuGrid', 'renderHomeDishes', 'dishCard']) {
      expect(FULL_SITE_RUNTIME_JS).toContain(marker);
    }
  });

  it('reads the cart through the documented in-place contract', () => {
    // clearCart must mutate in place (window.cart.length = 0) — reassigning
    // the reference would desync the site's own cart variable.
    expect(FULL_SITE_RUNTIME_JS).toContain('window.cart.length = 0');
  });

  it('hooks the real checkout button id', () => {
    expect(FULL_SITE_RUNTIME_JS).toContain("getElementById('checkoutBtn')");
    expect(FULL_SITE_RUNTIME_JS).toContain('/orders/public');
  });

  it('ships the official viewport bridge', () => {
    for (const marker of [
      '--ray-top',
      '--ray-vh',
      'ray:viewport',
      '__RAY_EDITOR_MODE__',
      'ray-site-error',
    ]) {
      expect(FULL_SITE_RUNTIME_JS).toContain(marker);
    }
  });

  it('defines rayContentHeight in the height snippet and skips absolute/fixed', () => {
    expect(RAY_CONTENT_HEIGHT_JS).toContain('function rayContentHeight');
    expect(RAY_CONTENT_HEIGHT_JS).toContain("st.position === 'absolute'");
    expect(RAY_CONTENT_HEIGHT_JS).toContain("st.position === 'fixed'");
    expect(RAY_CONTENT_HEIGHT_JS).toContain('documentElement.scrollHeight'); // fallback
  });

  describe('buildFullSiteDocument height reporter', () => {
    const code =
      '<section><h1>عنوان</h1></section><style>h1{color:red}</style><script>var x = 1;</script>';

    it('injects the content-height measurement when reportHeightId is set', () => {
      const doc = buildFullSiteDocument(code, 'موقع', undefined, undefined, {
        reportHeightId: 'node_1',
      });
      expect(doc).toContain('rayContentHeight()');
      expect(doc).toContain("type: 'custom-code-height'");
      expect(doc).toContain('"node_1"');
    });

    it('omits the height reporter without reportHeightId', () => {
      const doc = buildFullSiteDocument(code, 'موقع');
      expect(doc).not.toContain('custom-code-height');
    });

    it('injects the runtime and site data when siteData is provided', () => {
      const doc = buildFullSiteDocument(code, 'موقع', undefined, {
        shop: { id: 'shop_1', name: 'الاسلام' },
        products: [{ id: 'p1', name: 'كريب', price: 75 }],
      });
      expect(doc).toContain('ray-site-data');
      expect(doc).toContain('__SITE_DATA__');
      expect(doc).toContain('ray-site-runtime');
    });
  });

  it('classifies full-site code (marker + scale heuristics)', () => {
    // Scale threshold is 2000 chars — build a fixture above it.
    const big =
      '<section>' +
      '<p>طبق لذيذ من المنيو</p>'.repeat(100) +
      '</section><style>a{}</style><script>var x=1;</script>';
    expect(big.length).toBeGreaterThan(2000);
    expect(isFullSiteCode(big)).toBe(true);
    expect(isFullSiteCode('<!-- full-site-code -->')).toBe(true);
    expect(isFullSiteCode('<div>hi</div>')).toBe(false);
  });
});

describe('editor code diagnostics (analyzeCodeFile)', () => {
  it('flags JS syntax errors', () => {
    const d = analyzeCodeFile('x.js', 'javascript', 'function broken( { return 1; }');
    expect(d.issues.some((i) => i.level === 'error' && /Syntax/i.test(i.title))).toBe(true);
    const ok = analyzeCodeFile('x.js', 'javascript', 'function fine() { return 1; }');
    expect(ok.issues).toHaveLength(0);
  });

  it('flags invalid JSON', () => {
    const d = analyzeCodeFile('theme/tokens.json', 'json', '{ not json }');
    expect(d.issues.some((i) => i.level === 'error')).toBe(true);
    const ok = analyzeCodeFile('theme/tokens.json', 'json', '{"a":1}');
    expect(ok.issues).toHaveLength(0);
  });

  it('enforces the publish size limits with the same numbers', () => {
    expect(SIZE_LIMITS.html).toBe(262144);
    const huge = analyzeCodeFile('x.html', 'html', 'a'.repeat(262145));
    expect(huge.issues.some((i) => i.level === 'error' && /حد/.test(i.title))).toBe(true);
    const near = analyzeCodeFile('x.html', 'html', 'a'.repeat(220000));
    expect(near.issues.some((i) => i.level === 'warn' && /الحد/.test(i.title))).toBe(true);
  });

  it('counts base64 payloads and advises against them', () => {
    const uri = 'data:image/png;base64,' + 'A'.repeat(120 * 1024);
    const d = analyzeCodeFile('x.html', 'html', `<img src="${uri}">`);
    expect(d.issues.some((i) => /base64/.test(i.title))).toBe(true);
  });

  it('detects unbalanced script tags', () => {
    const d = analyzeCodeFile('x.html', 'html', '<script>var x = 1;');
    expect(d.issues.some((i) => i.level === 'error' && /script/.test(i.title))).toBe(true);
  });

  it('advises on fixed positioning / 100vh inside the iframe', () => {
    const d = analyzeCodeFile(
      'x.html',
      'html',
      '<style>.a{position:fixed;top:0;height:100vh}</style>'
    );
    expect(
      d.issues.some(
        (i) => i.level === 'info' && /الفو بورت|فيو بورت|fixed/.test(i.title + i.detail)
      )
    ).toBe(true);
  });

  it('builds the runtime contract checklist for full-site-scale HTML', () => {
    // Above the 2000-byte full-site scale threshold.
    const site = [
      '<style>' + '.pad{padding:' + '1px;'.repeat(500) + '}</style>',
      '<script>var DISHES = [];',
      'window.cart = [];',
      'function saveCart(){}',
      'function renderCart(){}',
      'function closeCart(){}',
      'function findDish(){}</script>',
      '<button id="checkoutBtn">اطلب</button>',
    ].join('\n');
    expect(new TextEncoder().encode(site).length).toBeGreaterThan(2000);
    const d = analyzeCodeFile('pages/home/body.html', 'html', site);
    expect(d.contract).not.toBeNull();
    expect(d.contract!.found).toContain('window.DISHES');
    expect(d.contract!.found).toContain('#checkoutBtn');
    expect(d.contract!.missing.some((m) => m.startsWith('renderMenuGrid'))).toBe(true);
  });

  it('skips the contract checklist for small snippets', () => {
    const d = analyzeCodeFile('x.html', 'html', '<button id="checkoutBtn">اطلب</button>');
    expect(d.contract).toBeNull();
  });
});

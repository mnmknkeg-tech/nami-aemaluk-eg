'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ComponentNode, SiteShopContext } from './types';
import { buildFullSiteDocument } from './fullSite';
import { RAY_CONTENT_HEIGHT_JS } from './fullSiteRuntime';

// ---------------------------------------------------------------------------
// CustomCodeFrame — hardened sandbox for user-authored HTML/CSS/JS
//
// Security model:
//   • The iframe uses srcDoc (inherits parent origin) with sandbox="allow-scripts"
//     and NO allow-same-origin. Scripts run but cannot access the parent DOM,
//     cookies, or localStorage because the sandboxed iframe is treated as a
//     unique opaque origin.
//   • postMessage uses a strict source/type/shape allowlist. The sandbox has an
//     opaque origin, so the child must use targetOrigin="*"; the parent accepts
//     messages only from this exact iframe window.
//   • Custom JS is denied access to parent/top/opener, localStorage, cookies,
//     and fetch/XHR via a deny-list injected into the iframe's script context.
// ---------------------------------------------------------------------------

const ALLOWED_MESSAGE_TYPES = new Set(['custom-code-height']);

function isAllowedMessage(data: unknown): data is { type: string; id: string; height: number } {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  const d = data as Record<string, unknown>;
  if (!ALLOWED_MESSAGE_TYPES.has(d.type as string)) return false;
  if (typeof d.id !== 'string') return false;
  if (typeof d.height !== 'number' || !Number.isFinite(d.height)) return false;
  return true;
}

// JS deny-list patterns injected into the sandboxed iframe. These are
// defense-in-depth; the iframe sandbox is the primary boundary.
const JS_DENY_PATTERNS = [
  '\\bparent\\s*\\.',
  '\\btop\\s*\\.',
  '\\bopener\\s*\\.',
  '\\bfetch\\s*\\(',
  'XMLHttpRequest',
  'ActiveXObject',
  '\\blocalStorage',
  '\\bsessionStorage',
  '\\bdocument\\.cookie',
  '\\beval\\s*\\(',
  '\\bFunction\\s*\\(',
];

export function buildSandboxHtml(node: ComponentNode): string {
  const customHtml =
    node.props.html ||
    node.props.customHtml ||
    node.customCode?.tsxSnippet ||
    node.customCode?.tsx ||
    '';

  const customCss = node.customCode?.css || node.customCode?.cssSnippet || '';
  const customJs = node.customCode?.js || node.customCode?.jsSnippet || '';

  // Embed the id as a JSON string literal and prevent HTML script termination.
  const safeId = JSON.stringify(node.id).replace(/</g, '\\u003c');
  // A literal closing script tag would terminate the generated inline script,
  // even when it appears inside a custom JS string or comment.
  const safeCustomJs = customJs.replace(/<\/script/gi, '<\\/script');
  const safeRawJs = JSON.stringify(customJs).replace(/<\/script/gi, '<\\/script');

  return `<!DOCTYPE html>
<html dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https:; font-src data: https:; object-src 'none'; frame-ancestors 'none';" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; overflow-x: hidden; }
  ${customCss.replace(/<\/style>/gi, '\\u003c/style\\u003e')}
</style>
</head>
<body>
${customHtml.replace(/<\/script>/gi, '\\u003c/script\\u003e')}
<script>
  (function () {
    ${RAY_CONTENT_HEIGHT_JS}
    var denyPatterns = ${JSON.stringify(JS_DENY_PATTERNS)}.map(function (pattern) {
      return new RegExp(pattern, 'i');
    });
    var rawJs = ${safeRawJs};
    for (var i = 0; i < denyPatterns.length; i++) {
      if (denyPatterns[i].test(rawJs)) {
        console.warn('Blocked dangerous JS pattern:', denyPatterns[i]);
        return;
      }
    }
    function reportHeight() {
      try {
        var height = rayContentHeight();
        parent.postMessage({ type: 'custom-code-height', id: ${safeId}, height: height }, '*');
      } catch (e) {}
    }
    window.addEventListener('load', reportHeight);
    window.addEventListener('resize', reportHeight);
    setTimeout(reportHeight, 50);
    setTimeout(reportHeight, 500);
    try {
      (function () { ${safeCustomJs} })();
    } catch (err) {
      console.warn('Custom Script Runtime:', err);
    }
  })();
</script>
</body>
</html>`;
}

export const CustomCodeFrame: React.FC<{
  node: ComponentNode;
  /** Published-site shop profile — powers the runtime inside full-site nodes. */
  shop?: SiteShopContext | null;
}> = ({ node, shop }) => {
  const [iframeHeight, setIframeHeight] = useState<number>(180);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    // The tree also renders inside the canvas portal iframe, not only the top
    // window. A nested frame posts to its DIRECT parent, so listen on the
    // window that owns this iframe's document — with the top window as the
    // fallback for the published page (no portal there).
    const win = iframe.ownerDocument?.defaultView ?? window;

    const handler = (e: MessageEvent) => {
      // Only trust messages from our own iframe.
      if (e.source !== iframe.contentWindow) return;
      if (!isAllowedMessage(e.data)) return;
      if (e.data.id !== node.id) return;

      setIframeHeight(() => Math.max(40, Math.min(e.data.height + 8, 8000)));
    };

    win.addEventListener('message', handler);
    return () => win.removeEventListener('message', handler);
  }, [node.id]);

  const fullSiteHtml =
    node.customCode?.tsxSnippet ||
    node.customCode?.tsx ||
    node.props.html ||
    node.props.customHtml ||
    '';

  // Full-site node (merge flow): the merchant's whole site code renders as a
  // real standalone document — same-origin, scripts run, runtime wires shop
  // products/orders exactly like the published /{slug}/app route. NO sandbox:
  // this is the merchant's own authenticated builder content (same trust the
  // full-site page route already grants), and the runtime needs the origin to
  // reach the relative /api/v1 proxy.
  if (node.customCode?.fullSite && fullSiteHtml.trim()) {
    return (
      <div className="custom-code-node-wrapper relative w-full overflow-hidden">
        <iframe
          ref={iframeRef}
          title={`full-site-${node.id}`}
          className="w-full border-0 bg-white"
          style={{ height: Math.max(iframeHeight, 600) }}
          srcDoc={buildFullSiteDocument(
            fullSiteHtml,
            node.props?.title || node.name || 'الموقع',
            undefined,
            shop
              ? {
                  shop: {
                    id: shop.id,
                    slug: shop.slug,
                    name: shop.name,
                    phone: shop.phone,
                    logoUrl: shop.logoUrl,
                  },
                }
              : undefined,
            { reportHeightId: node.id }
          )}
        />
      </div>
    );
  }

  if (
    !node.props.html &&
    !node.props.customHtml &&
    !node.customCode?.tsxSnippet &&
    !node.customCode?.tsx
  )
    return null;

  return (
    <div className="custom-code-node-wrapper relative w-full overflow-hidden">
      <iframe
        ref={iframeRef}
        title={`custom-code-${node.id}`}
        sandbox="allow-scripts"
        className="w-full border-0 bg-transparent"
        style={{ height: iframeHeight }}
        srcDoc={buildSandboxHtml(node)}
      />
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { ComponentNode } from '../../types/builder';
import { useBuilder } from '../../context/BuilderContext';
import { buildFullSiteDocument } from '@ray-eg/shared/builder';

interface CustomCodeRendererProps {
  node: ComponentNode;
  isInteractivePreview?: boolean;
}

export const CustomCodeRenderer: React.FC<CustomCodeRendererProps> = ({
  node,
  isInteractivePreview = false,
}) => {
  const [iframeHeight, setIframeHeight] = useState<number>(180);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { previewWebsite: websiteCtx } = useBuilder();

  const customHtml =
    node.props.html ||
    node.props.customHtml ||
    node.customCode?.tsxSnippet ||
    node.customCode?.tsx ||
    `<div class="p-6 bg-slate-900 text-white rounded-2xl border border-indigo-500/30 text-center">
      <h3 class="font-bold text-lg text-indigo-300">مكون كود مخصص (Custom Code)</h3>
      <p class="text-xs text-slate-400 mt-1">اضغط على زر الكود في شريط الأدوات لتعديل هذا المكون مباشرة.</p>
    </div>`;

  const customCss = node.customCode?.css || node.customCode?.cssSnippet || '';
  const customJs = node.customCode?.js || node.customCode?.jsSnippet || '';
  const safeHtml = customHtml
    .replace(/<\/?script\b[^>]*>/gi, '')
    .replace(/<\/?(?:iframe|object|embed|form)\b[^>]*>/gi, '')
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

  // Listen for height reports from the sandboxed iframe so the canvas
  // sizes the component correctly. Only trust messages from our own iframe,
  // and strictly validate shape before touching state.
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type !== 'custom-code-height' || d.id !== node.id) return;
      if (typeof d.height !== 'number' || !Number.isFinite(d.height)) return;
      setIframeHeight(Math.max(40, Math.min(d.height + 8, 4000)));
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [node.id]);

  // Defense-in-depth escaping for values interpolated into srcDoc:
  // - CSS must not be able to close its <style> element early.
  // - JSON embedded in <script> must not be able to close the script tag
  //   (JSON.stringify does not escape "<" by default).
  const safeCss = customCss.replace(/<\/style/gi, '<\\/style');
  const safeJs = customJs.replace(/<\/script/gi, '<\\/script');
  const propsJson = JSON.stringify({ id: node.id, props: node.props || {} }).replace(
    /</g,
    '\\u003c'
  );
  const nodeIdJson = JSON.stringify(node.id);

  // ── Full-site node (merge flow) ────────────────────────────────────────────
  // The merchant's whole site code lives INSIDE the tree next to ready-made
  // sections. It renders as a real standalone document (same-origin, scripts
  // run, runtime wires dashboard products) — the same trust model as the
  // page-level full-site preview. In the editor the visual bridge is stamped
  // with the node id so no-code edits route to this node's code files.
  if (node.customCode?.fullSite && customHtml.trim()) {
    const fullSiteDoc = buildFullSiteDocument(
      customHtml,
      node.props?.title || node.name || 'الموقع',
      undefined,
      websiteCtx?.tenantId
        ? { shop: { id: websiteCtx.tenantId, name: websiteCtx.name || '' } }
        : undefined,
      isInteractivePreview
        ? { reportHeightId: node.id }
        : { editor: true, editorNodeId: node.id, reportHeightId: node.id }
    );
    return (
      <div className="custom-code-node-wrapper relative w-full overflow-hidden">
        <iframe
          ref={iframeRef}
          title={`full-site-${node.id}`}
          className="w-full border-0 bg-white"
          style={{ height: iframeHeight }}
          srcDoc={fullSiteDoc}
        />
      </div>
    );
  }

  return (
    <div className="custom-code-node-wrapper relative w-full overflow-hidden">
      {/* Custom HTML+CSS+JS are rendered inside a sandboxed iframe so the
          code cannot access the parent page, cookies, or localStorage.
          sandbox="allow-scripts" (without allow-same-origin) keeps it
          isolated: scripts run but cannot touch our origin. */}
      <iframe
        ref={iframeRef}
        title={`custom-code-${node.id}`}
        sandbox="allow-scripts"
        className="w-full border-0 bg-transparent"
        // In editor mode the iframe is a visual preview only. Let clicks pass
        // to ComponentRenderer's wrapper so the node can be selected, edited,
        // or deleted. Published/interactive preview keeps normal interaction.
        style={{ height: iframeHeight, pointerEvents: isInteractivePreview ? 'auto' : 'none' }}
        srcDoc={`<!DOCTYPE html>
<html dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https:; font-src https: data:; media-src https: data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; overflow-x: hidden; }
  ${safeCss}
</style>
</head>
<body>
${safeHtml}
<script>
  (function () {
    function reportHeight() {
      try {
        parent.postMessage({ type: 'custom-code-height', id: ${nodeIdJson}, height: document.documentElement.scrollHeight }, '*');
      } catch (e) {}
    }
    window.addEventListener('load', reportHeight);
    window.addEventListener('resize', reportHeight);
    setTimeout(reportHeight, 50);
    setTimeout(reportHeight, 500);
    ${
      isInteractivePreview
        ? `
    try {
      (function (container, node) {
        ${safeJs}
      })(document.body, ${propsJson});
    } catch (err) {
      console.warn('Custom Script Runtime:', err);
    }`
        : ''
    }
  })();
</script>
</body>
</html>`}
      />
    </div>
  );
};

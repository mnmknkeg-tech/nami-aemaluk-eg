import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ComponentNode } from '../../types/builder';
import { useBuilder } from '../../context/BuilderContext';
import {
  buildFullSiteDocument,
  buildFullSiteStylesheet,
  buildHeightReporterJs,
  RAY_CONTENT_HEIGHT_JS,
  RAY_BRIDGE_SOURCE,
  RAY_EDITOR_SOURCE,
  resolveNodeCode,
  type FullSitePageRef,
} from '@ray-eg/shared/builder';

interface CustomCodeRendererProps {
  node: ComponentNode;
  isInteractivePreview?: boolean;
}

export const CustomCodeRenderer: React.FC<CustomCodeRendererProps> = ({
  node,
  isInteractivePreview = false,
}) => {
  const [iframeHeight, setIframeHeight] = useState<number>(180);
  // Runtime errors reported by the embedded document. The full-site runtime
  // posts 'ray-site-error' to its parent ONLY in editor preview mode
  // (__RAY_EDITOR_MODE__), so the merchant sees the broken line in the
  // canvas immediately instead of discovering it after publishing.
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { previewWebsite: websiteCtx, codeSelection, codeSelectionNodeId } = useBuilder();

  // ONE precedence (resolveNodeCode) — identical to the published frame and
  // the virtual file system, so what you edit is what everyone renders.
  const customHtml =
    resolveNodeCode(node, 'html') ||
    `<div class="p-6 bg-slate-900 text-white rounded-2xl border border-indigo-500/30 text-center">
      <h3 class="font-bold text-lg text-indigo-300">مكون كود مخصص (Custom Code)</h3>
      <p class="text-xs text-slate-400 mt-1">اضغط على زر الكود في شريط الأدوات لتعديل هذا المكون مباشرة.</p>
    </div>`;

  const customCss = resolveNodeCode(node, 'css');
  const customJs = resolveNodeCode(node, 'js');
  const safeHtml = customHtml
    .replace(/<\/?script\b[^>]*>/gi, '')
    .replace(/<\/?(?:iframe|object|embed|form)\b[^>]*>/gi, '')
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

  const isFullSiteNode = Boolean(node.customCode?.fullSite && customHtml.trim());

  // Listen for height reports from the embedded document so the canvas sizes
  // the node correctly. The frame may live inside the canvas portal iframe —
  // a nested document posts to its DIRECT parent, so listen on the window
  // that owns this iframe's document (portal window), with the top window as
  // fallback when no portal is involved. Only trust messages from our own
  // iframe, and strictly validate shape before touching state.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const win = iframe.ownerDocument?.defaultView ?? window;

    const handler = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type !== 'custom-code-height' || d.id !== node.id) return;
      if (typeof d.height !== 'number' || !Number.isFinite(d.height)) return;
      setIframeHeight(Math.max(40, Math.min(d.height + 8, 8000)));
    };

    win.addEventListener('message', handler);
    return () => win.removeEventListener('message', handler);
  }, [node.id]);

  // Runtime error reports from the embedded document (editor preview only).
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const win = iframe.ownerDocument?.defaultView ?? window;

    const handler = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type !== 'ray-site-error' || d.id !== node.id) return;
      if (typeof d.message !== 'string' || !d.message) return;
      setRuntimeError(d.message.slice(0, 300));
    };

    win.addEventListener('message', handler);
    return () => win.removeEventListener('message', handler);
  }, [node.id]);

  // New code → the document reloads → the previous error is stale.
  useEffect(() => {
    setRuntimeError(null);
  }, [customHtml, customJs]);

  // Selection restore: when the embedded document (re)loads — bridge "ready"
  // or iframe load event — re-apply the active no-code selection so the
  // merchant keeps context across draft-commit reloads.
  const restoreSelection = useCallback(() => {
    if (!codeSelection || codeSelectionNodeId !== node.id) return;
    try {
      iframeRef.current?.contentWindow?.postMessage(
        // tagChain included: the bridge validates the walk before highlighting,
        // so a structurally-drifted restore silently fails instead of marking
        // the wrong element.
        {
          source: RAY_EDITOR_SOURCE,
          type: 'select',
          path: codeSelection.path,
          tagChain: codeSelection.tagChain,
        },
        '*'
      );
    } catch {
      // cross-context postMessage failures are non-fatal
    }
  }, [codeSelection, codeSelectionNodeId, node.id]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const win = iframe.ownerDocument?.defaultView ?? window;

    const handler = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow) return;
      const d = e.data as { source?: string; type?: string; nodeId?: string | null } | null;
      if (!d || typeof d !== 'object') return;
      if (d.source !== RAY_BRIDGE_SOURCE || d.type !== 'ready') return;
      if ((d.nodeId ?? null) !== node.id) return;
      restoreSelection();
    };

    win.addEventListener('message', handler);
    return () => win.removeEventListener('message', handler);
  }, [node.id, restoreSelection]);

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

  // ── Full-site node (auto-unified code page) ────────────────────────────────
  // The merchant's whole site code lives INSIDE the tree next to ready-made
  // sections. It renders as a real standalone document (same-origin, scripts
  // run, runtime wires dashboard products) — the same trust model as the
  // published page. In the editor the visual bridge is stamped with the node
  // id so no-code edits route to this node's code files. Height: never below
  // a usable viewport until the first height report arrives.
  //
  // WIDGET parity (editor): plain custom-code nodes used to render as an inert
  // stripped-script sandbox with pointer-events:none — clicking an element
  // inside the code could never select it, and no style edit could reach the
  // content (the "أحدد ومش بيتغير" report). In EDIT mode they now render
  // through the same live bridge document: click = select, double-click =
  // inline edit, inspector style ops write into the code itself. The inert
  // sandbox remains for the interactive published-style preview.
  // The canvas full-site document carries the same stylesheet + pages data as
  // the published /app route — what you edit is what everyone renders.
  const siteCss = websiteCtx ? buildFullSiteStylesheet(websiteCtx) : '';
  const pageRefs: FullSitePageRef[] | undefined = websiteCtx?.pages?.length
    ? websiteCtx.pages.map((p) => ({
        name: p.name || p.slug || p.id,
        slug: p.slug || p.id,
        url: p.metadata?.isHomePage ? '/' : `/${p.slug || p.id}`,
        isHome: Boolean(p.metadata?.isHomePage),
      }))
    : undefined;
  const liveDocOptions = isInteractivePreview
    ? { reportHeightId: node.id, transparentBody: !isFullSiteNode, siteCss, pages: pageRefs }
    : {
        editor: true,
        editorNodeId: node.id,
        reportHeightId: node.id,
        transparentBody: !isFullSiteNode,
        siteCss,
        pages: pageRefs,
      };

  if (isFullSiteNode || !isInteractivePreview) {
    const liveDoc = buildFullSiteDocument(
      customHtml,
      node.props?.title || node.name || 'الموقع',
      undefined,
      websiteCtx?.tenantId
        ? { shop: { id: websiteCtx.tenantId, name: websiteCtx.name || '' } }
        : undefined,
      liveDocOptions
    );
    return (
      <div className="custom-code-node-wrapper relative w-full overflow-hidden">
        {runtimeError && (
          <div
            role="alert"
            className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 border-b border-red-800 bg-red-950/90 px-3 py-1.5 text-[11px] font-bold text-red-200"
          >
            <span className="shrink-0">⚠️ خطأ في كود الموقع أثناء التشغيل:</span>
            <code className="truncate font-mono text-red-300">{runtimeError}</code>
          </div>
        )}
        <iframe
          ref={iframeRef}
          title={`code-${node.id}`}
          // Widget docs: opaque-origin sandbox — merchant JS runs but cannot
          // touch the dashboard origin (storage/cookies/navigation). Full-site
          // docs keep same-origin: their runtime fetches the relative /api
          // proxy exactly like the published route.
          sandbox={isFullSiteNode ? undefined : 'allow-scripts'}
          className={`w-full border-0 ${isFullSiteNode ? 'bg-white' : 'bg-transparent'}`}
          style={{ height: isFullSiteNode ? Math.max(iframeHeight, 600) : iframeHeight }}
          srcDoc={liveDoc}
          onLoad={restoreSelection}
        />
      </div>
    );
  }

  return (
    <div className="custom-code-node-wrapper relative w-full overflow-hidden">
      {runtimeError && (
        <div
          role="alert"
          className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 border-b border-red-800 bg-red-950/90 px-3 py-1.5 text-[11px] font-bold text-red-200"
        >
          <span className="shrink-0">⚠️ خطأ في كود المكوّن أثناء التشغيل:</span>
          <code className="truncate font-mono text-red-300">{runtimeError}</code>
        </div>
      )}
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
<script>${RAY_CONTENT_HEIGHT_JS}${buildHeightReporterJs(node.id)}</script>
<script>
  (function () {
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

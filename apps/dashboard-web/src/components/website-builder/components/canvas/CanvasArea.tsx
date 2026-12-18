import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBuilder } from '../../context/BuilderContext';
import { ComponentRenderer } from './ComponentRenderer';
import { SelectionOverlay } from './SelectionOverlay';
import { ContextToolbar } from './ContextToolbar';
import {
  PREVIEW_VIEWPORT_WIDTHS,
  RAY_BRIDGE_SOURCE,
  SiteSkeleton,
  buildWebsiteStylesheet,
  computeWebsiteBackgroundStyles,
  isNodeHidden,
} from '@ray-eg/shared/builder';
import { FloatingCartButton } from '../cart/FloatingCartButton';
import { CartDrawer } from '../cart/CartDrawer';

export const CanvasArea: React.FC = () => {
  // ONE canvas path: the component tree. Full-site code pages are tree nodes
  // (auto-unified in BuilderContext), so merchant code and ready-made
  // sections always render — and edit — together.
  const {
    previewWebsite: website,
    activePage,
    viewport,
    zoom,
    selectNode,
    isRtl,
    isThemeLoading,
    selectCodeElement,
    applyCodeSiteEdit,
    pushCodeEditNotice,
    codeEditNotice,
  } = useBuilder();
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const previewFrameRef = useRef<HTMLIFrameElement>(null);
  const [previewFrameRoot, setPreviewFrameRoot] = useState<HTMLElement | null>(null);

  // ── Editor bridge ⇄ builder messages ──────────────────────────────────────
  // Embedded full-site NODE documents live inside the portal iframe, so their
  // bridge posts land on the PORTAL window (the frame's direct parent) —
  // listen on both windows; the payload checks make duplicates harmless.
  const handleBridgeMessage = useCallback(
    (event: MessageEvent) => {
      const data = event.data as {
        source: string;
        type: string;
        payload?: any;
        op?: any;
        // Full-site NODE bridge messages carry the node id so edits route to
        // that node's component code file.
        nodeId?: string | null;
      } | null;
      if (!data || typeof data !== 'object') return;
      if (data.source !== RAY_BRIDGE_SOURCE) return;
      const nodeTarget = { nodeId: data.nodeId ?? null };
      if (data.type === 'select' && data.payload) {
        selectCodeElement(data.payload as never, nodeTarget);
      } else if (data.type === 'editing' && data.payload) {
        selectCodeElement(data.payload as never, nodeTarget);
      } else if (data.type === 'deselect') {
        selectCodeElement(null);
      } else if (data.type === 'generated') {
        selectCodeElement(null);
        pushCodeEditNotice(
          'error',
          data.payload?.message || 'العنصر بيتولّد من منتجات اللوحة — عدّله من اللوحة'
        );
      } else if (data.type === 'edit') {
        // Bridge wraps the op in payload: { op: CodeEditOp }
        const op = (data.op || data.payload?.op) as never;
        if (op) applyCodeSiteEdit(op, nodeTarget);
      }
    },
    [selectCodeElement, applyCodeSiteEdit, pushCodeEditNotice]
  );

  useEffect(() => {
    window.addEventListener('message', handleBridgeMessage);
    return () => window.removeEventListener('message', handleBridgeMessage);
  }, [handleBridgeMessage]);

  // The portal window only exists after the preview frame initializes —
  // previewFrameRoot flips once that happened (and after any frame reload).
  useEffect(() => {
    const portalWindow = previewFrameRef.current?.contentWindow;
    if (!portalWindow) return;
    portalWindow.addEventListener('message', handleBridgeMessage);
    return () => portalWindow.removeEventListener('message', handleBridgeMessage);
  }, [handleBridgeMessage, previewFrameRoot]);

  // Toast auto-dismiss (the notice itself lives in the context).
  const [noticeVisible, setNoticeVisible] = useState(false);
  useEffect(() => {
    if (!codeEditNotice) return;
    setNoticeVisible(true);
    const timer = window.setTimeout(() => setNoticeVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [codeEditNotice]);

  const initializePreviewFrame = useCallback(() => {
    const frameDocument = previewFrameRef.current?.contentDocument;
    if (!frameDocument) return;

    frameDocument.documentElement.className = document.documentElement.className;
    frameDocument.documentElement.style.cssText = document.documentElement.style.cssText;
    frameDocument.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    frameDocument.documentElement.lang = 'ar';
    frameDocument.body.className = document.body.className;
    frameDocument.body.style.margin = '0';
    frameDocument.body.style.minHeight = '100vh';
    frameDocument.body.style.overflowX = 'hidden';

    // Reuse the application's compiled Tailwind and theme styles in the
    // same-origin frame so CSS media queries use the frame's actual width.
    document
      .querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style')
      .forEach((source) => {
        if (source.hasAttribute('data-preview-frame-style')) return;
        const copy = source.cloneNode(true) as HTMLLinkElement | HTMLStyleElement;
        copy.setAttribute('data-preview-frame-style', 'true');
        frameDocument.head.appendChild(copy);
      });

    const root = frameDocument.getElementById('preview-frame-root');
    if (root) setPreviewFrameRoot(root);
  }, [isRtl]);

  const handleCanvasClick = (e: React.MouseEvent) => {
    // If clicked directly on canvas background, deselect EVERYTHING: the tree
    // node AND an active code-element selection (it used to survive — the
    // merchant had to click back inside the code frame to get rid of it).
    if (
      e.target === e.currentTarget ||
      (e.target as HTMLElement).id === 'canvas_viewport_wrapper'
    ) {
      selectNode(null);
      selectCodeElement(null);
    }
  };

  return (
    <main
      ref={canvasContainerRef}
      id="canvas_main_container"
      className={`flex-1 h-[calc(100vh-3.5rem)] bg-slate-100/80 overflow-y-auto overflow-x-hidden sm:overflow-x-auto relative flex flex-col items-center min-h-0 transition-all`}
      onClick={handleCanvasClick}
      style={{
        backgroundImage: 'radial-gradient(#cbd5e1 1.2px, transparent 1.2px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* Context Toolbar for Selected Element (Only visible when editing a node) */}
      <ContextToolbar />

      {/* Viewport Frame Container */}
      <div
        id="canvas_viewport_wrapper"
        className="w-full flex justify-center py-2 sm:py-6 px-0 sm:px-6 pb-36 transition-all max-w-full"
      >
        <div
          className="transition-all duration-300 origin-top flex flex-col shrink-0 shadow-xl rounded-none sm:rounded-2xl overflow-hidden border-x-0 sm:border border-slate-300/80 bg-white w-full sm:w-auto relative"
          style={{
            width: `${PREVIEW_VIEWPORT_WIDTHS[viewport]}px`,
            maxWidth: `${PREVIEW_VIEWPORT_WIDTHS[viewport]}px`,
            transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
            direction: isRtl ? 'rtl' : 'ltr',
          }}
        >
          {/* Mobile / Tablet Simulated Device Header Frame (Visible only on desktop simulation) */}
          {viewport !== 'desktop' && (
            <div className="hidden sm:flex h-7 bg-slate-900 text-white items-center justify-between px-4 text-[10px] font-mono select-none shrink-0">
              <span>9:41</span>
              <div className="w-16 h-3 bg-slate-800 rounded-full" />
              <div className="flex items-center gap-1.5">
                <span>5G</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Real browsing context: CSS media queries now evaluate against the
              selected device width, while the React portal retains BuilderContext.
              Full-site code nodes render their own same-origin document frames
              inside this tree (CustomCodeRenderer). */}
          <iframe
            ref={previewFrameRef}
            title="معاينة الموقع حسب حجم الجهاز"
            aria-label="معاينة حقيقية لعرض الموقع المتجاوب"
            onLoad={initializePreviewFrame}
            srcDoc="<!doctype html><html lang='ar'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'></head><body><div id='preview-frame-root'></div></body></html>"
            className="block w-full border-0 bg-white"
            style={{
              width: '100%',
              height: viewport === 'mobile' ? '844px' : viewport === 'tablet' ? '1024px' : '900px',
            }}
          />
          {previewFrameRoot &&
            createPortal(
              <div
                className="ray-site-root w-full min-h-[900px] flex flex-col overflow-x-hidden max-w-full relative"
                style={{
                  backgroundColor: website.theme?.colors?.background || '#ffffff',
                  color: website.theme?.colors?.textPrimary || '#0f172a',
                  fontFamily: website.theme?.typography?.fontBody || 'Cairo, sans-serif',
                  direction: isRtl ? 'rtl' : 'ltr',
                  ...computeWebsiteBackgroundStyles(website.settings?.background),
                }}
              >
                {/* Parity with the published site: theme variables + merchant
                    site-wide CSS + per-component scoped CSS apply live in the
                    canvas while editing in the code environment. */}
                <style
                  aria-label="merchant-custom-css-preview"
                  dangerouslySetInnerHTML={{ __html: buildWebsiteStylesheet(website) }}
                />
                {isThemeLoading ? (
                  <SiteSkeleton
                    website={website}
                    pageId={activePage?.id}
                    viewport={viewport}
                    backgroundColor={website.theme?.colors?.background || '#ffffff'}
                  />
                ) : (
                  <>
                    {(() => {
                      // Honest empty state: when every top-level section is
                      // hidden (e.g. the merchant hid the code document), say
                      // so instead of rendering a silent white page.
                      const root = website.components?.[activePage.rootNodeId];
                      const kids = (root?.childrenIds || [])
                        .map((id) => website.components?.[id])
                        .filter((c): c is NonNullable<typeof c> => Boolean(c));
                      const visible = kids.filter(
                        (c) =>
                          !(
                            isNodeHidden(c) ||
                            c.props?.hidden ||
                            (viewport === 'mobile' && c.props?.mobileHidden === true)
                          )
                      );
                      if (kids.length === 0 || visible.length > 0) return null;
                      return (
                        <div className="mx-4 mt-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-bold px-4 py-3 text-center">
                          كل الأقسام مخفية حاليًا — اظهرها من شجرة الطبقات (أيقونة العين)
                        </div>
                      );
                    })()}
                    <ComponentRenderer nodeId={activePage.rootNodeId} />
                  </>
                )}
                <FloatingCartButton contained />
                <CartDrawer contained />
              </div>,
              previewFrameRoot
            )}
        </div>
      </div>

      {/* Breadcrumb / Path Overlay at bottom */}
      <SelectionOverlay />

      {/* Visual-edit feedback toast (code-site no-code editing) */}
      {codeEditNotice && noticeVisible && (
        <div
          key={codeEditNotice.seq}
          role="status"
          className={`fixed bottom-16 left-1/2 -translate-x-1/2 z-40 max-w-[90vw] rounded-full px-4 py-2 text-xs font-semibold shadow-lg border ${
            codeEditNotice.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
          style={{ direction: 'rtl' }}
        >
          {codeEditNotice.text}
        </div>
      )}
    </main>
  );
};

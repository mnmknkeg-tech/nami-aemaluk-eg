import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBuilder } from '../../context/BuilderContext';
import { ComponentRenderer } from './ComponentRenderer';
import { SelectionOverlay } from './SelectionOverlay';
import { ContextToolbar } from './ContextToolbar';
import {
  PREVIEW_VIEWPORT_WIDTHS,
  SiteSkeleton,
  buildFullSiteDocument,
  buildWebsiteStylesheet,
  computeWebsiteBackgroundStyles,
  isFullSiteCode,
  readPageInjectionCode,
} from '@ray-eg/shared/builder';
import { FloatingCartButton } from '../cart/FloatingCartButton';
import { CartDrawer } from '../cart/CartDrawer';

export const CanvasArea: React.FC = () => {
  // The canvas renders the PREVIEW composite (saved website + unsaved code
  // environment drafts) so merchant code shows live, before any save.
  const {
    previewWebsite: website,
    activePage,
    viewport,
    zoom,
    selectNode,
    isRtl,
    isThemeLoading,
    codeSelection,
    selectCodeElement,
    applyCodeSiteEdit,
    mergeCodePageIntoTree,
    pushCodeEditNotice,
    codeEditNotice,
  } = useBuilder();
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const previewFrameRef = useRef<HTMLIFrameElement>(null);
  const [previewFrameRoot, setPreviewFrameRoot] = useState<HTMLElement | null>(null);
  const fullSiteFrameRef = useRef<HTMLIFrameElement>(null);
  // Per-page opt-out: when a page's body code is a FULL site (own scripts),
  // the component tree is empty — the canvas previews the real standalone
  // document instead. The merchant can still flip back to the tree view.
  const [treeOverridePageId, setTreeOverridePageId] = useState<string | null>(null);

  const pageBodyCode = activePage ? readPageInjectionCode(website, activePage.id, 'body') : '';
  const hasFullSiteCode = isFullSiteCode(pageBodyCode);
  const showTreeView = treeOverridePageId === activePage?.id;
  const fullSiteDoc = useMemo(
    () =>
      hasFullSiteCode && !showTreeView
        ? buildFullSiteDocument(
            pageBodyCode,
            website.name || activePage?.name || 'الموقع',
            undefined,
            // Preview carries the shop id so the injected runtime pulls the
            // merchant's live dashboard products through the relative /api/v1
            // proxy — the same runtime the published site uses.
            { shop: { id: website.tenantId, name: website.name || '' } },
            // The editor bridge powers the no-code layer: click to select,
            // double-click to edit text. Published documents never get it.
            { editor: true }
          )
        : '',
    [hasFullSiteCode, showTreeView, pageBodyCode, website.name, website.tenantId, activePage?.name]
  );

  // ── Editor bridge ⇄ builder messages ──────────────────────────────────────
  const codeSelectionRef = useRef(codeSelection);
  useEffect(() => {
    codeSelectionRef.current = codeSelection;
  }, [codeSelection]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        source: string;
        type: string;
        payload?: any;
        op?: any;
        // Full-site NODE embedding (merge flow): bridge messages carry the
        // node id so edits route to that node's component code file.
        nodeId?: string | null;
      } | null;
      if (!data || typeof data !== 'object') return;
      if (data.source === 'ray-code-bridge') {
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
        } else if (data.type === 'ready' && codeSelectionRef.current) {
          // The preview just (re)loaded — restore the active selection.
          try {
            fullSiteFrameRef.current?.contentWindow?.postMessage(
              { source: 'ray-code-editor', type: 'select', path: codeSelectionRef.current.path },
              '*'
            );
          } catch {
            // non-fatal
          }
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [selectCodeElement, applyCodeSiteEdit, pushCodeEditNotice]);

  // After (re)loading the preview document, restore the active selection so
  // the merchant keeps context across the draft-commit reload.
  useEffect(() => {
    if (!hasFullSiteCode || showTreeView || !codeSelection) return;
    try {
      fullSiteFrameRef.current?.contentWindow?.postMessage(
        { source: 'ray-code-editor', type: 'select', path: codeSelection.path },
        '*'
      );
    } catch {
      // cross-context postMessage failures are non-fatal
    }
  }, [fullSiteDoc, hasFullSiteCode, showTreeView, codeSelection]);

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
    // If clicked directly on canvas background, deselect
    if (
      e.target === e.currentTarget ||
      (e.target as HTMLElement).id === 'canvas_viewport_wrapper'
    ) {
      selectNode(null);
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

          {/* Full-site code pages: banner + live standalone preview instead of
              the (empty) component tree. The no-code editor works right on
              this preview: click = select (inspector on the right), double-
              click = edit text in place. Code edits still happen in the code
              environment; the preview reloads as code drafts stream in. */}
          {hasFullSiteCode && (
            <div
              className="w-full bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-3 text-[11px] text-amber-900 shrink-0"
              style={{ direction: 'rtl' }}
            >
              <span className="min-w-0 flex-1">
                {showTreeView
                  ? 'دي شجرة المكونات — لكن الموقع ده مكتوب بالكود بالكامل، فشجرتها فاضية.'
                  : 'موقع مكتوب بالكود ومعروض حيًّا — دوس على أي عنصر تعدّله من المحرر (نص/صورة/لوجو/روابط)، ودوس دبل كليك تعدّل النص مكانه. أضف أقسام جاهزة من لوحة العناصر، والمنيو بيجيب منتجات اللوحة تلقائيًا.'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setTreeOverridePageId(showTreeView ? null : (activePage?.id ?? null))
                }
                className="shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-800 hover:bg-amber-100"
              >
                {showTreeView ? 'رجوع لمعاينة الكود' : 'عرض شجرة المكونات'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      'دمج الكود مع الأقسام؟ كودك هيفضل زي ما هو بالظبط ويتحول لقسم جوه شجرة المكونات — ' +
                        'تضيف أقسام جاهزة حواليه وتعدل الكود في أي وقت من زرار «الكود». تقدر تراجع بالـ Undo.'
                    )
                  ) {
                    mergeCodePageIntoTree();
                  }
                }}
                className="shrink-0 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                title="حوّل كود الموقع لقسم داخل شجرة المكونات عشان الأقسام الجاهزة والكود يشتغلوا مع بعض"
              >
                دمج الكود مع الأقسام
              </button>
            </div>
          )}

          {hasFullSiteCode && !showTreeView ? (
            /* Real standalone document: merchant scripts execute natively, the
               injected runtime wires products + real orders exactly like the
               published /{slug}/app route, and the editor bridge enables the
               no-code selection layer. */
            <iframe
              key={`${activePage?.id || 'page'}:${viewport}`}
              ref={fullSiteFrameRef}
              title="معاينة الموقع المكتوب بالكود"
              aria-label="معاينة حية للموقع الكامل"
              srcDoc={fullSiteDoc}
              className="block w-full border-0 bg-white"
              style={{
                width: '100%',
                height:
                  viewport === 'mobile' ? '844px' : viewport === 'tablet' ? '1024px' : '900px',
              }}
            />
          ) : (
            <>
              {/* Real browsing context: CSS media queries now evaluate against the
                  selected device width, while the React portal retains BuilderContext. */}
              <iframe
                ref={previewFrameRef}
                title="معاينة الموقع حسب حجم الجهاز"
                aria-label="معاينة حقيقية لعرض الموقع المتجاوب"
                onLoad={initializePreviewFrame}
                srcDoc="<!doctype html><html lang='ar'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'></head><body><div id='preview-frame-root'></div></body></html>"
                className="block w-full border-0 bg-white"
                style={{
                  width: '100%',
                  height:
                    viewport === 'mobile' ? '844px' : viewport === 'tablet' ? '1024px' : '900px',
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
                      <ComponentRenderer nodeId={activePage.rootNodeId} />
                    )}
                    <FloatingCartButton contained />
                    <CartDrawer contained />
                  </div>,
                  previewFrameRoot
                )}
            </>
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

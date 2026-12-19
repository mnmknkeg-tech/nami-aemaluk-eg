// ---------------------------------------------------------------------------
// fullSite.ts — full-site merchant code support
//
// Some merchants author their ENTIRE website as code (a self-contained page
// with its own markup, <style> and <script>) in the builder's page-body file
// (pages/<slug>/body.html). Rendering that through the published page keeps
// <style> alive (style tags injected via innerHTML still apply) but the
// <script> blocks stay inert forever — browsers never execute scripts that
// were inserted via innerHTML — so an interactive full-code site comes out
// visually fine but completely dead.
//
// The published page therefore detects such code and redirects to the
// dedicated /{slug}/app route, which serves the code as a REAL standalone
// document: no platform chrome around it, scripts execute natively.
//
// Trust model unchanged: the payload is the merchant's own authenticated
// builder content — the same trust the head-code "rest" path already grants
// ("merchant-trusted, render as-is").
// ---------------------------------------------------------------------------

import type { Website } from './types';
import {
  FULL_SITE_RUNTIME_JS,
  RAY_CONTENT_HEIGHT_JS,
  buildHeightReporterJs,
} from './fullSiteRuntime';
import { RAY_CODE_EDITOR_BRIDGE_JS } from './fullSiteVisual';

const SCRIPT_TAG_RE = /<script[\s>]/i;
const STYLE_TAG_RE = /<style[\s>]/i;
/** Explicit marker the builder writes (and merchants can copy) for full sites. */
const MARKER_RE = /نسخة خاصة بالمنشئ|full-site-code/i;

/** Minimum size for a script+style body to count as a whole site, not a widget. */
const FULL_SITE_MIN_LENGTH = 2000;

/**
 * Is this page-body code a complete website rather than a small snippet?
 * True when the builder's explicit marker comment is present, or when the
 * code carries BOTH executable scripts and its own stylesheet at real
 * document scale (guards against tiny widgets hijacking the whole URL).
 */
export function isFullSiteCode(code: string): boolean {
  const value = String(code || '');
  if (!value.trim()) return false;
  if (MARKER_RE.test(value)) return true;
  return (
    value.length >= FULL_SITE_MIN_LENGTH && SCRIPT_TAG_RE.test(value) && STYLE_TAG_RE.test(value)
  );
}

/** Extract a pasted <title> (used for the standalone document's <head>). */
export function extractCodeTitle(code: string): string | null {
  const match = String(code || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? match[1].trim() : '';
  return title || null;
}

/**
 * Normalize merchant code to body-level content: when a whole HTML document
 * was pasted (<!DOCTYPE html>…<body>…</body>), keep only what is inside
 * <body> — document-level tags would be invalid inside the wrapper we build.
 */
export function unwrapFullSiteBody(code: string): string {
  let value = String(code || '');
  const bodyMatch = value.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) {
    value = bodyMatch[1];
  } else {
    value = value.replace(/<!DOCTYPE[^>]*>/i, '');
    // Document shell WITHOUT explicit <body> tags: the head content rides in
    // the wrapper's own <head> (see merchantHeadInner) — strip the document
    // wrappers so nothing nests inside the wrapper's body.
    value = value.replace(/<head[^>]*>[\s\S]*?<\/head>/i, '');
    value = value.replace(/<\/?\s*(?:html|head|body)\b[^>]*>/gi, '');
  }
  return value.trim();
}

/**
 * The merchant's own <head> content when the pasted code is a full document:
 * styles, font links, meta — everything their site needs to look right. Their
 * <title> is excluded (the wrapper already carries it via extractCodeTitle).
 * Body-level snippets return '' and nothing is injected.
 */
function merchantHeadInner(code: string): string {
  const match = String(code || '').match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  if (!match) return '';
  return match[1].replace(/<title[^>]*>[\s\S]*?<\/title>/gi, '');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** A builder page as merchant code sees it (window.__RAY_PAGES__). */
export interface FullSitePageRef {
  name: string;
  slug: string;
  /** Published URL — '/' for the home page, '/{slug}' for the rest. */
  url: string;
  isHome: boolean;
}

/** Shop profile passed to the standalone document's runtime. */
export interface FullSiteShopData {
  id?: string;
  slug?: string;
  name?: string;
  phone?: string;
  logoUrl?: string;
  category?: string;
}

/** Product from the merchant's dashboard, in the shape the runtime consumes. */
export interface FullSiteProductData {
  id: string;
  name: string;
  price: number;
  category?: string;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
  stock?: number | null;
  trackStock?: boolean;
}

/** Live dashboard data injected as window.__SITE_DATA__ into the document. */
export interface FullSiteData {
  shop?: FullSiteShopData;
  products?: FullSiteProductData[];
}

function siteDataScript(data: FullSiteData): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script id="ray-site-data">window.__SITE_DATA__ = ${json};</script>`;
}

/**
 * Build the standalone HTML document served at /{slug}/app for a merchant's
 * full-site code: minimal head (charset/viewport/title/canonical), merchant
 * code as the entire body, no platform chrome.
 *
 * When `siteData` is provided (live storefront route), the document also
 * carries the dashboard's shop profile + website-surface products and the
 * shared runtime that wires the merchant's menu to real products and the
 * checkout button to real guest orders. Without it (plain preview), the
 * runtime still ships and fetches products client-side via the relative
 * /api/v1 proxy when a shop id is known.
 *
 * `options.editor` additionally injects the visual-editing bridge — the
 * click/double-click selection layer the builder canvas uses for no-code
 * edits. Published documents NEVER get the bridge.
 */
export function buildFullSiteDocument(
  code: string,
  fallbackTitle: string,
  homeUrl?: string,
  siteData?: FullSiteData,
  options?: {
    editor?: boolean;
    /**
     * Embedded full-site NODE editing (merge flow): stamps the node id into
     * the document so bridge messages carry it back and the builder routes
     * visual edits to that node's component code file instead of the page body.
     */
    editorNodeId?: string;
    /**
     * Emit the height-reporter script so an EMBEDDED document (inside the
     * component tree / published page) can auto-size its iframe. The channel
     * is the same one CustomCodeFrame already listens on ('custom-code-height').
     */
    reportHeightId?: string;
    /**
     * Widget-in-page embedding: start the document body TRANSPARENT so the
     * widget blends with the builder page it sits on (merchant CSS still
     * paints it however it wants — this style loads first).
     */
    transparentBody?: boolean;
    /**
     * The site-wide stylesheet (theme variables + the merchant's global
     * customCss) — full-site code stores its styles THERE, not inside the
     * code, so a document without it renders raw (the unstyled-page report).
     * Callers build it with buildFullSiteStylesheet(website).
     */
    siteCss?: string;
    /** Builder pages, exposed to merchant code as window.__RAY_PAGES__. */
    pages?: FullSitePageRef[];
  }
): string {
  const body = unwrapFullSiteBody(code);
  const title = escapeHtml(
    extractCodeTitle(code) || String(fallbackTitle || '').trim() || 'الموقع'
  );
  const canonical = homeUrl ? `\n  <link rel="canonical" href="${escapeHtml(homeUrl)}">` : '';
  const runtime = siteData ? `${siteDataScript(siteData)}\n` : '';
  const editorScript = options?.editor
    ? `<script>window.__RAY_EDITOR_MODE__ = true;</script>\n${nodeIdScript(options.editorNodeId)}<script id="ray-editor-bridge">${RAY_CODE_EDITOR_BRIDGE_JS}</script>\n`
    : '';
  const heightScript = options?.reportHeightId
    ? `<script>${RAY_CONTENT_HEIGHT_JS}${buildHeightReporterJs(options.reportHeightId, { intervalMs: 1500 })}</script>\n`
    : '';
  const injections = `\n${runtime}<script id="ray-site-runtime">${FULL_SITE_RUNTIME_JS}</script>\n${editorScript}${heightScript}`;
  // The merchant's own head (styles/fonts/meta) RIDES IN THE WRAPPER HEAD —
  // dropping it rendered full documents unstyled (the raw-browser look the
  // merchant reported after their first successful visual edit moved the
  // site into an auto-unified node). Their <title> is stripped to avoid a
  // duplicate; ours (extractCodeTitle) already carries the same value.
  const merchantHead = merchantHeadInner(code);
  const merchantHeadBlock = merchantHead.trim() ? `\n  ${merchantHead.trim()}` : '';
  // The site-wide stylesheet RIDES IN THE WRAPPER HEAD (escaped against
  // </style> breakout; the merchant's own @import/@font-face stay intact —
  // never pushed through the rule-scoping parser, which drops them).
  const siteCss = String(options?.siteCss || '').replace(/<\/style/gi, '<\\/style');
  const siteCssBlock = siteCss.trim()
    ? `\n  <style id="ray-site-css">\n${siteCss}\n  </style>`
    : '';
  // Builder pages become plain data the merchant's code can link to.
  const pagesJson = JSON.stringify(options?.pages || []).replace(/</g, '\\u003c');
  const pagesBlock = options?.pages?.length
    ? `\n  <script id="ray-pages-data">window.__RAY_PAGES__ = ${pagesJson};</script>`
    : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${options?.transparentBody ? '<style>html,body{background:transparent;}</style>' : ''}${merchantHeadBlock}${siteCssBlock}${pagesBlock}
  <title>${title}</title>${canonical}
</head>
<body>
${body}
${injections}</body>
</html>`;
}

/** Stamps the embedding node id so bridge messages route back to that node. */
function nodeIdScript(editorNodeId?: string): string {
  if (!editorNodeId) return '';
  const safe = JSON.stringify(editorNodeId).replace(/</g, '\\u003c');
  return `<script>window.__RAY_EDITOR_NODE_ID__ = ${safe};</script>\n`;
}

/** Home page of a website (metadata flag, else first page) — shared resolution. */
export function resolveHomePage(website: Website) {
  return website.pages?.find((p) => p.metadata?.isHomePage) || website.pages?.[0];
}

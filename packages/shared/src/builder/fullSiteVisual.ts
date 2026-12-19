// ---------------------------------------------------------------------------
// fullSiteVisual.ts — NO-CODE visual editing for full-site merchant code
//
// The merchant pastes a whole website as code (pages/<slug>/body.html). The
// canvas previews it as a live standalone document (see CanvasArea), but so
// far editing meant typing code. This module adds the "editor bridge":
//
//   • RAY_CODE_EDITOR_BRIDGE_JS — injected into the PREVIEW document only
//     (buildFullSiteDocument { editor: true }). It highlights elements under
//     the cursor, lets the merchant click to select and double-click to edit
//     text inline, and reports selections/edits to the builder via
//     postMessage. The published /{slug}/app document never gets it.
//
//   • applyCodeEditOp(code, op) — pure patcher: locates the edited element
//     inside the SAVED code (DOMParser, no execution) and returns the patched
//     code string. The builder UI streams the result through the existing
//     code-draft pipeline (preview overlay → history → autosave → publish),
//     so every visual edit is undoable and lands in pages/<slug>/body.html —
//     the code file stays the single source of truth.
//
//   • CODE_SECTION_BLOCKS — ready-made Arabic sections the merchant can add
//     without code. The products block carries data-ray-products-grid /
//     data-ray-products-filters hooks the shared runtime fills with the
//     merchant's real dashboard products.
//
// Locator contract (bridge ⇄ patcher): `path` is the element-index walk from
// <body>; `tagChain` is the matching uppercase tag list ("BODY", "DIV", …).
// Every walk step validates the tag, so runtime-mutated DOM (generated dish
// cards, checkout modal) can never silently patch the wrong node — it fails
// loudly instead. Runtime-generated content carries data-ray-generated and is
// rejected on both sides (it lives in the dashboard, not in the code).
//
// NOTE: the bridge is a plain String.raw script — no backticks, no ${…},
// and never the literal sequence "</script".
// ---------------------------------------------------------------------------

// ── Types ───────────────────────────────────────────────────────────────────

/** Stable identity of an element, independent of sibling indices: the path
    walk can go stale when page scripts mutate the live preview DOM (sliders,
    counters inject nodes) — the fingerprint re-finds the element in code. */
export interface CodeElementFingerprint {
  /** Uppercase tag. */
  tag: string;
  /** The id attribute, '' when the element has none. */
  id: string;
  /** Sorted class list, [] when the element has none. */
  classes: string[];
  /** Whitespace-collapsed textContent snapshot (120 chars max). */
  text: string;
  /** Index of the element among same-tag+same-class elements at capture. */
  matchOrdinal: number;
}

/** Where an element lives in the document: index walk + tag chain. */
export interface CodeElementRef {
  /** Element index at each descent step, starting from <body>. */
  path: number[];
  /** Uppercase tag of every walked node, starting with "BODY". */
  tagChain: string[];
  /** Captured identity enabling drift self-heal (optional for old refs). */
  fingerprint?: CodeElementFingerprint;
}

/** Element snapshot the bridge reports when the merchant selects something. */
/** Message-source constants — one protocol, no scattered string literals. */
export const RAY_BRIDGE_SOURCE = 'ray-code-bridge';
export const RAY_EDITOR_SOURCE = 'ray-code-editor';

export interface CodeSelectionInfo extends CodeElementRef {
  text: string;
  html: string;
  childElements: number;
  src: string;
  href: string;
  bgImage: string;
  snippet: string;
  /** True when the element carries an inline display:none (hidden by the merchant). */
  hidden: boolean;
  /** Raw inline style attribute so the inspector can seed its style controls. */
  stylesText: string;
}

export type CodeEditOp =
  | ({ kind: 'text'; text: string } & CodeElementRef)
  | ({ kind: 'html'; html: string } & CodeElementRef)
  | ({ kind: 'attr'; attr: string; value: string } & CodeElementRef)
  | ({ kind: 'bg'; url: string } & CodeElementRef)
  | ({ kind: 'style'; stylePatch: Record<string, string | null> } & CodeElementRef)
  | ({ kind: 'remove' } & CodeElementRef)
  | {
      kind: 'insert-section';
      position: 'append' | 'after' | 'before';
      /** Null anchor = append at the end of the page body. */
      anchor: CodeElementRef | null;
      html: string;
    };

export interface CodeEditResult {
  code: string;
  error?: string;
  /** The patched element's NEW ref in the resulting code — callers re-anchor
      their selection with it so the next op (e.g. delete after a style edit)
      never hits the stale-path error. Absent for remove/insert-section. */
  nextRef?: CodeElementRef;
}

// ── Parsing / locating (pure; DOMParser never executes anything) ───────────

const BODY_OPEN_RE = /<body[^>]*>/i;
const BODY_CLOSE_RE = /<\/body\s*>/i;
const DOC_SHELL_RE = /<html[\s>]|<head[\s>]/i;

interface ParsedCode {
  body: HTMLElement;
  /** Full document (or at least an <html>/<head> shell): patch the body
      region only and reassemble around it. */
  isDocument: boolean;
  /** Reassembly pieces for document-shaped code. */
  prefix: string;
  suffix: string;
  /** True when the original wraps content in explicit <body>…</body>. */
  explicitBody: boolean;
}

function parseCodeDocument(code: string): ParsedCode {
  const hasExplicitBody = BODY_OPEN_RE.test(code) && BODY_CLOSE_RE.test(code);
  const looksLikeDocument = hasExplicitBody || DOC_SHELL_RE.test(code);
  if (!looksLikeDocument) {
    // Body-level content: the parser wraps it, the body IS the whole code.
    const doc = new DOMParser().parseFromString(code, 'text/html');
    return { body: doc.body, isDocument: false, prefix: '', suffix: '', explicitBody: false };
  }
  if (hasExplicitBody) {
    // String surgery around the body region keeps the head byte-for-byte.
    const openMatch = code.match(BODY_OPEN_RE)!;
    const openEnd = (openMatch.index ?? 0) + openMatch[0].length;
    const closeMatch = code.match(BODY_CLOSE_RE)!;
    const closeStart = closeMatch.index ?? code.length;
    const doc = new DOMParser().parseFromString(code.slice(openEnd, closeStart), 'text/html');
    return {
      body: doc.body,
      isDocument: true,
      prefix: code.slice(0, openEnd),
      suffix: code.slice(closeStart),
      explicitBody: true,
    };
  }
  // <html>/<head> shell without a body tag: parse whole, serialize the root.
  const doc = new DOMParser().parseFromString(code, 'text/html');
  return { body: doc.body, isDocument: true, prefix: '', suffix: '', explicitBody: false };
}

function serializeParsed(parsed: ParsedCode): string {
  if (!parsed.isDocument) return parsed.body.innerHTML;
  if (parsed.explicitBody) return parsed.prefix + parsed.body.innerHTML + parsed.suffix;
  const html = parsed.body.ownerDocument!.documentElement!.outerHTML;
  return `<!DOCTYPE html>\n${html}`;
}

/**
 * Minimal structural tree the locator walks — DOM Elements satisfy it
 * structurally (call sites cast), and plain objects stand in for tests.
 */
export interface CodeTreeNode {
  tagName: string;
  children: ArrayLike<CodeTreeNode>;
}

/**
 * Walk `path` (element indices) validating every step against `tagChain`.
 * Chain[0] is the root itself ("BODY"); path has chain.length - 1 entries.
 * Returns the node, or an Arabic error message when the code drifted from
 * the selection (runtime mutations, stale path) — never a wrong patch.
 */
export function walkCodeTree(
  root: CodeTreeNode,
  path: number[],
  tagChain: string[]
): CodeTreeNode | string {
  if (!Array.isArray(path) || !Array.isArray(tagChain) || tagChain.length < 1) {
    return 'موقع العنصر غير صالح';
  }
  if (path.length !== tagChain.length - 1) {
    return 'موقع العنصر غير صالح';
  }
  let node: CodeTreeNode = root;
  for (let i = 1; i < tagChain.length; i++) {
    const index = path[i - 1];
    const children = node.children;
    if (!Number.isInteger(index) || index < 0 || index >= children.length) {
      return 'العنصر مش موجود في الكود — حدّده من المعاينة تاني';
    }
    node = children[index];
    if (!node || node.tagName !== tagChain[i]) {
      return 'الكود اتغيّر بعد التحديد — حدّد العنصر من المعاينة تاني';
    }
  }
  return node;
}

// ── Drift self-heal (pure; works on real Elements and plain test trees) ────

function classListsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Sorted class list of a tree node; DOM Elements expose classList, plain
    test trees expose className. Both end up normalized the same way. */
function nodeClassList(node: CodeTreeNode): string[] {
  const probe = node as unknown as { classList?: ArrayLike<string>; className?: string };
  if (probe.classList && typeof probe.classList.length === 'number') {
    const out: string[] = [];
    for (let i = 0; i < probe.classList.length; i++) out.push(String(probe.classList[i]));
    return out.sort();
  }
  if (typeof probe.className === 'string' && probe.className.trim()) {
    return probe.className.trim().split(/\s+/).sort();
  }
  return [];
}

function nodeText(node: CodeTreeNode): string {
  const text = (node as unknown as { textContent?: string }).textContent;
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 2 = exact text match, 1 = the captured (possibly truncated) snapshot is a
    prefix of the node's text, 0 = different text, 1 = no text captured. */
function fingerprintTextScore(node: CodeTreeNode, fpText: string): number {
  if (!fpText) return 1;
  const nodeSide = nodeText(node);
  if (!nodeSide) return 0;
  if (nodeSide === fpText) return 2;
  return nodeSide.slice(0, fpText.length) === fpText ? 1 : 0;
}

/**
 * Re-find an element by its captured identity when the structural walk went
 * stale. Deterministic and conservative: an id match wins outright; otherwise
 * candidates are same-tag same-classes elements ranked by text affinity, and
 * identical-text groups (product-card grids) resolve by the captured ordinal.
 * Returns null when the result would be a guess — the caller then keeps the
 * strict locator's drift error instead of patching a wrong element.
 */
export function locateByFingerprint(
  root: CodeTreeNode,
  fp: CodeElementFingerprint
): CodeTreeNode | null {
  const wantedTag = String(fp?.tag || '').toUpperCase();
  if (!wantedTag || wantedTag === 'BODY') return null;
  const wantedId = String(fp?.id || '').trim();
  const wantedClasses = Array.isArray(fp?.classes) ? [...fp.classes].sort() : [];
  const candidates: CodeTreeNode[] = [];
  (function walk(node: CodeTreeNode) {
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (String(child.tagName).toUpperCase() === wantedTag) {
        const id = String((child as unknown as { id?: string }).id || '').trim();
        if (wantedId ? id === wantedId : true) {
          if (wantedId || classListsEqual(nodeClassList(child), wantedClasses)) {
            candidates.push(child);
          }
        }
      }
      walk(child);
    }
  })(root);
  if (candidates.length === 0) return null;
  if (wantedId) return candidates[0];
  let bestScore = -1;
  let ties: CodeTreeNode[] = [];
  for (const candidate of candidates) {
    const score = fingerprintTextScore(candidate, String(fp?.text || ''));
    if (score > bestScore) {
      bestScore = score;
      ties = [candidate];
    } else if (score === bestScore) {
      ties.push(candidate);
    }
  }
  if (ties.length === 1) return ties[0];
  const ordinal = Number.isInteger(fp?.matchOrdinal) && fp.matchOrdinal >= 0 ? fp.matchOrdinal : -1;
  if (ordinal >= 0 && ordinal < ties.length) return ties[ordinal];
  return null;
}

/**
 * Compute an element's ref (index path + tag chain) inside a tree by identity.
 * Pure over the CodeTreeNode abstraction: real Elements (children =
 * element-only HTMLCollection) and plain test objects behave identically.
 */
export function refOfNode(root: CodeTreeNode, target: CodeTreeNode): CodeElementRef | null {
  if (root === target) return { path: [], tagChain: ['BODY'] };
  const path: number[] = [];
  const chain: string[] = ['BODY'];
  const found = (function seek(node: CodeTreeNode): boolean {
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      path.push(i);
      chain.push(String(child.tagName));
      if (child === target || seek(child)) return true;
      path.pop();
      chain.pop();
    }
    return false;
  })(root);
  if (!found) return null;
  return { path: [...path], tagChain: [...chain] };
}

function locateByRef(parsed: ParsedCode, ref: CodeElementRef): Element | string | null {
  const located = walkCodeTree(parsed.body as unknown as CodeTreeNode, ref.path, ref.tagChain);
  if (typeof located !== 'string') return located as unknown as Element;
  // Drift self-heal: page scripts mutate the live preview DOM (sliders clone
  // slides, counters inject nodes), so a freshly captured path can point at
  // the wrong structure by the time the op lands. The fingerprint re-finds
  // the element in code; when it cannot, the strict error stands unchanged.
  const healed = ref.fingerprint
    ? locateByFingerprint(parsed.body as unknown as CodeTreeNode, ref.fingerprint)
    : null;
  if (healed) return healed as unknown as Element;
  return located;
}

const GENERATED_SCOPE_RE = /\bdata-ray-generated\b|\bid="ray-checkout"/;

function rejectsGenerated(target: Element | null): boolean {
  if (!target) return false;
  const el = target as Element & { closest?: (sel: string) => Element | null };
  if (el.closest && (el.closest('[data-ray-generated]') || el.closest('#ray-checkout'))) {
    return true;
  }
  return GENERATED_SCOPE_RE.test(target.innerHTML);
}

function safeUrl(value: string): string | null {
  const url = String(value || '').trim();
  if (!url) return null;
  if (/^\s*(javascript|vbscript|data:text\/html)/i.test(url)) return null;
  return url;
}

// ── The patcher ─────────────────────────────────────────────────────────────

const FORBIDDEN_ATTR_RE = /^(on[a-z]+|srcdoc)$/i;

/**
 * Apply one visual edit to the merchant's code. Pure and side-effect free:
 * parses with DOMParser (scripts never run), patches the located element and
 * re-serializes. Document-shaped code keeps its <head> byte-for-byte.
 */
export function applyCodeEditOp(code: string, op: CodeEditOp): CodeEditResult {
  const source = String(code ?? '');
  if (op.kind === 'insert-section') {
    return applyInsertSection(source, op);
  }
  let parsed: ParsedCode;
  try {
    parsed = parseCodeDocument(source);
  } catch {
    return { code: source, error: 'تعذر تحليل الكود الحالي' };
  }
  if (!source.trim()) {
    return { code: source, error: 'الصفحة مفيهاش كود لسه — ابدأ بإضافة قسم من الأسفل' };
  }
  const located = locateByRef(parsed, op);
  if (typeof located === 'string') return { code: source, error: located };
  const target = located as HTMLElement;

  if (op.kind !== 'attr' && op.kind !== 'bg' && rejectsGenerated(target)) {
    return {
      code: source,
      error: 'العنصر ده بيتولّد تلقائيًا من منتجات اللوحة — عدّله من اللوحة نفسها',
    };
  }

  switch (op.kind) {
    case 'text': {
      if (target.children.length > 0) {
        return {
          code: source,
          error: 'العنصر ده فيه عناصر جوّاه — عدّل النص مباشرة على المعاينة (دوس دبل كليك)',
        };
      }
      target.textContent = String(op.text ?? '');
      break;
    }
    case 'html': {
      target.innerHTML = String(op.html ?? '');
      if (rejectsGenerated(target)) {
        return {
          code: source,
          error: 'التعديل شايل محتوى بيتولّد من منتجات اللوحة — عدّله من اللوحة نفسها',
        };
      }
      break;
    }
    case 'attr': {
      const attr = String(op.attr || '').trim();
      if (!attr || FORBIDDEN_ATTR_RE.test(attr)) {
        return { code: source, error: 'الخاصية دي مش مسموح تعديلها' };
      }
      if (attr.toLowerCase() === 'src' || attr.toLowerCase() === 'href') {
        const url = safeUrl(op.value);
        if (url === null) return { code: source, error: 'الرابط غير صالح' };
        target.setAttribute(attr, url);
      } else {
        target.setAttribute(attr, String(op.value ?? ''));
      }
      break;
    }
    case 'bg': {
      const url = safeUrl(op.url);
      if (!url) return { code: source, error: 'رابط الصورة غير صالح' };
      target.style.backgroundImage = `url("${url.replace(/"/g, '%22')}")`;
      break;
    }
    case 'style': {
      // Visual style controls (color/size/spacing/hide…) written straight into
      // the code so canvas and published output stay identical.
      const entries = Object.entries(op.stylePatch || {});
      if (entries.length === 0) break;
      for (const [rawName, rawValue] of entries) {
        const prop = String(rawName || '')
          .trim()
          .toLowerCase();
        if (!/^[a-z][a-z-]{1,39}$/.test(prop)) {
          return { code: source, error: `الخاصية "${rawName}" مش مسموحة` };
        }
        if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '') {
          target.style.removeProperty(prop);
          continue;
        }
        const value = String(rawValue).trim();
        if (value.length > 300) {
          return { code: source, error: 'القيمة طويلة أوي' };
        }
        if (/url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:/i.test(value)) {
          return {
            code: source,
            error: 'القيمة دي مش مسموحة هنا — الخلفيات بتتعدل من زر صورة الخلفية',
          };
        }
        target.style.setProperty(prop, value);
      }
      break;
    }
    case 'remove': {
      if (target === parsed.body) {
        return { code: source, error: 'مش ممكن تمسح كل محتوى الصفحة' };
      }
      target.remove();
      break;
    }
    default:
      return { code: source, error: 'نوع التعديل غير معروف' };
  }
  // Re-anchor: report where the patched element now lives so the caller's
  // selection stays valid for the next op (style edit, then delete, …).
  const nextRef =
    op.kind !== 'remove'
      ? (refOfNode(parsed.body as unknown as CodeTreeNode, target as unknown as CodeTreeNode) ??
        undefined)
      : undefined;
  return { code: serializeParsed(parsed), nextRef };
}

function applyInsertSection(
  source: string,
  op: Extract<CodeEditOp, { kind: 'insert-section' }>
): CodeEditResult {
  const html = String(op.html || '');
  if (!html.trim()) return { code: source, error: 'القسم فاضي' };
  let parsed: ParsedCode;
  try {
    parsed = parseCodeDocument(source);
  } catch {
    return { code: source, error: 'تعذر تحليل الكود الحالي' };
  }
  const holder = parsed.body.ownerDocument!.createElement('template');
  holder.innerHTML = html;
  const fragment = holder.content;
  const anchorEl = op.anchor ? locateByRef(parsed, op.anchor) : null;
  if (op.anchor && typeof anchorEl === 'string') return { code: source, error: anchorEl };

  if (!op.anchor || op.position === 'append' || !anchorEl) {
    parsed.body.appendChild(fragment);
  } else {
    const target = anchorEl as Element;
    if (op.position === 'before') target.parentNode?.insertBefore(fragment, target);
    else target.parentNode?.insertBefore(fragment, target.nextSibling);
  }
  return { code: serializeParsed(parsed) };
}

// ── Editor bridge (injected into the preview document only) ────────────────

const BRIDGE_CSS = [
  '[data-ray-ed-hover]{outline:2px dashed #f59e0b !important;outline-offset:1px;}',
  '[data-ray-ed-sel]{outline:2.5px solid #2563eb !important;outline-offset:2px;}',
  '[data-ray-ed-editing]{outline-style:solid !important;box-shadow:0 0 0 4px rgba(37,99,235,.18) !important;cursor:text !important;}',
  '[data-ray-ed-editing]:focus{outline:none !important;box-shadow:0 0 0 3px #2563eb !important;}',
].join('');

export const RAY_CODE_EDITOR_BRIDGE_JS = String.raw`
  var SEND_SOURCE = ${JSON.stringify(RAY_BRIDGE_SOURCE)};
  var EDIT_SOURCE = ${JSON.stringify(RAY_EDITOR_SOURCE)};
(function () {
  'use strict';
  if (window.__RAY_EDITOR_BRIDGE__) return;
  window.__RAY_EDITOR_BRIDGE__ = true;

  var SEL = null, HOV = null, EDITING = null;

  function send(type, payload) {
    // nodeId stamps embedded full-site NODES (merge flow): the builder routes
    // the op to that node's component code file. Page-level previews send null.
    try { parent.postMessage({ source: 'ray-code-bridge', type: type, payload: payload || null, nodeId: window.__RAY_EDITOR_NODE_ID__ || null }, '*'); } catch (e) {}
  }

  function pathOf(el) {
    var path = [], n = el;
    while (n && n !== document.body) {
      var p = n.parentElement;
      if (!p) return null;
      var idx = 0, s = p.firstElementChild;
      while (s && s !== n) { idx++; s = s.nextElementSibling; }
      path.unshift(idx);
      n = p;
    }
    return n === document.body ? path : null;
  }
  function chainOf(el) {
    var chain = [], n = el;
    while (n && n !== document.body) { chain.unshift(n.tagName); n = n.parentElement; }
    if (n !== document.body) return null;
    chain.unshift('BODY');
    return chain;
  }
  function sortedClasses(el) {
    var out = [];
    try {
      if (el.classList) { for (var i = 0; i < el.classList.length; i++) out.push(String(el.classList[i])); }
    } catch (e) {}
    out.sort();
    return out;
  }
  function classListEquals(el, sorted) {
    var own = sortedClasses(el);
    if (own.length !== sorted.length) return false;
    for (var i = 0; i < own.length; i++) if (own[i] !== sorted[i]) return false;
    return true;
  }
  /* Stable identity used to re-find the element in code when scripts mutated
     the DOM after selection (sliders/counters) — the index path alone goes
     stale and used to make delete fail with "الكود اتغيّر بعد التحديد". */
  function fingerprintOf(el) {
    var classes = sortedClasses(el);
    var ordinal = 0;
    try {
      var sameTag = document.getElementsByTagName(el.tagName);
      for (var i = 0; i < sameTag.length; i++) {
        if (sameTag[i] === el) break;
        if (classListEquals(sameTag[i], classes)) ordinal++;
      }
    } catch (e) {}
    return {
      tag: el.tagName,
      id: String(el.id || ''),
      classes: classes,
      text: String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      matchOrdinal: ordinal
    };
  }
  function byPath(path) {
    var n = document.body;
    for (var i = 0; i < path.length; i++) {
      if (!n) return null;
      n = n.children[path[i]] || null;
    }
    return n;
  }
  function isGenerated(el) {
    return !!(el && el.closest && (el.closest('[data-ray-generated]') || el.closest('#ray-checkout')));
  }
  function info(el) {
    var bg = '';
    try {
      var bgi = getComputedStyle(el).backgroundImage;
      if (bgi && bgi !== 'none' && bgi.indexOf('url(') === 0) bg = bgi;
    } catch (e) {}
    var snippet = '';
    try { snippet = el.outerHTML.slice(0, 400); } catch (e) {}
    return {
      path: pathOf(el),
      tagChain: chainOf(el),
      fingerprint: fingerprintOf(el),
      text: String(el.textContent || '').trim().slice(0, 600),
      html: String(el.innerHTML || '').slice(0, 4000),
      childElements: el.children.length,
      src: el.tagName === 'IMG' ? String(el.getAttribute('src') || '') : '',
      href: el.tagName === 'A' ? String(el.getAttribute('href') || '') : '',
      bgImage: bg,
      snippet: snippet,
      hidden: !!(el.style && el.style.display === 'none'),
      stylesText: String(el.getAttribute('style') || '').slice(0, 2000)
    };
  }
  function chainOk(el, chain) {
    if (!chain || !chain.length || chain[0] !== 'BODY') return false;
    var n = el, i = chain.length - 1;
    while (n && n !== document.body) {
      if (i <= 0 || n.tagName !== chain[i]) return false;
      n = n.parentElement; i--;
    }
    return n === document.body && i === 0;
  }
  function clearMark(el, attr) { if (el) el.removeAttribute(attr); }
  function select(el, silent) {
    if (SEL && SEL !== el) clearMark(SEL, 'data-ray-ed-sel');
    SEL = el || null;
    if (!SEL) { if (!silent) send('deselect'); return; }
    SEL.setAttribute('data-ray-ed-sel', '');
    if (!silent) send('select', info(SEL));
  }
  function stopEditing(commit) {
    if (!EDITING) return;
    var el = EDITING;
    EDITING = null;
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
    el.removeAttribute('data-ray-ed-editing');
    if (commit && el.parentElement) {
      var hasChildren = el.children.length > 0;
      var path = pathOf(el), chain = chainOf(el);
      if (path && chain) {
        send('edit', {
          op: {
            kind: hasChildren ? 'html' : 'text',
            path: path, tagChain: chain,
            fingerprint: fingerprintOf(el),
            text: hasChildren ? null : String(el.textContent || ''),
            html: hasChildren ? String(el.innerHTML || '') : null
          }
        });
      }
    }
  }

  var style = document.createElement('style');
  style.id = 'ray-editor-style';
  style.textContent = '${BRIDGE_CSS}';
  document.head.appendChild(style);

  document.addEventListener(
    'mouseover',
    function (e) {
      if (EDITING) return;
      var t = e.target;
      if (!t || t === HOV || t === document.body || t === document.documentElement) return;
      if (HOV) clearMark(HOV, 'data-ray-ed-hover');
      HOV = t.nodeType === 1 ? t : null;
      if (HOV && !isGenerated(HOV)) HOV.setAttribute('data-ray-ed-hover', '');
    },
    true
  );
  document.addEventListener(
    'mouseout',
    function (e) {
      if (HOV && !HOV.contains(e.relatedTarget)) { clearMark(HOV, 'data-ray-ed-hover'); HOV = null; }
    },
    true
  );
  /* Click = select, and ONLY select: in edit mode the merchant's own scripts
     (links, buttons, forms) stay dormant so navigation never leaves the canvas. */
  document.addEventListener(
    'click',
    function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (EDITING && (e.target === EDITING || EDITING.contains(e.target))) return;
      var t = e.target;
      if (!t || t === document.body || t === document.documentElement || t.nodeType !== 1) {
        stopEditing(true);
        select(null);
        return;
      }
      if (isGenerated(t)) {
        send('generated', { message: 'العنصر ده بيتولّد تلقائيًا من منتجات اللوحة — عدّله من اللوحة نفسها' });
        return;
      }
      stopEditing(true);
      select(t);
    },
    true
  );
  document.addEventListener('mousedown', function (e) {
    if (EDITING && (e.target === EDITING || EDITING.contains(e.target))) return;
    e.preventDefault();
  }, true);
  /* Middle-click / auxclick would open merchant links in a new tab during
     edit mode — selection-only means dormant. */
  document.addEventListener('auxclick', function (e) {
    e.preventDefault();
    e.stopPropagation();
  }, true);
  document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
  /* Double-click = edit the text right on the page. */
  document.addEventListener(
    'dblclick',
    function (e) {
      e.preventDefault();
      e.stopPropagation();
      var t = e.target;
      if (!t || t.nodeType !== 1 || t === document.body || t === document.documentElement || isGenerated(t)) return;
      if (EDITING === t) return;
      stopEditing(true);
      EDITING = t;
      t.setAttribute('contenteditable', 'true');
      t.setAttribute('spellcheck', 'false');
      t.setAttribute('data-ray-ed-editing', '');
      select(t, true);
      try { t.focus(); } catch (e2) {}
      send('editing', info(t));
    },
    true
  );
  document.addEventListener(
    'blur',
    function (e) {
      if (EDITING && (e.target === EDITING || EDITING.contains(e.target))) stopEditing(true);
    },
    true
  );
  document.addEventListener(
    'keydown',
    function (e) {
      if (!EDITING) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); stopEditing(true); }
      else if (e.key === 'Escape') { e.preventDefault(); stopEditing(false); }
    },
    true
  );

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.source !== 'ray-code-editor') return;
    if (d.type === 'select') {
      var el = byPath(d.path || []);
      if (el && !isGenerated(el) && (!d.tagChain || chainOk(el, d.tagChain))) {
        stopEditing(true); select(el, true);
      }
    } else if (d.type === 'deselect') {
      stopEditing(true);
      select(null);
    }
  });

  send('ready', {});
})();
`;

// ── Ready-made sections (added by the merchant with one click) ─────────────

function sectionCss(id: string, rules: string): string {
  return `<style data-ray-section-css="${id}">${rules}</style>`;
}

const SEC_BASE =
  '.raysec{padding:56px 20px;direction:rtl;font-family:inherit;box-sizing:border-box}' +
  '.raysec *{box-sizing:border-box}' +
  '.raysec .raysec-wrap{max-width:1080px;margin:0 auto}' +
  '.raysec h2{font-size:2rem;margin:0 0 10px;font-weight:800}' +
  '.raysec p{line-height:1.9;margin:0 0 8px}' +
  '.raysec .raysec-kicker{display:inline-block;font-size:.8rem;font-weight:700;color:#b45309;background:#fef3c7;border-radius:999px;padding:4px 14px;margin-bottom:14px}' +
  '@media(max-width:640px){.raysec{padding:40px 16px}.raysec h2{font-size:1.5rem}}';

export interface CodeSectionBlock {
  id: string;
  name: string;
  desc: string;
  emoji: string;
  html: string;
}

export const CODE_SECTION_BLOCKS: CodeSectionBlock[] = [
  {
    id: 'hero',
    name: 'بانر رئيسي',
    desc: 'عنوان كبير + زرار دعوة للطلب',
    emoji: '🎯',
    html:
      sectionCss(
        'hero',
        SEC_BASE +
          '.raysec-hero{background:linear-gradient(160deg,#1c1917 0%,#44281a 55%,#7c2d12 100%);color:#fff;text-align:center}' +
          '.raysec-hero h2{font-size:2.6rem;color:#fde68a}' +
          '.raysec-hero .raysec-btn{display:inline-block;margin-top:18px;background:#ea580c;color:#fff;font-weight:800;text-decoration:none;border-radius:999px;padding:13px 34px;font-size:1.05rem}' +
          '.raysec-hero .raysec-sub{color:#e7e5e4;max-width:560px;margin:0 auto}'
      ) +
      '<section class="raysec raysec-hero" data-ray-section="hero">' +
      '<div class="raysec-wrap">' +
      '<span class="raysec-kicker">طلب أونلاين 🛵</span>' +
      '<h2>أهلاً بيكم في مطعمنا</h2>' +
      '<p class="raysec-sub">أكل بيتي طازي يوميًا — اختار من المنيو واطلب في دقيقة، والتوصيل لباب البيت.</p>' +
      '<a class="raysec-btn" href="#menu">اطلب دلوقتي 🛒</a>' +
      '</div></section>',
  },
  {
    id: 'about',
    name: 'قسم عنّا',
    desc: 'صورة + كلام تعريفي',
    emoji: '📖',
    html:
      sectionCss(
        'about',
        SEC_BASE +
          '.raysec-about{background:#fffdfa}' +
          '.raysec-about .raysec-cols{display:flex;gap:32px;align-items:center;flex-wrap:wrap}' +
          '.raysec-about .raysec-img{flex:1 1 320px;min-height:240px;border-radius:20px;background:#f5f5f4 center/cover no-repeat url("https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=70")}' +
          '.raysec-about .raysec-txt{flex:1 1 320px}' +
          '.raysec-about .raysec-txt h2{color:#7c2d12}'
      ) +
      '<section class="raysec raysec-about" data-ray-section="about">' +
      '<div class="raysec-wrap raysec-cols">' +
      '<div class="raysec-img" role="img" aria-label="صورة المكان"></div>' +
      '<div class="raysec-txt">' +
      '<span class="raysec-kicker">عنّا</span>' +
      '<h2>حكاية مطعمنا</h2>' +
      '<p>من سنة كتير وإحنا بنقدم أكل بيتي بنوصّله ليك طازا وسخن. كل أطباقنا بتتحضر يوميًا بمكونات مضمونة.</p>' +
      '<p>وجّتنا مش بس أكل — دي تجربة عيلة كاملة.</p>' +
      '</div></div></section>',
  },
  {
    id: 'products',
    name: 'قسم منتجات اللوحة',
    desc: 'منتجاتك من اللوحة بتظهر هنا تلقائيًا + سلة وطلب حقيقي',
    emoji: '🛒',
    html:
      sectionCss(
        'products',
        SEC_BASE +
          '.raysec-products{background:#1c1917;color:#fff}' +
          '.raysec-products h2{color:#fde68a;text-align:center}' +
          '.raysec-products .raysec-sub{text-align:center;color:#d6d3d1;margin-bottom:22px}' +
          '[data-ray-products-filters]{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:26px}' +
          '[data-ray-products-filters] button{background:#44403c;color:#f5f5f4;border:1px solid #57534e;border-radius:999px;padding:9px 18px;font-size:.9rem;font-family:inherit;cursor:pointer}' +
          '[data-ray-products-filters] button.ray-on{background:#ea580c;border-color:#ea580c;color:#fff;font-weight:800}' +
          '[data-ray-products-grid]{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}' +
          '.ray-card{background:#292524;border:1px solid #44403c;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}' +
          '.ray-card .ray-thumb{position:relative;height:150px;background:#57534e center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:3rem}' +
          '.ray-card .ray-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
          '.ray-card .ray-body{padding:14px;display:flex;flex-direction:column;gap:8px;flex:1}' +
          '.ray-card h3{margin:0;font-size:1.05rem;color:#fafaf9}' +
          '.ray-card .ray-desc{font-size:.82rem;color:#d6d3d1;line-height:1.6;margin:0;max-height:3.2em;overflow:hidden}' +
          '.ray-card .ray-row{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:8px}' +
          '.ray-card .ray-price{font-weight:800;color:#fdba74;font-size:1.05rem}' +
          '.ray-card .ray-add{background:#ea580c;color:#fff;border:0;border-radius:10px;padding:9px 14px;font-weight:800;font-family:inherit;cursor:pointer;font-size:.9rem}' +
          '.ray-card .ray-add[disabled]{opacity:.5;cursor:not-allowed}'
      ) +
      '<section class="raysec raysec-products" data-ray-section="products">' +
      '<div class="raysec-wrap">' +
      '<span class="raysec-kicker">المنيو</span>' +
      '<h2>أطباقنا ومنتجاتنا</h2>' +
      '<p class="raysec-sub">الأسعار والمنتجات بتتحدث تلقائيًا من لوحة التحكم</p>' +
      '<div data-ray-products-filters></div>' +
      '<div data-ray-products-grid></div>' +
      '</div></section>',
  },
  {
    id: 'features',
    name: 'ليه تختارنا',
    desc: '٣ مميزات بأيقونات',
    emoji: '✨',
    html:
      sectionCss(
        'features',
        SEC_BASE +
          '.raysec-features{background:#fffdfa;text-align:center}' +
          '.raysec-features .raysec-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;margin-top:24px}' +
          '.raysec-features .raysec-feat{background:#fff;border:1px solid #f5f5f4;border-radius:18px;padding:26px 18px;box-shadow:0 8px 24px rgba(28,25,23,.06)}' +
          '.raysec-features .raysec-feat .raysec-ico{font-size:2.2rem}' +
          '.raysec-features .raysec-feat h3{margin:10px 0 6px;font-size:1.1rem;color:#7c2d12}' +
          '.raysec-features .raysec-feat p{font-size:.9rem;color:#57534e;margin:0}'
      ) +
      '<section class="raysec raysec-features" data-ray-section="features">' +
      '<div class="raysec-wrap">' +
      '<span class="raysec-kicker">مميزاتنا</span>' +
      '<h2>ليه العملاء بيحبونا</h2>' +
      '<div class="raysec-grid">' +
      '<div class="raysec-feat"><div class="raysec-ico">🚀</div><h3>توصيل سريع</h3><p>طلبك بيوصل ساخن وفي أقل وقت ممكن داخل المنطقة.</p></div>' +
      '<div class="raysec-feat"><div class="raysec-ico">🌿</div><h3>مكونات طازة</h3><p>بنختار المكونات يوميًا وبتتحضر لحظة الطلب.</p></div>' +
      '<div class="raysec-feat"><div class="raysec-ico">💰</div><h3>أسعار مناسبة</h3><p>جودة عالية بأسعار في متناول الجميع وعروض مستمرة.</p></div>' +
      '</div></div></section>',
  },
  {
    id: 'contact',
    name: 'تواصل معنا',
    desc: 'تليفون + زرار واتساب',
    emoji: '📞',
    html:
      sectionCss(
        'contact',
        SEC_BASE +
          '.raysec-contact{background:linear-gradient(160deg,#fff7ed,#ffedd5);text-align:center}' +
          '.raysec-contact .raysec-phone{font-size:1.6rem;font-weight:800;color:#7c2d12;direction:ltr;display:inline-block;margin:8px 0 18px}' +
          '.raysec-contact .raysec-wa{display:inline-block;background:#16a34a;color:#fff;font-weight:800;text-decoration:none;border-radius:999px;padding:13px 34px;font-size:1.05rem}' +
          '.raysec-contact .raysec-note{color:#78716c;font-size:.85rem;margin-top:14px}'
      ) +
      '<section class="raysec raysec-contact" data-ray-section="contact">' +
      '<div class="raysec-wrap">' +
      '<span class="raysec-kicker">تواصل معنا</span>' +
      '<h2>جاهزين نخدمك</h2>' +
      '<a class="raysec-phone" href="tel:201000000000">+20 100 000 0000</a>' +
      '<br>' +
      '<a class="raysec-wa" href="https://wa.me/201000000000">اطلب واتساب 💬</a>' +
      '<p class="raysec-note">مواعيد العمل: يوميًا من ١٠ ص لـ ١٢ م — عدّل الأرقام دي من المحرر (دوس على الرقم).</p>' +
      '</div></section>',
  },
  {
    id: 'footer',
    name: 'تذييل الموقع',
    desc: 'حقوق + لينكات سريعة',
    emoji: '🧾',
    html:
      sectionCss(
        'footer',
        '.raysec-footer{background:#0c0a09;color:#d6d3d1;padding:34px 20px;text-align:center;direction:rtl;font-family:inherit}' +
          '.raysec-footer .raysec-links{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-bottom:12px}' +
          '.raysec-footer a{color:#fdba74;text-decoration:none;font-size:.92rem}' +
          '.raysec-footer .raysec-copy{font-size:.8rem;color:#78716c;margin:0}'
      ) +
      '<footer class="raysec-footer" data-ray-section="footer">' +
      '<div class="raysec-links">' +
      '<a href="#">الرئيسية</a><a href="#">المنيو</a><a href="#">عنّا</a><a href="#">تواصل معنا</a>' +
      '</div>' +
      '<p class="raysec-copy">© جميع الحقوق محفوظة لمطعمك — عدّل الاسم من المحرر</p>' +
      '</footer>',
  },
];

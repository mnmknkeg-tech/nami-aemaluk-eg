// ---------------------------------------------------------------------------
// siteCodeNodes — the PERMANENT unification of code and visual editing.
//
// Model (the Elementor / Webflow / Framer pattern): the page tree is the ONE
// document, and authored code is just another NODE type inside it. Any page
// whose body code is a full site (isFullSiteCode) is always represented as a
// full-site custom-code node — there is no manual merge or split action. The
// canvas, the code environment and the published site are three views of the
// same tree, so adding ready-made sections around code (or editing the code)
// is the same ordinary editing flow as any other node.
// ---------------------------------------------------------------------------

import type { BuilderPage, ComponentNode, Website } from './types';
import { isFullSiteCode } from './fullSite';

const pageBodyCode = (page: BuilderPage): string =>
  String((page as BuilderPage & { customBodyCode?: string }).customBodyCode || '');

/** Recovered-root shape — mirrors the editor's builderUtils convention. */
const RECOVERED_ROOT_STYLES = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  minHeight: '100vh',
} as const;

export function buildRecoveredRoot(page: BuilderPage, components: Record<string, ComponentNode>) {
  const safePageId = String(page.id || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
  const baseRootId = `recovered_root_${safePageId}`;
  let rootId = baseRootId;
  let suffix = 1;
  while (components[rootId]) rootId = `${baseRootId}_${suffix++}`;
  components[rootId] = {
    id: rootId,
    name: `Recovered page root (${page.name || page.id || 'page'})`,
    type: 'container',
    category: 'layout',
    parentId: null,
    childrenIds: [],
    props: {},
    styles: { desktop: { ...RECOVERED_ROOT_STYLES } },
  };
  return rootId;
}

/**
 * The page's full-site code, wherever it currently lives — page-level body
 * copy (legacy, heuristic-gated) or the auto-unified full-site node (flag
 * is authoritative: merchant code can be body-level without <style>/<head>,
 * failing the size+script+style heuristic while the node flag stays true).
 * Empty string when the page has no full-site code. This is THE resolver the
 * published /app route and the storefront redirect must use, or a unified
 * site (empty customBodyCode) 404s / renders blank.
 */
export function resolvePageFullSiteCode(website: Website, page: BuilderPage): string {
  const body = pageBodyCode(page);
  if (body.trim()) return isFullSiteCode(body) ? body : '';
  const node = findPageFullSiteNode(website, page);
  if (!node) return '';
  return String(node.props?.html || node.customCode?.tsxSnippet || '');
}

/** Depth-first search for the page's full-site code node (null when none). */
export function findPageFullSiteNode(website: Website, page: BuilderPage): ComponentNode | null {
  const root = website.components?.[page.rootNodeId];
  if (!root) return null;
  const stack = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (node.customCode?.fullSite) return node;
    const children = [...(node.childrenIds || [])].reverse();
    for (const childId of children) {
      const child = website.components?.[childId];
      if (child) stack.push(child);
    }
  }
  return null;
}

export interface NormalizeCodePagesResult {
  website: Website;
  /** Pages that gained a full-site code node during this pass. */
  pageIds: string[];
}

/**
 * Auto-unification pass — the heart of the always-merged model:
 *
 *   • A page whose body code is a full site and whose tree has no full-site
 *     node yet → the code becomes ONE full-site node appended to the page
 *     root, and the page-level body copy is cleared (the node owns the code
 *     from now on; the code environment edits the node's component files).
 *   • A page that already has a full-site node but still carries full-site
 *     body code (legacy leftovers) → the body copy is cleared so the published
 *     route renders the unified tree instead of redirecting to the standalone
 *     /app document and rendering the code twice.
 *   • Snippet-level body code stays untouched — small head/body injections
 *     are not nodes.
 *
 * Returns the same `website` reference when nothing changes, so callers can
 * diff by identity and skip work.
 */
export function normalizeWebsiteCodePages(website: Website): NormalizeCodePagesResult {
  const pages = website.pages || [];
  const components: Record<string, ComponentNode> = { ...(website.components || {}) };
  let changed = false;
  const pageIds: string[] = [];

  // (1) Every page needs a valid tree entry point — a page whose rootNodeId
  // points nowhere gets a recovered root (same convention as the editor's
  // normalizeWebsite) instead of falling into the blank-canvas fallback.
  const repairedPages = pages.map((page) => {
    if (page.rootNodeId && components[page.rootNodeId]) return page;
    const rootId = buildRecoveredRoot(page, components);
    changed = true;
    return { ...page, rootNodeId: rootId } as BuilderPage;
  });

  // (2) A full-site code node is a LEAF (the registry also refuses children
  // inside it). Any children it somehow accumulated (legacy merges, AI ops)
  // move to be siblings right after it so they render around the code —
  // hiding the code node can then never swallow sibling sections.
  for (const node of Object.values(components)) {
    if (!node?.customCode?.fullSite) continue;
    const kids = (node.childrenIds || []).filter((id) => components[id]);
    if ((node.childrenIds || []).length === 0) continue;
    const parent = node.parentId ? components[node.parentId] : null;
    if (parent && Array.isArray(parent.childrenIds)) {
      const rebuilt = [...parent.childrenIds];
      const idx = rebuilt.indexOf(node.id);
      rebuilt.splice(idx < 0 ? rebuilt.length : idx + 1, 0, ...kids);
      components[parent.id] = { ...parent, childrenIds: rebuilt };
      for (const kidId of kids) {
        components[kidId] = { ...components[kidId], parentId: parent.id };
      }
    }
    components[node.id] = { ...node, childrenIds: [] };
    changed = true;
  }

  const nextPages = repairedPages.map((page) => {
    const code = pageBodyCode(page);
    if (!isFullSiteCode(code)) return page;

    const probe: Website = { ...website, components };
    if (findPageFullSiteNode(probe, page)) {
      // The node owns the code — drop the page-level copy so the published
      // page route renders the tree (sections + code node) exactly once.
      changed = true;
      return { ...page, customBodyCode: '' } as BuilderPage;
    }

    const root = components[page.rootNodeId];
    if (!root) return page;

    const nodeId = `site_code_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    components[nodeId] = {
      id: nodeId,
      name: 'كود الموقع الكامل',
      type: 'custom-code',
      category: 'interactive',
      parentId: page.rootNodeId,
      childrenIds: [],
      props: {
        html: code,
        title: page.metadata?.title || website.name || 'موقعي',
      },
      styles: { desktop: {} },
      customCode: { enabled: true, tsxSnippet: code, fullSite: true },
    };
    components[page.rootNodeId] = {
      ...root,
      childrenIds: [...(root.childrenIds || []), nodeId],
    };
    changed = true;
    pageIds.push(page.id);
    return { ...page, customBodyCode: '' } as BuilderPage;
  });

  if (!changed) return { website, pageIds: [] };
  return { website: { ...website, components, pages: nextPages }, pageIds };
}

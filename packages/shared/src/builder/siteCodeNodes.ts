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

/** Depth-first search for the page's full-site code node (null when none). */
export function findPageFullSiteNode(
  website: Website,
  page: BuilderPage
): ComponentNode | null {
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

  const nextPages = pages.map((page) => {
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

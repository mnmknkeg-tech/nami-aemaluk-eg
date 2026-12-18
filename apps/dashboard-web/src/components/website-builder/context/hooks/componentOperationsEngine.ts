import { ComponentNode, StyleProperties, ViewportBreakpoint, Website } from '../../types/builder';
import { isAllowedProductsParent } from '@ray-eg/shared/builder';

/**
 * componentOperationsEngine — الجزء النقي من عمليات المكونات.
 * مفصول عن useBuilderComponentOperations بنفس منهجية فصل useBuilderPageOperations:
 * مخفّضات وقواعد تحقق خالية من React، سطرًا بسطر نفس الكود الذي كان في ملف
 * الهوك؛ ويعاد تصدير السطح العام من ملف الهوك فلا يتغير أي مستهلك أو اختبار.
 */
export type WebsiteReducer = (website: Website) => Website;
export type RecordWebsiteHistory = (actionDesc: string, website: Website | WebsiteReducer) => void;

/** Pure reducers are exported so sequential UI changes can be regression-tested. */
export const updateNodePropsReducer =
  (id: string, newProps: Record<string, any>): WebsiteReducer =>
  (website) => {
    const target = website.components[id];
    if (!target) return website;
    return {
      ...website,
      components: {
        ...website.components,
        [id]: { ...target, props: { ...target.props, ...newProps } },
      },
    };
  };

export const updateNodeStyleReducer =
  (id: string, stylePatch: Partial<StyleProperties>, bp: ViewportBreakpoint): WebsiteReducer =>
  (website) => {
    const target = website.components[id];
    if (!target) return website;
    const styles = { ...target.styles };
    styles[bp] = { ...(styles[bp] || {}), ...stylePatch };
    return {
      ...website,
      components: { ...website.components, [id]: { ...target, styles } },
    };
  };

/**
 * When a node is dragged from one parent to another (e.g. Grid → Hero),
 * positional styles authored in the old context — `position: absolute`,
 * `top/right/bottom/left`, `zIndex`, percentage `width` — would otherwise
 * persist and render the node visually misplaced in the new parent.
 *
 * This normalizer is called after `parentId`/`childrenIds` are updated but
 * before the new node is committed. It:
 *   • clears absolute/fixed positioning and offsets
 *   • clears zIndex (keeps it only for elements that legitimately stack)
 *   • clears percentage-based width (Grid columns use %, but a Hero child
 *     should size from its own content/flex)
 *   • leaves non-positional styles (colors, typography, padding) untouched
 *
 * Header/footer are excluded because their transparent-overlay logic is
 * handled centrally in `responsiveStyles.ts` and depends on `position`.
 */
const POSITIONAL_STYLE_KEYS = [
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
  'inset',
  'insetInlineStart',
  'insetInlineEnd',
] as const;

export function normalizeNodeStylesAfterMove(node: ComponentNode): ComponentNode {
  const styles = { ...node.styles };
  for (const bp of ['desktop', 'tablet', 'mobile'] as const) {
    const block = styles[bp];
    if (!block) continue;
    const cleaned: Record<string, any> = { ...block };
    for (const key of POSITIONAL_STYLE_KEYS) {
      if (key in cleaned) delete cleaned[key];
    }
    // Drop percentage widths authored for a grid column context.
    if (typeof cleaned.width === 'string' && cleaned.width.endsWith('%')) {
      delete cleaned.width;
    }
    // `display: absolute`-style leftovers shouldn't survive a move either.
    if (cleaned.display === 'absolute' || cleaned.display === 'fixed') {
      delete cleaned.display;
    }
    styles[bp] = cleaned;
  }
  return { ...node, styles };
}

/** Resolve ownership from the authoritative childrenIds edges, never from a stale parentId. */
export const findTreeParentIds = (website: Website, childId: string): string[] =>
  Object.entries(website.components)
    .filter(
      ([, candidate]) =>
        Array.isArray(candidate.childrenIds) && candidate.childrenIds.includes(childId)
    )
    .map(([parentKey]) => parentKey)
    .sort();

/** Ensure every descendant has exactly one matching owner before cloning a subtree. */
export const hasUnambiguousSubtreeOwnership = (website: Website, rootId: string): boolean => {
  if (!website.components[rootId]) return false;
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const visit = (nodeId: string, expectedParentId: string): boolean => {
    const node = website.components[nodeId];
    if (!node || visiting.has(nodeId) || visited.has(nodeId)) return false;
    const parents = findTreeParentIds(website, nodeId);
    if (parents.length !== 1 || parents[0] !== expectedParentId) return false;
    if (
      !Array.isArray(node.childrenIds) ||
      new Set(node.childrenIds).size !== node.childrenIds.length
    ) {
      return false;
    }
    visiting.add(nodeId);
    for (const childId of node.childrenIds) {
      if (!website.components[childId] || !visit(childId, nodeId)) return false;
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return true;
  };
  const rootParents = findTreeParentIds(website, rootId);
  if (rootParents.length !== 1) return false;
  return visit(rootId, rootParents[0]);
};

export const findUniqueTreeParentId = (website: Website, childId: string): string | null => {
  const parents = findTreeParentIds(website, childId);
  return parents.length === 1 ? parents[0] : null;
};

/** Collect only nodes exclusively owned by the requested parent edge. Shared legacy nodes survive. */
export const collectExclusivelyOwnedSubtreeIds = (
  website: Website,
  rootId: string,
  expectedParentId: string
): Set<string> => {
  const collected = new Set<string>();
  const visit = (nodeId: string, parentId: string) => {
    if (collected.has(nodeId)) return;
    const parents = findTreeParentIds(website, nodeId);
    if (parents.length !== 1 || parents[0] !== parentId) return;
    collected.add(nodeId);
    website.components[nodeId]?.childrenIds?.forEach((childId) => visit(childId, nodeId));
  };
  visit(rootId, expectedParentId);
  return collected;
};

export const replaceNode = (
  website: Website,
  id: string,
  update: (node: ComponentNode) => ComponentNode
): Website => {
  const target = website.components[id];
  if (!target) return website;
  return { ...website, components: { ...website.components, [id]: update(target) } };
};

/** Reorder one parent's existing children without changing tree ownership. */
export const reorderChildrenReducer =
  (parentId: string, newChildrenIds: string[]): WebsiteReducer =>
  (website) => {
    const parent = website.components[parentId];
    if (!parent || !Array.isArray(parent.childrenIds)) return website;

    const currentIds = parent.childrenIds;
    const nextIds = newChildrenIds;
    if (
      nextIds.length !== currentIds.length ||
      new Set(nextIds).size !== nextIds.length ||
      nextIds.some((id) => !currentIds.includes(id))
    ) {
      return website;
    }

    if (nextIds.every((id, index) => id === currentIds[index])) return website;
    return {
      ...website,
      components: {
        ...website.components,
        [parentId]: { ...parent, childrenIds: [...nextIds] },
      },
    };
  };

// ── Products-section placement rules ────────────────────────────────────────
// The public renderer normalizes every tree with `normalizeWebsiteTree`, which
// detaches a products section whose parent is not a layout container, and any
// SECOND products section on the same page. If the editor allowed those states
// to be created, the section would look fine in the canvas and then silently
// disappear on the next save/reload/publish — merchants experienced this as
// "sections vanish / order jumps randomly". Every mutating operation therefore
// validates against the SAME rules the normalizer enforces.

/** True when the subtree rooted at `rootId` contains a `products` node. */
export const subtreeContainsProducts = (website: Website, rootId: string): boolean => {
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop() as string;
    const node = website.components[id];
    if (!node) continue;
    if (node.type === 'products') return true;
    stack.push(...(node.childrenIds || []));
  }
  return false;
};

/** Count `products` nodes reachable from a page root, skipping one subtree. */
export const countPageProducts = (
  website: Website,
  pageRootId: string,
  excludeSubtreeId?: string
): number => {
  let count = 0;
  const stack = [pageRootId];
  while (stack.length) {
    const id = stack.pop() as string;
    if (excludeSubtreeId && id === excludeSubtreeId) continue;
    const node = website.components[id];
    if (!node) continue;
    if (node.type === 'products') count += 1;
    stack.push(...(node.childrenIds || []));
  }
  return count;
};

/**
 * Shared validation for any operation that would place `draggedNode` (with its
 * subtree) under `newParent`. Returns an Arabic error message, or null when the
 * placement is allowed.
 */
export const validateProductsPlacement = (
  website: Website,
  draggedNode: ComponentNode,
  newParent: ComponentNode,
  pageRootId: string
): string | null => {
  const draggedHasProducts =
    draggedNode.type === 'products' || subtreeContainsProducts(website, draggedNode.id);
  if (!draggedHasProducts) return null;

  // The products node's effective parent after the move: the new parent when
  // the dragged node IS the products section, otherwise the dragged container.
  const productsParent = draggedNode.type === 'products' ? newParent : draggedNode;
  if (!isAllowedProductsParent(productsParent as any, pageRootId)) {
    return 'قسم المنتجات مسموح فقط داخل الصفحة الرئيسية أو داخل حاوية تخطيط (Layout) — لا يمكن وضعه داخل هيرو أو كارت أو جاليري.';
  }
  if (countPageProducts(website, pageRootId, draggedNode.id) >= 1) {
    return 'يوجد قسم منتجات بالفعل في هذه الصفحة — يسمح بقسم منتجات واحد فقط لكل صفحة.';
  }
  return null;
};

/**
 * Index at which to insert a top-level child into `parent` so it lands ABOVE
 * the footer instead of after it. Sections added "at the end" of a page root
 * used to drop below the footer — merchants read that as sections jumping
 * to a random place.
 */
export const topLevelInsertIndex = (website: Website, parent: ComponentNode): number => {
  if (parent.type !== 'container') return parent.childrenIds.length;
  const footerIndex = parent.childrenIds.findIndex(
    (childId) => website.components[childId]?.type === 'footer'
  );
  return footerIndex === -1 ? parent.childrenIds.length : footerIndex;
};

export const getPageReachableNodeIds = (website: Website, rootId: string): Set<string> => {
  const ids = new Set<string>();
  const visit = (id: string) => {
    if (ids.has(id) || !website.components[id]) return;
    ids.add(id);
    website.components[id].childrenIds?.forEach(visit);
  };
  visit(rootId);
  return ids;
};

export const resolvePageScopedSelection = (
  website: Website,
  rootId: string,
  selectedId: string | null
): string | null =>
  selectedId && getPageReachableNodeIds(website, rootId).has(selectedId) ? selectedId : null;

// ---------------------------------------------------------------------------
// nodeVisibility.ts — THE single source of truth for "is this node hidden".
//
// History: toggleNodeVisibility wrote BOTH node.isHidden and props.hidden,
// while different readers checked only one of them — so the tree eye icon
// could disagree with the canvas, and an element hidden from the inspector
// stayed visible in preview renderers. Read through isNodeHidden everywhere;
// writers may keep setting both flags (legacy documents carry either).
// ---------------------------------------------------------------------------

interface HiddenLikeNode {
  isHidden?: boolean;
  props?: { hidden?: boolean } | null;
}

export function isNodeHidden(node?: HiddenLikeNode | null): boolean {
  if (!node) return false;
  return Boolean(node.isHidden || node.props?.hidden);
}

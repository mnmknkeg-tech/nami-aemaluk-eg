'use client';

// case 'spacer': {
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: spacer

import type { NodeViewScope } from './context';

export function renderSpacer(s: NodeViewScope) {
  const { node, getComputedStyles } = s;

  return <div id={node.id} style={getComputedStyles()} aria-hidden="true" />;
}

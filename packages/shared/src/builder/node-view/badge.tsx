'use client';

// // ------------------------------------------------------------------ badge
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: badge

import type { NodeViewScope } from './context';

export function renderBadge(s: NodeViewScope) {
  const { node, getComputedStyles } = s;

  return (
    <div
      id={node.id}
      style={getComputedStyles()}
      className="inline-flex items-center transition-all"
    >
      {node.props.text || 'شارة مميزة'}
    </div>
  );
}

'use client';

// // ------------------------------------------------------------ custom-code
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: custom-code

import { CustomCodeFrame } from '../CustomCodeFrame';
import type { NodeViewScope } from './context';

export function renderCustomCode(s: NodeViewScope) {
  const { node, getComputedStyles, renderChildren, shop } = s;

  return (
    <div id={node.id} style={getComputedStyles()} className="transition-all">
      <CustomCodeFrame node={node} shop={shop} />
      {renderChildren()}
    </div>
  );
}

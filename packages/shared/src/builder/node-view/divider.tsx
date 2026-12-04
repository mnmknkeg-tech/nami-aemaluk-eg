'use client';

// // --------------------------------------------------------------- divider / spacer
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: divider

import type { NodeViewScope } from './context';

export function renderDivider(s: NodeViewScope) {
  const { node, getComputedStyles } = s;

  const dividerStyle = node.props.style || 'line';
  return (
    <div id={node.id} style={getComputedStyles()} className="transition-all px-4 sm:px-6">
      {dividerStyle === 'dots' ? (
        <div className="flex items-center justify-center gap-2 py-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-300" />
          ))}
        </div>
      ) : dividerStyle === 'wave' ? (
        <div className="py-4 text-center text-slate-200 text-xl select-none">〰〰〰</div>
      ) : (
        <hr className="border-slate-200" style={{ borderColor: node.props.color || undefined }} />
      )}
    </div>
  );
}

'use client';

// // ------------------------------------------------------------------ image
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: image

import type { NodeViewScope } from './context';

export function renderImage(s: NodeViewScope) {
  const { node, getComputedStyles } = s;

  const imageStyles = getComputedStyles();
  return (
    <div id={node.id} style={imageStyles} className="overflow-hidden transition-all">
      <img
        src={
          node.props.src ||
          'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="500"%3E%3Crect fill="%23e2e8f0" width="800" height="500"/%3E%3C/svg%3E'
        }
        alt={node.props.alt || 'صورة المكون'}
        className="w-full h-full object-cover"
        style={{ objectFit: imageStyles.objectFit }}
        loading="lazy"
      />
    </div>
  );
}

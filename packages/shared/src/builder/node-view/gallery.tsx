'use client';

// // --------------------------------------------------------------- gallery
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: gallery

import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderGallery(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const images = node.props.images || node.props.items || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-16">
        {(node.props.title || node.props.badge) && (
          <div className="text-center mb-6 sm:mb-8 space-y-2 max-w-2xl mx-auto">
            {node.props.badge && (
              <span
                style={{
                  backgroundColor: withAlpha(theme.colors.primary, '18'),
                  color: theme.colors.primary,
                }}
                className="text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider inline-block"
              >
                {node.props.badge}
              </span>
            )}
            {node.props.title && (
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 break-words">
                {node.props.title}
              </h2>
            )}
          </div>
        )}
        {images.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {images.map((img: any, idx: number) => {
              const src = typeof img === 'string' ? img : img.src || img.url || img.image;
              const alt =
                typeof img === 'string'
                  ? `صورة ${idx + 1}`
                  : img.alt || img.title || `صورة ${idx + 1}`;
              return (
                <div
                  key={idx}
                  className="aspect-square overflow-hidden rounded-xl bg-slate-100 group shadow-sm hover:shadow-lg transition-all"
                >
                  <img
                    src={src}
                    alt={alt}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400 text-sm">لا توجد صور في المعرض</div>
        )}
        {renderChildren()}
      </div>
    </section>
  );
}

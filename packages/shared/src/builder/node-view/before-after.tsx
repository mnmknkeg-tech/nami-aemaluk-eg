'use client';

// // ----------------------------------------------------------- before-after
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: before-after, before_after

import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderBeforeAfter(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const beforeImg = node.props.beforeImage || node.props.before;
  const afterImg = node.props.afterImage || node.props.after;
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {(node.props.title || node.props.badge) && (
          <div className="text-center mb-8 space-y-2 max-w-2xl mx-auto">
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
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">{node.props.title}</h2>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {beforeImg && (
            <div className="space-y-2">
              <div className="relative rounded-2xl overflow-hidden aspect-square bg-slate-100 shadow-md">
                <img
                  src={beforeImg}
                  alt="قبل"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute top-3 right-3 bg-slate-900/80 text-white text-xs font-bold px-3 py-1 rounded-full backdrop-blur-xs">
                  {node.props.beforeLabel || 'قبل'}
                </div>
              </div>
            </div>
          )}
          {afterImg && (
            <div className="space-y-2">
              <div className="relative rounded-2xl overflow-hidden aspect-square bg-slate-100 shadow-md">
                <img
                  src={afterImg}
                  alt="بعد"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div
                  className="absolute top-3 right-3 text-white text-xs font-bold px-3 py-1 rounded-full"
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  {node.props.afterLabel || 'بعد'}
                </div>
              </div>
            </div>
          )}
        </div>
        {renderChildren()}
      </div>
    </section>
  );
}

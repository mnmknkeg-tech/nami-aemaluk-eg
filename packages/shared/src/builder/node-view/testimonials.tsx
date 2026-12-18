'use client';

// // ------------------------------------------------------------ testimonials
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: testimonials

import { Star } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderTestimonials(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const reviews = node.props.items || node.props.testimonials || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-16">
        {(node.props.title || node.props.badge) && (
          <div className="text-center mb-8 sm:mb-10 space-y-2 max-w-2xl mx-auto">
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
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight break-words">
                {node.props.title}
              </h2>
            )}
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed break-words">
                {node.props.subtitle}
              </p>
            )}
          </div>
        )}
        {reviews.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {reviews.map((r: any, idx: number) => (
              <div
                key={r.id || idx}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex gap-0.5 text-amber-400">
                    {[...Array(r.rating || 5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed italic">
                    "{r.quote || r.text || r.comment}"
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
                  {r.avatar ? (
                    <img
                      src={r.avatar}
                      alt={r.author}
                      className="w-8 h-8 rounded-full object-cover shrink-0"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0"
                      style={{ backgroundColor: theme.colors.primary }}
                    >
                      {(r.author || 'ع')[0]}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {r.author || 'عميل كريم'}
                    </div>
                    {r.role && <div className="text-[11px] text-slate-500">{r.role}</div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400 text-sm">لا توجد تقييمات بعد</div>
        )}
        {renderChildren()}
      </div>
    </section>
  );
}

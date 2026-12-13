'use client';

// // ------------------------------------------------------------------ team
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: team

import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderTeam(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const members = node.props.members || node.props.items || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-16">
        {(node.props.title || node.props.badge) && (
          <div className="text-center mb-10 space-y-2 max-w-2xl mx-auto">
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
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed break-words">
                {node.props.subtitle}
              </p>
            )}
          </div>
        )}
        {members.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {members.map((m: any, idx: number) => (
              <div
                key={m.id || idx}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all text-center space-y-3"
              >
                {m.image ? (
                  <img
                    src={m.image}
                    alt={m.name}
                    className="w-20 h-20 rounded-full object-cover mx-auto shadow-md border-2"
                    style={{ borderColor: withAlpha(theme.colors.primary, '40') }}
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="w-20 h-20 rounded-full mx-auto flex items-center justify-center font-bold text-2xl text-white shadow-md"
                    style={{ backgroundColor: theme.colors.primary }}
                  >
                    {(m.name || 'م')[0]}
                  </div>
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900">{m.name}</div>
                  {m.role && <div className="text-xs text-slate-500 mt-0.5">{m.role}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
        {renderChildren()}
      </div>
    </section>
  );
}

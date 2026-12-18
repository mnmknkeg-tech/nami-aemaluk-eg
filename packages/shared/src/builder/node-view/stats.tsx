'use client';

// // ------------------------------------------------------------------ stats
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: stats

import { Sparkles } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderStats(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const statItems = node.props.stats || node.props.items || [];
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
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 break-words">
                {node.props.title}
              </h2>
            )}
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 break-words">{node.props.subtitle}</p>
            )}
          </div>
        )}
        {statItems.length > 0 && (
          <div
            className={`grid gap-3 sm:gap-6 ${statItems.length <= 2 ? 'grid-cols-2' : statItems.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}
          >
            {statItems.map((stat: any, idx: number) => (
              <div
                key={stat.id || idx}
                className="text-center space-y-1.5 p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all min-w-0"
              >
                {stat.icon && (
                  <div
                    className="w-10 h-10 mx-auto rounded-xl flex items-center justify-center mb-2"
                    style={{
                      backgroundColor: withAlpha(theme.colors.primary, '15'),
                      color: theme.colors.primary,
                    }}
                  >
                    <Sparkles className="w-5 h-5" />
                  </div>
                )}
                <div
                  className="text-xl sm:text-4xl font-black font-mono truncate"
                  style={{ color: theme.colors.primary }}
                >
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm text-slate-600 font-medium leading-snug truncate">
                  {stat.label}
                </div>
                {stat.description && (
                  <p className="text-[11px] text-slate-400 break-words">{stat.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
        {renderChildren()}
      </div>
    </section>
  );
}

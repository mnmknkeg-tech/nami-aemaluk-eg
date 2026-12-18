'use client';

// // --------------------------------------------------------------- features
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: features

import { ShieldCheck } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderFeatures(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const featuresList = node.props.features || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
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
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight break-words">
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

        {featuresList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuresList.map((feat: any, idx: number) => (
              <div
                key={feat.id || idx}
                className="p-4 sm:p-6 bg-white rounded-2xl border border-slate-200 hover:shadow-lg transition-all duration-300 space-y-3 flex flex-col justify-between"
              >
                <div
                  style={{
                    backgroundColor: withAlpha(theme.colors.primary, '15'),
                    color: theme.colors.primary,
                  }}
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0"
                >
                  {feat.icon ? <ShieldCheck className="w-6 h-6" /> : <span>⭐</span>}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{feat.description}</p>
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

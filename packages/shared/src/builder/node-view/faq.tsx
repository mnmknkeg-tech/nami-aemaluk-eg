'use client';

// // ------------------------------------------------------------------- faq
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: faq

import { FaqItem } from '../FaqItem';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderFaq(s: NodeViewScope) {
  const { node, theme, getComputedStyles, renderChildren } = s;

  const faqItems = node.props.items || node.props.questions || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {(node.props.title || node.props.badge) && (
          <div className="text-center mb-10 space-y-2">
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
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {node.props.subtitle}
              </p>
            )}
          </div>
        )}
        <div className="space-y-3">
          {faqItems.length > 0
            ? faqItems.map((item: any, idx: number) => (
                <FaqItem
                  key={item.id || idx}
                  question={item.question}
                  answer={item.answer}
                  theme={theme}
                />
              ))
            : null}
        </div>
        {renderChildren()}
      </div>
    </section>
  );
}

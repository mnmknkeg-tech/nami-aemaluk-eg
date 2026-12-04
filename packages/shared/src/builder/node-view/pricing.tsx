'use client';

// // ---------------------------------------------------------------- pricing
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: pricing

import { CheckCircle } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderPricing(s: NodeViewScope) {
  const {
    ctx,
    node,
    theme,
    realSubscriptionPlans,
    waLink,
    onSubscribePlan,
    getComputedStyles,
    renderChildren,
  } = s;

  const tiersList = node.props.tiers || [];
  const plansAsTiers = (ctx.realSubscriptionPlans || []).map((p) => ({
    id: p.id,
    title: p.nameAr || p.name,
    description: p.description,
    price: `${p.price} ${p.currency || 'ج.م'}`,
    period:
      p.billingCycle === 'yearly'
        ? 'سنوياً'
        : p.billingCycle === 'quarterly'
          ? '3 شهور'
          : p.billingCycle === 'weekly'
            ? 'أسبوعياً'
            : 'شهرياً',
    features: p.features || [],
    badge: p.isFeatured ? 'الأكثر طلباً' : undefined,
    isPopular: p.isFeatured,
    ctaText: 'اشترك الآن',
  }));

  const tiersToRender = tiersList.length > 0 ? tiersList : plansAsTiers;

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

        {tiersToRender.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {tiersToRender.map((tier: any, idx: number) => {
              const isPopular = Boolean(tier.isPopular || tier.badge);
              return (
                <div
                  key={tier.id || idx}
                  className={`bg-white rounded-2xl border p-5 sm:p-6 flex flex-col justify-between relative transition-all duration-300 ${
                    isPopular
                      ? 'shadow-xl z-10 md:scale-102'
                      : 'border-slate-200 shadow-sm hover:shadow-md'
                  }`}
                  style={
                    isPopular
                      ? {
                          borderColor: theme.colors.primary,
                          boxShadow: `0 0 0 2px ${withAlpha(theme.colors.primary, '30')}`,
                        }
                      : undefined
                  }
                >
                  {tier.badge && (
                    <span
                      className="absolute -top-3 left-1/2 -translate-x-1/2 text-white text-[10px] font-black px-3 py-0.5 rounded-full shadow-md"
                      style={{ backgroundColor: theme.colors.primary }}
                    >
                      {tier.badge}
                    </span>
                  )}

                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{tier.title}</h3>
                      {tier.description && (
                        <p className="text-xs text-slate-500 mt-1">{tier.description}</p>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 py-2">
                      <span
                        style={{ color: theme.colors.primary }}
                        className="text-3xl font-black font-mono"
                      >
                        {tier.price}
                      </span>
                      {tier.period && (
                        <span className="text-xs text-slate-500 font-medium">/{tier.period}</span>
                      )}
                    </div>

                    {tier.features && (
                      <div className="space-y-2.5 pt-4 border-t border-slate-100 text-xs text-slate-700">
                        {tier.features.map((feat: string, fIdx: number) => (
                          <div key={fIdx} className="flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {ctx.onSubscribePlan ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        ctx.onSubscribePlan?.({
                          id: tier.id,
                          title: tier.title,
                          price: tier.price,
                          period: tier.period,
                          features: tier.features,
                        });
                      }}
                      style={{
                        backgroundColor: isPopular ? theme.colors.primary : '#0f172a',
                        borderRadius: theme.radius.lg || '10px',
                      }}
                      className="block w-full mt-6 py-3 text-white font-bold text-xs shadow-xs hover:opacity-90 active:scale-98 transition-all text-center cursor-pointer"
                    >
                      {tier.ctaText || 'اختيار الخطة والبدء'}
                    </button>
                  ) : (
                    <a
                      href={waLink(`مرحبًا، أريد الاشتراك في: ${tier.title || 'الخطة'}`) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        backgroundColor: isPopular ? theme.colors.primary : '#0f172a',
                        borderRadius: theme.radius.lg || '10px',
                      }}
                      className="block w-full mt-6 py-3 text-white font-bold text-xs shadow-xs hover:opacity-90 active:scale-98 transition-all text-center"
                    >
                      {tier.ctaText || 'اختيار الخطة والبدء'}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {renderChildren()}
      </div>
    </section>
  );
}

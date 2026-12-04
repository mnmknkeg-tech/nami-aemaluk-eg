'use client';

// // ---------------------------------------------------------- services-grid
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: services, services-grid

import { CalendarCheck, Sparkles } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderServices(s: NodeViewScope) {
  const { ctx, node, theme, shop, waLink, previewMode, getComputedStyles, renderChildren } = s;

  // Real bookable services win over baked template items — the "احجز"
  // CTA opens the shop's public booking page with real availability.
  const realServices = !ctx.previewMode && ctx.realServices?.length ? ctx.realServices : null;
  const servicesList = realServices ? [] : node.props.services || node.props.items || [];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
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
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">{node.props.title}</h2>
            )}
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {node.props.subtitle}
              </p>
            )}
          </div>
        )}
        {realServices && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {realServices.map((svc) => {
              const href = ctx.shop.slug
                ? `/site/${ctx.shop.slug}/book?service=${encodeURIComponent(svc.id)}`
                : null;
              return (
                <div
                  key={svc.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-lg transition-all space-y-4 flex flex-col group"
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: withAlpha(theme.colors.primary, '15'),
                      color: theme.colors.primary,
                    }}
                  >
                    <CalendarCheck className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-bold text-slate-900 mb-1">{svc.name}</h3>
                    {svc.description && (
                      <p className="text-xs text-slate-500 leading-relaxed">{svc.description}</p>
                    )}
                    <div className="mt-2 flex items-center gap-3 text-xs font-bold text-slate-400">
                      {svc.durationMinutes > 0 && <span>{svc.durationMinutes} دقيقة</span>}
                      {svc.capacity > 1 && <span>حتى {svc.capacity} أفراد</span>}
                    </div>
                    {svc.price > 0 && (
                      <div
                        className="mt-2 font-extrabold text-sm font-mono"
                        style={{ color: theme.colors.primary }}
                      >
                        {svc.price.toLocaleString('en-US')} {svc.currency || 'EGP'}
                      </div>
                    )}
                  </div>
                  {href ? (
                    <a
                      href={href}
                      style={{
                        backgroundColor: theme.colors.primary,
                        borderRadius: theme.radius.lg,
                      }}
                      className="block w-full py-2.5 text-white font-bold text-xs text-center hover:opacity-90 active:scale-98 transition-all"
                    >
                      احجز الآن
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
        {!realServices && servicesList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {servicesList.map((svc: any, idx: number) => {
              const href = waLink(`مرحبًا، أريد الاستفسار عن خدمة: ${svc.title || ''}`) || '#';
              return (
                <div
                  key={svc.id || idx}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-lg transition-all space-y-4 flex flex-col group"
                >
                  {svc.image ? (
                    <img
                      src={svc.image}
                      alt={svc.title}
                      className="w-full h-36 object-cover rounded-xl"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: withAlpha(theme.colors.primary, '15'),
                        color: theme.colors.primary,
                      }}
                    >
                      <Sparkles className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1">
                    <h3 className="text-base font-bold text-slate-900 mb-1">{svc.title}</h3>
                    {svc.description && (
                      <p className="text-xs text-slate-500 leading-relaxed">{svc.description}</p>
                    )}
                    {svc.price && (
                      <div
                        className="mt-2 font-extrabold text-sm font-mono"
                        style={{ color: theme.colors.primary }}
                      >
                        {svc.price}
                      </div>
                    )}
                  </div>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      backgroundColor: theme.colors.primary,
                      borderRadius: theme.radius.lg,
                    }}
                    className="block w-full py-2.5 text-white font-bold text-xs text-center hover:opacity-90 active:scale-98 transition-all"
                  >
                    {svc.ctaText || 'احجز الآن'}
                  </a>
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

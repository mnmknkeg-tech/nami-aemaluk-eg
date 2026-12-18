'use client';

// // --------------------------------------------------------------- products
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: products

import { PublishedProductCard } from '../PublishedProductCard';
import {
  productGridClass as productGridClassName,
  resolveProductCardOptions,
} from '../productCard';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderProducts(s: NodeViewScope) {
  const {
    ctx,
    node,
    theme,
    shop,
    realProducts,
    waLink,
    onAddToCart,
    boundProducts,
    getComputedStyles,
    renderChildren,
  } = s;

  const productsList = boundProducts;
  const cardOptions = resolveProductCardOptions(node.props as any);
  const cardCtx = {
    theme: { colors: { primary: theme.colors.primary, accent: theme.colors.accent } },
    realProducts: realProducts as any,
    waLink,
    onAddToCart: ctx.onAddToCart as any,
    siteSlug: shop.slug,
  };
  return (
    <section
      id={node.id}
      data-builder-node-id={node.id}
      data-section="products"
      style={getComputedStyles()}
      className="transition-all"
    >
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

        {productsList.length > 0 && (
          <div className={`${productGridClassName(cardOptions)} gap-4 sm:gap-6`}>
            {productsList.map((prod, idx) => (
              <PublishedProductCard
                key={prod.id || idx}
                item={prod}
                index={idx}
                builderNodeId={node.id}
                sectionProps={node.props as any}
                ctx={cardCtx}
              />
            ))}
          </div>
        )}

        {productsList.length === 0 && (
          <div className="text-center py-14 text-slate-400 font-bold">
            لا توجد منتجات متاحة حالياً
          </div>
        )}

        {/* Visual children are allowed inside Products; tree normalization
                detaches nested Products nodes so catalog cards cannot repeat. */}
        {renderChildren()}
      </div>
    </section>
  );
}

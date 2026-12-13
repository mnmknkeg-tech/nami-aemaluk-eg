'use client';

// // ------------------------------------------------------------------- grid
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: grid

import { ShoppingBag, ShoppingCart, Zap } from 'lucide-react';
import { formatPrice, withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderGrid(s: NodeViewScope) {
  const { ctx, node, theme, shop, waLink, boundProducts, getComputedStyles, renderChildren } = s;

  if (node.category === 'layout') {
    return (
      <div id={node.id} style={getComputedStyles()} className="transition-all">
        {renderChildren()}
      </div>
    );
  }

  const itemsList = boundProducts;
  const primaryColor = theme.colors.primary;

  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-16">
        {(node.props.title || node.props.subtitle) && (
          <div className="text-center mb-6 sm:mb-12 space-y-2 max-w-2xl mx-auto">
            {node.props.badge && (
              <span
                style={{ backgroundColor: withAlpha(primaryColor, '15'), color: primaryColor }}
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

        {itemsList.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {itemsList.map((item, idx) => {
              const formattedPrice = formatPrice(item.price);
              const orderHref =
                waLink(
                  `مرحبًا، أريد طلب: ${item.title}${formattedPrice ? ` (${formattedPrice})` : ''}`
                ) || '#';

              const productHref = item.id
                ? ctx.shop?.slug
                  ? `/site/${ctx.shop.slug}/product/${item.id}`
                  : `/product/${item.id}`
                : '#';

              return (
                <div
                  key={item.id || idx}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group/card"
                >
                  {item.image && (
                    <a
                      href={productHref}
                      onClick={(e) => {
                        if (item.id) {
                          // فتح صفحة تفاصيل المنتج
                        }
                      }}
                      className="block relative aspect-16/10 overflow-hidden bg-slate-100 group/img cursor-pointer"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className={`w-full h-full object-cover transition-all duration-500 ${
                          item.hoverImage
                            ? 'group-hover/img:scale-105 group-hover/img:opacity-0'
                            : 'group-hover/img:scale-105'
                        }`}
                        loading="lazy"
                      />
                      {item.hoverImage && (
                        <img
                          src={item.hoverImage}
                          alt={`${item.title} - صورة إضافية`}
                          className="absolute inset-0 w-full h-full object-cover transition-all duration-500 opacity-0 scale-100 group-hover/img:opacity-100 group-hover/img:scale-105"
                          loading="lazy"
                        />
                      )}
                      {item.badge && (
                        <span className="absolute top-2.5 right-2.5 bg-slate-900/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-xs z-10 shadow-xs">
                          {item.badge}
                        </span>
                      )}
                    </a>
                  )}

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <a
                          href={productHref}
                          className="text-sm sm:text-base font-bold text-slate-900 line-clamp-1 hover:text-blue-600 transition-colors"
                        >
                          {item.title}
                        </a>
                        <span
                          style={{ color: primaryColor }}
                          className="text-sm sm:text-base font-extrabold font-mono shrink-0"
                        >
                          {formattedPrice}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      <a
                        href={orderHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          backgroundColor: primaryColor,
                          borderRadius: theme.radius.md || '8px',
                        }}
                        className="py-2 px-2.5 text-white font-bold text-xs shadow-xs hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-1"
                      >
                        {node.props.btnIcon === 'ShoppingCart' ? (
                          <ShoppingCart className="w-3.5 h-3.5" />
                        ) : node.props.btnIcon === 'Zap' ? (
                          <Zap className="w-3.5 h-3.5" />
                        ) : (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        )}
                        <span>{node.props.btnText || 'طلب الآن'}</span>
                      </a>

                      <a
                        href={productHref}
                        className="py-2 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all text-center active:scale-98 flex items-center justify-center"
                      >
                        تفاصيل
                      </a>
                    </div>
                  </div>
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

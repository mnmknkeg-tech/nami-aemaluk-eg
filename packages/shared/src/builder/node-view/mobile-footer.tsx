'use client';

// // ------------------------------------------------------- mobile footer bar
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: mobile_footer

import { CartIcon } from '../CartIcon';
import { Home, LayoutGrid, MessageCircle, Phone } from 'lucide-react';
import { isCartVisible, resolveCartIconType } from '../cartPolicy';
import type { NodeViewScope } from './context';

export function renderMobileFooter(s: NodeViewScope) {
  const {
    ctx,
    node,
    website,
    activePage,
    theme,
    shop,
    onNavigatePage,
    waLink,
    onOpenCart,
    cartCount,
  } = s;

  // A fixed bottom navigation bar for phones (hidden on ≥md screens).
  // Buttons come from node.props.buttons; the cart button opens the host
  // app's unified cart drawer when the host wires onOpenCart.
  const rawButtons: string[] = Array.isArray(node.props.buttons)
    ? node.props.buttons
    : ['home', 'products', 'cart', 'whatsapp'];
  const barBg = node.props.bgColor || '#0f172a';
  const activeColor = node.props.accentColor || theme.colors.primary || '#22d3ee';
  const showFooterCart = isCartVisible({
    settings: website.settings?.cart,
    placement: 'floating',
  });
  const footerCartIcon = resolveCartIconType(website.settings?.cart?.iconType);

  const scrollToProducts = () => {
    const el =
      document.querySelector('[data-section="products"]') || document.getElementById('products');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else ctx.onNavigatePage?.(ctx.activePage.id);
  };

  const renderBtn = (key: string) => {
    switch (key) {
      case 'home':
        return (
          <button
            key={key}
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-white/80 hover:text-white transition-colors"
          >
            <Home className="w-5 h-5" />
            <span className="text-[9px] font-bold">الرئيسية</span>
          </button>
        );
      case 'products':
        return (
          <button
            key={key}
            type="button"
            onClick={scrollToProducts}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-white/80 hover:text-white transition-colors"
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[9px] font-bold">المنتجات</span>
          </button>
        );
      case 'cart':
        if (!showFooterCart) return null;
        return (
          <button
            key={key}
            type="button"
            onClick={() => ctx.onOpenCart?.()}
            className="relative flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-white/80 hover:text-white transition-colors"
          >
            <CartIcon iconType={footerCartIcon} className="w-5 h-5" />
            <span className="text-[9px] font-bold">السلة</span>
            {(ctx.cartCount || 0) > 0 && (
              <span className="absolute top-0 left-1/2 ltr:translate-x-2 rtl:-translate-x-2 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center">
                {ctx.cartCount! > 9 ? '9+' : ctx.cartCount}
              </span>
            )}
          </button>
        );
      case 'whatsapp': {
        const href = waLink(`مرحبًا، أريد التواصل مع ${shop.name || 'المتجر'}`);
        if (!href) return null;
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span className="text-[9px] font-bold">واتساب</span>
          </a>
        );
      }
      case 'phone': {
        if (!shop.phone) return null;
        return (
          <a
            key={key}
            href={`tel:${shop.phone}`}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-white/80 hover:text-white transition-colors"
          >
            <Phone className="w-5 h-5" />
            <span className="text-[9px] font-bold">اتصال</span>
          </a>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div
      id={node.id}
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 backdrop-blur-md"
      style={{ backgroundColor: barBg }}
    >
      <div className="flex items-stretch justify-around pb-[env(safe-area-inset-bottom)]">
        {rawButtons.map(renderBtn)}
      </div>
    </div>
  );
}

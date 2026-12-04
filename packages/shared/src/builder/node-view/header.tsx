'use client';

// // ------------------------------------------------------------------ header
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: header

import React from 'react';
import { ArrowRight, Menu, MessageCircle, Phone, User, X } from 'lucide-react';
import { CartIcon } from '../CartIcon';
import type { ComponentNode } from '../types';
import { getMobileDrawerPages, shouldShowHeaderLoginButton } from '../publishedParity';
import { isCartVisible, resolveCartIconType } from '../cartPolicy';
import { NodeView } from '../NodeView';
import type { NodeViewScope } from './context';

export function renderHeader(s: NodeViewScope) {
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
    isCompactHeader,
    getComputedStyles,
    renderChildren,
    isMobileMenuDrawerOpen,
    setIsMobileMenuDrawerOpen,
  } = s;

  let mobileBrandNode: ComponentNode | undefined;
  for (const childId of node.childrenIds || []) {
    const child = website.components[childId];
    if (!child) continue;
    if (
      child.id.toLowerCase().includes('brand') ||
      child.id.toLowerCase().includes('logo') ||
      child.name?.includes('شعار') ||
      child.name?.includes('هوية')
    ) {
      mobileBrandNode = child;
      break;
    }
    for (const nestedId of child.childrenIds || []) {
      const nested = website.components[nestedId];
      if (
        nested &&
        (nested.id.toLowerCase().includes('brand') ||
          nested.id.toLowerCase().includes('logo') ||
          nested.name?.includes('شعار') ||
          nested.name?.includes('هوية'))
      ) {
        mobileBrandNode = nested;
        break;
      }
    }
    if (mobileBrandNode) break;
  }

  const cartSettings = website.settings?.cart;
  const showCart = isCartVisible({
    settings: cartSettings,
    placement: 'header',
    headerProps: node.props,
    themeHideCart: Boolean((website.theme as any)?.hideCart),
  });
  const iconType = resolveCartIconType(cartSettings?.iconType, node.props.cartIcon);

  // Editor parity: no dead account button when auth is disabled.
  const showLogin = shouldShowHeaderLoginButton(website, node);
  const loginText = (node.props.loginText as string) || 'حسابي';
  const showLoginText = Boolean(node.props.showLoginText);

  const showWhatsapp = Boolean(node.props.showWhatsapp);
  const whatsappNumber = String(node.props.whatsappNumber || shop.phone || '201000000000').replace(
    /[^0-9]/g,
    ''
  );
  const showPhone = Boolean(node.props.showPhone);
  const phoneNumber = String(node.props.phoneNumber || shop.phone || '01000000000');

  const handleLoginClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const loginPage = website.pages.find(
      (p) =>
        p.slug === 'login' ||
        p.id.includes('login') ||
        p.name.includes('تسجيل الدخول') ||
        p.slug === 'auth'
    );
    if (loginPage) {
      onNavigatePage(loginPage.id);
    } else {
      const authSec =
        document.querySelector('[data-type="auth"]') ||
        document.querySelector('#auth-section') ||
        document.querySelector('#comp_auth');
      if (authSec) authSec.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header id={node.id} style={getComputedStyles()} className="relative transition-all">
      {isCompactHeader ? (
        <div className="w-full flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            {mobileBrandNode ? (
              <NodeView nodeId={mobileBrandNode.id} ctx={ctx} />
            ) : shop.logoUrl ? (
              <img
                src={shop.logoUrl}
                alt={shop.name || 'شعار المتجر'}
                className="h-9 w-9 shrink-0 rounded-xl object-cover"
              />
            ) : (
              <div
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black text-white"
                style={{ backgroundColor: theme.colors.primary }}
              >
                {(shop.name || website.name || 'م')[0]}
              </div>
            )}
            {!mobileBrandNode && (
              <span className="min-w-0 truncate text-sm font-black text-slate-900">
                {node.props.title || website.name || shop.name || 'المتجر الإلكتروني'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* WhatsApp Quick Button on Mobile */}
            {showWhatsapp && (
              <a
                href={`https://wa.me/${whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                title="تواصل واتساب"
                className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 transition-colors flex items-center justify-center active:scale-95"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            )}

            {/* Cart Icon Button */}
            {showCart && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  ctx.onOpenCart?.();
                }}
                title="سلة التسوق"
                className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <CartIcon iconType={iconType} className="w-4 h-4 text-emerald-600" />
                {(ctx.cartCount || 0) > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 bg-red-500 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs">
                    {ctx.cartCount! > 99 ? '99+' : ctx.cartCount}
                  </span>
                )}
              </button>
            )}

            {/* Account / Login Icon Button */}
            {showLogin && (
              <button
                type="button"
                onClick={handleLoginClick}
                title="تسجيل الدخول / حسابي"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <User className="w-4 h-4 text-slate-700" />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsMobileMenuDrawerOpen(true);
              }}
              title="القائمة الرئيسية"
              className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors flex items-center justify-center active:scale-95"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {isMobileMenuDrawerOpen && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setIsMobileMenuDrawerOpen(false);
              }}
              className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-4/5 max-w-xs h-full bg-white text-slate-900 shadow-2xl flex flex-col justify-between p-5 animate-in slide-in-from-right duration-300 overflow-y-auto text-right"
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-xl text-white flex items-center justify-center font-bold text-sm shadow-xs"
                        style={{ backgroundColor: theme.colors.primary }}
                      >
                        {shop.logoUrl ? (
                          <img
                            src={shop.logoUrl}
                            alt={shop.name}
                            className="w-8 h-8 rounded-xl object-cover"
                          />
                        ) : (
                          (shop.name || 'م')[0]
                        )}
                      </div>
                      <span className="font-black text-sm text-slate-900 truncate max-w-[140px]">
                        {shop.name || 'المتجر'}
                      </span>
                    </div>
                    <button
                      onClick={() => setIsMobileMenuDrawerOpen(false)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                      صفحات الموقع
                    </span>
                    {/* Editor parity: standalone/hidden pages stay out of the menu. */}
                    {getMobileDrawerPages(website).map((p) => {
                      const isActive = p.id === activePage.id;
                      return (
                        <button
                          key={p.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigatePage(p.id);
                            setIsMobileMenuDrawerOpen(false);
                          }}
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold transition-all text-right ${
                            isActive ? 'text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                          style={isActive ? { backgroundColor: theme.colors.primary } : undefined}
                        >
                          <span>{p.name}</span>
                          <ArrowRight
                            className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'} rtl:rotate-180`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Customer Account / Login Link in Drawer */}
                  {showLogin && (
                    <div className="pt-2 pb-1 border-t border-slate-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const loginPage = website.pages.find(
                            (p) =>
                              p.slug === 'login' ||
                              p.id.includes('login') ||
                              p.name.includes('تسجيل الدخول') ||
                              p.slug === 'auth'
                          );
                          if (loginPage) {
                            onNavigatePage(loginPage.id);
                          } else {
                            const authSec =
                              document.querySelector('[data-type="auth"]') ||
                              document.querySelector('#auth-section') ||
                              document.querySelector('#comp_auth');
                            if (authSec) authSec.scrollIntoView({ behavior: 'smooth' });
                          }
                          setIsMobileMenuDrawerOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-blue-50/80 hover:bg-blue-100 text-blue-900 text-xs font-bold transition-all text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded-lg text-white flex items-center justify-center shadow-xs"
                            style={{ backgroundColor: theme.colors.primary }}
                          >
                            <User className="w-3.5 h-3.5" />
                          </div>
                          <span>تسجيل الدخول / حسابي</span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180 text-blue-600" />
                      </button>
                    </div>
                  )}

                  {/* Cart Option in Mobile Drawer */}
                  {showCart && (
                    <div className="pt-2 pb-1 border-t border-slate-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          ctx.onOpenCart?.();
                          setIsMobileMenuDrawerOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-all text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                            <CartIcon iconType={iconType} className="w-3.5 h-3.5" />
                          </div>
                          <span>سلة مشتريات المتجر</span>
                        </div>
                        {(ctx.cartCount || 0) > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white">
                            {ctx.cartCount}
                          </span>
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180 text-emerald-600" />
                        )}
                      </button>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      تواصل سريع
                    </span>
                    {shop.phone && waLink(`مرحبًا، أريد الاستفسار عن منتجات ${shop.name}`) && (
                      <a
                        href={waLink(`مرحبًا، أريد الاستفسار عن منتجات ${shop.name}`) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>تواصل عبر واتساب</span>
                      </a>
                    )}
                    {shop.phone && (
                      <a
                        href={`tel:${shop.phone}`}
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>اتصال مباشر</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 text-center">
                  <span className="text-[10px] font-semibold text-slate-400">
                    صنع بكل فخر عبر <strong className="text-blue-600 font-bold">نمّي أعمالك</strong>{' '}
                    ⚡
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex w-full min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1">{renderChildren()}</div>

          {(showCart || showLogin || showWhatsapp || showPhone) && (
            <div className="z-20 flex shrink-0 items-center gap-2 pointer-events-auto">
              {showWhatsapp && (
                <a
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="تواصل عبر واتساب"
                  className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 transition-all flex items-center gap-1.5 cursor-pointer text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span className="hidden xl:inline">واتساب</span>
                </a>
              )}

              {showPhone && (
                <a
                  href={`tel:${phoneNumber}`}
                  title="اتصال هاتفي"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all flex items-center gap-1.5 cursor-pointer text-xs font-bold"
                >
                  <Phone className="w-4 h-4" />
                  <span className="hidden xl:inline">اتصال</span>
                </a>
              )}

              {showCart && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    ctx.onOpenCart?.();
                  }}
                  title="سلة التسوق"
                  className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <CartIcon iconType={iconType} className="w-4 h-4 text-emerald-600" />
                  {(ctx.cartCount || 0) > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 bg-red-500 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs">
                      {ctx.cartCount! > 99 ? '99+' : ctx.cartCount}
                    </span>
                  )}
                </button>
              )}

              {showLogin && (
                <button
                  type="button"
                  onClick={handleLoginClick}
                  title="تسجيل الدخول / حسابي"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer text-xs font-bold active:scale-95"
                >
                  <User className="w-4 h-4 text-slate-700" />
                  {showLoginText && <span>{loginText}</span>}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

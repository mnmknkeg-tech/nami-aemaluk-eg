'use client';

// NodeView — بعد المرحلة 3: غلاف رفيع.
// المنطق الأصلي (الـ prelude + الـ hooks) كما هو حرفيًا؛ كل حالة رندر
// عاشت في ملفها الخاص تحت ./node-view/ والواجهات العامة في ./node-view/context.ts.

import React, { useState } from 'react';
import type { ComponentNode, SiteProduct } from './types';
import { applyThemeVariables } from './codeFiles';
import {
  applyWebsiteBackgroundToPageRoot,
  computeThemeResponsiveNodeStyles,
} from './responsiveStyles';
import { handlePublishedNodeInteraction } from './publishedInteractions';

import { renderHeader } from './node-view/header';
import { renderCustomCode } from './node-view/custom-code';
import { renderHeading } from './node-view/heading';
import { renderParagraph } from './node-view/paragraph';
import { renderButton } from './node-view/button';
import { renderImage } from './node-view/image';
import { renderBadge } from './node-view/badge';
import { renderCard } from './node-view/card';
import { renderProducts } from './node-view/products';
import { renderPricing } from './node-view/pricing';
import { renderAuth } from './node-view/auth';
import { renderFeatures } from './node-view/features';
import { renderHero } from './node-view/hero';
import { renderGrid } from './node-view/grid';
import { renderForm } from './node-view/form';
import { renderFooter } from './node-view/footer';
import { renderTestimonials } from './node-view/testimonials';
import { renderGallery } from './node-view/gallery';
import { renderTeam } from './node-view/team';
import { renderStats } from './node-view/stats';
import { renderFaq } from './node-view/faq';
import { renderContact } from './node-view/contact';
import { renderServices } from './node-view/services';
import { renderDivider } from './node-view/divider';
import { renderSpacer } from './node-view/spacer';
import { renderMobileFooter } from './node-view/mobile-footer';
import { renderWhatsappFloat } from './node-view/whatsapp-float';
import { renderTrustBadges } from './node-view/trust-badges';
import { renderBeforeAfter } from './node-view/before-after';
import { renderPromoBanner } from './node-view/promo-banner';
import { renderUnknownNode } from './node-view/unknown-node';
import type { NodeViewContext, NodeViewScope } from './node-view/context';

// الواجهات العامة تُعاد من نفس المسار القديم حفاظًا على كل المستوردين.
export type {
  NodeViewContext,
  SiteFormBookingPayload,
  SiteBookingSubmitResult,
  SiteAuthenticationPayload,
  SiteAuthenticationResult,
} from './node-view/context';

export const NodeView: React.FC<{ nodeId: string; ctx: NodeViewContext }> = ({ nodeId, ctx }) => {
  const node = ctx.website.components[nodeId];
  if (
    !node ||
    node.isHidden ||
    node.props?.hidden ||
    (ctx.viewport === 'mobile' && node.props?.mobileHidden === true)
  )
    return null;
  return <NodeViewInner node={node} ctx={ctx} />;
};

const NodeViewInner: React.FC<{ node: ComponentNode; ctx: NodeViewContext }> = ({ node, ctx }) => {
  const { website, viewport, activePage, theme } = ctx;

  // Local interactive state (each node instance owns its own state — mirrors
  // the canvas where every ComponentRenderer instance is independent).
  const [openDropdown, setOpenDropdown] = useState(false);
  const [faqOpen, setFaqOpen] = useState(true);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [formBookingNumber, setFormBookingNumber] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isMobileMenuDrawerOpen, setIsMobileMenuDrawerOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');

  const isCompactHeader = viewport !== 'desktop';

  // Compute responsive styles merged by current breakpoint (faithful port).
  // The long page background is painted on the page root itself — exactly like
  // the editor canvas — so an opaque root background cannot hide it after
  // publishing.
  const getComputedStyles = (): React.CSSProperties =>
    applyWebsiteBackgroundToPageRoot(
      // Theme tokens baked into old documents become live CSS variables here,
      // so later theme changes propagate without rewriting every node.
      applyThemeVariables(
        computeThemeResponsiveNodeStyles(node, viewport, theme.typography),
        theme
      ),
      node.id === activePage.rootNodeId,
      website.settings?.background
    );

  const interactiveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handlePublishedNodeInteraction(e, node, ctx);
  };

  const renderChildren = () => {
    if (!node.childrenIds || node.childrenIds.length === 0) return null;
    return node.childrenIds.map((childId) => <NodeView key={childId} nodeId={childId} ctx={ctx} />);
  };

  // Detect nav link nodes targeting the active page (for the active style).
  const isNavNode =
    node.parentId === 'header_nav' ||
    node.parentId === 'tmpl_nav_comp_box' ||
    Boolean(node.props.url) ||
    Boolean(node.props.pageId);

  const isActiveLink = Boolean(
    isNavNode &&
    ((node.props.pageId && node.props.pageId === activePage.id) ||
      (node.props.url &&
        (node.props.url === `/${activePage.slug}` ||
          node.props.url === `#${activePage.slug}` ||
          node.props.url === activePage.slug ||
          (activePage.slug === 'home' &&
            (node.props.url === '/' ||
              node.props.url === '#home' ||
              node.props.url === '/home')))) ||
      (node.props.text && node.props.text.trim() === activePage.name.trim()))
  );

  // Which product list should this section render? Prefer the shop's real
  // catalog so published sites never display leftover template mock items.
  const boundProducts: SiteProduct[] =
    ctx.realProducts.length > 0 ? ctx.realProducts : node.props.products || [];

  const scope: NodeViewScope = {
    ctx,
    node,
    website,
    viewport,
    activePage,
    theme,
    shop: ctx.shop,
    isCompactHeader,
    isNavNode,
    isActiveLink,
    boundProducts,
    getComputedStyles,
    renderChildren,
    interactiveClick,
    realProducts: ctx.realProducts,
    realServices: ctx.realServices,
    realSubscriptionPlans: ctx.realSubscriptionPlans,
    onNavigatePage: ctx.onNavigatePage,
    waLink: ctx.waLink,
    onAddToCart: ctx.onAddToCart,
    onOpenCart: ctx.onOpenCart,
    onSubscribePlan: ctx.onSubscribePlan,
    cartCount: ctx.cartCount,
    previewMode: ctx.previewMode,
    onAuthenticate: ctx.onAuthenticate,
    onSubmitBooking: ctx.onSubmitBooking,
    bookingTrackHref: ctx.bookingTrackHref,
    openDropdown,
    setOpenDropdown,
    faqOpen,
    setFaqOpen,
    formSubmitted,
    setFormSubmitted,
    inputValues,
    setInputValues,
    formBookingNumber,
    setFormBookingNumber,
    formSubmitting,
    setFormSubmitting,
    formError,
    setFormError,
    isMobileMenuDrawerOpen,
    setIsMobileMenuDrawerOpen,
    filterCategory,
    setFilterCategory,
  };

  switch (node.type) {
    // // ------------------------------------------------------------------ header
    case 'header':
      return renderHeader(scope);
    // // ------------------------------------------------------------ custom-code
    case 'custom-code':
      return renderCustomCode(scope);
    // // ---------------------------------------------------------------- heading
    case 'heading':
      return renderHeading(scope);
    // // -------------------------------------------------------------- paragraph
    case 'paragraph':
      return renderParagraph(scope);
    // // ----------------------------------------------------------------- button
    case 'button':
      return renderButton(scope);
    // // ------------------------------------------------------------------ image
    case 'image':
      return renderImage(scope);
    // // ------------------------------------------------------------------ badge
    case 'badge':
      return renderBadge(scope);
    // // ------------------------------------------------------------------- card
    case 'card':
      return renderCard(scope);
    // // --------------------------------------------------------------- products
    case 'products':
      return renderProducts(scope);
    // // ---------------------------------------------------------------- pricing
    case 'pricing':
      return renderPricing(scope);
    // // ---------------------------------------------------------------- auth / login / register
    case 'auth':
    case 'auth_login':
    case 'auth_register':
      return renderAuth(scope);
    // // --------------------------------------------------------------- features
    case 'features':
      return renderFeatures(scope);
    // // ------------------------------------------------------------------- hero
    case 'hero':
      return renderHero(scope);
    // // ------------------------------------------------------------------- grid
    case 'grid':
      return renderGrid(scope);
    // // ------------------------------------------------------------------- form
    case 'form':
      return renderForm(scope);
    // // ----------------------------------------------------------------- footer
    case 'footer':
      return renderFooter(scope);
    // // ------------------------------------------------------------ testimonials
    case 'testimonials':
      return renderTestimonials(scope);
    // // --------------------------------------------------------------- gallery
    case 'gallery':
      return renderGallery(scope);
    // // ------------------------------------------------------------------ team
    case 'team':
      return renderTeam(scope);
    // // ------------------------------------------------------------------ stats
    case 'stats':
      return renderStats(scope);
    // // ------------------------------------------------------------------- faq
    case 'faq':
      return renderFaq(scope);
    // // --------------------------------------------------------- contact-section
    case 'contact':
    case 'contact-section':
      return renderContact(scope);
    // // ---------------------------------------------------------- services-grid
    case 'services':
    case 'services-grid':
      return renderServices(scope);
    // // --------------------------------------------------------------- divider / spacer
    case 'divider':
      return renderDivider(scope);
    // case 'spacer': {
    case 'spacer':
      return renderSpacer(scope);
    // // ------------------------------------------------------- mobile footer bar
    case 'mobile_footer':
      return renderMobileFooter(scope);
    // // ----------------------------------------------------- whatsapp-float button
    case 'whatsapp-float':
    case 'whatsapp_button':
      return renderWhatsappFloat(scope);
    // // ------------------------------------------------------------ trust-badges
    case 'trust-badges':
    case 'trust_badges':
      return renderTrustBadges(scope);
    // // ----------------------------------------------------------- before-after
    case 'before-after':
    case 'before_after':
      return renderBeforeAfter(scope);
    // // ----------------------------------------------------------- promo-banner
    case 'promo-banner':
    case 'promo_banner':
    case 'announcement-bar':
    case 'announcement_bar':
      return renderPromoBanner(scope);
    // default: {
    default:
      return renderUnknownNode(scope);
  }
};

import React from 'react';
import {
  applyWebsiteBackgroundToPageRoot,
  applyThemeVariables,
  computeThemeResponsiveNodeStyles,
  isSafeExternalDestination,
  isSafeExternalUrl,
  resolveWebsiteLinkDestination,
} from '@ray-eg/shared/builder';
import { useBuilder } from '../../context/BuilderContext';
import { ViewportBreakpoint, WebsiteLinkDestination } from '../../types/builder';
import { defaultDesignTokens } from '../../data/themes/defaultTokens';
import { BaseRendererProps } from './renderers/types';
import { HeaderRenderer } from './renderers/HeaderRenderer';
import { HeroRenderer } from './renderers/HeroRenderer';
import { ProductsRenderer } from './renderers/ProductsRenderer';
import { CustomCodeRenderer } from '../code/CustomCodeRenderer';
import { PricingRenderer } from './renderers/PricingRenderer';
import { AuthRenderer } from './renderers/AuthRenderer';
import { FeaturesRenderer } from './renderers/FeaturesRenderer';
import { FormRenderer } from './renderers/FormRenderer';
import { FooterRenderer } from './renderers/FooterRenderer';
import { FaqRenderer } from './renderers/FaqRenderer';
import { ContactRenderer } from './renderers/ContactRenderer';
import { UtilityRenderers } from './renderers/UtilityRenderers';
import { BasicElementsRenderer } from './renderers/BasicElementsRenderer';
import { handleCanvasNodeClick } from './canvasSelection';

export interface ComponentRendererProps {
  nodeId: string;
  isInteractivePreview?: boolean;
  overrideViewport?: ViewportBreakpoint;
}

export const ComponentRenderer: React.FC<ComponentRendererProps> = ({
  nodeId,
  isInteractivePreview = false,
  overrideViewport,
}) => {
  const {
    // Render from the PREVIEW composite (saved website + unsaved code drafts)
    // so the canvas shows merchant code changes live, before saving.
    previewWebsite: website,
    selectedNodeId,
    hoveredNodeId,
    selectNode,
    setHoveredNode,
    viewport,
    activePage,
    switchPage,
    cartCount,
    setIsCartOpen,
    addToCart,
  } = useBuilder();

  const currentViewport = overrideViewport || viewport;
  const node = website.components[nodeId];
  const isPageRoot = nodeId === (activePage?.rootNodeId ?? null);
  // The page ROOT is the page itself — immune to hiding. A hidden root used
  // to blank the whole canvas (behind the "empty page" hero) while the layers
  // tree still listed every section, which read as lost content.
  const hiddenOnViewport =
    !isPageRoot && currentViewport === 'mobile' && node?.props?.mobileHidden === true;
  const isEffectivelyHidden = Boolean(
    node && !isPageRoot && (node.isHidden || node.props?.hidden || hiddenOnViewport)
  );
  if (!node || isEffectivelyHidden) {
    // Blank-canvas fallback: render a starting hero so the canvas is never
    // empty. This fires when the page has NO renderable tree at all — a
    // missing root (fresh shop, template mismatch, cleared config) or a root
    // whose children all point nowhere. The merchant can then add sections.
    if (isPageRoot && (!node || !(node.childrenIds || []).some((id) => website.components[id]))) {
      return (
        <div
          id={nodeId}
          style={{
            paddingTop: '80px',
            paddingBottom: '80px',
            paddingLeft: '24px',
            paddingRight: '24px',
            backgroundColor:
              website.theme?.colors?.background || defaultDesignTokens.colors.background,
            color: website.theme?.colors?.textPrimary || defaultDesignTokens.colors.textPrimary,
            fontFamily:
              website.theme?.typography?.fontBody || defaultDesignTokens.typography.fontBody,
            textAlign: 'center',
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <h1
            style={{
              fontSize: '28px',
              fontWeight: '700',
              marginBottom: '12px',
              color: website.theme?.colors?.textPrimary || defaultDesignTokens.colors.textPrimary,
            }}
          >
            {website.name || 'موقعي الجديد'}
          </h1>
          <p
            style={{
              fontSize: '16px',
              color:
                website.theme?.colors?.textSecondary || defaultDesignTokens.colors.textSecondary,
              maxWidth: '600px',
              margin: '0 auto 24px',
            }}
          >
            ابدأ بإضافة الأقسام والمنتجات من القائمة الجانبية لبناء موقعك.
          </p>
          <button
            onClick={() => selectNode(null)}
            style={{
              backgroundColor: website.theme?.colors?.primary || defaultDesignTokens.colors.primary,
              color: '#ffffff',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            إضافة قسم أول
          </button>
        </div>
      );
    }
    return null;
  }

  const isSelected = selectedNodeId === node.id && !isInteractivePreview;
  const isHovered = hoveredNodeId === node.id && !isSelected && !isInteractivePreview;

  // Compute responsive styles merged by current breakpoint. Theme tokens baked
  // into node styles resolve to live CSS variables (parity with the published
  // site renderer).
  const getComputedStyles = (): React.CSSProperties =>
    applyWebsiteBackgroundToPageRoot(
      applyThemeVariables(
        computeThemeResponsiveNodeStyles(node, currentViewport, website.theme?.typography),
        website.theme
      ),
      node.id === activePage?.rootNodeId,
      website.settings?.background
    );

  // Smart Navigation and Action handler for preview mode
  const handleInteraction = (
    e: React.MouseEvent,
    overrideUrl?: string,
    overridePageId?: string,
    _overrideText?: string,
    overrideDestination?: WebsiteLinkDestination
  ) => {
    if (!isInteractivePreview) return;

    const source: Record<string, any> = {
      ...node.props,
      ...(overrideUrl !== undefined ? { url: overrideUrl } : {}),
      ...(overridePageId !== undefined ? { pageId: overridePageId } : {}),
    };
    const destination =
      overrideDestination ||
      source.destination ||
      node.destination ||
      resolveWebsiteLinkDestination(website, source);
    if (destination?.type === 'none') return;
    if (destination) {
      e.preventDefault();
      e.stopPropagation();
      if (destination.type === 'external') {
        if (!isSafeExternalDestination(destination)) return;
        window.open(destination.url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (destination.type === 'whatsapp') return;
      if (destination.type === 'order') {
        setIsCartOpen(true);
        return;
      }
      const targetPageId = destination.pageId;
      if (!targetPageId) return;
      if (targetPageId !== activePage.id) switchPage(targetPageId);
      if (destination.type === 'section' || destination.type === 'booking') {
        const scrollToSection = () => {
          if (!destination.sectionId) return;
          document
            .getElementById(destination.sectionId)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        if (targetPageId === activePage.id) scrollToSection();
        else window.setTimeout(scrollToSection, 0);
      }
      return;
    }

    const url = (
      overrideUrl ??
      node.props.url ??
      node.props.href ??
      node.props.link ??
      node.props.linkUrl ??
      node.props.targetUrl ??
      ''
    ).trim();

    const pageId = (
      overridePageId ??
      node.props.pageId ??
      node.props.targetPage ??
      node.props.targetPageId ??
      ''
    ).trim();

    const text = (
      _overrideText ??
      node.props.text ??
      node.props.title ??
      node.props.label ??
      ''
    ).trim();

    // 1. Explicit Page ID Match
    if (pageId) {
      const pageMatch = website.pages.find((p) => p.id === pageId || p.slug === pageId);
      if (pageMatch) {
        e.preventDefault();
        e.stopPropagation();
        switchPage(pageMatch.id);
        return;
      }
    }

    // 2. URL / Anchor Link Processing
    if (url) {
      if (url.startsWith('#')) {
        const anchorName = url.replace(/^#+/, '').trim().toLowerCase();

        // Check if this anchor maps to a dedicated page
        const matchedPage = website.pages.find(
          (p) =>
            p.slug.toLowerCase() === anchorName ||
            p.id.toLowerCase() === anchorName ||
            p.id.toLowerCase() === `page_${anchorName}` ||
            (anchorName.includes('service') && p.slug.includes('service')) ||
            (anchorName.includes('contact') && p.slug.includes('contact')) ||
            (anchorName.includes('about') && p.slug.includes('about'))
        );

        if (matchedPage && matchedPage.id !== activePage.id) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(matchedPage.id);
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        const targetElement =
          document.getElementById(anchorName) ||
          document.getElementById(`gen_${anchorName}`) ||
          document.getElementById(`comp_${anchorName}`) ||
          document.getElementById(`tmpl_${anchorName}`) ||
          document.querySelector(`[id*="${anchorName}"]`);

        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      const cleanSlug = url
        .replace(/^[#/]+/, '')
        .toLowerCase()
        .trim();
      const pageBySlug = website.pages.find(
        (p) =>
          p.slug.toLowerCase() === cleanSlug ||
          p.id.toLowerCase() === cleanSlug ||
          p.id.toLowerCase() === `page_${cleanSlug}` ||
          p.name.trim().toLowerCase() === cleanSlug
      );

      if (pageBySlug && pageBySlug.id !== activePage.id) {
        e.preventDefault();
        e.stopPropagation();
        switchPage(pageBySlug.id);
        return;
      }

      if (isSafeExternalUrl(url)) {
        e.preventDefault();
        e.stopPropagation();
        window.open(url, '_blank', 'noopener,noreferrer');
        return;
      }
    }

    // 3. Keyword / Text Mapping for Pages and Sections
    if (text && node.props.allowLegacyLabelNavigation === true) {
      const pageByExactName = website.pages.find((p) => p.name.trim() === text);
      if (pageByExactName && activePage.id !== pageByExactName.id) {
        e.preventDefault();
        e.stopPropagation();
        switchPage(pageByExactName.id);
        return;
      }

      const lowerText = text.toLowerCase();

      // Home
      if (lowerText.includes('رئيسية') || lowerText.includes('home')) {
        const home = website.pages.find(
          (p) => p.slug === 'home' || p.id === 'page_home' || p.metadata?.isHomePage
        );
        if (home) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(home.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      // Services / Products / Menu / Pricing / Fleet / Catalog
      if (
        lowerText.includes('خدمات') ||
        lowerText.includes('منتجات') ||
        lowerText.includes('منيو') ||
        lowerText.includes('قائمة') ||
        lowerText.includes('أصناف') ||
        lowerText.includes('وجبات') ||
        lowerText.includes('عربيات') ||
        lowerText.includes('سيارات') ||
        lowerText.includes('باقات') ||
        lowerText.includes('اشتراك') ||
        lowerText.includes('عضويات') ||
        lowerText.includes('مشاريع') ||
        lowerText.includes('وحدات') ||
        lowerText.includes('شقق') ||
        lowerText.includes('فلل') ||
        lowerText.includes('أسعار') ||
        lowerText.includes('تسوق') ||
        lowerText.includes('متجر') ||
        lowerText.includes('عروض') ||
        lowerText.includes('خصومات')
      ) {
        const targetPage = website.pages.find(
          (p) =>
            p.id === 'page_services' ||
            p.slug === 'services' ||
            p.slug === 'menu' ||
            p.slug === 'products' ||
            p.slug === 'catalog' ||
            p.name.includes('خدمات') ||
            p.name.includes('منتجات') ||
            p.name.includes('منيو') ||
            p.name.includes('عروض')
        );
        if (targetPage && targetPage.id !== activePage.id) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(targetPage.id);
          return;
        }
        const sec =
          document.querySelector('[id*="items"]') ||
          document.querySelector('[id*="grid"]') ||
          document.querySelector('[id*="menu"]') ||
          document.querySelector('[id*="product"]') ||
          document.querySelector('[id*="service"]') ||
          document.querySelector('[id*="pricing"]');
        if (sec) {
          e.preventDefault();
          e.stopPropagation();
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }

      // About / Story / Trainers / Reviews / Features
      if (
        lowerText.includes('من نحن') ||
        lowerText.includes('عن الشركة') ||
        lowerText.includes('عن المنشأة') ||
        lowerText.includes('قصتنا') ||
        lowerText.includes('كباتن') ||
        lowerText.includes('مدرب') ||
        lowerText.includes('فريق') ||
        lowerText.includes('أطباء') ||
        lowerText.includes('آراء') ||
        lowerText.includes('تقييم') ||
        lowerText.includes('ذواقة') ||
        lowerText.includes('عملاء') ||
        lowerText.includes('مميزات') ||
        lowerText.includes('لماذا')
      ) {
        const targetPage = website.pages.find(
          (p) =>
            p.id === 'page_about' ||
            p.slug === 'about' ||
            p.name.includes('من نحن') ||
            p.name.includes('قصت')
        );
        if (targetPage && targetPage.id !== activePage.id) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(targetPage.id);
          return;
        }
        const sec =
          document.querySelector('[id*="feature"]') ||
          document.querySelector('[id*="review"]') ||
          document.querySelector('[id*="testimonial"]') ||
          document.querySelector('[id*="about"]') ||
          document.querySelector('[id*="team"]');
        if (sec) {
          e.preventDefault();
          e.stopPropagation();
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }

      // Contact / Book / Table / Consultation / Branches / Schedule / Form
      if (
        lowerText.includes('تواصل') ||
        lowerText.includes('اتصل') ||
        lowerText.includes('حجز') ||
        lowerText.includes('احجز') ||
        lowerText.includes('طاولة') ||
        lowerText.includes('كشف') ||
        lowerText.includes('موعد') ||
        lowerText.includes('جلسة') ||
        lowerText.includes('استشارة') ||
        lowerText.includes('فروع') ||
        lowerText.includes('ساعات العمل') ||
        lowerText.includes('جدول')
      ) {
        const targetPage = website.pages.find(
          (p) =>
            p.id === 'page_contact' ||
            p.slug === 'contact' ||
            p.name.includes('تواصل') ||
            p.name.includes('حجز')
        );
        if (targetPage && targetPage.id !== activePage.id) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(targetPage.id);
          return;
        }
        const sec =
          document.querySelector('[id*="form"]') ||
          document.querySelector('[id*="contact"]') ||
          document.querySelector('[id*="book"]') ||
          document.querySelector('[id*="table"]') ||
          document.querySelector('[id*="consultation"]');
        if (sec) {
          e.preventDefault();
          e.stopPropagation();
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }

      // Login / Account
      if (
        lowerText.includes('دخول') ||
        lowerText.includes('حسابي') ||
        lowerText.includes('تسجيل')
      ) {
        const loginPage = website.pages.find(
          (p) => p.slug === 'login' || p.id.includes('login') || p.name.includes('تسجيل')
        );
        if (loginPage && loginPage.id !== activePage.id) {
          e.preventDefault();
          e.stopPropagation();
          switchPage(loginPage.id);
          return;
        }
      }
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    handleCanvasNodeClick(e, {
      nodeId: node.id,
      isInteractivePreview,
      selectNode,
      handleInteraction,
    });
  };

  const handleMouseEnter = (e: React.MouseEvent) => {
    if (isInteractivePreview) return;
    e.stopPropagation();
    setHoveredNode(node.id);
  };

  const handleMouseLeave = () => {
    if (isInteractivePreview) return;
    setHoveredNode(null);
  };

  const outlineClass = isInteractivePreview
    ? ''
    : isSelected
      ? 'ring-2 ring-blue-600 ring-offset-2 relative z-20'
      : isHovered
        ? 'ring-1 ring-blue-300 ring-offset-1 relative'
        : '';

  const renderChildren = () => {
    if (!node.childrenIds || node.childrenIds.length === 0) return null;
    return node.childrenIds.map((childId) => (
      <ComponentRenderer
        key={childId}
        nodeId={childId}
        isInteractivePreview={isInteractivePreview}
        overrideViewport={overrideViewport}
      />
    ));
  };

  const baseProps: BaseRendererProps = {
    node,
    website,
    currentViewport,
    isInteractivePreview,
    outlineClass,
    getComputedStyles,
    handleClick,
    handleMouseEnter,
    handleMouseLeave,
    renderChildren,
    handleInteraction,
    switchPage,
    activePageId: activePage.id,
    overrideViewport,
  };

  // Delegate rendering by component type
  if (node.customCode?.enabled) {
    return (
      <div
        id={nodeId}
        style={getComputedStyles()}
        className={`cursor-pointer transition-all ${outlineClass}`}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <CustomCodeRenderer node={node} isInteractivePreview={isInteractivePreview} />
        {/* Parity with the type-switch branch below: pre-normalization states
            can still carry children — dropping them made the canvas differ
            from the published render. */}
        {renderChildren()}
      </div>
    );
  }

  switch (node.type) {
    case 'header':
      return <HeaderRenderer {...baseProps} cartCount={cartCount} setIsCartOpen={setIsCartOpen} />;

    case 'hero':
      return <HeroRenderer {...baseProps} />;

    case 'container':
      // Root container of a page: renders children only; if empty, show
      // the editor empty state so the merchant knows they are in a blank canvas
      // and can add sections/text/images/etc.
      if (!node.childrenIds || node.childrenIds.length === 0) {
        return (
          <div
            id={nodeId}
            style={getComputedStyles()}
            dir="rtl"
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="max-w-xl text-slate-400">
                <p className="text-sm font-medium mb-1">الكانفاس فارغ حالياً</p>
                <p className="text-xs text-slate-300">
                  ابدأ بإضافة أقسام، نصوص، صور أو روابط من القائمة الجانبية لبناء موقعك.
                </p>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div
          id={nodeId}
          style={getComputedStyles()}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {node.childrenIds.map((childId) => (
            <ComponentRenderer
              key={childId}
              nodeId={childId}
              isInteractivePreview={isInteractivePreview}
              overrideViewport={overrideViewport}
            />
          ))}
        </div>
      );

    case 'products':
      return <ProductsRenderer {...baseProps} addToCart={addToCart} />;

    case 'pricing':
      return <PricingRenderer {...baseProps} />;

    case 'auth':
    case 'auth_login':
    case 'auth_register':
      return <AuthRenderer {...baseProps} />;

    case 'features':
      return <FeaturesRenderer {...baseProps} />;

    case 'form':
      return <FormRenderer {...baseProps} />;

    case 'footer':
      return <FooterRenderer {...baseProps} />;

    case 'faq':
      return <FaqRenderer {...baseProps} />;

    case 'contact':
    case 'contact-section':
      return <ContactRenderer {...baseProps} />;

    case 'testimonials':
    case 'gallery':
    case 'team':
    case 'stats':
    case 'services':
    case 'services-grid':
    case 'spacer':
    case 'divider':
    case 'trust-badges':
    case 'trust_badges':
    case 'before-after':
    case 'before_after':
    case 'promo-banner':
    case 'promo_banner':
    case 'announcement-bar':
    case 'announcement_bar':
    case 'whatsapp-float':
    case 'whatsapp_button':
    case 'mobile_footer':
      return <UtilityRenderers {...baseProps} />;

    case 'navigation': {
      return (
        <div
          id={nodeId}
          style={getComputedStyles()}
          className={`cursor-pointer transition-all ${outlineClass}`}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {renderChildren()}
        </div>
      );
    }

    case 'custom-code': {
      return (
        <div
          id={nodeId}
          style={getComputedStyles()}
          className={`cursor-pointer transition-all ${outlineClass}`}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <CustomCodeRenderer node={node} isInteractivePreview={isInteractivePreview} />
          {renderChildren()}
        </div>
      );
    }

    default:
      return (
        <BasicElementsRenderer
          {...baseProps}
          cartCount={cartCount}
          setIsCartOpen={setIsCartOpen}
          addToCart={addToCart}
        />
      );
  }
};

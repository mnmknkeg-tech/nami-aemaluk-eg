import {
  AddPageOptions,
  ComponentNode,
  DropdownSubItem,
  Page,
  PagePlacementMode,
  Website,
} from '../../types/builder';
import { loadSectionTemplate } from '../../data/registry';
import { createTemplateMobileStyles, createUniqueBuilderId } from '../builderUtils';

/**
 * Builder pages become real URLs (/{slug}/{pageSlug}) on the published
 * storefront. These path segments are owned by dedicated storefront routes
 * (checkout, booking, tracking, platform internals) and must never be taken
 * by a page slug — otherwise the merchant's page URL silently opens the
 * wrong screen.
 */
const RESERVED_PAGE_SLUGS = new Set([
  'checkout',
  'book',
  'bookings',
  'track',
  'product',
  'api',
  'site',
  'admin',
  'assets',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
]);

/**
 * Shared navigation-placement machinery for addPage / duplicatePage. Adds a nav
 * link (or dropdown item) pointing at the new page inside every navigation
 * container across ALL page roots — including the new page's own cloned
 * header — so the page is reachable from the published site immediately.
 */
export const applyNavigationPlacement = (
  components: Record<string, ComponentNode>,
  pageRootIds: string[],
  opts: {
    newPageId: string;
    navText: string;
    slug: string;
    placement: PagePlacementMode;
    parentNavId?: string;
    dropdownDescription?: string;
    dropdownBadge?: string;
  }
) => {
  const usedIds = new Set(Object.keys(components));
  if (opts.placement === 'header_direct' || opts.placement === 'header_and_footer') {
    const navContainerIds = new Set<string>();
    const visitForNavigation = (id: string, seen = new Set<string>()) => {
      if (seen.has(id)) return;
      seen.add(id);
      const candidate = components[id];
      if (!candidate) return;
      if (
        Array.isArray(candidate.childrenIds) &&
        (id === 'header_nav' ||
          id.toLowerCase().includes('nav') ||
          candidate.category === 'navigation')
      ) {
        navContainerIds.add(id);
      }
      candidate.childrenIds?.forEach((childId: string) => visitForNavigation(childId, seen));
    };
    pageRootIds.forEach((pageRootId) => visitForNavigation(pageRootId));
    if (navContainerIds.size === 0 && components['header_nav']) navContainerIds.add('header_nav');
    for (const navContainerId of navContainerIds) {
      const navLinkId = createUniqueBuilderId('nav_link', usedIds);
      const headerNav = components[navContainerId];
      if (!headerNav) continue;
      components[navLinkId] = {
        id: navLinkId,
        name: `رابط ${opts.navText}`,
        type: 'paragraph',
        category: 'typography',
        parentId: 'header_nav',
        childrenIds: [],
        props: {
          text: opts.navText,
          url: `/${opts.slug}`,
          pageId: opts.newPageId,
          destination: { type: 'page', pageId: opts.newPageId },
        },
        styles: {
          desktop: {
            fontSize: '15px',
            fontWeight: '500',
            textColor: '#475569',
          },
        },
      };
      components[navContainerId] = {
        ...headerNav,
        childrenIds: [...headerNav.childrenIds, navLinkId],
      };
    }
  } else if (opts.placement === 'header_dropdown') {
    const targetParentNavId = opts.parentNavId || 'nav_link_2';
    const targetNavNode = components[targetParentNavId];
    if (targetNavNode) {
      const existingDropdownItems: DropdownSubItem[] = targetNavNode.props.dropdownItems || [];
      const newDropdownItem: DropdownSubItem = {
        id: createUniqueBuilderId('sub', usedIds),
        title: opts.navText,
        description: opts.dropdownDescription || `تصفح تفاصيل ومحتوى ${opts.navText}`,
        url: `/${opts.slug}`,
        pageId: opts.newPageId,
        destination: { type: 'page', pageId: opts.newPageId },
        badge: opts.dropdownBadge || undefined,
      };
      components[targetParentNavId] = {
        ...targetNavNode,
        props: {
          ...targetNavNode.props,
          hasDropdown: true,
          dropdownItems: [...existingDropdownItems, newDropdownItem],
        },
      };
    }
  }
};

/**
 * Pure core of the builder addPage flow: normalizes AddPageOptions, generates
 * unique page/root/slug ids, clones header/footer subtrees, assembles the
 * selected page-template sections, wires navigation placement across all page
 * roots and returns the complete next Website plus the ids the hook needs for
 * its history/state updates. No React state is touched here — the hook keeps
 * owning recordHistory/setActivePageId/setSelectedNodeId. `currentWebsite` is
 * the fresh website snapshot (websiteRef ?? prop) while `renderWebsite` is the
 * render-time prop whose settings the template branches read, mirroring the
 * original hook behavior exactly.
 */
export interface AddedPageResult {
  website: Website;
  pageId: string;
  rootId: string;
  pageName: string;
  placementLabel: string;
}

export const buildAddedPageWebsite = (
  currentWebsite: Website,
  renderWebsite: Website,
  nameOrOptions: string | AddPageOptions,
  maybeSlug?: string,
  extraOptions?: Partial<AddPageOptions>
): AddedPageResult => {
  let options: AddPageOptions;
  if (typeof nameOrOptions === 'string') {
    options = {
      name: nameOrOptions,
      slug: maybeSlug || nameOrOptions.toLowerCase().replace(/\s+/g, '-'),
      placement: extraOptions?.placement || 'header_direct',
      headerTitle: extraOptions?.headerTitle || nameOrOptions,
      parentNavId: extraOptions?.parentNavId,
      dropdownDescription: extraOptions?.dropdownDescription,
      dropdownBadge: extraOptions?.dropdownBadge,
      includeHeaderFooter: extraOptions?.includeHeaderFooter !== false,
      pageTemplate: extraOptions?.pageTemplate || 'blank',
    };
  } else {
    options = {
      placement: 'header_direct',
      includeHeaderFooter: true,
      pageTemplate: 'blank',
      ...nameOrOptions,
    };
  }

  const {
    name,
    slug,
    placement = 'header_direct',
    headerTitle,
    parentNavId,
    dropdownDescription,
    dropdownBadge,
    includeHeaderFooter = true,
    pageTemplate = 'blank',
  } = options;

  const usedIds = new Set([
    ...currentWebsite.pages.map((page) => page.id),
    ...Object.keys(currentWebsite.components),
  ]);
  const newPageId = createUniqueBuilderId('page', usedIds);
  const rootId = createUniqueBuilderId('root', usedIds);
  const baseSlug = (slug || name).toLowerCase().replace(/\s+/g, '-');
  const cleanSlug = (() => {
    let candidate = baseSlug;
    let suffix = 2;
    while (
      currentWebsite.pages.some((page) => page.slug === candidate) ||
      RESERVED_PAGE_SLUGS.has(candidate)
    ) {
      candidate = `${baseSlug}-${suffix++}`;
    }
    return candidate;
  })();
  const newComponents = { ...currentWebsite.components };
  const cloneSubtree = (
    sourceId: string,
    parentId: string | null,
    path = new Set<string>()
  ): string | null => {
    const source = currentWebsite.components[sourceId];
    if (!source || path.has(sourceId)) return null;
    const clonedId = createUniqueBuilderId('page_component', usedIds);
    const nextPath = new Set(path).add(sourceId);
    const clonedChildren: string[] = [];
    const clonedProps = { ...(source.props || {}) };
    if (
      source.type === 'button' &&
      (source.id === 'header_cta_btn' ||
        source.id === 'gen_header_cta' ||
        source.id.endsWith('_cta') ||
        source.id.toLowerCase().includes('cta') ||
        source.id.toLowerCase().includes('action') ||
        Boolean(source.parentId?.toLowerCase().includes('header')))
    ) {
      clonedProps.headerCta = true;
    }
    newComponents[clonedId] = {
      ...source,
      id: clonedId,
      parentId,
      childrenIds: clonedChildren,
      props: clonedProps,
    };
    for (const childId of source.childrenIds || []) {
      const childCloneId = cloneSubtree(childId, clonedId, nextPath);
      if (childCloneId) clonedChildren.push(childCloneId);
    }
    return clonedId;
  };

  // A blank page must contain no content sections. Non-blank templates opt
  // into their initial sections below.
  const pageSectionIds: string[] = [];

  // Clones a library section template into the new page with fresh ids and
  // generated mobile styles — the same machinery insertSectionTemplate
  // uses, so one-click pages start with real, professionally structured
  // sections instead of a bare gray hero. A missing template never blocks
  // page creation.
  const appendTemplateSection = (templateId: string) => {
    try {
      const tmpl = loadSectionTemplate(templateId).template;
      const idMap: Record<string, string> = {};
      Object.keys(tmpl.nodes).forEach((origId) => {
        idMap[origId] = createUniqueBuilderId('pg_sec', usedIds);
      });
      Object.values(tmpl.nodes).forEach((node) => {
        const newId = idMap[node.id];
        newComponents[newId] = {
          ...node,
          id: newId,
          parentId: node.parentId ? idMap[node.parentId] : rootId,
          childrenIds: node.childrenIds.map((childId) => idMap[childId]),
          styles: { ...node.styles, mobile: createTemplateMobileStyles(node) },
        };
      });
      pageSectionIds.push(idMap[tmpl.rootNodeId]);
    } catch {
      // Template missing → skip it; the rest of the page still builds.
    }
  };

  if (pageTemplate !== 'blank' && pageTemplate !== 'landing_page') {
    const heroId = createUniqueBuilderId('hero', usedIds);
    pageSectionIds.push(heroId);

    newComponents[heroId] = {
      id: heroId,
      name: `قسم ${name} الترحيبي`,
      type: 'hero',
      category: 'section',
      parentId: rootId,
      childrenIds: [],
      props: {
        badge: dropdownBadge || 'قسم جديد',
        title: name,
        subtitle:
          dropdownDescription ||
          `مرحباً بك في صفحة ${name}. تم إعداد الصفحة وجاهزة للتخصيص الكامل وإضافة المكونات.`,
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: '#f8fafc',
          paddingTop: '70px',
          paddingBottom: '70px',
          borderBottomWidth: '1px',
          borderColor: '#e2e8f0',
        },
      },
    };
  }

  // If catalog grid template selected
  if (pageTemplate === 'catalog_grid') {
    const filterId = createUniqueBuilderId('filter', usedIds);
    const gridId = createUniqueBuilderId('grid', usedIds);
    pageSectionIds.push(filterId, gridId);

    newComponents[filterId] = {
      id: filterId,
      name: 'تبويبات الفلترة والتصنيف',
      type: 'product_filter_tabs',
      category: 'commerce',
      parentId: rootId,
      childrenIds: [],
      props: {
        filters: [
          { id: 'all', label: 'كافة التصنيفات', count: 12 },
          { id: 'featured', label: 'الأكثر طلباً', count: 5 },
          { id: 'offers', label: 'العروض الخاصة', count: 4 },
        ],
        activeFilterId: 'all',
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: '#ffffff',
          paddingTop: '24px',
          paddingBottom: '16px',
        },
      },
    };

    newComponents[gridId] = {
      id: gridId,
      name: 'شبكة المنتجات المعروضة',
      type: 'card',
      category: 'commerce',
      parentId: rootId,
      childrenIds: [],
      props: {
        title: `منتجات ${name}`,
        description: 'تصفح باقة مختارة وعروض حصرية للتسليم الفوري.',
        price: '520,000 ج.م',
        badge: 'جديد',
        image:
          'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=800&auto=format&fit=crop&q=80',
        ctaText: 'طلب فحص وتجربة',
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '24px',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          borderWidth: '1px',
          borderColor: '#e2e8f0',
        },
      },
    };
  }

  // If product page template selected
  if (pageTemplate === 'product_page') {
    const productShowcaseId = createUniqueBuilderId('pdetail', usedIds);
    const specsId = createUniqueBuilderId('pspecs', usedIds);
    pageSectionIds.push(productShowcaseId, specsId);

    newComponents[productShowcaseId] = {
      id: productShowcaseId,
      name: 'عرض وشراء المنتج',
      type: 'card',
      category: 'commerce',
      parentId: rootId,
      childrenIds: [],
      props: {
        title: name,
        description: dropdownDescription || 'تفاصيل ومواصفات المنتج مع الشحن السريع والضمان.',
        price: '450 ج.م',
        badge: 'متاح للطلب الفوري',
        image:
          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80',
        hoverImage:
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
        specs: [
          'ضمان استبدال واسترجاع لمدة 14 يوم',
          'معاينة وفحص المنتج قبل الدفع',
          'شحن سريع لجميع المحافظات',
        ],
        buyButtonText: 'أضف للسلة الآن',
        ctaText: 'اطلب عبر واتساب',
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          maxWidth: '1100px',
          margin: '32px auto',
          padding: '32px',
          backgroundColor: '#ffffff',
          borderRadius: '24px',
          borderWidth: '1px',
          borderColor: '#e2e8f0',
          boxShadow: '0 10px 30px -5px rgba(0, 0, 0, 0.05)',
        },
      },
    };

    newComponents[specsId] = {
      id: specsId,
      name: 'المواصفات والشحن',
      type: 'bento',
      category: 'section',
      parentId: rootId,
      childrenIds: [],
      props: {
        title: 'المواصفات والضمان وتفاصيل التوصيل',
        subtitle: 'جميع المعلومات المعتمدة للطلب والشحن وخدمة ما بعد البيع.',
        icon: 'ShieldCheck',
        badge: 'معتمد',
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: '#f8fafc',
          paddingTop: '48px',
          paddingBottom: '48px',
        },
      },
    };
  }

  // Landing page: a complete ready-to-edit promotional page in one click
  // — hero, feature grid, trust stats, testimonials and a closing CTA.
  // This was previously dead code (typed but never implemented), which is
  // exactly why merchants could not assemble landing pages by themselves.
  if (pageTemplate === 'landing_page') {
    appendTemplateSection('hero-minimal-saas');
    appendTemplateSection('features-grid-3');
    appendTemplateSection('stats-counter-bar');
    appendTemplateSection('testimonials-cards-stars');
    appendTemplateSection('cta-banner-gradient');
  }

  // Services page: capabilities + trust numbers (the modal card previously
  // promised this but silently produced a lone hero).
  if (pageTemplate === 'hero_services') {
    appendTemplateSection('features-bento-grid');
    appendTemplateSection('stats-counter-bar');
  }

  // Contact page: quick contact form with business info + WhatsApp
  // (previously also silently produced a lone hero).
  if (pageTemplate === 'contact_form') {
    appendTemplateSection('contact-form-with-info');
  }

  // If login page template selected
  if (pageTemplate === 'login_page') {
    const authSectionId = createUniqueBuilderId('auth_section', usedIds);
    pageSectionIds.length = 0; // Replace default hero with dedicated login section
    pageSectionIds.push(authSectionId);

    newComponents[authSectionId] = {
      id: authSectionId,
      name: 'نموذج تسجيل الدخول المستقل',
      type: 'auth',
      category: 'auth',
      parentId: rootId,
      childrenIds: [],
      props: {
        title: 'تسجيل الدخول إلى حسابك',
        subtitle: 'سجل دخولك لمتابعة طلباتك والاستفادة من العروض والاشتراكات الحصرية',
        layout: 'split',
        defaultTab: 'login',
        allowGuest: renderWebsite.settings?.auth?.allowGuestCheckout !== false,
        perks: [
          'متابعة حالة شحن وتوصيل الطلبات لحظة بلحظة',
          'إدارة وتجديد اشتراكات العضوية بنقرة واحدة',
          'خصومات وعروض أسعار خاصة بالمشتركين فقط',
          'دعم فني واستشارات مخصصة عبر واتساب',
        ],
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: '#f8fafc',
          paddingTop: '60px',
          paddingBottom: '80px',
        },
      },
    };
  }

  // If register page template selected
  if (pageTemplate === 'register_page') {
    const authSectionId = createUniqueBuilderId('auth_section', usedIds);
    pageSectionIds.length = 0; // Replace default hero with dedicated register section
    pageSectionIds.push(authSectionId);

    newComponents[authSectionId] = {
      id: authSectionId,
      name: 'نموذج إنشاء حساب جديد',
      type: 'auth',
      category: 'auth',
      parentId: rootId,
      childrenIds: [],
      props: {
        title: 'إنشاء حساب عميل جديد',
        subtitle: 'انضم إلينا اليوم لتجربة شراء سريعة ومزايا حصرية لأعضائنا',
        layout: 'split',
        defaultTab: 'register',
        allowGuest: renderWebsite.settings?.auth?.allowGuestCheckout !== false,
        perks: [
          'متابعة وتوثيق كافة الفواتير والطلبات',
          'تفعيل فوري للباقات واشتراكات الخدمات',
          'نقاط مكافآت ورصيد ولاء عند كل عملية',
          'أولوية قصوى في معالجة وشحن الشحنات',
        ],
      },
      styles: {
        desktop: {
          display: 'block',
          width: '100%',
          backgroundColor: '#f8fafc',
          paddingTop: '60px',
          paddingBottom: '80px',
        },
      },
    };
  }

  // Booking page: appointment intake for clinics and service centers — a
  // booking form next to working hours, the service grid and a short FAQ.
  // All sections come from the same library insertSectionTemplate offers,
  // so a one-click booking page starts structured and stays fully editable.
  if (pageTemplate === 'booking_page') {
    appendTemplateSection('contact-booking-split');
    appendTemplateSection('eg-working-hours');
    appendTemplateSection('features-grid-3');
    appendTemplateSection('accordion-faq-smooth');
  }

  // Subscriptions page: tiered memberships (gym/club plans) — pricing
  // tiers, a short FAQ answering membership questions and a closing CTA.
  if (pageTemplate === 'subscriptions_page') {
    appendTemplateSection('pricing-3-tiers');
    appendTemplateSection('accordion-faq-smooth');
    appendTemplateSection('cta-banner-gradient');
  }

  // Root children
  const rootChildrenIds: string[] = [];
  if (includeHeaderFooter && newComponents['comp_header']) {
    const headerId = cloneSubtree('comp_header', rootId);
    if (headerId) rootChildrenIds.push(headerId);
  }
  rootChildrenIds.push(...pageSectionIds);
  if (includeHeaderFooter && newComponents['comp_footer']) {
    const footerId = cloneSubtree('comp_footer', rootId);
    if (footerId) rootChildrenIds.push(footerId);
  }

  newComponents[rootId] = {
    id: rootId,
    name: `صفحة ${name}`,
    type: 'container',
    category: 'layout',
    parentId: null,
    childrenIds: rootChildrenIds,
    props: {},
    styles: {
      desktop: {
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        minHeight: '100vh',
        backgroundColor: '#ffffff',
        textColor: '#0f172a',
      },
    },
  };

  // Apply Navigation Placement (shared with duplicatePage)
  const navText = headerTitle || name;
  applyNavigationPlacement(
    newComponents,
    [...currentWebsite.pages.map((page) => page.rootNodeId), rootId],
    {
      newPageId,
      navText,
      slug: cleanSlug,
      placement,
      parentNavId,
      dropdownDescription,
      dropdownBadge,
    }
  );

  const newPage: Page = {
    id: newPageId,
    name,
    slug: cleanSlug,
    rootNodeId: rootId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    metadata: {
      title: `${name} | ${currentWebsite.name}`,
      description: `صفحة ${name} الرسمية في ${currentWebsite.name}`,
      slug: cleanSlug,
      isHomePage: false,
      robots: 'index, follow',
      placement,
      headerTitle: navText,
      parentNavId,
    },
  };

  const newWebsite: Website = {
    ...currentWebsite,
    pages: [...currentWebsite.pages, newPage],
    components: newComponents,
  };

  const placementLabel =
    placement === 'header_direct'
      ? 'في الهيدر مباشرة'
      : placement === 'header_dropdown'
        ? 'داخل قائمة منسدلة بالهيدر'
        : placement === 'header_and_footer'
          ? 'في الهيدر والفوتر'
          : 'صفحة مستقلة';

  return { website: newWebsite, pageId: newPageId, rootId, pageName: name, placementLabel };
};

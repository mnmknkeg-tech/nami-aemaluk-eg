import { useCallback, useMemo } from 'react';
import {
  getPageDestinationReferenceCount,
  removePageDestinationReferences,
  syncPageSlugInDestinations,
} from '@ray-eg/shared/builder';
import {
  AddPageOptions,
  ComponentNode,
  DropdownSubItem,
  Page,
  PageMetadata,
  PagePlacementMode,
  Website,
} from '../../types/builder';
import { createUniqueBuilderId } from '../builderUtils';
import { applyNavigationPlacement, buildAddedPageWebsite } from './addPageOperations';
import { confirmDialog } from '../../components/confirm/confirmStore';

export interface UseBuilderPageOperationsProps {
  website: Website;
  websiteRef?: { current: Website };
  activePageId: string;
  setActivePageId: (id: string) => void;
  setSelectedNodeId: (id: string | null) => void;
  recordHistory: (actionDesc: string, newWebsite: Website) => void;
}

const collectReachableIds = (website: Website, roots: string[]): Set<string> => {
  const reachable = new Set<string>();
  const visit = (id: string) => {
    if (reachable.has(id) || !website.components[id]) return;
    reachable.add(id);
    website.components[id].childrenIds?.forEach(visit);
  };
  roots.forEach(visit);
  return reachable;
};

export const removePageAndOrphans = (currentWebsite: Website, pageId: string): Website => {
  const deletedPage = currentWebsite.pages.find((page) => page.id === pageId);
  if (!deletedPage || currentWebsite.pages.length <= 1) return currentWebsite;
  const newPages = currentWebsite.pages.filter((page) => page.id !== pageId);
  const removedPageReachable = collectReachableIds(currentWebsite, [deletedPage.rootNodeId]);
  const components = { ...currentWebsite.components };
  for (const [id, node] of Object.entries(components)) {
    const childrenIds = (node.childrenIds || []).filter((childId) => {
      const child = components[childId];
      return (
        !(
          child?.destination &&
          'pageId' in child.destination &&
          child.destination.pageId === pageId
        ) &&
        !(
          child?.props?.pageId === pageId ||
          child?.props?.url === `/${deletedPage.slug}` ||
          child?.props?.href === `/${deletedPage.slug}`
        )
      );
    });
    const dropdownItems = Array.isArray(node.props?.dropdownItems)
      ? node.props.dropdownItems.filter((item: DropdownSubItem) => {
          const targetsDeletedPage =
            item.destination && 'pageId' in item.destination && item.destination.pageId === pageId;
          return (
            item.pageId !== pageId && item.url !== `/${deletedPage.slug}` && !targetsDeletedPage
          );
        })
      : undefined;
    if (
      childrenIds.length !== (node.childrenIds || []).length ||
      dropdownItems?.length !== node.props?.dropdownItems?.length
    ) {
      components[id] = {
        ...node,
        childrenIds,
        props: dropdownItems ? { ...node.props, dropdownItems } : node.props,
      };
    }
  }
  const linkedComponents = removePageDestinationReferences(
    { ...currentWebsite, components },
    pageId
  );
  const newWebsite: Website = {
    ...currentWebsite,
    pages: newPages,
    components: linkedComponents,
  };
  const remainingReachable = collectReachableIds(
    newWebsite,
    newPages.map((page) => page.rootNodeId)
  );
  for (const id of removedPageReachable) {
    if (!remainingReachable.has(id)) delete newWebsite.components[id];
  }
  return newWebsite;
};

export const useBuilderPageOperations = ({
  website,
  websiteRef,
  activePageId,
  setActivePageId,
  setSelectedNodeId,
  recordHistory,
}: UseBuilderPageOperationsProps) => {
  const activePage = useMemo(() => {
    return website.pages.find((p) => p.id === activePageId) || website.pages[0];
  }, [website.pages, activePageId]);

  const switchPage = useCallback(
    (pageId: string) => {
      const target = website.pages.find((p) => p.id === pageId);
      if (target) {
        setActivePageId(pageId);
        setSelectedNodeId(target.rootNodeId);
      }
    },
    [website.pages, setActivePageId, setSelectedNodeId]
  );

  const getHeaderDropdownNavItems = useCallback(() => {
    const navContainer = website.components['header_nav'];
    if (!navContainer || !navContainer.childrenIds) return [];

    return navContainer.childrenIds
      .map((cId) => {
        const node = website.components[cId];
        if (!node) return null;
        const title = node.props?.text || node.name || cId;
        const itemsCount = node.props?.dropdownItems?.length || 0;
        return {
          id: cId,
          name: node.name || cId,
          title,
          itemsCount,
          hasDropdown: !!node.props?.hasDropdown,
        };
      })
      .filter(Boolean) as { id: string; name: string; title: string; itemsCount: number }[];
  }, [website.components]);

  const addPage = useCallback(
    (
      nameOrOptions: string | AddPageOptions,
      maybeSlug?: string,
      extraOptions?: Partial<AddPageOptions>
    ) => {
      const currentWebsite = websiteRef?.current ?? website;
      const result = buildAddedPageWebsite(
        currentWebsite,
        website,
        nameOrOptions,
        maybeSlug,
        extraOptions
      );
      recordHistory(
        `إضافة صفحة جديدة (${result.pageName}) - [${result.placementLabel}]`,
        result.website
      );
      setActivePageId(result.pageId);
      setSelectedNodeId(result.rootId);
    },
    [website, websiteRef, recordHistory, setActivePageId, setSelectedNodeId]
  );

  /**
   * Make one page the site home page. Exactly one home page is a renderer
   * invariant (PublicSiteRenderer picks `metadata.isHomePage` first), so this
   * atomically unsets every other page — previously the UI had no way at all
   * to change which page is the home page.
   */
  const setHomePage = useCallback(
    (pageId: string) => {
      const currentWebsite = websiteRef?.current ?? website;
      const target = currentWebsite.pages.find((page) => page.id === pageId);
      if (!target || target.metadata.isHomePage) return;
      const newPages = currentWebsite.pages.map((page) => {
        const isTarget = page.id === pageId;
        if (isTarget === Boolean(page.metadata.isHomePage)) return page;
        return {
          ...page,
          metadata: { ...page.metadata, isHomePage: isTarget },
          updatedAt: new Date().toISOString(),
        };
      });
      recordHistory(`تعيين (${target.name}) كصفحة رئيسية للموقع`, {
        ...currentWebsite,
        pages: newPages,
      });
    },
    [website, websiteRef, recordHistory]
  );

  /**
   * Move a page up/down in the site's page order. The pages array order drives
   * the fallback header nav and the PagesPanel list, and new nav links append
   * in that order — so this is the only way merchants control page ordering.
   */
  const movePage = useCallback(
    (pageId: string, direction: 'up' | 'down') => {
      const currentWebsite = websiteRef?.current ?? website;
      const index = currentWebsite.pages.findIndex((page) => page.id === pageId);
      const nextIndex = direction === 'up' ? index - 1 : index + 1;
      if (index < 0 || nextIndex < 0 || nextIndex >= currentWebsite.pages.length) return;
      const pages = [...currentWebsite.pages];
      const moved = pages[index];
      pages[index] = pages[nextIndex];
      pages[nextIndex] = moved;
      recordHistory(
        `إعادة ترتيب الصفحات: نقل (${moved.name}) ${direction === 'up' ? 'لأعلى' : 'لأسفل'}`,
        { ...currentWebsite, pages }
      );
    },
    [website, websiteRef, recordHistory]
  );

  /**
   * True duplicate: clones the source page's ENTIRE subtree — sections,
   * props, header/footer clones and all — into a new page. Previously
   * "تكرار الصفحة" seeded a blank page, so merchants had no copy-existing-
   * page path at all. The home flag never carries over (renderer invariant:
   * exactly one home page) and the copy inherits the source's nav placement.
   */
  const duplicatePage = useCallback(
    (pageId: string) => {
      const currentWebsite = websiteRef?.current ?? website;
      const source = currentWebsite.pages.find((page) => page.id === pageId);
      if (!source) return;

      const usedIds = new Set([
        ...currentWebsite.pages.map((page) => page.id),
        ...Object.keys(currentWebsite.components),
      ]);
      const newPageId = createUniqueBuilderId('page', usedIds);
      const rootId = createUniqueBuilderId('root', usedIds);
      const baseSlug = `${source.slug || 'page'}-copy`;
      let cleanSlug = baseSlug;
      let suffix = 2;
      while (currentWebsite.pages.some((page) => page.slug === cleanSlug)) {
        cleanSlug = `${baseSlug}-${suffix++}`;
      }
      const newName = `${source.name} (نسخة)`;

      const newComponents = { ...currentWebsite.components };
      const cloneNode = (srcId: string, parentId: string | null): string | null => {
        const src = currentWebsite.components[srcId];
        if (!src) return null;
        const cid =
          srcId === source.rootNodeId ? rootId : createUniqueBuilderId('page_component', usedIds);
        const cloned: ComponentNode = {
          ...src,
          id: cid,
          parentId,
          childrenIds: [],
          props: { ...(src.props || {}) },
        };
        newComponents[cid] = cloned;
        for (const childId of src.childrenIds || []) {
          const childCid = cloneNode(childId, cid);
          if (childCid) cloned.childrenIds.push(childCid);
        }
        return cid;
      };
      cloneNode(source.rootNodeId, null);

      const placement = source.metadata.placement || 'standalone';
      applyNavigationPlacement(
        newComponents,
        [...currentWebsite.pages.map((page) => page.rootNodeId), rootId],
        {
          newPageId,
          navText: source.metadata.headerTitle || newName,
          slug: cleanSlug,
          placement,
          parentNavId: source.metadata.parentNavId,
        }
      );

      const newPage: Page = {
        id: newPageId,
        name: newName,
        slug: cleanSlug,
        rootNodeId: rootId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: {
          ...source.metadata,
          title: source.metadata.title
            ? `${source.metadata.title} - نسخة`
            : `${newName} | ${currentWebsite.name}`,
          description: source.metadata.description || `نسخة من صفحة ${source.name}`,
          slug: cleanSlug,
          isHomePage: false,
        },
      };

      recordHistory(`تكرار الصفحة (${source.name}) مع كامل محتواها`, {
        ...currentWebsite,
        pages: [...currentWebsite.pages, newPage],
        components: newComponents,
      });
      setActivePageId(newPageId);
      setSelectedNodeId(rootId);
    },
    [website, websiteRef, recordHistory, setActivePageId, setSelectedNodeId]
  );

  const updatePagePlacement = useCallback(
    (
      pageId: string,
      opts: {
        placement: PagePlacementMode;
        headerTitle?: string;
        parentNavId?: string;
        dropdownDescription?: string;
        dropdownBadge?: string;
      }
    ) => {
      const currentWebsite = websiteRef?.current ?? website;
      const page = currentWebsite.pages.find((p) => p.id === pageId);
      if (!page) return;

      const newComponents = { ...currentWebsite.components };
      const navText = opts.headerTitle || page.name;
      const cleanSlug = page.slug;

      const pointsToPage = (destination?: ComponentNode['destination']) =>
        Boolean(destination && 'pageId' in destination && destination.pageId === pageId);
      const hasLegacyTarget = (source: Record<string, any>) =>
        source.pageId === pageId ||
        source.targetPage === pageId ||
        source.targetPageId === pageId ||
        [source.url, source.href, source.link, source.linkUrl, source.targetUrl].some(
          (url) =>
            typeof url === 'string' &&
            [pageId, page.slug, page.metadata.slug].some(
              (reference) =>
                reference &&
                url.replace(/^[#/]+|[#/]+$/g, '').toLowerCase() ===
                  reference.replace(/^[#/]+|[#/]+$/g, '').toLowerCase()
            )
        );
      const isNavigationNode = (node: (typeof newComponents)[string]) => {
        let parentId = node.parentId;
        const visited = new Set<string>();
        while (parentId && !visited.has(parentId)) {
          visited.add(parentId);
          const parent = newComponents[parentId];
          if (!parent) return false;
          if (
            parent.category === 'navigation' ||
            parent.id.toLowerCase().includes('nav') ||
            parent.name.toLowerCase().includes('روابط')
          ) {
            return true;
          }
          parentId = parent.parentId;
        }
        return false;
      };

      Object.entries(newComponents).forEach(([id, component]) => {
        if (
          isNavigationNode(component) &&
          (pointsToPage(component.destination) || hasLegacyTarget(component.props || {}))
        ) {
          const parent = component.parentId ? newComponents[component.parentId] : undefined;
          if (parent) {
            newComponents[parent.id] = {
              ...parent,
              childrenIds: parent.childrenIds.filter((childId) => childId !== id),
            };
          }
          delete newComponents[id];
        }
      });

      Object.keys(newComponents).forEach((k) => {
        const comp = newComponents[k];
        if (Array.isArray(comp.props?.navigationItems)) {
          const navigationItems = comp.props.navigationItems.filter(
            (item: Record<string, any>) => !pointsToPage(item.destination) && !hasLegacyTarget(item)
          );
          if (navigationItems.length !== comp.props.navigationItems.length) {
            newComponents[k] = {
              ...newComponents[k],
              props: {
                ...newComponents[k].props,
                navigationItems,
                text: navigationItems.map((item: { label?: string }) => item.label).join(' • '),
              },
            };
          }
        }
        if (comp.props?.dropdownItems && Array.isArray(comp.props.dropdownItems)) {
          const filtered = comp.props.dropdownItems.filter(
            (item: DropdownSubItem) =>
              item.pageId !== pageId &&
              item.url !== `/${cleanSlug}` &&
              !pointsToPage(item.destination)
          );
          if (filtered.length !== comp.props.dropdownItems.length) {
            newComponents[k] = {
              ...comp,
              props: {
                ...comp.props,
                dropdownItems: filtered,
              },
            };
          }
        }
      });

      if (opts.placement === 'header_direct' || opts.placement === 'header_and_footer') {
        const navContainerIds = new Set<string>();
        const visitForNavigation = (id: string, seen = new Set<string>()) => {
          if (seen.has(id)) return;
          seen.add(id);
          const component = newComponents[id];
          if (!component) return;
          if (
            Array.isArray(component.childrenIds) &&
            (id.toLowerCase().includes('nav') ||
              component.category === 'navigation' ||
              component.name.includes('روابط'))
          ) {
            navContainerIds.add(id);
          }
          component.childrenIds.forEach((childId) => visitForNavigation(childId, seen));
        };
        currentWebsite.pages.forEach((currentPage) => visitForNavigation(currentPage.rootNodeId));
        if (!navContainerIds.size && newComponents.header_nav) {
          navContainerIds.add('header_nav');
        }
        const usedIds = new Set(Object.keys(newComponents));
        for (const navContainerId of navContainerIds) {
          const hNav = newComponents[navContainerId];
          if (!hNav) continue;
          const navLinkId = createUniqueBuilderId('nav_link', usedIds);
          newComponents[navLinkId] = {
            id: navLinkId,
            name: `رابط ${navText}`,
            type: 'paragraph',
            category: 'typography',
            parentId: navContainerId,
            childrenIds: [],
            props: {
              text: navText,
              url: `/${cleanSlug}`,
              pageId: pageId,
              destination: { type: 'page', pageId },
            },
            styles: {
              desktop: {
                fontSize: '15px',
                fontWeight: '500',
                textColor: '#475569',
              },
            },
          };
          newComponents[navContainerId] = {
            ...hNav,
            childrenIds: [...hNav.childrenIds, navLinkId],
          };
        }
      } else if (opts.placement === 'header_dropdown') {
        const targetParentNavId = opts.parentNavId || 'nav_link_2';
        const targetNavNode = newComponents[targetParentNavId];
        if (targetNavNode) {
          const existingDropdownItems: DropdownSubItem[] = targetNavNode.props.dropdownItems || [];
          const newDropdownItem: DropdownSubItem = {
            id: `sub_${pageId}`,
            title: navText,
            description: opts.dropdownDescription || `تصفح تفاصيل ${page.name}`,
            url: `/${cleanSlug}`,
            pageId: pageId,
            destination: { type: 'page', pageId },
            badge: opts.dropdownBadge || undefined,
          };
          newComponents[targetParentNavId] = {
            ...targetNavNode,
            props: {
              ...targetNavNode.props,
              hasDropdown: true,
              dropdownItems: [...existingDropdownItems, newDropdownItem],
            },
          };
        }
      }

      // Update page metadata
      const newPages = currentWebsite.pages.map((p) => {
        if (p.id === pageId) {
          return {
            ...p,
            metadata: {
              ...p.metadata,
              placement: opts.placement,
              headerTitle: navText,
              parentNavId: opts.parentNavId,
            },
          };
        }
        return p;
      });

      const newWebsite: Website = {
        ...currentWebsite,
        pages: newPages,
        components: newComponents,
      };

      recordHistory(`تحديث موضع ظهور صفحة (${page.name})`, newWebsite);
    },
    [website, websiteRef, recordHistory]
  );

  const deletePage = useCallback(
    async (pageId: string) => {
      const currentWebsite = websiteRef?.current ?? website;
      const referenceCount = getPageDestinationReferenceCount(currentWebsite, pageId);
      if (referenceCount > 0) {
        const proceed = await confirmDialog({
          title: 'حذف صفحة مرتبطة',
          message: `هذه الصفحة مرتبطة بـ ${referenceCount} رابط أو زر. حذفها سيزيل وجهات الربط المتأثرة ويترك عناصرها دون وجهة. هل تريد المتابعة؟`,
          confirmLabel: 'احذف الصفحة',
          danger: true,
        });
        if (!proceed) return;
      }
      const newWebsite = removePageAndOrphans(currentWebsite, pageId);
      if (newWebsite === currentWebsite) return;

      recordHistory(`حذف صفحة (${pageId})`, newWebsite);
      if (activePageId === pageId) {
        setActivePageId(newWebsite.pages[0].id);
        setSelectedNodeId(newWebsite.pages[0].rootNodeId);
      }
    },
    [website, websiteRef, activePageId, recordHistory, setActivePageId, setSelectedNodeId]
  );

  const updatePageMetadata = useCallback(
    (pageId: string, metaPatch: Partial<PageMetadata>, pageName?: string) => {
      const currentWebsite = websiteRef?.current ?? website;
      const currentPage = currentWebsite.pages.find((page) => page.id === pageId);
      if (!currentPage) return;
      const nextSlug =
        typeof metaPatch.slug === 'string' && metaPatch.slug.trim()
          ? metaPatch.slug.trim().replace(/^\/+|\/+$/g, '')
          : currentPage.slug;
      const components =
        nextSlug !== currentPage.slug
          ? syncPageSlugInDestinations(currentWebsite, pageId, currentPage.slug, nextSlug)
          : currentWebsite.components;
      const newPages = currentWebsite.pages.map((p) => {
        if (p.id === pageId) {
          return {
            ...p,
            ...(pageName?.trim() ? { name: pageName.trim() } : {}),
            slug: nextSlug,
            metadata: {
              ...p.metadata,
              ...metaPatch,
              slug: nextSlug,
            },
            updatedAt: new Date().toISOString(),
          };
        }
        return p;
      });

      const newWebsite: Website = {
        ...currentWebsite,
        pages: newPages,
        components,
      };

      recordHistory(
        `تحديث بيانات وروابط الصفحة (${pageName?.trim() || currentPage.name})`,
        newWebsite
      );
    },
    [website, websiteRef, recordHistory]
  );

  return {
    activePage,
    switchPage,
    getHeaderDropdownNavItems,
    addPage,
    duplicatePage,
    updatePagePlacement,
    deletePage,
    updatePageMetadata,
    setHomePage,
    movePage,
  };
};

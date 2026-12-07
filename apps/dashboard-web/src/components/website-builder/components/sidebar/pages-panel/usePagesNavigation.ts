import { useState } from 'react';
import { useBuilder } from '../../../context/BuilderContext';
import type { WebsiteLinkDestination } from '@ray-eg/shared/builder';

// ─── المرحلة 4: منطق قائمة التنقل مستخرج من PagesPanel كما هو ──────────────
// Deterministic nav-node resolution (same contract as HeaderRenderer):
// prefer a candidate on the active page, then the smallest stable ID —
// never the component-map key order (JSONB re-sorts keys server-side).

export type NavItem = {
  id?: string;
  label?: string;
  destination?: WebsiteLinkDestination;
  hidden?: boolean;
  [key: string]: unknown;
};

export function usePagesNavigation() {
  const { website, activePage, updateNodeProps } = useBuilder();

  const [newNavigationLabel, setNewNavigationLabel] = useState('');
  const [newNavigationPageId, setNewNavigationPageId] = useState('');

  const isNavCandidate = (component: any) =>
    Array.isArray(component.props.navigationItems) ||
    (component.type === 'paragraph' &&
      typeof component.props.text === 'string' &&
      component.props.text.includes('•') &&
      /nav|روابط/i.test(`${component.id} ${component.name}`));
  const activeRootId = activePage?.rootNodeId;
  const isOnActivePage = (componentId: string): boolean => {
    let curr = website.components[componentId];
    const seen = new Set<string>();
    while (curr?.parentId && !seen.has(curr.id)) {
      seen.add(curr.id);
      if (activeRootId && curr.parentId === activeRootId) return true;
      curr = website.components[curr.parentId];
    }
    return false;
  };
  const navigationNode = Object.values(website.components)
    .filter(isNavCandidate)
    .sort(
      (a, b) =>
        (isOnActivePage(a.id) ? 0 : 1) - (isOnActivePage(b.id) ? 0 : 1) || a.id.localeCompare(b.id)
    )[0];
  const navigationItems: NavItem[] = navigationNode
    ? Array.isArray(navigationNode.props.navigationItems)
      ? navigationNode.props.navigationItems
      : String(navigationNode.props.text || '')
          .split('•')
          .map((label) => label.trim())
          .filter(Boolean)
          .map((label) => {
            const page = website.pages.find(
              (candidate) => candidate.name === label || candidate.metadata.headerTitle === label
            );
            return {
              label,
              ...(page ? { destination: { type: 'page' as const, pageId: page.id } } : {}),
            };
          })
    : [];
  const saveNavigationItems = (items: NavItem[]) => {
    if (!navigationNode) return;
    updateNodeProps(navigationNode.id, {
      navigationItems: items,
      text: items
        .filter((item) => item.label && !item.hidden)
        .map((item) => item.label)
        .join(' • '),
    });
  };
  const updateNavigationItem = (index: number, patch: Partial<NavItem>) => {
    saveNavigationItems(
      navigationItems.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    );
  };
  const getPageSections = (pageId: string) => {
    const page = website.pages.find((candidate) => candidate.id === pageId);
    if (!page) return [];
    const sections: Array<{ id: string; label: string }> = [];
    const visited = new Set<string>();
    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      const component = website.components[id];
      if (!component) return;
      if (id !== page.rootNodeId && component.type !== 'header' && component.type !== 'footer') {
        sections.push({ id, label: component.name || id });
      }
      component.childrenIds.forEach(visit);
    };
    visit(page.rootNodeId);
    return sections;
  };
  const addNavigationItem = () => {
    if (!newNavigationPageId) return;
    const page = website.pages.find((candidate) => candidate.id === newNavigationPageId);
    if (!page) return;
    const label = newNavigationLabel.trim() || page.metadata.headerTitle || page.name;
    saveNavigationItems([
      ...navigationItems,
      {
        id: `${navigationNode?.id || 'navigation'}_${Date.now()}`,
        label,
        destination: { type: 'page', pageId: page.id },
      },
    ]);
    setNewNavigationLabel('');
  };

  return {
    navigationNode,
    navigationItems,
    saveNavigationItems,
    updateNavigationItem,
    getPageSections,
    addNavigationItem,
    newNavigationLabel,
    setNewNavigationLabel,
    newNavigationPageId,
    setNewNavigationPageId,
  };
}

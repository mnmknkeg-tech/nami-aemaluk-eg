import {
  findPageFullSiteNode,
  normalizeWebsiteCodePages,
} from '../packages/shared/src/builder/siteCodeNodes';
import type { BuilderPage, Website } from '../packages/shared/src/builder/types';

// A body code that passes isFullSiteCode via the explicit full-site marker.
const FULL_SITE_BODY =
  '<!-- full-site-code -->\n<html><head><title>مطعم الاسلام</title></head><body><h1>مرحبا</h1></body></html>';
const SNIPPET_BODY = '<p>شريط صغير</p>';

const makeRoot = (childrenIds: string[] = []) => ({
  id: 'root_home',
  name: 'Root',
  type: 'container',
  category: 'layout',
  parentId: null,
  childrenIds,
  props: {},
  styles: { desktop: {} },
});

const makeWebsite = (pageOverrides: Partial<BuilderPage> = {}): Website =>
  ({
    name: 'متجر تجريبي',
    tenantId: 'shop-1',
    pages: [
      {
        id: 'home',
        slug: 'home',
        name: 'الرئيسية',
        rootNodeId: 'root_home',
        childrenIds: [],
        metadata: { isHomePage: true, title: 'موقعي' },
        customBodyCode: FULL_SITE_BODY,
        ...pageOverrides,
      },
    ],
    components: { root_home: makeRoot() },
  }) as unknown as Website;

describe('normalizeWebsiteCodePages (permanent code-as-node unification)', () => {
  it('converts a full-site body page into a tree node and clears the body copy', () => {
    const result = normalizeWebsiteCodePages(makeWebsite());

    expect(result.pageIds).toEqual(['home']);
    const root = result.website.components.root_home;
    expect(root.childrenIds).toHaveLength(1);

    const node = result.website.components[root.childrenIds[0]];
    expect(node.type).toBe('custom-code');
    expect(node.customCode?.fullSite).toBe(true);
    expect(node.customCode?.tsxSnippet).toBe(FULL_SITE_BODY);
    expect(node.props.html).toBe(FULL_SITE_BODY);
    expect(node.parentId).toBe('root_home');

    const page = result.website.pages[0];
    expect(page.customBodyCode).toBe('');
    // The code is preserved verbatim inside the node.
    expect(node.customCode?.tsxSnippet).toContain('مطعم الاسلام');
  });

  it('is identity-preserving once every page is unified', () => {
    const first = normalizeWebsiteCodePages(makeWebsite());
    const second = normalizeWebsiteCodePages(first.website);

    expect(second.pageIds).toEqual([]);
    expect(second.website).toBe(first.website);
  });

  it('leaves snippet-level body code untouched', () => {
    const input = makeWebsite({ customBodyCode: SNIPPET_BODY });
    const result = normalizeWebsiteCodePages(input);

    expect(result.pageIds).toEqual([]);
    expect(result.website).toBe(input); // same reference — no rewrite
    expect(result.website.pages[0].customBodyCode).toBe(SNIPPET_BODY);
    expect(result.website.components.root_home.childrenIds).toEqual([]);
  });

  it('keeps an existing full-site node and clears leftover body code (no double render)', () => {
    const withNode = makeWebsite();
    const nodeId = 'site_code_existing';
    withNode.components[nodeId] = {
      id: nodeId,
      name: 'كود الموقع الكامل',
      type: 'custom-code',
      category: 'interactive',
      parentId: 'root_home',
      childrenIds: [],
      props: { html: FULL_SITE_BODY },
      styles: { desktop: {} },
      customCode: { enabled: true, tsxSnippet: FULL_SITE_BODY, fullSite: true },
    } as any;
    withNode.components.root_home.childrenIds = [nodeId];

    const result = normalizeWebsiteCodePages(withNode);

    expect(result.pageIds).toEqual([]);
    expect(result.website.components.root_home.childrenIds).toEqual([nodeId]);
    expect(result.website.pages[0].customBodyCode).toBe('');
  });

  it('rebuilds a missing page root before converting body code into a node', () => {
    const broken = makeWebsite();
    (broken as any).pages[0].rootNodeId = 'missing_root';

    const result = normalizeWebsiteCodePages(broken);

    expect(result.pageIds).toEqual(['home']);
    const page = result.website.pages[0];
    expect(page.rootNodeId).toBe('recovered_root_home');
    const root = result.website.components[page.rootNodeId];
    expect(root.type).toBe('container');
    expect(root.childrenIds).toHaveLength(1);
    const node = result.website.components[root.childrenIds[0]];
    expect(node.customCode?.fullSite).toBe(true);
    expect(node.customCode?.tsxSnippet).toBe(FULL_SITE_BODY);
    expect(page.customBodyCode).toBe('');
  });

  it('moves children out of a full-site code node so they render around it', () => {
    const site = makeWebsite({ customBodyCode: '' });
    const codeNodeId = 'site_code_legacy';
    const heroId = 'hero_1';
    site.components[codeNodeId] = {
      id: codeNodeId,
      name: 'كود الموقع الكامل',
      type: 'custom-code',
      category: 'interactive',
      parentId: 'root_home',
      // Legacy corruption: sections nested INSIDE the code node.
      childrenIds: [heroId],
      props: { html: FULL_SITE_BODY },
      styles: { desktop: {} },
      customCode: { enabled: true, tsxSnippet: FULL_SITE_BODY, fullSite: true },
    } as any;
    site.components[heroId] = {
      id: heroId,
      name: 'بنر رئيسية',
      type: 'hero',
      category: 'content',
      parentId: codeNodeId,
      childrenIds: [],
      props: {},
      styles: { desktop: {} },
    } as any;
    site.components.root_home.childrenIds = [codeNodeId];

    const result = normalizeWebsiteCodePages(site);

    expect(result.website.components[codeNodeId].childrenIds).toEqual([]);
    expect(result.website.components.root_home.childrenIds).toEqual([codeNodeId, heroId]);
    expect(result.website.components[heroId].parentId).toBe('root_home');
  });

  it('normalizes every code page independently across pages', () => {
    const site = makeWebsite();
    (site as any).pages.push({
      id: 'menu',
      slug: 'menu',
      name: 'المنيو',
      rootNodeId: 'root_menu',
      childrenIds: [],
      metadata: {},
      customBodyCode: FULL_SITE_BODY,
    });
    (site as any).components.root_menu = makeRoot();

    const result = normalizeWebsiteCodePages(site);
    expect(result.pageIds.sort()).toEqual(['home', 'menu']);
    expect(result.website.pages.every((p) => !(p as any).customBodyCode)).toBe(true);
    expect(result.website.components.root_home.childrenIds).toHaveLength(1);
    expect(result.website.components.root_menu.childrenIds).toHaveLength(1);
  });
});

describe('findPageFullSiteNode', () => {
  it('finds a nested full-site node anywhere in the page tree', () => {
    const unified = normalizeWebsiteCodePages(makeWebsite()).website;
    const page = unified.pages[0];
    const found = findPageFullSiteNode(unified, page);
    expect(found?.customCode?.fullSite).toBe(true);
  });

  it('returns null when the page has no full-site node', () => {
    const site = makeWebsite({ customBodyCode: SNIPPET_BODY });
    expect(findPageFullSiteNode(site, site.pages[0])).toBeNull();
  });
});

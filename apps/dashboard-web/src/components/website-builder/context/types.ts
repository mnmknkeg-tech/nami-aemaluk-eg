import {
  ComponentNode,
  DesignTokens,
  Page,
  PageMetadata,
  PublishingPipelineStatus,
  StyleProperties,
  CustomCodeScope,
  Tenant,
  VersionHistoryItem,
  ViewportBreakpoint,
  Website,
  CartItem,
  CartMode,
  AddPageOptions,
  PagePlacementMode,
  WebsiteSettings,
} from '../types/builder';
import { StructuredAiPatch } from '../types/ai';
import type { ActivityTemplateMeta } from '../data/templates/allActivities/types';
import type { BuilderPublishState } from './hooks/useBuilderPublishing';
import type { CodeEditOp, CodeSelectionInfo } from '@ray-eg/shared/builder';

export type EditingModeId = 'visual' | 'html_only' | 'css_only' | 'full_code';

export interface BuilderContextType {
  // Multi-tenant & Website State
  currentTenant: Tenant;
  website: Website;
  activeTemplateId: string;
  templateError: string | null;
  allTemplatesList: ActivityTemplateMeta[];
  switchWebsite: (websiteId: string, presetId?: string) => Promise<boolean>;
  activePageId: string;
  activePage: Page;
  switchPage: (pageId: string) => void;
  addPage: (
    nameOrOptions: string | AddPageOptions,
    slug?: string,
    options?: Partial<AddPageOptions>
  ) => void;
  deletePage: (pageId: string) => void;
  /** True duplicate: clones the page's entire subtree into a new page. */
  duplicatePage: (pageId: string) => void;
  updatePageMetadata: (pageId: string, meta: Partial<PageMetadata>, pageName?: string) => void;
  /** Atomically make one page the site home page (unset all others). */
  setHomePage: (pageId: string) => void;
  /** Move a page up/down in the site page order (drives fallback nav order). */
  movePage: (pageId: string, direction: 'up' | 'down') => void;
  updatePagePlacement: (
    pageId: string,
    options: {
      placement: PagePlacementMode;
      headerTitle?: string;
      parentNavId?: string;
      dropdownDescription?: string;
      dropdownBadge?: string;
    }
  ) => void;
  getHeaderDropdownNavItems: () => {
    id: string;
    name: string;
    title: string;
    itemsCount: number;
  }[];

  // Component Tree & Selection
  selectedNodeId: string | null;
  selectedNode: ComponentNode | null;
  selectionBreadcrumbs: ComponentNode[];
  hoveredNodeId: string | null;
  selectNode: (id: string | null) => void;
  setHoveredNode: (id: string | null) => void;

  // Component Mutations (Undoable)
  updateNodeProps: (id: string, props: Record<string, any>) => void;
  updateNodeStyle: (
    id: string,
    stylePatch: Partial<StyleProperties>,
    breakpoint?: ViewportBreakpoint
  ) => void;
  insertNode: (node: ComponentNode, parentId: string, index?: number) => void;
  insertSectionTemplate: (templateId: string, targetIndex?: number) => boolean;
  deleteNode: (id: string) => void;
  duplicateNode: (id: string) => void;
  moveNode: (id: string, direction: 'up' | 'down') => void;
  moveNodePosition: (
    draggedId: string,
    targetId: string,
    position: 'before' | 'after' | 'inside'
  ) => boolean;
  reorderChildren: (parentId: string, newChildrenIds: string[]) => void;
  toggleNodeVisibility: (id: string) => void;
  toggleNodeLock: (id: string) => void;
  renameNode: (id: string, newName: string) => void;
  updateNodeCustomCode: (id: string, codePatch: Partial<CustomCodeScope>) => void;

  // Design System Tokens
  theme: DesignTokens;
  updateThemeToken: (category: keyof DesignTokens, key: string, value: any) => void;
  applyThemePreset: (presetKey: string) => void;

  // Viewport & Workspace Layout
  viewport: ViewportBreakpoint;
  setViewport: (vp: ViewportBreakpoint) => void;
  zoom: number;
  setZoom: (zoom: number) => void;
  activeSidebarTab: 'pages' | 'layers' | 'sections' | 'design' | 'settings' | 'assets';
  setActiveSidebarTab: (
    tab: 'pages' | 'layers' | 'sections' | 'design' | 'settings' | 'assets'
  ) => void;
  activeInspectorTab: 'style' | 'props' | 'responsive' | 'animation' | 'code';
  setActiveInspectorTab: (tab: 'style' | 'props' | 'responsive' | 'animation' | 'code') => void;
  isRtl: boolean;
  setIsRtl: (rtl: boolean) => void;

  // Modals & Drawers
  isCodeWorkspaceOpen: boolean;
  setIsCodeWorkspaceOpen: (open: boolean) => void;
  codeActiveFile: 'component.tsx' | 'styles.css' | 'interactions.ts' | 'schema.json';
  setCodeActiveFile: (
    file: 'component.tsx' | 'styles.css' | 'interactions.ts' | 'schema.json'
  ) => void;
  updateScopedComponentCode: (id: string, file: string, code: string) => void;

  // ── Code environment live drafts ────────────────────────────────────────
  // Shopify model: typing code shows it in the preview immediately, WITHOUT
  // committing it to history/autosave. Drafts overlay the website via
  // applyWebsiteFileDrafts; only "حفظ" (or publish) commits them.
  /** Unsaved virtual-file edits from the code environment (path → content). */
  codeDrafts: Record<string, string>;
  /** Set/replace a draft (content) or clear it (null) — e.g. after save. */
  setCodeDraftFile: (path: string, content: string | null) => void;
  /** website overlaid with codeDrafts — what the canvas preview must render. */
  previewWebsite: Website;
  /** True when at least one unsaved code draft exists. */
  hasCodeDrafts: boolean;

  // ── Visual editing of full-site code pages (no-code editor) ─────────────
  // The bridge inside the preview iframe reports clicks/inline edits; edits
  // are patched into pages/<slug>/body.html through the code-draft pipeline
  // (preview overlay → history → autosave → publish). After the merge flow,
  // bridge messages stamped with a node id route to that full-site NODE's
  // component code file instead.
  /** Element currently selected on a code-page preview (null = none). */
  codeSelection: CodeSelectionInfo | null;
  /** Select/clear a preview element (clears node selection). nodeId stamps
      the embedding full-site node (merge flow) so later inspector edits
      route to that node's code file. */
  selectCodeElement: (info: CodeSelectionInfo | null, opts?: { nodeId?: string | null }) => void;
  /** Apply one visual edit to the active page's code or the embedding
      full-site node's code (auto-committed). */
  applyCodeSiteEdit: (op: CodeEditOp, opts?: { nodeId?: string | null }) => void;
  /**
   * MERGE FLOW — convert the active page's full-site code (pages/<slug>/
   * body.html) into ONE full-site node appended to the component tree, so
   * ready-made sections and the merchant code live on the same page and the
   * same pipeline. Returns false when there is no full-site code to merge.
   */
  mergeCodePageIntoTree: () => boolean;
  /** Last visual-edit feedback (errors/success), keyed by seq for toasts. */
  codeEditNotice: { tone: 'ok' | 'error'; text: string; seq: number } | null;
  /** Push visual-edit feedback (bridge messages, inspector results). */
  pushCodeEditNotice: (tone: 'ok' | 'error', text: string) => void;
  /** Shop id of the builder's shop (used by media uploads in the inspector). */
  builderShopId: string;
  /** Exit the builder — commits pending code drafts first. */
  exitBuilder: () => void;

  // Editing mode (Visual / HTML-only / CSS-only / Full-code).
  // The backend is the source of truth for mode capability policy; this
  // state only tells the server which mode the client believes it is in.
  editingMode: EditingModeId;
  setEditingMode: (mode: EditingModeId) => void;

  isLivePreviewOpen: boolean;
  setIsLivePreviewOpen: (open: boolean) => void;
  isPublishModalOpen: boolean;
  setIsPublishModalOpen: (open: boolean) => void;
  isAiModalOpen: boolean;
  setIsAiModalOpen: (open: boolean) => void;
  isDevDrawerOpen: boolean;
  setIsDevDrawerOpen: (open: boolean) => void;

  // Booking Modal
  isBookingModalOpen?: boolean;
  bookingItem?: any;
  openBookingModal?: (item?: any) => void;
  closeBookingModal?: () => void;

  // History & Autosave
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  /** Record an arbitrary website mutation as one undoable history entry. */
  recordHistory: (actionDesc: string, newWebsite: Website) => void;
  historyLog: string[];
  autosaveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
  saveDraft: (manual?: boolean) => Promise<boolean>;
  localDraftRecoveryAvailable: boolean;
  restoreLocalDraft: () => void;
  dismissLocalDraftRecovery: () => void;

  // Version Snapshots
  versions: VersionHistoryItem[];
  createVersionSnapshot: (label: string, description: string) => void;
  restoreVersion: (versionId: string) => void;

  // Publishing Pipeline
  publishingStatus: PublishingPipelineStatus;
  runPublishPipeline: () => Promise<void>;
  publishedSiteUrl: string;
  /** Draft-vs-published badge state (what visitors see vs what the editor has). */
  publishState: BuilderPublishState;
  refreshPublishState: () => Promise<void>;

  // AI Modification Engine
  applyAiPatch: (patch: StructuredAiPatch) => void;
  loadCustomWebsite: (newWebsite: Website) => void;

  // Cart & Commerce Engine (Dual Mode: Standalone Store vs Unified Platform Cart)
  cartItems: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  cartMode: CartMode;
  setCartMode: (mode: CartMode) => void;
  addToCart: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;

  // Dynamic Catalog Search & Category Filters
  selectedProductCategory: string;
  setSelectedProductCategory: (category: string) => void;
  productSearchQuery: string;
  setProductSearchQuery: (query: string) => void;
  productSortBy: 'featured' | 'price_low' | 'price_high' | 'newest';
  setProductSortBy: (sortBy: 'featured' | 'price_low' | 'price_high' | 'newest') => void;

  // Layout, Navigation & Real Website URLs
  onExit?: () => void;
  isFocusMode: boolean;
  setIsFocusMode: (focus: boolean) => void;
  toggleFocusMode: () => void;
  builderShopSlug: string;
  builderShopName: string;
  shopProducts: any[];
  liveWebsiteUrl: string;
  openStandalonePreview: () => void;
  isMobileInspectorOpen: boolean;
  setIsMobileInspectorOpen: (open: boolean) => void;
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
  isThemeLoading: boolean;
  setIsThemeLoading: (loading: boolean) => void;
  updateWebsiteSettings: (settingsPatch: Partial<WebsiteSettings>) => void;
}

// ── Standalone preview snapshot (localStorage hand-off to /preview) ────────
export type BuilderPreviewSnapshot = {
  version: 1;
  createdAt: number;
  shopId: string;
  shopName?: string;
  website: Website;
  activePageId: string;
  isRtl: boolean;
};

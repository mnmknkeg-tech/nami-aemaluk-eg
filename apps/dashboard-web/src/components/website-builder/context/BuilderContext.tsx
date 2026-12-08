/**
 * BuilderContext.tsx — Slim orchestration layer
 *
 * All heavy logic is delegated to focused sub-hooks:
 *   • useBuilderCart           – Cart & Commerce
 *   • useBuilderPageOperations – Page management & navigation
 *   • useBuilderComponentOperations – Node CRUD, drag/drop, code
 *   • useBuilderTheme          – Design tokens & presets
 *   • useBuilderHistory        – Undo/Redo & autosave
 *   • useBuilderPublishing     – Version snapshots & publish pipeline
 *   • useBuilderAI             – AI patch application
 */
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { Tenant, Website, ViewportBreakpoint, WebsiteSettings } from '../types/builder';
import type { ComponentNode } from '../types/builder';
import { EditingModeId } from './types';
import { ensureTemplatesLoaded, getFullWebsiteTemplateMetadata } from '../data/registry';

// Sub-hooks
import { useStandalonePreview } from './hooks/useStandalonePreview';
import { useBuilderBootstrap } from './hooks/useBuilderBootstrap';
import { useWebsiteSwitcher } from './hooks/useWebsiteSwitcher';
import { useBuilderCart } from './hooks/useBuilderCart';
import { EMPTY_TENANT } from './builderContextConstants';
import { useBuilderPageOperations } from './hooks/useBuilderPageOperations';
import {
  useBuilderComponentOperations,
  type WebsiteReducer,
} from './hooks/useBuilderComponentOperations';
import { useBuilderTheme } from './hooks/useBuilderTheme';
import { mergeWebsiteSettings, useBuilderHistory } from './hooks/useBuilderHistory';
import { useBuilderPublishing } from './hooks/useBuilderPublishing';
import { useBuilderAI } from './hooks/useBuilderAI';

// Utilities
import { getHomePageId, getInitialBuilderState, normalizeWebsite } from './builderUtils';
// استيراد نسبي مقصود (برنامج الـ typecheck الجذري بيخلي `@/*` على packages/shared)
import { readUserId } from '../../../lib/session-keys';
import {
  anchorAbsoluteChildren,
  applyCodeEditOp,
  applyWebsiteFileDrafts,
  isFullSiteCode,
  nodeFilePath,
  readWebsiteFile,
  writeWebsiteFile,
  type CodeEditOp,
  type CodeSelectionInfo,
} from '@ray-eg/shared/builder';

// Types
import { BuilderContextType, type BuilderPreviewSnapshot } from './types';

export type { BuilderPreviewSnapshot } from './types';

// ─── Context ────────────────────────────────────────────────────────────────

const BuilderContext = createContext<BuilderContextType | null>(null);

// ─── Provider ───────────────────────────────────────────────────────────────

export const BuilderProvider: React.FC<{
  children: React.ReactNode;
  onExit?: () => void;
  initialPreviewSnapshot?: BuilderPreviewSnapshot | null;
  readOnlyPreview?: boolean;
}> = ({ children, onExit, initialPreviewSnapshot, readOnlyPreview = false }) => {
  // ── State ────────────────────────────────────────────────────────────────
  const [isMobileInspectorOpen, setIsMobileInspectorOpen] = useState(false);

  // Template catalog is a lazily-split chunk — gate the editor shell on it.
  const [templatesReady, setTemplatesReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    ensureTemplatesLoaded().finally(() => {
      if (mounted) setTemplatesReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const toggleFocusMode = useCallback(() => setIsFocusMode((p) => !p), []);

  const [viewport, setViewport] = useState<ViewportBreakpoint>('desktop');
  const [zoom, setZoom] = useState(100);
  const [activeSidebarTab, setActiveSidebarTab] = useState<
    'pages' | 'layers' | 'sections' | 'design' | 'settings' | 'assets'
  >('layers');
  const [activeInspectorTab, setActiveInspectorTab] = useState<
    'style' | 'props' | 'responsive' | 'animation' | 'code'
  >('style');
  const [isRtl, setIsRtl] = useState(initialPreviewSnapshot?.isRtl ?? true);

  // Modals
  const [isCodeWorkspaceOpen, setIsCodeWorkspaceOpen] = useState(false);
  const [codeActiveFile, setCodeActiveFile] = useState<
    'component.tsx' | 'styles.css' | 'interactions.ts' | 'schema.json'
  >('component.tsx');
  const [isLivePreviewOpen, setIsLivePreviewOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isDevDrawerOpen, setIsDevDrawerOpen] = useState(false);
  const [isThemeLoading, setIsThemeLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(!initialPreviewSnapshot);

  // ── Initializing state ───────────────────────────────────────────────────
  // Suppresses flicker when loading the saved project: we mount the real editor
  // skeleton and keep the canvas empty until the backend config arrives.

  // ── Editing mode & server draft version ──────────────────────────────────
  // editingMode is sent to the backend on every save so the server-side
  // capability policy can validate the payload for the active mode.
  // draftVersionRef mirrors the server's monotonic draft version for
  // optimistic-concurrency (sent as clientVersion; server rejects stale saves).
  const [editingMode, setEditingMode] = useState<EditingModeId>('visual');
  const draftVersionRef = useRef<number>(0);

  // ── Core website state ───────────────────────────────────────────────────
  const [initialBuilderData] = useState(() => {
    const initial = getInitialBuilderState();
    if (!initialPreviewSnapshot) return initial;
    const snapshotWebsite = normalizeWebsite(initialPreviewSnapshot.website);
    return {
      ...initial,
      website: snapshotWebsite,
      pageId:
        snapshotWebsite.pages.find((page) => page.id === initialPreviewSnapshot.activePageId)?.id ||
        getHomePageId(snapshotWebsite) ||
        initial.pageId,
    };
  });
  const [currentTenant, setCurrentTenant] = useState<Tenant>(() =>
    initialPreviewSnapshot
      ? {
          ...EMPTY_TENANT,
          id: initialPreviewSnapshot.shopId,
          name: initialPreviewSnapshot.shopName || EMPTY_TENANT.name,
          businessInfo: {
            ...EMPTY_TENANT.businessInfo,
            brandName: initialPreviewSnapshot.shopName || EMPTY_TENANT.businessInfo.brandName,
          },
        }
      : EMPTY_TENANT
  );
  const [website, setWebsiteState] = useState<Website>(initialBuilderData.website);
  const [activeTemplateId, setActiveTemplateId] = useState(initialBuilderData.templateId);
  const [templateError, setTemplateError] = useState<string | null>(
    initialBuilderData.templateError
  );
  const [activePageId, setActivePageId] = useState(initialBuilderData.pageId);
  const hasPersistedWebsiteRef = useRef(false);
  const websiteLoadFailedRef = useRef(false);
  const pendingTemplateApplicationRef = useRef<string | null>(null);
  const [localDraftRecovery, setLocalDraftRecovery] = useState<Website | null>(null);

  // Mutations update the ref synchronously so back-to-back actions compose even
  // before React has committed a render. The revision also guards in-flight saves.
  const websiteRef = useRef(website);
  const websiteRevisionRef = useRef(0);
  const setWebsite = useCallback<React.Dispatch<React.SetStateAction<Website>>>((value) => {
    const next = typeof value === 'function' ? value(websiteRef.current) : value;
    if (next === websiteRef.current) return;
    websiteRef.current = next;
    websiteRevisionRef.current += 1;
    setWebsiteState(next);
  }, []);

  // After merging a full-site code page into the tree, the tree carries the
  // merchant's raw scripts inside a fullSite node. The server validates the
  // payload against the declared mode — visual mode would reject every save.
  // While such nodes exist the effective mode upgrades to full_code
  // automatically (full_code allows everything visual allows, and more).
  const hasFullSiteCodeNodes = useMemo(
    () =>
      Object.values(website.components || {}).some(
        (node) =>
          !!node?.customCode?.fullSite &&
          Boolean(String(node.customCode?.tsxSnippet ?? node.props?.html ?? '').trim())
      ),
    [website.components]
  );
  const effectiveEditingMode: EditingModeId = hasFullSiteCodeNodes ? 'full_code' : editingMode;
  const editingModeRef = useRef<EditingModeId>(effectiveEditingMode);
  useEffect(() => {
    editingModeRef.current = effectiveEditingMode;
  }, [effectiveEditingMode]);

  const [builderShopId, setBuilderShopId] = useState(initialPreviewSnapshot?.shopId || '');
  const [builderShopSlug, setBuilderShopSlug] = useState('');
  const [builderShopName, setBuilderShopName] = useState('');
  const [shopProducts, setShopProducts] = useState<any[]>([]);
  const builderShopIdRef = useRef(builderShopId);
  const builderShopSlugRef = useRef(builderShopSlug);
  useEffect(() => {
    builderShopIdRef.current = builderShopId;
  }, [builderShopId]);
  useEffect(() => {
    builderShopSlugRef.current = builderShopSlug;
  }, [builderShopSlug]);

  // Assets

  // ── History sub-hook ─────────────────────────────────────────────────────
  const {
    historyLog,
    autosaveStatus,
    setAutosaveStatus,
    setHistoryLog,
    canUndo,
    canRedo,
    resetHistory,
    saveDraft,
    runAutosave,
    recordHistory: _recordHistoryRaw,
    undo: _undoRaw,
    redo: _redoRaw,
  } = useBuilderHistory(
    initialBuilderData.website,
    websiteRef,
    builderShopId,
    editingModeRef,
    draftVersionRef,
    websiteRevisionRef
  );

  // Stable wrappers that inject setWebsite into the raw hook callbacks
  const recordHistory = useCallback(
    (actionDesc: string, newWebsite: Website | WebsiteReducer, alreadySaved = false) => {
      _recordHistoryRaw(actionDesc, newWebsite, setWebsite, alreadySaved);
    },
    [_recordHistoryRaw, setWebsite]
  );

  const restoreLocalDraft = useCallback(() => {
    if (!localDraftRecovery) return;
    recordHistory('استعادة النسخة المحلية من المسودة', localDraftRecovery);
    // Keep the recovery copy until this restored snapshot is successfully saved.
    setLocalDraftRecovery(null);
  }, [localDraftRecovery, recordHistory]);

  const dismissLocalDraftRecovery = useCallback(() => {
    if (typeof window !== 'undefined' && builderShopId) {
      try {
        localStorage.removeItem(`ray_builder_site_${builderShopId}_recovery`);
      } catch (e) {
        console.error('[builder] failed to clear local recovery draft key', e);
      }
    }
    setLocalDraftRecovery(null);
  }, [builderShopId]);

  const undo = useCallback(() => _undoRaw(setWebsite), [_undoRaw, setWebsite]);
  const redo = useCallback(() => _redoRaw(setWebsite), [_redoRaw, setWebsite]);

  useEffect(() => {
    const handleHistoryShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(
        target?.closest('input, textarea, select, [contenteditable="true"]')
      );
      if (isTyping || !(event.metaKey || event.ctrlKey)) return;

      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleHistoryShortcut);
    return () => window.removeEventListener('keydown', handleHistoryShortcut);
  }, [redo, undo]);

  const saveDraftWithWebsite = useCallback(
    (manual?: boolean) => saveDraft(websiteRef.current, manual),
    [saveDraft]
  );

  // ── Code environment live drafts (Shopify preview-first model) ───────────
  // Typing in the code environment streams drafts here; the canvas renders
  // `previewWebsite` (website + drafts) so merchants SEE code changes without
  // saving. Nothing enters history/autosave until حفظ (or publish) commits.
  // Drafts survive editor close and reloads within the browser session.
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const codeDraftsRef = useRef(codeDrafts);
  const draftsStorageKey = builderShopId || readUserId() || 'anon';
  const restoredDraftsKeyRef = useRef<string | null>(null);

  // Restore this session's drafts once per storage key, BEFORE any persist
  // pass can run for the same key (ordering of the two effects below).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (restoredDraftsKeyRef.current === draftsStorageKey) return;
    restoredDraftsKeyRef.current = draftsStorageKey;
    try {
      const raw = window.sessionStorage.getItem(`ray_builder_code_drafts_${draftsStorageKey}`);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const clean: Record<string, string> = {};
        Object.entries(parsed as Record<string, unknown>).forEach(([path, content]) => {
          if (path && typeof content === 'string') clean[path] = content;
        });
        if (Object.keys(clean).length > 0) setCodeDrafts(clean);
      }
    } catch {
      // Corrupt drafts are discarded, never trusted.
    }
  }, [draftsStorageKey]);

  useEffect(() => {
    codeDraftsRef.current = codeDrafts;
    if (typeof window === 'undefined') return;
    // Hold off persisting until the restore pass for this key has run.
    if (restoredDraftsKeyRef.current !== draftsStorageKey) return;
    try {
      const key = `ray_builder_code_drafts_${draftsStorageKey}`;
      if (Object.keys(codeDrafts).length === 0) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, JSON.stringify(codeDrafts));
    } catch {
      // sessionStorage unavailable — drafts just live in memory.
    }
  }, [codeDrafts, draftsStorageKey]);

  const setCodeDraftFile = useCallback((path: string, content: string | null) => {
    setCodeDrafts((prev) => {
      if (content === null) {
        if (!(path in prev)) return prev;
        const next = { ...prev };
        delete next[path];
        return next;
      }
      if (prev[path] === content) return prev;
      return { ...prev, [path]: content };
    });
  }, []);

  const previewWebsite = useMemo(
    () => anchorAbsoluteChildren(applyWebsiteFileDrafts(website, codeDrafts)),
    [website, codeDrafts]
  );
  const hasCodeDrafts = Object.keys(codeDrafts).length > 0;

  // ── Cart sub-hook ────────────────────────────────────────────────────────
  const cart = useBuilderCart({ currentTenant });

  // ── Component operations sub-hook ────────────────────────────────────────
  const activePage = useMemo(
    () => website.pages.find((p) => p.id === activePageId) || website.pages[0],
    [website.pages, activePageId]
  );

  const componentOps = useBuilderComponentOperations({
    website,
    websiteRef,
    activePage,
    viewport,
    recordHistory,
    setIsMobileInspectorOpen,
    setTemplateError,
    initialSelectedNodeId: activePage?.rootNodeId ?? null,
  });

  // ── Page operations sub-hook ─────────────────────────────────────────────
  const pageOps = useBuilderPageOperations({
    website,
    websiteRef,
    activePageId,
    setActivePageId,
    setSelectedNodeId: componentOps.setSelectedNodeId,
    recordHistory,
  });

  // ── Theme sub-hook ───────────────────────────────────────────────────────
  const themeOps = useBuilderTheme(website, recordHistory, websiteRef, setTemplateError);

  const { liveWebsiteUrl, openStandalonePreview } = useStandalonePreview({
    activePage,
    builderShopId,
    currentTenant,
    isRtl,
    previewWebsite,
  });

  // ── Publishing sub-hook ────────────────────────────────────────────────────
  const publishing = useBuilderPublishing(
    websiteRef,
    builderShopIdRef,
    builderShopSlugRef,
    saveDraft,
    setHistoryLog,
    recordHistory,
    draftVersionRef,
    autosaveStatus
  );

  // ── Publish wrapper: unsaved code drafts go live with the publish ────────
  // The code environment no longer publishes by itself ("النشر من بره").
  // Merchants preview draft code in the canvas first; when they hit the
  // normal external publish button, whatever they previewed must go live —
  // so pending drafts are committed here as ONE undoable history entry
  // before the pipeline saves the draft. Invalid files (bad JSON) are
  // skipped by applyWebsiteFileDrafts, matching the preview exactly.
  const publishWithDrafts = useCallback(async () => {
    const drafts = codeDraftsRef.current;
    const draftCount = Object.keys(drafts).length;
    if (draftCount > 0) {
      const next = applyWebsiteFileDrafts(websiteRef.current, drafts);
      if (next !== websiteRef.current) {
        recordHistory(
          draftCount === 1
            ? 'تطبيق ملف كود غير محفوظ قبل النشر'
            : `تطبيق ${draftCount} ملفات كود غير محفوظة قبل النشر`,
          next
        );
      }
      setCodeDrafts({});
    }
    await publishing.runPublishPipeline();
  }, [publishing, recordHistory]);

  // ── Visual editing of full-site code pages (no-code editing) ─────────────
  // The canvas preview of a full-site code page runs the editor bridge; it
  // reports selections and inline text edits here. Every edit is patched
  // into pages/<slug>/body.html via the code-draft pipeline: draft overlay
  // (instant preview) → debounced commit → one undoable history entry →
  // autosave. The merchant's code file stays the single source of truth.
  const [codeSelection, setCodeSelection] = useState<CodeSelectionInfo | null>(null);
  const [codeEditNotice, setCodeEditNotice] = useState<{
    tone: 'ok' | 'error';
    text: string;
    seq: number;
  } | null>(null);
  const codeNoticeSeqRef = useRef(0);
  const codeCommitTimerRef = useRef<number | null>(null);
  const codeCommitRef = useRef<{ path: string; code: string } | null>(null);
  // The full-site NODE whose bridge/inspector edits are routed to its component
  // code file (merge flow). null = the page body file (page-level preview).
  const codeSelectionNodeIdRef = useRef<string | null>(null);

  const pushCodeEditNotice = useCallback((tone: 'ok' | 'error', text: string) => {
    codeNoticeSeqRef.current += 1;
    setCodeEditNotice({ tone, text, seq: codeNoticeSeqRef.current });
  }, []);

  /** Commit the latest pending visual edit(s) into history + autosave. */
  const flushCodeSiteEdits = useCallback((): boolean => {
    if (codeCommitTimerRef.current) {
      window.clearTimeout(codeCommitTimerRef.current);
      codeCommitTimerRef.current = null;
    }
    const pending = codeCommitRef.current;
    codeCommitRef.current = null;
    if (!pending) return false;
    const result = writeWebsiteFile(websiteRef.current, pending.path, pending.code);
    if (!result || result.error || !result.changed) {
      if (result?.error) pushCodeEditNotice('error', result.error);
      return false;
    }
    recordHistory('تعديل بصري على موقع الكود', result.website);
    setCodeDraftFile(pending.path, null);
    return true;
  }, [recordHistory, setCodeDraftFile, pushCodeEditNotice]);

  const applyCodeSiteEdit = useCallback(
    (op: CodeEditOp, opts?: { nodeId?: string | null }) => {
      const page = activePage;
      if (!page) return;
      // Route to the embedding full-site NODE's component code file when the
      // bridge/inspector works inside one (merge flow); otherwise the page body.
      const targetNodeId =
        opts && opts.nodeId !== undefined ? opts.nodeId : codeSelectionNodeIdRef.current;
      let path: string | null;
      if (targetNodeId) {
        const node = previewWebsite.components?.[targetNodeId];
        path = node ? nodeFilePath(node, 'html') : null;
      } else {
        path = `pages/${page.slug || page.id}/body.html`;
      }
      if (!path) return;
      const current = readWebsiteFile(previewWebsite, path) ?? '';
      const result = applyCodeEditOp(current, op);
      if (result.error) {
        pushCodeEditNotice('error', result.error);
        return;
      }
      // Draft overlay → canvas preview updates instantly; commit follows.
      setCodeDraftFile(path, result.code);
      codeCommitRef.current = { path, code: result.code };
      if (codeCommitTimerRef.current) window.clearTimeout(codeCommitTimerRef.current);
      codeCommitTimerRef.current = window.setTimeout(() => {
        codeCommitTimerRef.current = null;
        flushCodeSiteEdits();
      }, 700);
      pushCodeEditNotice(
        'ok',
        targetNodeId
          ? 'تم التعديل ✅ بيتسجل في كود القسم وبيتحفظ تلقائيًا'
          : 'تم التعديل ✅ بيتسجل في كود الصفحة وبيتحفظ تلقائيًا'
      );
    },
    [activePage, previewWebsite, setCodeDraftFile, flushCodeSiteEdits, pushCodeEditNotice]
  );

  const { setSelectedNodeId: setNodeSelection } = componentOps;
  const selectCodeElement = useCallback(
    (info: CodeSelectionInfo | null, opts?: { nodeId?: string | null }) => {
      codeSelectionNodeIdRef.current = opts?.nodeId ?? null;
      setCodeSelection(info);
      if (info) {
        setNodeSelection(null);
        // Match tree-node selection UX: the inspector opens on mobile too.
        setIsMobileInspectorOpen(true);
      }
    },
    [setNodeSelection, setIsMobileInspectorOpen]
  );

  /**
   * MERGE FLOW — the unification this builder was missing: a full-code page
   * (pages/<slug>/body.html carrying an entire site) becomes ONE full-site
   * node appended to the component tree. Ready-made sections, the inspector,
   * dragging, undo and the code environment (the node's component files) then
   * all operate on the SAME page, and the published page renders sections and
   * the code document together through PublicSiteRenderer. The original code
   * is preserved verbatim inside the node; undoable via history.
   */
  const mergeCodePageIntoTree = useCallback((): boolean => {
    const page = activePage;
    if (!page) return false;
    const pagePath = `pages/${page.slug || page.id}/body.html`;
    // Merge from the DRAFT-COMPOSITED state so unsaved code-env keystrokes
    // are carried into the node instead of being lost.
    const base = applyWebsiteFileDrafts(websiteRef.current, codeDraftsRef.current);
    const code = readWebsiteFile(base, pagePath) ?? '';
    if (!isFullSiteCode(code)) {
      pushCodeEditNotice('error', 'مفيش كود موقع كامل في الصفحة دي نقدر ندمجه');
      return false;
    }
    const rootNodeId = page.rootNodeId;
    const root = base.components?.[rootNodeId];
    if (!root) {
      pushCodeEditNotice('error', 'شجرة الصفحة غير موجودة');
      return false;
    }
    const nodeId = `site_code_${Date.now().toString(36)}`;
    const node: ComponentNode = {
      id: nodeId,
      name: 'كود الموقع الكامل',
      type: 'custom-code',
      category: 'interactive',
      parentId: rootNodeId,
      childrenIds: [],
      props: {
        html: code,
        title: page.metadata?.title || base.name || 'موقعي',
      },
      styles: { desktop: {} },
      customCode: { enabled: true, tsxSnippet: code, fullSite: true },
    };
    const next: Website = {
      ...base,
      components: {
        ...base.components,
        [nodeId]: node,
        [rootNodeId]: { ...root, childrenIds: [...(root.childrenIds || []), nodeId] },
      },
      pages: (base.pages || []).map((p) =>
        p.id === page.id ? ({ ...p, customBodyCode: '' } as typeof p) : p
      ),
    };
    flushCodeSiteEdits();
    recordHistory('دمج كود الموقع الكامل مع شجرة الأقسام', next);
    // The body code now lives inside the node — drop its draft so the
    // preview cannot resurrect the old page-level copy.
    setCodeDraftFile(pagePath, null);
    codeSelectionNodeIdRef.current = null;
    setNodeSelection(nodeId);
    pushCodeEditNotice(
      'ok',
      'تم الدمج ✅ كودك بقى قسم جوه الشجرة — أضف أقسام حواليه، وعدّل الكود في أي وقت من زرار «الكود»'
    );
    return true;
  }, [
    activePage,
    recordHistory,
    setCodeDraftFile,
    setNodeSelection,
    pushCodeEditNotice,
    flushCodeSiteEdits,
  ]);

  // Tree selection and code-element selection are mutually exclusive.
  useEffect(() => {
    if (componentOps.selectedNodeId) setCodeSelection(null);
  }, [componentOps.selectedNodeId]);
  // Switching pages always drops the preview selection.
  useEffect(() => {
    codeSelectionNodeIdRef.current = null;
    setCodeSelection(null);
  }, [activePageId]);

  /** Exit: commit pending visual/code edits and persist before navigating. */
  const exitBuilder = useCallback(() => {
    void (async () => {
      flushCodeSiteEdits();
      const drafts = codeDraftsRef.current;
      if (Object.keys(drafts).length > 0) {
        const next = applyWebsiteFileDrafts(websiteRef.current, drafts);
        if (next !== websiteRef.current) {
          recordHistory('تطبيق تعديلات الكود غير المحفوظة قبل الخروج', next);
        }
      }
      try {
        await saveDraftWithWebsite(true);
      } catch {
        // Exit anyway — the local backup + autosave effect keep a copy.
      }
      onExit?.();
    })();
  }, [flushCodeSiteEdits, recordHistory, saveDraftWithWebsite, onExit]);

  // ── AI sub-hook ──────────────────────────────────────────────────────────
  const aiOps = useBuilderAI({
    website,
    websiteRef,
    activePage,
    selectedNodeId: componentOps.selectedNodeId,
    recordHistory,
    setSelectedNodeId: componentOps.setSelectedNodeId,
    setWebsite,
    setAutosaveStatus,
    setActiveTemplateId,
    setActivePageId,
    setHoveredNodeId: componentOps.setHoveredNode,
    resetHistory,
    setHistoryLog,
    setIsAiModalOpen,
  });

  // ── Effects ──────────────────────────────────────────────────────────────

  // Auto-detect mobile
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) setViewport('mobile');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const w = window.innerWidth;
      if (w < 640) setViewport('mobile');
      else if (w < 1024) setViewport((prev) => (prev === 'desktop' ? 'tablet' : prev));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync local storage on every website change — key scoped to the current
  // user so another merchant's draft is never readable on a shared browser.
  useEffect(() => {
    if (
      !readOnlyPreview &&
      !isInitializing &&
      typeof window !== 'undefined' &&
      website?.components &&
      website?.pages?.length
    ) {
      try {
        const uid = readUserId();
        if (uid) {
          localStorage.setItem(`ray_builder_last_active_site_${uid}`, JSON.stringify(website));
        }
      } catch (e) {
        console.error('[builder] failed to persist last active site locally', e);
      }
    }
  }, [isInitializing, readOnlyPreview, website]);

  // Autosave on unsaved changes
  useEffect(() => {
    if (readOnlyPreview || isInitializing) return undefined;
    return runAutosave(website);
  }, [autosaveStatus, builderShopId, isInitializing, readOnlyPreview, website]); // eslint-disable-line

  useBuilderBootstrap({
    initialPreviewSnapshot,
    setBuilderShopId,
    setBuilderShopSlug,
    setBuilderShopName,
    setShopProducts,
    setCurrentTenant,
    setIsInitializing,
    setLocalDraftRecovery,
    setWebsite,
    setActivePageId,
    setAutosaveStatus,
    setTemplateError,
    builderShopIdRef,
    hasPersistedWebsiteRef,
    websiteLoadFailedRef,
    draftVersionRef,
  });

  // ── Website utility helpers ───────────────────────────────────────────────

  const updateWebsiteSettings = useCallback(
    (settingsPatch: Partial<WebsiteSettings>) => {
      recordHistory('تحديث إعدادات الموقع', (prev) => mergeWebsiteSettings(prev, settingsPatch));
    },
    [recordHistory]
  );

  const { switchWebsite } = useWebsiteSwitcher({
    builderShopId,
    builderShopSlug,
    builderShopName,
    websiteRef,
    websiteRevisionRef,
    hasPersistedWebsiteRef,
    websiteLoadFailedRef,
    activeTemplateId,
    autosaveStatus,
    componentOps,
    recordHistory,
    saveDraft,
    setTemplateError,
    setActiveTemplateId,
    setActivePageId,
    isInitializing,
    pendingTemplateApplicationRef,
  });

  // ── Context value ────────────────────────────────────────────────────────

  if (!templatesReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50" dir="rtl">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-[3px] border-slate-300 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-xs font-bold">جاري تجهيز مكتبة القوالب…</p>
        </div>
      </div>
    );
  }

  return (
    <BuilderContext.Provider
      value={{
        // Tenant & Website
        currentTenant,
        website,
        activeTemplateId,
        templateError,
        allTemplatesList: getFullWebsiteTemplateMetadata(),
        switchWebsite,

        // Pages
        activePageId,
        ...pageOps,

        // Component tree
        ...componentOps,
        // (selectedNodeId, selectedNode, selectionBreadcrumbs, hoveredNodeId,
        //  selectNode, setHoveredNode, updateNodeProps, updateNodeStyle,
        //  insertNode, insertSectionTemplate, deleteNode, duplicateNode,
        //  moveNode, moveNodePosition, reorderChildren, toggleNodeVisibility,
        //  toggleNodeLock, renameNode, updateNodeCustomCode, updateScopedComponentCode)

        // Theme
        theme: website.theme,
        ...themeOps,

        // Viewport & Layout
        viewport,
        setViewport,
        zoom,
        setZoom,
        activeSidebarTab,
        setActiveSidebarTab,
        activeInspectorTab,
        setActiveInspectorTab,
        isRtl,
        setIsRtl,

        // Modals
        isCodeWorkspaceOpen,
        setIsCodeWorkspaceOpen,
        codeActiveFile,
        setCodeActiveFile,
        editingMode,
        setEditingMode,
        isLivePreviewOpen,
        setIsLivePreviewOpen,
        isPublishModalOpen,
        setIsPublishModalOpen,
        isAiModalOpen,
        setIsAiModalOpen,
        isDevDrawerOpen,
        setIsDevDrawerOpen,

        // History
        canUndo,
        canRedo,
        undo,
        redo,
        recordHistory,
        historyLog,
        autosaveStatus,
        saveDraft: saveDraftWithWebsite,
        localDraftRecoveryAvailable: Boolean(localDraftRecovery),
        restoreLocalDraft,
        dismissLocalDraftRecovery,

        // Publishing
        ...publishing,
        runPublishPipeline: publishWithDrafts,

        // Code environment live drafts
        codeDrafts,
        setCodeDraftFile,
        previewWebsite,
        hasCodeDrafts,

        // Visual editing of full-site code pages
        codeSelection,
        selectCodeElement,
        applyCodeSiteEdit,
        mergeCodePageIntoTree,
        codeEditNotice,
        pushCodeEditNotice,
        builderShopId,
        exitBuilder,

        // AI
        ...aiOps,

        // Cart & Commerce
        ...cart,

        // Layout & Real URLs (onExit = exitBuilder: pending code edits are
        // committed and saved before navigating away)
        onExit: exitBuilder,
        isFocusMode,
        setIsFocusMode,
        toggleFocusMode,
        builderShopSlug,
        builderShopName,
        shopProducts,
        liveWebsiteUrl,
        openStandalonePreview,
        isMobileInspectorOpen,
        setIsMobileInspectorOpen,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        isThemeLoading,
        setIsThemeLoading,
        updateWebsiteSettings,
      }}
    >
      {isInitializing ? (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
          <div className="text-center max-w-sm">
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-blue-600 border-t-transparent mx-auto mb-4" />
            <p className="text-sm text-slate-500 font-medium">
              جاري تحميل محرر الموقع... حمّل مبروك
            </p>
          </div>
        </div>
      ) : (
        children
      )}
    </BuilderContext.Provider>
  );
};

export const useBuilder = (): BuilderContextType => {
  const context = useContext(BuilderContext);
  if (!context) {
    throw new Error('useBuilder must be used within a BuilderProvider');
  }
  return context;
};

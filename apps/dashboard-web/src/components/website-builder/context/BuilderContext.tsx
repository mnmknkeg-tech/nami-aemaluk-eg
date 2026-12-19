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
import type { CodeActiveFileId } from './types';
import { useDebouncedFlush } from './hooks/useDebouncedFlush';
import {
  useBuilderComponentOperations,
  type WebsiteReducer,
} from './hooks/useBuilderComponentOperations';
import { useBuilderTheme } from './hooks/useBuilderTheme';
import { mergeWebsiteSettings, useBuilderHistory } from './hooks/useBuilderHistory';
import { useBuilderPublishing } from './hooks/useBuilderPublishing';

// Utilities
import { getHomePageId, getInitialBuilderState, normalizeWebsite } from './builderUtils';
// استيراد نسبي مقصود (برنامج الـ typecheck الجذري بيخلي `@/*` على packages/shared)
import { readUserId } from '../../../lib/session-keys';
import {
  anchorAbsoluteChildren,
  applyCodeEditOp,
  applyWebsiteFileDrafts,
  nodeFilePath,
  normalizeWebsiteCodePages,
  readWebsiteFile,
  websiteHasAnyCodeContent,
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
  const [codeActiveFile, setCodeActiveFile] = useState<CodeActiveFileId>('html');
  const [isLivePreviewOpen, setIsLivePreviewOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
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
  // PERMANENT UNIFICATION: full-site code pages become tree nodes before any
  // state consumer (canvas, history, autosave) ever sees a legacy shape.
  const initialWebsite = normalizeWebsiteCodePages(initialBuilderData.website).website;
  const [website, setWebsiteState] = useState<Website>(initialWebsite);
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

  // The tree carries the merchant's raw scripts inside fullSite code nodes,
  // and merchant-authored code can also live in plain widgets' snippet fields,
  // props.html, or page-level head/body code. The server validates the payload
  // against the declared mode — visual mode would reject every save. The
  // effective mode upgrades to full_code automatically whenever the payload
  // carries ANY code, so the declaration always matches what is being saved
  // (keying on fullSite nodes alone downgraded the mode after deletions and
  // bricked saving).
  const hasAnyCodeContent = useMemo(() => websiteHasAnyCodeContent(website), [website]);
  const effectiveEditingMode: EditingModeId = hasAnyCodeContent ? 'full_code' : editingMode;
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

  // الخادم هو المرجع عند تعارض الحفظ التلقائي: المحرر يتبنى نسخة الخادم فورًا
  // (مثلاً حفظ MCP أو جهاز آخر) بدل مزاحمة المستخدم بدايلوج في كل حفظ تلقائي.
  const adoptServerWebsite = useCallback(
    (serverWebsite: Website, version: number) => {
      draftVersionRef.current = version;
      setWebsite(normalizeWebsite(serverWebsite));
    },
    [setWebsite]
  );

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
    initialWebsite,
    websiteRef,
    builderShopId,
    editingModeRef,
    draftVersionRef,
    websiteRevisionRef,
    adoptServerWebsite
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

  // Never let closing the tab silently drop unsaved work: the autosave
  // debounces ~1.5s, so a quick close inside that window would lose the
  // latest edits. Warn unless everything is already saved.
  useEffect(() => {
    if (readOnlyPreview) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (autosaveStatus !== 'saved') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [autosaveStatus, readOnlyPreview]);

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

  // Escape with a code element selected hands the selection back to the tree
  // (first Escape) before the tree-node climb (second Escape). A ref keeps
  // the hook's keydown listener stable across renders.
  const codeSelectionEscapeRef = useRef<() => boolean>(() => false);
  const componentOps = useBuilderComponentOperations({
    website,
    websiteRef,
    activePage,
    viewport,
    recordHistory,
    setIsMobileInspectorOpen,
    setTemplateError,
    initialSelectedNodeId: activePage?.rootNodeId ?? null,
    onEscapeConsume: () => codeSelectionEscapeRef.current(),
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
  // The full-site node the selection belongs to (null = page-level or none) —
  // canvas frames use it to route selection-restore messages.
  const [codeSelectionNodeId, setCodeSelectionNodeId] = useState<string | null>(null);
  const [codeEditNotice, setCodeEditNotice] = useState<{
    tone: 'ok' | 'error';
    text: string;
    seq: number;
  } | null>(null);
  const codeNoticeSeqRef = useRef(0);
  // The full-site NODE whose bridge/inspector edits are routed to its component
  // code file (merge flow). null = the page body file (page-level preview).
  const codeSelectionNodeIdRef = useRef<string | null>(null);

  const pushCodeEditNotice = useCallback((tone: 'ok' | 'error', text: string) => {
    codeNoticeSeqRef.current += 1;
    setCodeEditNotice({ tone, text, seq: codeNoticeSeqRef.current });
  }, []);

  /** Commit the latest pending visual edit(s) into history + autosave.
      ONE shared pending-batch mechanic with the code environment's draft
      streaming (useDebouncedFlush) — and Map-based: rapid edits on DIFFERENT
      files inside the 700ms window all commit now, instead of a single slot
      silently keeping only the last one (the rest lingered as uncommitted
      drafts until publish). One undoable history entry per burst, exactly
      like before. */
  const codeCommitOutcomeRef = useRef(false);
  const {
    schedule: scheduleCodeCommit,
    flushNow: flushCodeCommitNow,
    pendingRef: codeCommitPendingRef,
  } = useDebouncedFlush<string>(700, (pending) => {
    let next = websiteRef.current;
    const committedPaths: string[] = [];
    pending.forEach((code, path) => {
      const result = writeWebsiteFile(next, path, code);
      if (!result || result.error || !result.changed) {
        if (result?.error) pushCodeEditNotice('error', result.error);
        return;
      }
      next = result.website;
      committedPaths.push(path);
    });
    if (committedPaths.length > 0) {
      recordHistory('تعديل بصري على موقع الكود', next);
      for (const p of committedPaths) setCodeDraftFile(p, null);
    }
    codeCommitOutcomeRef.current = committedPaths.length > 0;
  });
  const flushCodeSiteEdits = useCallback((): boolean => {
    if (codeCommitPendingRef.current.size === 0) return false;
    flushCodeCommitNow();
    return codeCommitOutcomeRef.current;
  }, [flushCodeCommitNow, codeCommitPendingRef]);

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
      scheduleCodeCommit(path, result.code);
      // Re-anchor the selection with the element's NEW position in the patched
      // code: a style edit followed by delete used to hit "الكود اتغيّر بعد
      // التحديد" because the first op invalidated the captured path.
      if (result.nextRef && codeSelection && Array.isArray(codeSelection.path)) {
        setCodeSelection({
          ...codeSelection,
          path: result.nextRef.path,
          tagChain: result.nextRef.tagChain,
          fingerprint: result.nextRef.fingerprint ?? codeSelection.fingerprint,
        });
      }
      pushCodeEditNotice(
        'ok',
        targetNodeId
          ? 'تم التعديل ✅ بيتسجل في كود القسم وبيتحفظ تلقائيًا'
          : 'تم التعديل ✅ بيتسجل في كود الصفحة وبيتحفظ تلقائيًا'
      );
    },
    [
      activePage,
      previewWebsite,
      codeSelection,
      setCodeDraftFile,
      scheduleCodeCommit,
      pushCodeEditNotice,
    ]
  );

  const { setSelectedNodeId: setNodeSelection } = componentOps;
  /** Hand the selection back to the tree: clears the code-element selection
      and selects the code node itself (wrapper spacing / layers ops). */
  const clearCodeSelectionIntoNode = useCallback(() => {
    const nodeId = codeSelectionNodeIdRef.current;
    codeSelectionNodeIdRef.current = null;
    setCodeSelection(null);
    setCodeSelectionNodeId(null);
    if (nodeId && websiteRef.current.components?.[nodeId]) {
      setNodeSelection(nodeId);
    }
  }, [setNodeSelection]);
  codeSelectionEscapeRef.current = () => {
    if (codeSelectionNodeIdRef.current) {
      clearCodeSelectionIntoNode();
      return true;
    }
    return false;
  };
  const selectCodeElement = useCallback(
    (info: CodeSelectionInfo | null, opts?: { nodeId?: string | null }) => {
      codeSelectionNodeIdRef.current = opts?.nodeId ?? null;
      setCodeSelection(info);
      setCodeSelectionNodeId(info ? (opts?.nodeId ?? null) : null);
      if (info) {
        setNodeSelection(null);
        // Match tree-node selection UX: the inspector opens on mobile too.
        setIsMobileInspectorOpen(true);
      }
    },
    [setNodeSelection, setIsMobileInspectorOpen]
  );

  /**
   * PERMANENT UNIFICATION — code and sections are ONE document, always. Any
   * page whose body code is a full site is silently represented in the tree
   * as a full-site code node (the Elementor/Webflow model: code is a node
   * type, not a separate mode with a merge button). Runs on load, after
   * template application, and whenever the code environment produces a full
   * site. Afterwards the node owns the code — the code environment edits the
   * node's component files — and the page-level body copy is cleared so the
   * published route renders the unified tree exactly once.
   */
  const autoNormalizeCodePages = useCallback((): boolean => {
    // Read the DRAFT-COMPOSITED state so unsaved code-env keystrokes are
    // carried into the node instead of being lost.
    const base = applyWebsiteFileDrafts(websiteRef.current, codeDraftsRef.current);
    const { website: next, pageIds } = normalizeWebsiteCodePages(base);
    if (pageIds.length === 0) return false;
    // Commit any pending code edit first (it is already inside `next`), then
    // swap in the normalized website and drop the page-body drafts so the
    // preview cannot resurrect the old page-level copy.
    flushCodeSiteEdits();
    setWebsite(next);
    for (const pageId of pageIds) {
      const page = (next.pages || []).find((candidate) => candidate.id === pageId);
      if (page) setCodeDraftFile(`pages/${page.slug || page.id}/body.html`, null);
    }
    return true;
  }, [flushCodeSiteEdits, setCodeDraftFile, setWebsite]);

  // The pass is identity-preserving: it only acts when a page still needs
  // unification, so re-running on every website change is cheap and any
  // update loop terminates after one swap.
  useEffect(() => {
    autoNormalizeCodePages();
  }, [autoNormalizeCodePages, website]);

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

  // Ctrl/Cmd+S: save like a proper editor — flush pending visual edits, then
  // persist the draft. Deliberately works while typing; the browser's own
  // save dialog is never what a merchant wants here.
  useEffect(() => {
    const onSaveShortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      flushCodeSiteEdits();
      void (async () => {
        try {
          await saveDraftWithWebsite(true);
          pushCodeEditNotice('ok', 'تم حفظ التعديلات ✓');
        } catch {
          pushCodeEditNotice('error', 'تعذّر حفظ التعديلات — أعد المحاولة.');
        }
      })();
    };
    window.addEventListener('keydown', onSaveShortcut);
    return () => window.removeEventListener('keydown', onSaveShortcut);
  }, [flushCodeSiteEdits, saveDraftWithWebsite, pushCodeEditNotice]);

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
        clearCodeSelectionIntoNode,
        codeActiveFile,
        setCodeActiveFile,
        editingMode,
        setEditingMode,
        isLivePreviewOpen,
        setIsLivePreviewOpen,
        isPublishModalOpen,
        setIsPublishModalOpen,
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

        // Visual editing of full-site code (always tree-embedded)
        codeSelection,
        codeSelectionNodeId,
        selectCodeElement,
        applyCodeSiteEdit,
        codeEditNotice,
        pushCodeEditNotice,
        builderShopId,
        exitBuilder,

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

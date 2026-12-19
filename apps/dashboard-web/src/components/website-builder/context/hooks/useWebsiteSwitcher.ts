import { useCallback, useEffect } from 'react';
import { Website } from '../../types/builder';
import { readUserId } from '../../../../lib/session-keys';
import { getMergedThemeTokens } from '../../data/themes/utils';
import { BLANK_TEMPLATE_ENTRY } from '../builderContextConstants';
import {
  createFullWebsiteTemplateCandidate,
  getHomePageId,
  hasWebsiteContentToReplace,
  persistTemplateCandidateBeforeCommit,
} from '../builderUtils';
import { loadFullWebsiteTemplate, loadThemePreset } from '../../data/registry';
import { confirmDialog } from '../../components/confirm/confirmStore';

export interface WebsiteSwitcherDeps {
  builderShopId: string;
  builderShopSlug: string;
  builderShopName: string;
  websiteRef: { current: Website };
  websiteRevisionRef: { current: number };
  hasPersistedWebsiteRef: { current: boolean };
  websiteLoadFailedRef: { current: boolean };
  activeTemplateId: string;
  autosaveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
  componentOps: {
    setSelectedNodeId: (id: string | null) => void;
    setHoveredNode: (id: string | null) => void;
  };
  recordHistory: (actionDesc: string, newWebsite: Website, reset?: boolean) => void;
  saveDraft: (website: Website, manual?: boolean) => Promise<boolean>;
  setTemplateError: (error: string | null) => void;
  setActiveTemplateId: (id: string) => void;
  setActivePageId: (id: string) => void;
  isInitializing: boolean;
  pendingTemplateApplicationRef: { current: string | null };
}

/**
 * Full-website template switcher (themes gallery / ?template=blank / the
 * applyTemplate URL entry). Applies the candidate template atomically: it
 * persists the candidate BEFORE committing it to history so a failed save
 * never corrupts the local draft, then wires the new home page selection and
 * remembers the applied template per user. The applyTemplate URL effect is
 * kept alongside because it drives switchWebsite directly.
 */
export const useWebsiteSwitcher = ({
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
}: WebsiteSwitcherDeps) => {
  // Switchers (full template / tenant replacement)
  const switchWebsite = useCallback(
    async (websiteId: string, presetId?: string, variant = 0): Promise<boolean> => {
      let candidate: Website;
      let entry: ReturnType<typeof loadFullWebsiteTemplate>;
      try {
        if (!builderShopId) throw new Error('تعذّر تحديد المتجر لحفظ قالب الموقع.');
        if (websiteLoadFailedRef.current) {
          throw new Error(
            'تعذر تحميل مسودة الموقع الحالية؛ لم يُطبّق القالب لحماية محتوى متجرك. أعد تحميل المحرر وحاول مجددًا.'
          );
        }
        if (websiteId === 'blank') {
          entry = BLANK_TEMPLATE_ENTRY;
        } else {
          entry = loadFullWebsiteTemplate(websiteId, variant);
        }
        const presetTheme = presetId
          ? getMergedThemeTokens(loadThemePreset(presetId).presetKey)
          : undefined;
        candidate = createFullWebsiteTemplateCandidate(
          websiteRef.current,
          entry,
          {
            shopId: builderShopId,
            shopSlug: builderShopSlug,
            shopName: builderShopName || undefined,
            preserveExistingIdentity: hasPersistedWebsiteRef.current,
          },
          presetTheme
        );
        if (
          entry.id === activeTemplateId &&
          !presetId &&
          JSON.stringify(candidate.pages) === JSON.stringify(websiteRef.current.pages) &&
          JSON.stringify(candidate.components) === JSON.stringify(websiteRef.current.components)
        ) {
          return true;
        }
        const hasUnsavedChanges = autosaveStatus !== 'saved';
        if (hasWebsiteContentToReplace(websiteRef.current) || hasUnsavedChanges) {
          const proceed = await confirmDialog({
            title: `تطبيق قالب "${entry.displayName}"`,
            message: `سيستبدل صفحات ومكونات ومحتوى مسودة موقعك الحالية.${hasUnsavedChanges ? ' لديك أيضًا تغييرات غير محفوظة ستُستبدل.' : ''} سيُحفظ التغيير كمسودة فقط ولن يُنشر. يمكنك التراجع عنه من سجل التراجع بعد التطبيق. هل تريد المتابعة؟`,
            confirmLabel: 'تطبيق القالب',
            danger: true,
          });
          if (!proceed) return false;
        }

        const startingRevision = websiteRevisionRef.current;
        const applied = await persistTemplateCandidateBeforeCommit(
          candidate,
          (snapshot) => saveDraft(snapshot, false),
          (savedCandidate) => {
            recordHistory(`تطبيق قالب الموقع (${entry.displayName})`, savedCandidate, true);
            setActiveTemplateId(entry.id);
            const firstPageId = getHomePageId(savedCandidate) || 'page_home';
            const firstPage = savedCandidate.pages.find((page) => page.id === firstPageId);
            setActivePageId(firstPageId);
            componentOps.setSelectedNodeId(
              firstPage && savedCandidate.components[firstPage.rootNodeId]
                ? firstPage.rootNodeId
                : null
            );
            componentOps.setHoveredNode(null);
            setTemplateError(null);
            if (typeof window !== 'undefined') {
              try {
                const uid = readUserId();
                if (uid) {
                  localStorage.setItem(`ray_builder_selected_template_${uid}`, entry.id);
                }
              } catch (error) {
                console.error('[WebsiteBuilder] Could not remember the applied template.', error);
              }
            }
          },
          () => startingRevision === websiteRevisionRef.current
        );
        if (!applied && startingRevision !== websiteRevisionRef.current) {
          const restored = await saveDraft(websiteRef.current, false);
          throw new Error(
            restored
              ? 'تغيرت المسودة أثناء تطبيق القالب؛ أُعيد حفظ أحدث مسودتك ولم يُطبّق القالب.'
              : 'تغيرت المسودة أثناء تطبيق القالب وتعذّر تأكيد استعادة أحدث نسخة على الخادم.'
          );
        }
        if (!applied) {
          throw new Error('لم يتم حفظ قالب الموقع على الخادم؛ بقيت مسودة موقعك الحالية كما هي.');
        }

        return true;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : `Unable to load website template "${websiteId}".`;
        console.error('[WebsiteBuilder] Website template switch failed.', {
          templateId: websiteId,
          error,
        });
        setTemplateError(message);
        return false;
      }
    },
    [
      activeTemplateId,
      autosaveStatus,
      builderShopId,
      builderShopSlug,
      componentOps,
      recordHistory,
      saveDraft,
      setTemplateError,
      websiteRef,
      websiteRevisionRef,
    ]
  );

  useEffect(() => {
    if (isInitializing || !builderShopId || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('applyTemplate') !== '1') return;

    const templateId = url.searchParams.get('template');
    const presetId = url.searchParams.get('preset') || undefined;
    const variantRaw = url.searchParams.get('variant');
    const variant = variantRaw ? Math.max(0, Number.parseInt(variantRaw, 10) || 0) : 0;
    const requestKey = `${templateId || ''}:${presetId || ''}:${variant}`;
    if (!templateId || pendingTemplateApplicationRef.current === requestKey) return;
    pendingTemplateApplicationRef.current = requestKey;

    void switchWebsite(templateId, presetId, variant).finally(() => {
      const currentUrl = new URL(window.location.href);
      currentUrl.searchParams.delete('applyTemplate');
      currentUrl.searchParams.delete('template');
      currentUrl.searchParams.delete('preset');
      currentUrl.searchParams.delete('variant');
      window.history.replaceState(
        {},
        '',
        `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
      );
    });
  }, [builderShopId, isInitializing, switchWebsite]);

  return { switchWebsite };
};

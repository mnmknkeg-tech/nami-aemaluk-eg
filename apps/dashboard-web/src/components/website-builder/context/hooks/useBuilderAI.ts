import { useCallback } from 'react';
import {
  componentSupportsChildren,
  isAllowedProductsParent,
  isRegisteredComponentType,
} from '@ray-eg/shared/builder';
import { ComponentNode, Page, Website } from '../../types/builder';
import { StructuredAiPatch } from '../../types/ai';
import { getPageReachableNodeIds } from './useBuilderComponentOperations';

/** Apply AI content replacement without allowing it to mutate persisted tree identity. */
export const mergeAiNodeReplacement = (
  target: ComponentNode,
  replacement: Record<string, unknown>
): ComponentNode => ({
  ...target,
  ...replacement,
  id: target.id,
  type: target.type,
  category: target.category,
  parentId: target.parentId,
  childrenIds: target.childrenIds,
});

export interface UseBuilderAIProps {
  website: Website;
  websiteRef?: { current: Website };
  activePage: Page;
  selectedNodeId: string | null;
  recordHistory: (actionDesc: string, newWebsite: Website) => void;
  setSelectedNodeId: (id: string | null) => void;
  setWebsite: (w: Website) => void;
  setAutosaveStatus?: (status: 'saved' | 'saving' | 'unsaved' | 'error') => void;
  setActiveTemplateId: (id: string) => void;
  setActivePageId: (id: string) => void;
  setHoveredNodeId: (id: string | null) => void;
  resetHistory: (label: string) => void;
  setHistoryLog: React.Dispatch<React.SetStateAction<string[]>>;
  setIsAiModalOpen: (open: boolean) => void;
}

export const useBuilderAI = ({
  website,
  websiteRef,
  activePage,
  selectedNodeId,
  recordHistory,
  setSelectedNodeId,
  setWebsite,
  setAutosaveStatus,
  setActiveTemplateId,
  setActivePageId,
  setHoveredNodeId,
  resetHistory,
  setHistoryLog,
  setIsAiModalOpen,
}: UseBuilderAIProps) => {
  const applyAiPatch = useCallback(
    (patch: StructuredAiPatch) => {
      const currentWebsite = websiteRef?.current ?? website;
      const updatedComponents = { ...currentWebsite.components };
      let updatedTheme = { ...currentWebsite.theme };
      // AI edits and their initial selection are scoped to the open page.
      // Newly inserted standalone nodes join this set for subsequent operations in the same patch.
      const activePageNodeIds = getPageReachableNodeIds(currentWebsite, activePage.rootNodeId);
      let targetSelectId =
        patch.targetNodeIds?.find((id) => activePageNodeIds.has(id)) ||
        (selectedNodeId && activePageNodeIds.has(selectedNodeId) ? selectedNodeId : null);

      patch.operations.forEach((op) => {
        const opType = op.op.toLowerCase();

        if (
          (opType === 'update_style' || op.op === 'UPDATE_STYLE') &&
          op.targetId &&
          activePageNodeIds.has(op.targetId) &&
          updatedComponents[op.targetId]
        ) {
          const target = updatedComponents[op.targetId];
          if (typeof op.value === 'object' && op.value !== null && !op.path.includes('.')) {
            updatedComponents[op.targetId] = {
              ...target,
              styles: {
                ...target.styles,
                desktop: { ...target.styles.desktop, ...op.value },
              },
            };
          } else {
            const pathParts = op.path.split('.');
            const propName = pathParts[pathParts.length - 1];
            updatedComponents[op.targetId] = {
              ...target,
              styles: {
                ...target.styles,
                desktop: { ...target.styles.desktop, [propName]: op.value },
              },
            };
          }
        } else if (
          (opType === 'update_prop' || op.op === 'UPDATE_PROPS') &&
          op.targetId &&
          activePageNodeIds.has(op.targetId) &&
          updatedComponents[op.targetId]
        ) {
          const target = updatedComponents[op.targetId];
          if (
            typeof op.value === 'object' &&
            op.value !== null &&
            (!op.path || op.path === 'props')
          ) {
            updatedComponents[op.targetId] = {
              ...target,
              props: { ...target.props, ...op.value },
            };
          } else {
            const propName = op.path.replace(/^props\./, '');
            updatedComponents[op.targetId] = {
              ...target,
              props: { ...target.props, [propName]: op.value },
            };
          }
        } else if (opType === 'insert_node' || opType === 'add_node') {
          const candidate = op.value?.node || op.value;
          const newNode = candidate as ComponentNode | undefined;
          if (
            newNode &&
            typeof newNode === 'object' &&
            typeof newNode.id === 'string' &&
            newNode.id.trim() &&
            isRegisteredComponentType(newNode.type) &&
            !updatedComponents[newNode.id] &&
            Array.isArray(newNode.childrenIds) &&
            newNode.childrenIds.length === 0
          ) {
            const targetParentId =
              op.value?.targetParentId || newNode.parentId || activePage.rootNodeId;
            const insertAfterId = op.value?.insertAfterId || op.targetId;
            const parentNode = updatedComponents[targetParentId];
            const parentIsOnActivePage = activePageNodeIds.has(targetParentId);

            if (
              parentNode &&
              parentIsOnActivePage &&
              componentSupportsChildren(parentNode.type) &&
              Array.isArray(parentNode.childrenIds) &&
              !parentNode.childrenIds.includes(newNode.id)
            ) {
              const isDuplicateProducts =
                newNode.type === 'products' &&
                [...activePageNodeIds].some((id) => updatedComponents[id]?.type === 'products');
              const hasValidProductParent =
                newNode.type !== 'products' ||
                isAllowedProductsParent(parentNode, activePage.rootNodeId);

              if (!isDuplicateProducts && hasValidProductParent) {
                const currentChildren = [...parentNode.childrenIds];
                const insertIdx = insertAfterId ? currentChildren.indexOf(insertAfterId) : -1;
                if (insertIdx !== -1) {
                  currentChildren.splice(insertIdx + 1, 0, newNode.id);
                } else {
                  currentChildren.push(newNode.id);
                }
                updatedComponents[newNode.id] = { ...newNode, parentId: targetParentId };
                updatedComponents[targetParentId] = { ...parentNode, childrenIds: currentChildren };
                activePageNodeIds.add(newNode.id);
                targetSelectId = newNode.id;
              }
            }
          }
        } else if (opType === 'remove_child' && op.targetId && activePageNodeIds.has(op.targetId)) {
          // Detach the node from its page (the record stays for recovery, the
          // same policy as manual deletes) — lets the copilot remove sections.
          const target = updatedComponents[op.targetId];
          if (target?.parentId) {
            const parent = updatedComponents[target.parentId];
            if (parent && Array.isArray(parent.childrenIds)) {
              updatedComponents[target.parentId] = {
                ...parent,
                childrenIds: parent.childrenIds.filter((id) => id !== target.id),
              };
            }
          }
        } else if (opType === 'update_theme_token' && op.path) {
          if (op.path === 'theme.colors.primary' || op.path.includes('primary')) {
            updatedTheme = {
              ...updatedTheme,
              colors: { ...updatedTheme.colors, primary: op.value, primaryHover: op.value },
            };
          }
        } else if (
          opType === 'replace_node' &&
          op.targetId &&
          activePageNodeIds.has(op.targetId) &&
          updatedComponents[op.targetId] &&
          typeof op.value === 'object' &&
          op.value !== null &&
          !Array.isArray(op.value)
        ) {
          const target = updatedComponents[op.targetId];
          // Content replacement must never rewrite graph identity or parent/child edges.
          updatedComponents[op.targetId] = mergeAiNodeReplacement(target, op.value);
        }
      });

      const newWebsite: Website = {
        ...currentWebsite,
        components: updatedComponents,
        theme: updatedTheme,
      };

      recordHistory(
        `تطبيق تعديل الذكاء الاصطناعي: ${patch.summary || patch.description}`,
        newWebsite
      );
      if (targetSelectId && updatedComponents[targetSelectId]) {
        setSelectedNodeId(targetSelectId);
        if (typeof document !== 'undefined') {
          setTimeout(() => {
            const el = document.getElementById(targetSelectId as string);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100);
        }
      }
    },
    [website, websiteRef, selectedNodeId, activePage.rootNodeId, recordHistory, setSelectedNodeId]
  );

  const loadCustomWebsite = useCallback(
    (newWebsite: Website) => {
      setWebsite(newWebsite);
      setAutosaveStatus?.('unsaved');
      setActiveTemplateId(newWebsite.id);
      const firstPage = newWebsite.pages[0];
      setActivePageId(firstPage ? firstPage.id : 'page_home');
      setSelectedNodeId(firstPage ? firstPage.rootNodeId : null);
      setHoveredNodeId(null);
      resetHistory(`تم توليد وبناء موقع جديد بالكامل بالذكاء الاصطناعي: (${newWebsite.name})`);
      setHistoryLog((prev) => [
        `تم توليد وبناء موقع جديد بالكامل بالذكاء الاصطناعي: (${newWebsite.name})`,
        ...prev,
      ]);
      setIsAiModalOpen(false);
    },
    [
      setWebsite,
      setAutosaveStatus,
      setActiveTemplateId,
      setActivePageId,
      setSelectedNodeId,
      setHoveredNodeId,
      resetHistory,
      setHistoryLog,
      setIsAiModalOpen,
    ]
  );

  return { applyAiPatch, loadCustomWebsite };
};

/**
 * builderChatService.ts — the real z.ai copilot connection.
 *
 * Sends the conversation plus a compact LIVE snapshot of the site (pages,
 * tree, theme, selection) to POST /ai/builder/chat; the backend LLM answers
 * with an Arabic reply and an optional structured patch that the dashboard
 * applies through the existing applyAiPatch pipeline.
 */

import { apiRequest } from '../../../../lib/api/client';
import { Website, Page, ComponentNode } from '../../types/builder';

export interface BuilderChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface BuilderChatResult {
  reply: string;
  patch: {
    scope?: string;
    summary?: string;
    operations: Array<Record<string, unknown>>;
  } | null;
}

/** Compact node line: id | type | name | key text — the model's view of the tree. */
const nodeLine = (node: ComponentNode): string => {
  const props = node.props || {};
  const text =
    (typeof props.headingText === 'string' && props.headingText) ||
    (typeof props.title === 'string' && props.title) ||
    (typeof props.text === 'string' && props.text) ||
    (typeof props.label === 'string' && props.label) ||
    '';
  const textPart = text ? ` | نص: ${String(text).slice(0, 60)}` : '';
  const codePart = node.customCode?.fullSite ? ' | كود-موقع-كامل' : '';
  return `- id=${node.id} | type=${node.type} | اسم=${node.name}${textPart}${codePart}`;
};

/** Depth-first, depth-capped tree summary for the active page. */
const summarizePageTree = (website: Website, page: Page, maxNodes = 50): string => {
  const lines: string[] = [];
  const stack: Array<{ id: string; depth: number }> = [{ id: page.rootNodeId, depth: 0 }];
  while (stack.length && lines.length < maxNodes) {
    const { id, depth } = stack.pop()!;
    const node = website.components?.[id];
    if (!node) continue;
    lines.push(`${'  '.repeat(depth)}${nodeLine(node)}`);
    const children = [...(node.childrenIds || [])].reverse();
    for (const childId of children) {
      stack.push({ id: childId, depth: depth + 1 });
    }
  }
  return lines.join('\n');
};

/**
 * Build the siteContext string the model sees each turn — small enough to
 * send live on every message, rich enough to act on the real site.
 */
export function serializeSiteContext(
  website: Website,
  activePage: Page,
  selectedNode: ComponentNode | null
): string {
  const theme = website.theme || ({} as Website['theme']);
  const colors = (theme as { colors?: Record<string, string> }).colors || {};
  const pages = (website.pages || [])
    .map((p) => `- ${p.name || p.id} (slug: ${p.slug || p.id})`)
    .join('\n');
  const parts: string[] = [
    `اسم الموقع: ${website.name || 'موقعي'}`,
    `النشاط: ${String((website as { activity?: string }).activity || 'general')}`,
    `الألوان: primary=${colors.primary || ''} background=${colors.background || ''} text=${colors.textPrimary || ''}`,
    `الصفحات:\n${pages}`,
    `الصفحة المفتوحة الآن: ${activePage?.name || ''} (slug: ${activePage?.slug || ''})`,
    `شجرة العناصر (من الجذر):\n${summarizePageTree(website, activePage)}`,
  ];
  if (selectedNode) {
    const props = JSON.stringify(selectedNode.props || {}).slice(0, 800);
    parts.push(
      `العنصر المحدد حاليًا: id=${selectedNode.id} type=${selectedNode.type} اسم=${selectedNode.name}\nخصائصه: ${props}`
    );
  }
  return parts.join('\n\n');
}

export async function sendBuilderChat(payload: {
  shopId: string;
  messages: BuilderChatTurn[];
  siteContext: string;
}): Promise<BuilderChatResult> {
  const res = await apiRequest<any>('/ai/builder/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    reply: String(res?.reply || ''),
    patch:
      res?.patch && Array.isArray(res.patch.operations) && res.patch.operations.length > 0
        ? { scope: res.patch.scope, summary: res.patch.summary, operations: res.patch.operations }
        : null,
  };
}

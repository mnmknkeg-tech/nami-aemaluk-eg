'use client';

/**
 * CopilotPanel — the real z.ai assistant docked BESIDE the page builder.
 *
 * Unlike the keyword-simulated AiAssistantModal, this panel talks to a real
 * LLM (backend POST /ai/builder/chat) with the live site snapshot in every
 * turn, and applies the model's structured operations through the same
 * validated applyAiPatch pipeline the rest of the builder uses (history +
 * autosave included).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
import { PatchOperation, StructuredAiPatch } from '../../types/ai';
import {
  BuilderChatTurn,
  serializeSiteContext,
  sendBuilderChat,
} from '../../services/ai/builderChatService';

interface ChatBubble {
  role: 'user' | 'assistant';
  content: string;
  appliedSummary?: string;
}

const QUICK_PROMPTS = [
  'اعرض لي ملخص لموقعي الحالي',
  'غيّر لون الهوية للأخضر الداكن',
  'أضف قسم منتجات تحت البانر الرئيسي',
  'أضف قسم أسئلة شائعة للصفحة',
];

export const CopilotPanel: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { website, activePage, selectedNodeId, applyAiPatch, builderShopId } = useBuilder();

  const [bubbles, setBubbles] = useState<ChatBubble[]>([
    {
      role: 'assistant',
      content:
        'أنا مساعد z.ai — شايف موقعك الحالي كامل (الصفحات والأقسام والألوان). اكتبلي عايز إيه وأعدله مباشرة، أو اسألني أي حاجة عن الموقع.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [bubbles, sending]);

  const send = useCallback(
    async (text: string) => {
      const prompt = text.trim();
      if (!prompt || sending) return;
      setError(null);
      setInput('');
      const history: BuilderChatTurn[] = bubbles
        .filter((b) => !b.appliedSummary)
        .map((b) => ({ role: b.role, content: b.content }));
      const userTurn: ChatBubble = { role: 'user', content: prompt };
      setBubbles((prev) => [...prev, userTurn]);
      setSending(true);
      try {
        const siteContext = serializeSiteContext(
          website,
          activePage,
          selectedNodeId ? website.components?.[selectedNodeId] || null : null
        );
        const result = await sendBuilderChat({
          shopId: builderShopId,
          messages: [...history, { role: 'user', content: prompt }],
          siteContext,
        });
        let appliedSummary: string | undefined;
        if (result.patch) {
          const patch: StructuredAiPatch = {
            id: `chat_${Date.now()}`,
            scope: (result.patch.scope as StructuredAiPatch['scope']) || 'page',
            summary: result.patch.summary || 'تعديل من المساعد الذكي',
            userPrompt: prompt,
            operations: result.patch.operations as unknown as PatchOperation[],
          };
          applyAiPatch(patch);
          appliedSummary = result.patch.summary || 'تم تطبيق التعديل';
        }
        setBubbles((prev) => [
          ...prev,
          { role: 'assistant', content: result.reply, appliedSummary },
        ]);
      } catch (e) {
        const message = (e as Error & { message?: string })?.message || 'حصل خطأ — حاول تاني';
        setError(message);
        setBubbles((prev) => [
          ...prev,
          { role: 'assistant', content: 'معرفش أوصل للمساعد حاليًا. ' + message },
        ]);
      } finally {
        setSending(false);
      }
    },
    [bubbles, sending, website, activePage, selectedNodeId, builderShopId, applyAiPatch]
  );

  if (!open) return null;

  return (
    <aside
      dir="rtl"
      className="fixed inset-y-0 left-0 z-40 flex w-[380px] max-w-[92vw] flex-col border-r border-slate-200 bg-white shadow-2xl lg:left-[calc(50%-640px)] xl:left-auto xl:top-16 xl:bottom-4 xl:rounded-2xl xl:border xl:shadow-xl"
      style={{ top: 0 }}
      aria-label="مساعد z.ai"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-gradient-to-l from-sky-50 to-white px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white">
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-extrabold text-slate-900">مساعد z.ai</div>
            <div className="text-[11px] text-slate-500">شايف موقعك الحقيقي — بينشئ ويعدل معك</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="إغلاق المساعد"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 bg-slate-50/60">
        {bubbles.map((bubble, i) => (
          <div
            key={i}
            className={`flex ${bubble.role === 'user' ? 'justify-start flex-row-reverse' : ''}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                bubble.role === 'user'
                  ? 'bg-sky-600 text-white rounded-tl-sm'
                  : 'bg-white text-slate-800 border border-slate-200 rounded-tr-sm shadow-sm'
              }`}
            >
              {bubble.content}
              {bubble.appliedSummary && (
                <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                  <Sparkles className="h-3 w-3" />
                  تم تطبيق: {bubble.appliedSummary}
                </div>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-500 px-1">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
            المساعد بيفتكر...
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
            {error}
          </div>
        )}
      </div>

      {/* Quick prompts */}
      <div className="border-t border-slate-200 bg-white px-3 pt-2.5">
        <div className="flex flex-wrap gap-1.5 pb-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => send(q)}
              disabled={sending}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 bg-white px-3 py-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            placeholder="اكتب طلبك... مثال: أضف قسم تواصل معنا بعد قسم الأسئلة"
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-400 focus:bg-white"
          />
          <button
            type="button"
            onClick={() => send(input)}
            disabled={sending || !input.trim()}
            title="إرسال"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

/** Floating toggle — docks the copilot beside the canvas. */
export const CopilotToggle: React.FC<{ open: boolean; onToggle: () => void }> = ({
  open,
  onToggle,
}) => (
  <button
    type="button"
    onClick={onToggle}
    title={open ? 'إغلاق مساعد z.ai' : 'افتح مساعد z.ai'}
    className={`fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold shadow-lg border transition-colors lg:bottom-6 ${
      open
        ? 'bg-slate-900 text-white border-slate-900'
        : 'bg-white text-slate-800 border-slate-200 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700'
    }`}
  >
    <Bot className="h-4 w-4" />
    مساعد z.ai
  </button>
);

import React from 'react';
import { Code2, Info, MousePointerClick } from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
import { resolveNodeCode } from '@ray-eg/shared/builder';
import type { ComponentNode } from '../../types/builder';

// ---------------------------------------------------------------------------
// CodeNodePanel — the honest inspector for custom-code nodes.
//
// The generic sections used to render here and silently edit the WRAPPER div
// (outside the iframe document): the merchant changed colors/spacing and saw
// zero effect on the code content — the core "أعدّل ومش بيتغير" complaint.
// This panel routes every action to the surfaces that DO control the code:
// the code workspace (files) and the visual bridge selection (no-code edits).
// ---------------------------------------------------------------------------
export const CodeNodePanel: React.FC<{ node: ComponentNode }> = ({ node }) => {
  const { setIsCodeWorkspaceOpen, updateNodeProps } = useBuilder();
  const htmlSize = resolveNodeCode(node, 'html').length;
  const isFullSite = Boolean(node.customCode?.fullSite);

  return (
    <div className="h-full overflow-y-auto" style={{ direction: 'rtl' }}>
      <div className="p-3 bg-slate-50/70 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">
            {isFullSite ? 'قسم كود كامل' : 'مكوّن كود مخصص'}
          </span>
          <span className="text-[9px] bg-blue-100 text-blue-800 font-mono px-1.5 py-0.5 rounded">
            CODE
          </span>
        </div>
        <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
          العنصر ده كود HTML/CSS/JS بيُرندر في مستند مستقل — الألوان والمقاسات بتتحكم فيها من الكود
          نفسه أو من التحديد البصري، مش من لوحة الألوان العادية (دي بتتحكم في الإطار الخارجي بس).
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        <div className="p-3 space-y-2">
          <label className="block text-[10px] font-bold text-slate-600">اسم العنصر</label>
          <input
            value={String(node.props?.title ?? '')}
            onChange={(e) => updateNodeProps(node.id, { title: e.target.value })}
            className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div className="p-3 space-y-2">
          <button
            type="button"
            onClick={() => setIsCodeWorkspaceOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold py-2.5 hover:bg-blue-700"
          >
            <Code2 className="w-4 h-4" />
            افتح ملفات الكود (HTML / CSS / JS)
          </button>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            حجم الكود الحالي: {(htmlSize / 1024).toFixed(1)} كيلوبايت
          </p>
        </div>

        <div className="p-3 space-y-2">
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5">
            <div className="flex items-center gap-1.5 text-blue-800">
              <MousePointerClick className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold">التحكم البصري (الأسرع)</span>
            </div>
            <ul className="text-[10px] text-blue-900/80 mt-1.5 space-y-1 leading-relaxed list-disc pr-4">
              <li>دوس على أي عنصر جوّه المعاينة — يتحدد فورًا وتظهر أدوات تعديله هنا.</li>
              <li>دبل كليك = تعديل النص مباشرة على الصفحة.</li>
              <li>من لسان «الشكل والستايل» تغير الألوان والمقاسات وتخفي العناصر.</li>
            </ul>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <p className="text-[10px] text-slate-500 leading-relaxed">
              عايز تنسّق الإطار الخارجي (تباعد حوالين الكود كله)؟ اعرض شجرة الطبقات وحدد العقدة الأم
              أو استخدم زر «حدد عقدة القسم نفسها» من أدوات العنصر المحدد.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

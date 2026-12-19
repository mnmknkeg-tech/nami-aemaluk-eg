import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImageUp,
  Layers,
  Link2,
  Loader2,
  MousePointerClick,
  Palette,
  Plus,
  Trash2,
  Type,
} from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
import { confirmDialog } from '../confirm/confirmStore';
import { uploadMediaFile } from '../../../../lib/api/upload';
import { CODE_SECTION_BLOCKS, type CodeSectionBlock } from '@ray-eg/shared/builder';

// ---------------------------------------------------------------------------
// CodeElementInspector — the no-code editor for full-site CODE pages.
//
// While the canvas previews the merchant's standalone document, the editor
// bridge reports the clicked element here. The inspector edits its text,
// image/logo, background image and links, and every change flows through
// applyCodeSiteEdit → pages/<slug>/body.html (draft → history → autosave),
// so it publishes exactly like any other code edit.
// ---------------------------------------------------------------------------

/** Parse an inline style attribute ("a:b;c:d") into a record. */
function parseInlineStyle(stylesText: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!stylesText) return out;
  for (const decl of stylesText.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl.slice(idx + 1).trim();
    if (prop && value) out[prop] = value;
  }
  return out;
}

function extractBgUrl(bgImage: string | undefined): string {
  if (!bgImage) return '';
  const match = bgImage.match(/url\(["']?(.*?)["']?\)/);
  return match ? match[1] : '';
}

const INPUT_CLS =
  'w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40';

/** Ready-made sections the merchant adds with one click. */
export const CodeSectionGallery: React.FC<{ onInsert: (block: CodeSectionBlock) => void }> = ({
  onInsert,
}) => (
  <div className="grid grid-cols-2 gap-2">
    {CODE_SECTION_BLOCKS.map((block) => (
      <button
        key={block.id}
        type="button"
        onClick={() => onInsert(block)}
        className="text-right rounded-xl border border-slate-200 bg-white p-2.5 hover:border-blue-400 hover:bg-blue-50/50 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          <span className="text-base leading-none">{block.emoji}</span>
          <span className="text-xs font-bold text-slate-800">{block.name}</span>
        </div>
        <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">{block.desc}</p>
      </button>
    ))}
  </div>
);

export const CodeElementInspector: React.FC = () => {
  const {
    codeSelection,
    applyCodeSiteEdit,
    selectCodeElement,
    clearCodeSelectionIntoNode,
    builderShopId,
    pushCodeEditNotice,
  } = useBuilder();
  const selection = codeSelection;
  const [text, setText] = useState('');
  const [src, setSrc] = useState('');
  const [href, setHref] = useState('');
  const [bgUrl, setBgUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<'img' | 'bg'>('img');
  // Style controls — seeded from the element's inline style on selection.
  const [textColor, setTextColor] = useState('');
  const [bgColor, setBgColor] = useState('');
  const [fontSize, setFontSize] = useState('');
  const [fontWeight, setFontWeight] = useState('');
  const [textAlign, setTextAlign] = useState('');
  const [radius, setRadius] = useState('');
  const [padding, setPadding] = useState('');

  const selectionKey = useMemo(
    () => (selection ? `${selection.tagChain.join('>')}:${selection.path.join('.')}` : ''),
    [selection]
  );

  // Re-seed the fields whenever another element gets selected.
  useEffect(() => {
    setText(selection?.text ?? '');
    setSrc(selection?.src ?? '');
    setHref(selection?.href ?? '');
    setBgUrl(extractBgUrl(selection?.bgImage));
    setGalleryOpen(false);
    const inline = parseInlineStyle(selection?.stylesText);
    const hexOnly = (v: string | undefined): string =>
      v && /^#[0-9a-fA-F]{3,8}$/.test(v.trim()) ? v.trim() : '';
    const pxOnly = (v: string | undefined): string =>
      v && /^\d+(\.\d+)?px$/.test(v.trim()) ? String(Math.round(parseFloat(v))) : '';
    setTextColor(hexOnly(inline['color']));
    setBgColor(hexOnly(inline['background-color']));
    setFontSize(pxOnly(inline['font-size']));
    setFontWeight(inline['font-weight'] ?? '');
    setTextAlign(inline['text-align'] ?? '');
    setRadius(pxOnly(inline['border-radius']));
    setPadding(pxOnly(inline['padding']));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  if (!selection) return null;
  const tagName = selection.tagChain[selection.tagChain.length - 1] || 'عنصر';
  const ref = {
    path: selection.path,
    tagChain: selection.tagChain,
    fingerprint: selection.fingerprint,
  };
  const canEditText = selection.childElements === 0;

  /** Write a style patch straight into the page code (canvas = published). */
  const setStyle = (patch: Record<string, string | null>) => {
    applyCodeSiteEdit({ kind: 'style', stylePatch: patch, ...ref });
  };

  const handleUploadClick = (target: 'img' | 'bg') => {
    uploadTargetRef.current = target;
    fileInputRef.current?.click();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file || !selection) return;
    if (!builderShopId) {
      pushCodeEditNotice('error', 'مفيش معرف متجر لرفع الصور — أعد فتح المنشئ');
      return;
    }
    setUploading(true);
    try {
      const target = uploadTargetRef.current;
      const url = await uploadMediaFile(
        file,
        builderShopId,
        target === 'bg' ? 'banner_image' : 'product_image'
      );
      if (!url) throw new Error('upload returned no URL');
      applyCodeSiteEdit(
        target === 'bg'
          ? { kind: 'bg', url, ...ref }
          : { kind: 'attr', attr: 'src', value: url, ...ref }
      );
      if (target === 'bg') setBgUrl(url);
      else setSrc(url);
    } catch {
      pushCodeEditNotice('error', 'تعذر رفع الصورة — حاول تاني');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="h-full overflow-y-auto" style={{ direction: 'rtl' }}>
      {/* Header */}
      <div className="p-3 bg-slate-50/70 border-b border-slate-200 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">تحرير عنصر الموقع</span>
          <span className="text-[9px] bg-blue-100 text-blue-800 font-mono px-1.5 py-0.5 rounded">
            {tagName}
          </span>
        </div>
        <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
          التعديل بيتسجل في كود الصفحة وبيتحفظ تلقائيًا — وينشر مع الموقع زي أي تعديل كود.
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        {/* Text */}
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-slate-700">
            <Type className="w-3.5 h-3.5" />
            <span className="text-xs font-bold">النص</span>
          </div>
          {canEditText ? (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                className={`${INPUT_CLS} resize-y leading-relaxed`}
                placeholder="اكتب النص الجديد…"
              />
              <button
                type="button"
                onClick={() => applyCodeSiteEdit({ kind: 'text', text, ...ref })}
                className="w-full rounded-lg bg-blue-600 text-white text-xs font-bold py-2 hover:bg-blue-700"
              >
                تحديث النص
              </button>
            </>
          ) : (
            <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200 rounded-lg p-2 leading-relaxed">
              العنصر ده مركّب من أجزاء — عدّل النص مباشرة على المعاينة: دوس دبل كليك على الجزء اللي
              عايزه واكتب مكانه.
            </p>
          )}
        </div>

        {/* Style — visual controls written into the code */}
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-slate-700">
            <Palette className="w-3.5 h-3.5" />
            <span className="text-xs font-bold">الشكل والستايل</span>
          </div>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            بيتكتب جوّه كود الصفحة نفسه — ينعكس على المعاينة فورًا وينشر زي أي تعديل كود.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <span className="text-[10px] font-bold text-slate-600">لون النص</span>
              <input
                type="color"
                value={textColor || '#111827'}
                onChange={(e) => {
                  setTextColor(e.target.value);
                  setStyle({ color: e.target.value });
                }}
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
            <label className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <span className="text-[10px] font-bold text-slate-600">الخلفية</span>
              <input
                type="color"
                value={bgColor || '#ffffff'}
                onChange={(e) => {
                  setBgColor(e.target.value);
                  setStyle({ 'background-color': e.target.value });
                }}
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTextColor('');
                setStyle({ color: null });
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white text-[10px] font-bold text-slate-600 py-1.5 hover:bg-slate-50"
            >
              امسح لون النص
            </button>
            <button
              type="button"
              onClick={() => {
                setBgColor('');
                setStyle({ 'background-color': null });
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white text-[10px] font-bold text-slate-600 py-1.5 hover:bg-slate-50"
            >
              امسح الخلفية
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-600 shrink-0">حجم الخط</span>
              <input
                type="number"
                min={8}
                max={120}
                value={fontSize}
                onChange={(e) => {
                  const v = e.target.value;
                  setFontSize(v);
                  setStyle({ 'font-size': v ? `${v}px` : null });
                }}
                className="w-full text-xs text-slate-800 focus:outline-none"
                placeholder="16"
              />
            </label>
            <label className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-600 shrink-0">الحواف</span>
              <input
                type="number"
                min={0}
                max={80}
                value={radius}
                onChange={(e) => {
                  const v = e.target.value;
                  setRadius(v);
                  setStyle({ 'border-radius': v ? `${v}px` : null });
                }}
                className="w-full text-xs text-slate-800 focus:outline-none"
                placeholder="0"
              />
            </label>
          </div>
          <label className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-600 shrink-0">تباعد داخلي</span>
            <input
              type="number"
              min={0}
              max={120}
              value={padding}
              onChange={(e) => {
                const v = e.target.value;
                setPadding(v);
                setStyle({ padding: v ? `${v}px` : null });
              }}
              className="w-full text-xs text-slate-800 focus:outline-none"
              placeholder="0"
            />
          </label>
          <div className="flex gap-2">
            <select
              value={fontWeight}
              onChange={(e) => {
                setFontWeight(e.target.value);
                setStyle({ 'font-weight': e.target.value || null });
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:outline-none"
            >
              <option value="">وزن الخط (كما هو)</option>
              <option value="300">خفيف 300</option>
              <option value="400">عادي 400</option>
              <option value="600">نصف عريض 600</option>
              <option value="800">عريض 800</option>
              <option value="900">أسود 900</option>
            </select>
            <div className="flex rounded-lg border border-slate-200 bg-white overflow-hidden">
              {(['right', 'center', 'left'] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => {
                    const next = textAlign === align ? '' : align;
                    setTextAlign(next);
                    setStyle({ 'text-align': next || null });
                  }}
                  title={align === 'right' ? 'يمين' : align === 'center' ? 'وسط' : 'شمال'}
                  className={`px-2.5 py-1.5 text-[10px] font-bold transition-colors ${
                    textAlign === align
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {align === 'right' ? '⇥' : align === 'center' ? '≡' : '⇤'}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStyle(selection.hidden ? { display: null } : { display: 'none' })}
            className={`w-full flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold py-2 ${
              selection.hidden
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {selection.hidden ? (
              <>
                <Eye className="w-3.5 h-3.5" /> إظهار العنصر
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" /> إخفاء العنصر
              </>
            )}
          </button>
        </div>

        {/* Image / Logo */}
        {(selection.src || tagName === 'IMG') && (
          <div className="p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-slate-700">
              <ImageUp className="w-3.5 h-3.5" />
              <span className="text-xs font-bold">الصورة / اللوجو</span>
            </div>
            {selection.src && (
              <img
                src={selection.src}
                alt="عنصر الصورة"
                className="w-full h-24 object-cover rounded-lg border border-slate-200 bg-slate-50"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
            <input
              value={src}
              onChange={(e) => setSrc(e.target.value)}
              className={`${INPUT_CLS} font-mono text-[11px]`}
              placeholder="https://… رابط الصورة"
              dir="ltr"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => applyCodeSiteEdit({ kind: 'attr', attr: 'src', value: src, ...ref })}
                className="flex-1 rounded-lg bg-blue-600 text-white text-xs font-bold py-2 hover:bg-blue-700"
              >
                تحديث الصورة
              </button>
              <button
                type="button"
                onClick={() => handleUploadClick('img')}
                disabled={uploading}
                className="rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold px-3 py-2 hover:bg-slate-50 flex items-center gap-1.5"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImageUp className="w-3.5 h-3.5" />
                )}
                رفع
              </button>
            </div>
          </div>
        )}

        {/* Background image */}
        {selection.bgImage && (
          <div className="p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-slate-700">
              <ImageUp className="w-3.5 h-3.5" />
              <span className="text-xs font-bold">صورة الخلفية</span>
            </div>
            <input
              value={bgUrl}
              onChange={(e) => setBgUrl(e.target.value)}
              className={`${INPUT_CLS} font-mono text-[11px]`}
              placeholder="https://… رابط صورة الخلفية"
              dir="ltr"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => applyCodeSiteEdit({ kind: 'bg', url: bgUrl, ...ref })}
                className="flex-1 rounded-lg bg-blue-600 text-white text-xs font-bold py-2 hover:bg-blue-700"
              >
                تحديث الخلفية
              </button>
              <button
                type="button"
                onClick={() => handleUploadClick('bg')}
                disabled={uploading}
                className="rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold px-3 py-2 hover:bg-slate-50 flex items-center gap-1.5"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImageUp className="w-3.5 h-3.5" />
                )}
                رفع
              </button>
            </div>
          </div>
        )}

        {/* Link */}
        {(tagName === 'A' || selection.href) && (
          <div className="p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-slate-700">
              <Link2 className="w-3.5 h-3.5" />
              <span className="text-xs font-bold">الرابط</span>
            </div>
            <input
              value={href}
              onChange={(e) => setHref(e.target.value)}
              className={`${INPUT_CLS} font-mono text-[11px]`}
              placeholder="https://… أو #قسم"
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => applyCodeSiteEdit({ kind: 'attr', attr: 'href', value: href, ...ref })}
              className="w-full rounded-lg bg-blue-600 text-white text-xs font-bold py-2 hover:bg-blue-700"
            >
              تحديث الرابط
            </button>
          </div>
        )}

        {/* Add section after the selected element */}
        <div className="p-3 space-y-2">
          <button
            type="button"
            onClick={() => setGalleryOpen((v) => !v)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-xs font-bold py-2 hover:bg-blue-100"
          >
            <Plus className="w-3.5 h-3.5" />
            {galleryOpen ? 'إخفاء الأقسام الجاهزة' : 'إضافة قسم بعد العنصر'}
          </button>
          {galleryOpen && (
            <CodeSectionGallery
              onInsert={(block) => {
                applyCodeSiteEdit({
                  kind: 'insert-section',
                  position: 'after',
                  anchor: ref,
                  html: block.html,
                });
                setGalleryOpen(false);
              }}
            />
          )}
        </div>

        {/* Tree handoff */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => clearCodeSelectionIntoNode()}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold py-2 hover:bg-slate-50"
            title="بدّل التحديد لعقدة القسم نفسها في شجرة الطبقات — لتنسيق الحواف الخارجية والتباعد حوالين الكود"
          >
            <Layers className="w-3.5 h-3.5" />
            حدد عقدة القسم نفسها في الشجرة
          </button>
        </div>

        {/* Delete */}
        <div className="p-3">
          <button
            type="button"
            onClick={async () => {
              if (
                !(await confirmDialog({
                  title: 'مسح العنصر',
                  message: 'هيتمسح من كود الصفحة الحالية. غلطت؟ زر التراجع (Undo) بيرجّعه.',
                  confirmLabel: 'مسح',
                  danger: true,
                }))
              )
                return;
              applyCodeSiteEdit({ kind: 'remove', ...ref });
              selectCodeElement(null);
            }}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold py-2 hover:bg-red-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            مسح العنصر
          </button>
        </div>

        {/* Hints */}
        <div className="p-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-slate-700">
              <MousePointerClick className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold">إزاي تعدّل من المعاينة؟</span>
            </div>
            <ul className="text-[10.5px] text-slate-500 leading-relaxed list-disc pr-4">
              <li>كليك على أي عنصر = يظهر هنا في المحرر.</li>
              <li>دبل كليك على أي نص = تعدّله مكانه على طول (Enter يثبّت، Esc يلغي).</li>
              <li>عناصر المنيو اللي بتيجي من اللوحة بتتعديل من لوحة المنتجات نفسها.</li>
              <li>Ctrl+Z بيرجع آخر تعديل، وكل تعديل بيتحفظ تلقائيًا.</li>
            </ul>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
    </div>
  );
};

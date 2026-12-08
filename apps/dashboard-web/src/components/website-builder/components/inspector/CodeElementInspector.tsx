import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImageUp, Link2, Loader2, MousePointerClick, Plus, Trash2, Type } from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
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
  const { codeSelection, applyCodeSiteEdit, selectCodeElement, builderShopId, pushCodeEditNotice } =
    useBuilder();
  const selection = codeSelection;
  const [text, setText] = useState('');
  const [src, setSrc] = useState('');
  const [href, setHref] = useState('');
  const [bgUrl, setBgUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<'img' | 'bg'>('img');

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  if (!selection) return null;
  const tagName = selection.tagChain[selection.tagChain.length - 1] || 'عنصر';
  const ref = { path: selection.path, tagChain: selection.tagChain };
  const canEditText = selection.childElements === 0;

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

        {/* Delete */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm('مسح العنصر ده من كود الصفحة؟')) return;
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

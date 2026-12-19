import React, { useState } from 'react';
import { Settings, Navigation, FolderTree, EyeOff, Globe, X } from 'lucide-react';
import { useModalDismiss } from '../../../context/hooks/useModalDismiss';
import { useBuilder } from '../../../context/BuilderContext';
import { Page, PagePlacementMode } from '../../../types/builder';
import { PLACEMENT_OPTIONS, slugFromName, DEFAULT_PAGE_PLACEMENT } from './pagePanelUtils';

// ─── المرحلة 4: إعدادات الصفحة في نافذة منفصلة مستقلة ───────────────────────
// كانت مضغوطة داخل PagesPanel (973 سطرًا). الحالة تُهيأ من الصفحة نفسها،
// بما فيها وصف/شارة المنسدلة — كانت تُصفَّر عند كل حفظ في النسخة القديمة.

interface PageSettingsModalProps {
  page: Page;
  onClose: () => void;
}

export const PageSettingsModal: React.FC<PageSettingsModalProps> = ({ page, onClose }) => {
  const { containerRef: pageSettingsRef, backdropProps: pageSettingsBackdropProps } =
    useModalDismiss<HTMLDivElement>(true, onClose);
  const { updatePageMetadata, updatePagePlacement, getHeaderDropdownNavItems } = useBuilder();
  const availableDropdowns = getHeaderDropdownNavItems();

  const [editName, setEditName] = useState(page.name);
  const [editSlug, setEditSlug] = useState(page.slug);
  const [editTitle, setEditTitle] = useState(page.metadata.title || '');
  const [editDesc, setEditDesc] = useState(page.metadata.description || '');
  const [editPlacement, setEditPlacement] = useState<PagePlacementMode>(
    page.metadata.placement || DEFAULT_PAGE_PLACEMENT
  );
  const [editHeaderTitle, setEditHeaderTitle] = useState(page.metadata.headerTitle || page.name);
  const [editParentNavId, setEditParentNavId] = useState(
    page.metadata.parentNavId || availableDropdowns[0]?.id || 'nav_link_2'
  );
  const [editDropdownDesc, setEditDropdownDesc] = useState('');
  const [editDropdownBadge, setEditDropdownBadge] = useState('');

  const handleSavePageSettings = (e: React.FormEvent) => {
    e.preventDefault();

    updatePageMetadata(
      page.id,
      {
        title: editTitle.trim() || editName,
        description: editDesc.trim(),
        slug: editSlug.trim() || slugFromName(editName),
        isHomePage: page.metadata.isHomePage,
      },
      editName
    );

    if (!page.metadata.isHomePage) {
      updatePagePlacement(page.id, {
        placement: editPlacement,
        headerTitle: editHeaderTitle.trim() || editName,
        parentNavId: editPlacement === 'header_dropdown' ? editParentNavId : undefined,
        dropdownDescription: editDropdownDesc.trim(),
        dropdownBadge: editDropdownBadge.trim(),
      });
    }

    onClose();
  };

  return (
    <div
      {...pageSettingsBackdropProps}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in"
    >
      <div
        ref={pageSettingsRef}
        role="dialog"
        aria-modal="true"
        aria-label="إعدادات الصفحة"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col my-auto max-h-[90vh]"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-xs font-bold text-slate-900">إعدادات الصفحة: {page.name}</h3>
              <span className="text-[10px] text-slate-500">تعديل الاسم وموضع الظهور والتنقل</span>
            </div>
          </div>
          <button
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSavePageSettings} className="p-5 space-y-4 text-xs overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">اسم الصفحة</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 font-medium outline-hidden focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                المسار الرابط (Slug)
              </label>
              <input
                type="text"
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 font-mono text-[11px] outline-hidden focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          {!page.metadata.isHomePage && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-[11px] font-bold text-slate-800 block">
                موضع ظهور الصفحة وطريقة التوجيه:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PLACEMENT_OPTIONS.map((option) => {
                  const Icon =
                    option.mode === 'header_direct'
                      ? Navigation
                      : option.mode === 'header_dropdown'
                        ? FolderTree
                        : option.mode === 'standalone'
                          ? EyeOff
                          : Globe;
                  return (
                    <button
                      key={option.mode}
                      type="button"
                      onClick={() => setEditPlacement(option.mode)}
                      className={`p-2.5 rounded-xl border text-right cursor-pointer transition-all ${
                        editPlacement === option.mode
                          ? 'bg-blue-50 border-blue-500 text-blue-950 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 mb-1 text-blue-600" />
                      <span className="block text-[11px]">{option.label}</span>
                    </button>
                  );
                })}
              </div>

              {editPlacement === 'header_dropdown' && (
                <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl space-y-2 mt-2 animate-in fade-in">
                  <label className="text-[10px] font-bold text-blue-900 block">
                    اختر القسم الأب في الهيدر:
                  </label>
                  <select
                    value={editParentNavId}
                    onChange={(e) => setEditParentNavId(e.target.value)}
                    className="w-full bg-white border border-blue-200 rounded-lg p-1.5 text-xs font-medium outline-hidden"
                  >
                    {availableDropdowns.map((drop) => (
                      <option key={drop.id} value={drop.id}>
                        {drop.title} ({drop.itemsCount} عناصر)
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-blue-900 block mb-1">
                        الوصف المختصر بالمنسدلة:
                      </label>
                      <input
                        type="text"
                        value={editDropdownDesc}
                        onChange={(e) => setEditDropdownDesc(e.target.value)}
                        className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-blue-900 block mb-1">
                        شارة مميزة (اختياري):
                      </label>
                      <input
                        type="text"
                        value={editDropdownBadge}
                        onChange={(e) => setEditDropdownBadge(e.target.value)}
                        placeholder="مثال: جديد، خصم 20%"
                        className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100">
            {(editPlacement === 'header_direct' || editPlacement === 'header_and_footer') && (
              <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                <label className="text-[10px] font-bold text-blue-900 block mb-1">
                  النص الظاهر في شريط الهيدر:
                </label>
                <input
                  type="text"
                  value={editHeaderTitle}
                  onChange={(e) => setEditHeaderTitle(e.target.value)}
                  className="w-full bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                />
              </div>
            )}
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                عنوان الـ SEO (Title)
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-hidden focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                الوصف التعريفي (Description)
              </label>
              <textarea
                rows={2}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-hidden focus:border-blue-500 focus:bg-white resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React from 'react';
import { Navigation, Trash2, Plus } from 'lucide-react';
import { useBuilder } from '../../../context/BuilderContext';
import { usePagesNavigation } from './usePagesNavigation';
import type { WebsiteLinkDestination } from '@ray-eg/shared/builder';

// ─── المرحلة 4: محرر عناصر قائمة التنقل — الشاشة منفصلة عن قائمة الصفحات ────

export const NavigationItemsEditor: React.FC = () => {
  const { website } = useBuilder();
  const {
    navigationNode,
    navigationItems,
    saveNavigationItems,
    updateNavigationItem,
    getPageSections,
    addNavigationItem,
    newNavigationLabel,
    setNewNavigationLabel,
    newNavigationPageId,
    setNewNavigationPageId,
  } = usePagesNavigation();

  if (!navigationNode) return null;

  return (
    <section className="p-3 bg-white border border-slate-200 rounded-2xl space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-blue-600" />
          عناصر قائمة التنقل
        </span>
        <span className="text-[10px] text-slate-400">{navigationItems.length} روابط</span>
      </div>

      <div className="space-y-2">
        {navigationItems.map((item, index) => {
          const destination = item.destination;
          const targetPageId = destination && 'pageId' in destination ? destination.pageId : '';
          const sections = targetPageId ? getPageSections(targetPageId) : [];
          return (
            <div
              key={item.id || `${navigationNode.id}_${index}`}
              className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  value={item.label || ''}
                  onChange={(event) => updateNavigationItem(index, { label: event.target.value })}
                  aria-label="اسم رابط التنقل"
                  className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
                />
                <label className="flex items-center gap-1 text-[10px] text-slate-500 shrink-0">
                  <input
                    type="checkbox"
                    checked={Boolean(item.hidden)}
                    onChange={(event) =>
                      updateNavigationItem(index, { hidden: event.target.checked })
                    }
                  />
                  إخفاء
                </label>
                <button
                  type="button"
                  onClick={() =>
                    saveNavigationItems(
                      navigationItems.filter((_, itemIndex) => itemIndex !== index)
                    )
                  }
                  aria-label="حذف رابط التنقل"
                  className="p-1 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <select
                value={destination?.type || 'none'}
                onChange={(event) => {
                  const pageId = targetPageId || website.pages[0]?.id;
                  const type = event.target.value;
                  let nextDestination: WebsiteLinkDestination;
                  if (type === 'page' && pageId) {
                    nextDestination = { type: 'page', pageId };
                  } else if (type === 'section' && pageId) {
                    const sectionId =
                      destination?.type === 'section' && destination.pageId === pageId
                        ? destination.sectionId
                        : getPageSections(pageId)[0]?.id;
                    if (!sectionId) return;
                    nextDestination = { type: 'section', pageId, sectionId };
                  } else if (type === 'booking' && pageId) {
                    nextDestination = { type: 'booking', pageId };
                  } else if (type === 'external' || type === 'whatsapp') {
                    nextDestination = { type, url: '' };
                  } else if (type === 'order') {
                    nextDestination = { type: 'order' };
                  } else {
                    nextDestination = { type: 'none' };
                  }
                  updateNavigationItem(index, { destination: nextDestination });
                }}
                aria-label="نوع وجهة رابط التنقل"
                className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
              >
                <option value="none">بدون وجهة</option>
                <option value="page">صفحة داخل الموقع</option>
                <option value="section">قسم داخل صفحة</option>
                <option value="booking">حجز / موعد</option>
                <option value="external">رابط خارجي</option>
                <option value="whatsapp">واتساب</option>
                <option value="order">طلب / سلة</option>
              </select>

              {destination &&
                'pageId' in destination &&
                (destination.type === 'page' ||
                  destination.type === 'section' ||
                  destination.type === 'booking') && (
                  <select
                    value={destination.pageId}
                    onChange={(event) => {
                      const pageId = event.target.value;
                      if (destination.type === 'section') {
                        const sectionId = getPageSections(pageId)[0]?.id;
                        if (sectionId) {
                          updateNavigationItem(index, {
                            destination: { type: 'section', pageId, sectionId },
                          });
                        }
                      } else {
                        updateNavigationItem(index, {
                          destination: { type: destination.type, pageId },
                        });
                      }
                    }}
                    aria-label="الصفحة المقصودة"
                    className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
                  >
                    {website.pages.map((page) => (
                      <option key={page.id} value={page.id}>
                        {page.name}
                      </option>
                    ))}
                  </select>
                )}

              {destination?.type === 'section' && (
                <select
                  value={destination.sectionId}
                  onChange={(event) =>
                    updateNavigationItem(index, {
                      destination: { ...destination, sectionId: event.target.value },
                    })
                  }
                  aria-label="القسم المقصود"
                  className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs"
                >
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.label}
                    </option>
                  ))}
                </select>
              )}

              {(destination?.type === 'external' || destination?.type === 'whatsapp') && (
                <input
                  value={destination.url}
                  onChange={(event) =>
                    updateNavigationItem(index, {
                      destination: { ...destination, url: event.target.value },
                    })
                  }
                  placeholder={
                    destination.type === 'whatsapp' ? 'https://wa.me/...' : 'https://...'
                  }
                  aria-label="الرابط الخارجي"
                  className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-xs font-mono"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-[1fr_1.2fr_auto] gap-1.5">
        <input
          value={newNavigationLabel}
          onChange={(event) => setNewNavigationLabel(event.target.value)}
          placeholder="اسم الرابط"
          aria-label="اسم عنصر التنقل الجديد"
          className="min-w-0 bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs"
        />
        <select
          value={newNavigationPageId}
          onChange={(event) => setNewNavigationPageId(event.target.value)}
          aria-label="الصفحة لعنصر التنقل الجديد"
          className="min-w-0 bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs"
        >
          <option value="">اختر صفحة</option>
          {website.pages.map((page) => (
            <option key={page.id} value={page.id}>
              {page.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={addNavigationItem}
          disabled={!newNavigationPageId}
          aria-label="إضافة عنصر تنقل"
          className="p-1.5 bg-blue-600 text-white rounded-lg disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};

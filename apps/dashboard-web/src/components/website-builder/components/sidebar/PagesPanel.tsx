import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  Settings,
  Home,
  Navigation,
  FolderTree,
  EyeOff,
  Globe,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Copy,
  Link2,
} from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
import { Page } from '../../types/builder';
import { AddPageModal } from './AddPageModal';
import { QuickPagePresets } from './pages-panel/QuickPagePresets';
import { NavigationItemsEditor } from './pages-panel/NavigationItemsEditor';
import { PageSettingsModal } from './pages-panel/PageSettingsModal';
import { describePlacement } from './pages-panel/pagePanelUtils';

// ─── المرحلة 4 من خطة التبسيط: لوحة الصفحات ─────────────────────────────────
// كانت 973 سطرًا بأربع شاشات مضغوطة في ملف واحد. الآن: قائمة صفحات مستقلة،
// القوالب السريعة والمتنقل وإعدادات الصفحة مكونات منفصلة تحت pages-panel/،
// والإضافة تتم عبر معالج ثلاثي الخطوات (AddPageModal).

export const PagesPanel: React.FC = () => {
  const { website, activePageId, switchPage, duplicatePage, deletePage, setHomePage, movePage } =
    useBuilder();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<Page | null>(null);
  const [copiedPageId, setCopiedPageId] = useState<string | null>(null);

  // The published URL of a builder page — every page is a real URL on the
  // storefront (/{slug}/{pageSlug}); the home page owns the bare domain.
  // Sites authored as full-site code link these from inside their own menu
  // (the published document also exposes them as window.__RAY_PAGES__).
  const pagePublishUrl = (p: Page) => {
    const domain = (website as unknown as { domain?: string }).domain;
    if (!domain) return `/${p.slug}`;
    return `https://${domain}/${p.metadata.isHomePage ? '' : p.slug}`.replace(/\/$/, '');
  };

  const copyPublishUrl = (p: Page) => {
    const url = pagePublishUrl(p);
    try {
      navigator.clipboard?.writeText(url).then(() => {
        setCopiedPageId(p.id);
        setTimeout(() => setCopiedPageId((current) => (current === p.id ? null : current)), 1600);
      });
    } catch {
      // clipboard unavailable — the URL is still visible in the tooltip
    }
  };

  const getPlacementBadge = (p: Page) => {
    if (p.metadata.isHomePage) {
      return (
        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
          <Home className="w-3 h-3" />
          <span>الرئيسية</span>
        </span>
      );
    }

    const mode = p.metadata.placement || 'header_direct';
    if (mode === 'header_dropdown') {
      const parentNav = website.pages.find((candidate) => candidate.id === p.metadata.parentNavId);
      return (
        <span className="text-[9px] bg-purple-100 text-purple-800 font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
          <FolderTree className="w-3 h-3" />
          <span>{describePlacement('header_dropdown', parentNav?.name)}</span>
        </span>
      );
    }
    if (mode === 'standalone') {
      return (
        <span className="text-[9px] bg-slate-100 text-slate-700 font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
          <EyeOff className="w-3 h-3 text-slate-500" />
          <span>{describePlacement('standalone')}</span>
        </span>
      );
    }
    if (mode === 'header_and_footer') {
      return (
        <span className="text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
          <Globe className="w-3 h-3" />
          <span>{describePlacement('header_and_footer')}</span>
        </span>
      );
    }
    return (
      <span className="text-[9px] bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
        <Navigation className="w-3 h-3" />
        <span>{describePlacement('header_direct')}</span>
      </span>
    );
  };

  return (
    <div className="p-3.5 space-y-4">
      {/* Title Bar */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800">إدارة الصفحات والتنقل</h3>
            <span className="text-[10px] text-slate-400 font-medium block">
              {website.pages.length} صفحات مسجلة
            </span>
          </div>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-1 bg-blue-600 text-white hover:bg-blue-700 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>صفحة جديدة</span>
        </button>
      </div>

      {/* Publish links — pages are real URLs; copy + link them anywhere */}
      <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-2.5 py-2 text-[10px] leading-relaxed text-blue-900">
        كل صفحة رابط منشور حقيقي — انسخ الرابط واربطه بأي زر في موقعك. ولو موقعك مبني بالكود الكامل،
        الروابط كمان جاهزة جوه الكود عبر{' '}
        <span className="font-mono font-bold">window.__RAY_PAGES__</span>.
      </div>

      {/* Quick 1-Click Standalone Page Presets */}
      <QuickPagePresets />

      {/* Navigation Items Editor */}
      <NavigationItemsEditor />

      {/* Pages List */}
      <div className="space-y-2">
        {website.pages.map((p, pageIndex) => {
          const isActive = p.id === activePageId;
          return (
            <div
              key={p.id}
              onClick={() => switchPage(p.id)}
              className={`group flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                isActive
                  ? 'bg-blue-50/80 border-blue-400 text-blue-950 shadow-xs ring-1 ring-blue-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700 shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-blue-50 group-hover:text-blue-600'
                  }`}
                >
                  {p.metadata.isHomePage ? (
                    <Home className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold truncate text-slate-900">{p.name}</span>
                    {getPlacementBadge(p)}
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono block truncate mt-0.5">
                    /{p.slug}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {/* Page order up/down — pages order drives the fallback nav */}
                <div className="flex flex-col">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      movePage(p.id, 'up');
                    }}
                    disabled={pageIndex === 0}
                    title="نقل الصفحة لأعلى"
                    className="p-0.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer disabled:opacity-25 disabled:cursor-default"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      movePage(p.id, 'down');
                    }}
                    disabled={pageIndex === website.pages.length - 1}
                    title="نقل الصفحة لأسفل"
                    className="p-0.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer disabled:opacity-25 disabled:cursor-default"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                {/* Copy publish link */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    copyPublishUrl(p);
                  }}
                  title={`نسخ رابط النشر: ${pagePublishUrl(p)}`}
                  className="p-1.5 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedPageId === p.id ? (
                    <span className="text-[9px] font-bold text-emerald-600 px-0.5">تم النسخ ✓</span>
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                </button>

                {/* Duplicate page */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicatePage(p.id);
                  }}
                  title="تكرار الصفحة"
                  className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                {/* Set as home page */}
                {!p.metadata.isHomePage && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setHomePage(p.id);
                    }}
                    title="تعيين هذه الصفحة كصفحة رئيسية للموقع (أول ما يفتحه الزائر)"
                    className="p-1.5 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Page Settings */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsPage(p);
                  }}
                  title="إعدادات الصفحة وموضعها"
                  className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>

                {/* Delete page */}
                {!p.metadata.isHomePage && website.pages.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePage(p.id);
                    }}
                    title="حذف الصفحة"
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <ChevronLeft className="w-4 h-4 text-slate-300 group-hover:text-slate-600" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Page Wizard (3 steps) */}
      <AddPageModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />

      {/* Edit Page Settings & Placement Modal */}
      {settingsPage && (
        <PageSettingsModal page={settingsPage} onClose={() => setSettingsPage(null)} />
      )}
    </div>
  );
};

import React from 'react';
import {
  LayoutGrid,
  FileText,
  Sparkles,
  Play,
  Layers,
  Palette,
  Settings,
  Undo2,
  Redo2,
} from 'lucide-react';
import { HIDE_UNPUBLISHED } from '@/config/sidebar';
import { useBuilder } from '../../context/BuilderContext';

export const MobileBuilderTabBar: React.FC = () => {
  const {
    activeSidebarTab,
    setActiveSidebarTab,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isMobileInspectorOpen,
    setIsMobileInspectorOpen,
    selectedNode,
    openStandalonePreview,
    canUndo,
    canRedo,
    undo,
    redo,
    isFocusMode,
  } = useBuilder();

  if (isFocusMode) return null;

  const handleOpenPanel = (tab: typeof activeSidebarTab) => {
    setActiveSidebarTab(tab);
    setIsMobileSidebarOpen(true);
    // Close inspector if opening sidebar
    setIsMobileInspectorOpen(false);
  };

  const handleToggleInspector = () => {
    setIsMobileInspectorOpen(!isMobileInspectorOpen);
    // Close sidebar if opening inspector
    setIsMobileSidebarOpen(false);
  };

  return (
    <nav
      id="mobile_builder_tab_bar"
      aria-label="شريط أدوات مُنشئ المواقع للجوال"
      className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 z-50 flex items-center justify-around px-1 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] select-none safe-area-pb"
    >
      {/* 1. Add Sections / Library */}
      <button
        type="button"
        onClick={() => handleOpenPanel('sections')}
        className={`flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl transition-all cursor-pointer ${
          isMobileSidebarOpen && activeSidebarTab === 'sections'
            ? 'text-blue-600 font-bold bg-blue-50'
            : 'text-slate-600 hover:text-slate-900 active:scale-95'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
        <span className="text-[10px] font-bold">الأقسام</span>
      </button>

      {/* 2. Pages */}
      <button
        type="button"
        onClick={() => handleOpenPanel('pages')}
        className={`flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-all cursor-pointer ${
          isMobileSidebarOpen && activeSidebarTab === 'pages'
            ? 'text-blue-600 font-bold bg-blue-50'
            : 'text-slate-600 hover:text-slate-900 active:scale-95'
        }`}
      >
        <FileText className="w-4 h-4" />
        <span className="text-[10px] font-bold">الصفحات</span>
      </button>

      {/* 3. Design / Theme */}
      <button
        type="button"
        onClick={() => handleOpenPanel('design')}
        className={`flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-all cursor-pointer ${
          isMobileSidebarOpen && activeSidebarTab === 'design'
            ? 'text-blue-600 font-bold bg-blue-50'
            : 'text-slate-600 hover:text-slate-900 active:scale-95'
        }`}
      >
        <Palette className="w-4 h-4" />
        <span className="text-[10px] font-bold">المظهر</span>
      </button>

      {/* Undo / Redo — mobile parity with the desktop header */}
      <div className="flex flex-col items-center justify-center gap-0.5 py-1 px-1">
        <div className="flex items-center">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            aria-label="تراجع"
            title="تراجع"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 active:scale-95 disabled:opacity-30 transition-all cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            aria-label="إعادة"
            title="إعادة"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 active:scale-95 disabled:opacity-30 transition-all cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
        <span className="text-[10px] font-bold text-slate-600">تراجع</span>
      </div>

      {/* 4. Settings */}
      <button
        type="button"
        onClick={() => handleOpenPanel('settings')}
        className={`flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-all cursor-pointer ${
          isMobileSidebarOpen && activeSidebarTab === 'settings'
            ? 'text-blue-600 font-bold bg-blue-50'
            : 'text-slate-600 hover:text-slate-900 active:scale-95'
        }`}
      >
        <Settings className="w-4 h-4" />
        <span className="text-[10px] font-bold">الإعدادات</span>
      </button>

      {/* 4. Edit Selected Component (Inspector) */}
      <button
        type="button"
        onClick={handleToggleInspector}
        className={`flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl transition-all relative cursor-pointer ${
          isMobileInspectorOpen
            ? 'text-blue-600 font-bold bg-blue-50'
            : selectedNode
              ? 'text-indigo-600 font-bold'
              : 'text-slate-600 hover:text-slate-900 active:scale-95'
        }`}
      >
        <Sparkles className="w-4 h-4" />
        <span className="text-[10px] font-bold">{selectedNode ? 'تعديل العنصر' : 'الخصائص'}</span>
        {selectedNode && !isMobileInspectorOpen && (
          <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
        )}
      </button>

      {/* 5. Live Preview — LOCAL-ONLY */}
      {!HIDE_UNPUBLISHED && (
        <button
          type="button"
          onClick={openStandalonePreview}
          className="flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 text-emerald-600 fill-emerald-600" />
          <span className="text-[10px] font-bold">معاينة</span>
        </button>
      )}
    </nav>
  );
};

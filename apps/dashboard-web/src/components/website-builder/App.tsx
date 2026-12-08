import React from 'react';
import { BuilderProvider, useBuilder } from './context/BuilderContext';
import { HIDE_UNPUBLISHED } from '@/config/sidebar';
import { TopBar } from './components/header/TopBar';
import { EditingModeSelector } from './components/header/EditingModeSelector';
import { PublishModal } from './components/header/PublishModal';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { CanvasArea } from './components/canvas/CanvasArea';
import { RightInspector } from './components/inspector/RightInspector';
import { CodeEnvironment } from './components/code/CodeEnvironment';
import { AiAssistantModal } from './components/ai/AiAssistantModal';
import { CopilotPanel, CopilotToggle } from './components/ai/CopilotPanel';
import { DeveloperModeDrawer } from './components/dev/DeveloperModeDrawer';
import { MobileBuilderTabBar } from './components/mobile/MobileBuilderTabBar';

const BuilderWorkspace: React.FC<{ fullScreen?: boolean }> = ({ fullScreen = false }) => {
  const {
    templateError,
    localDraftRecoveryAvailable,
    restoreLocalDraft,
    dismissLocalDraftRecovery,
  } = useBuilder();
  // The z.ai copilot docked beside the canvas — open by default on desktop.
  const [copilotOpen, setCopilotOpen] = React.useState(true);

  return (
    <div
      className={`flex flex-col ${fullScreen ? 'h-screen' : 'h-[calc(100vh-4rem)]'} w-full bg-slate-100 overflow-hidden font-sans antialiased text-slate-900 pb-16 lg:pb-0`}
    >
      {/* Top Navigation Header */}
      <TopBar />

      {/* Editing mode selector bar — hidden in production if only visual mode remains */}
      {!HIDE_UNPUBLISHED && (
        <div className="border-b border-slate-200 bg-white/80 backdrop-blur-md px-4 py-2 flex items-center gap-4">
          <EditingModeSelector />
        </div>
      )}

      {templateError && (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900"
        >
          تنبيه: {templateError}
        </div>
      )}

      {localDraftRecoveryAvailable && (
        <div
          role="status"
          dir="rtl"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-sm text-amber-950"
        >
          <span>
            لقينا نسخة محفوظة على جهازك تختلف عن المسودة الحالية — ده بيحصل غالبًا لو الاتصال انقطع
            أثناء الحفظ التلقائي. استعادتها بترجع تعديلاتك، والتجاهل بيكمل على مسودة الخادم الأخيرة.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreLocalDraft}
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
            >
              استعادة تعديلاتي المحفوظة
            </button>
            <button
              type="button"
              onClick={dismissLocalDraftRecovery}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              تجاهل والإكمال بمسودة الخادم
            </button>
          </div>
        </div>
      )}

      {/* Main Studio 3-Column Layout — dir="rtl" reverses visual order so the
          FIRST child renders RIGHT, CENTER is Canvas, THIRD child renders LEFT */}
      <div className="flex flex-1 overflow-hidden relative" dir="rtl">
        {/* FIRST CHILD → VISUAL RIGHT: Website structure, pages, sections, layers */}
        <LeftSidebar />

        {/* CENTER: Website canvas (component preview) */}
        <CanvasArea />

        {/* THIRD CHILD → VISUAL LEFT: Contextual Inspector for the selected element */}
        <RightInspector />
      </div>

      {/* Code environment — file-tree code workspace. Ships in production
          (merchant-facing, like Shopify "Edit code") — the old bottom drawer
          was dev-gated which is why its CSS button silently did nothing. */}
      <CodeEnvironment />

      {/* Modals, Drawers & Overlays */}
      <PublishModal />
      {/* The real z.ai copilot — sees the live site and edits it through the
          validated AI-ops pipeline. Ships open beside the builder. */}
      <CopilotPanel open={copilotOpen} onClose={() => setCopilotOpen(false)} />
      <CopilotToggle open={copilotOpen} onToggle={() => setCopilotOpen((v) => !v)} />
      {/* Market-launch switch: the AI assistant is local-only for now. */}
      {!HIDE_UNPUBLISHED && <AiAssistantModal />}
      {!HIDE_UNPUBLISHED && <DeveloperModeDrawer />}

      {/* Mobile bottom tab bar — only visible on small screens (hidden on lg+) */}
      <MobileBuilderTabBar />
    </div>
  );
};

export default function App({
  fullScreen = false,
  onExit,
}: {
  fullScreen?: boolean;
  onExit?: () => void;
}) {
  return (
    <BuilderProvider onExit={onExit}>
      <BuilderWorkspace fullScreen={fullScreen} />
    </BuilderProvider>
  );
}

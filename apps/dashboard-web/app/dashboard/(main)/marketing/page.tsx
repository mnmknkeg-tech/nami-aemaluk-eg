'use client';

/**
 * مركز التسويق — الصفحة الرئيسية لقسم التسويق (بدل الترويج والـ hub القديمين).
 * تبويبات: نظرة عامة (لوحة الحملات والقنوات) + بانرات الموقع (الترويج القديم كاملًا).
 *
 * Decomposition wave 2: the overview and banners views moved verbatim to
 * ./_views/HubOverview.tsx and ./_views/PromotionsView.tsx; this file keeps
 * the tab shell + section wrapper.
 */
import React, { useState, Suspense } from 'react';
import { Info, Plus, Mail, Percent } from 'lucide-react';
import Link from 'next/link';
import {
  INV_PAGE_FONT,
  SectionTabs,
  useInvSectionTab,
} from '@/components/inventory/InventoryShell';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { apiRequest } from '@/lib/auth';
import { HubOverview } from './_views/HubOverview';
import { PromotionsView } from './_views/PromotionsView';

const SECTION_TABS = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'promotions', label: 'بانرات الموقع' },
];

function MarketingCenterContent() {
  const [activeTab, setTab] = useInvSectionTab(
    SECTION_TABS.map((t) => t.id),
    'overview'
  );
  const [guideOpen, setGuideOpen] = useState(false);

  const subtitle: Record<string, string> = {
    overview: 'لوحة تحكم موحدة لكل أدوات التسويق — الحملات والعروض والرسائل والولاء',
    promotions: 'بانرات ونوافذ الموقع الترويجية — بمشاهدات ونقرات وتحويلات',
  };

  return (
    <div className="min-h-full bg-[#F4F5F7] text-slate-900" style={INV_PAGE_FONT}>
      {/* الهيدر */}
      <div className="bg-white border-b border-slate-200">
        <div className="px-4 sm:px-6 py-5 max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">مركز التسويق</h1>
              <button
                onClick={() => setGuideOpen(true)}
                className="p-1 rounded-full text-slate-300 hover:text-slate-900 hover:bg-slate-100 transition-all"
                title="معلومات / Info"
              >
                <Info size={15} />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{subtitle[activeTab]}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/marketing/campaigns"
              className="h-10 px-5 rounded-full text-[12px] font-bold flex items-center gap-1.5 transition-colors bg-slate-900 text-white hover:bg-slate-700"
            >
              <Plus size={14} />
              حملة جديدة
            </Link>
            <Link
              href="/dashboard/marketing/offers"
              className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 hidden sm:flex items-center gap-1.5"
            >
              <Percent size={14} />
              عرض جديد
            </Link>
            <Link
              href="/dashboard/marketing/messages"
              className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 hidden sm:flex items-center gap-1.5"
            >
              <Mail size={14} />
              رسالة
            </Link>
          </div>
        </div>
      </div>

      <SectionTabs tabs={SECTION_TABS} active={activeTab} onChange={setTab} />

      {activeTab === 'overview' && (
        <HubOverview guideOpen={guideOpen} setGuideOpen={setGuideOpen} />
      )}
      {activeTab === 'promotions' && <PromotionsView />}
    </div>
  );
}

export default function MarketingCenterPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm font-bold text-slate-500">جاري التحميل...</div>
      }
    >
      <MarketingCenterContent />
    </Suspense>
  );
}

'use client';

/**
 * نظرة عامة — لوحة الحملات والقنوات (tab: overview).
 * Extracted verbatim from marketing/page.tsx (decomposition wave 2).
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Megaphone,
  RefreshCw,
  Info,
  X,
  Download,
  Plus,
  MessageSquare,
  Tag,
  Percent,
  Target,
  Send,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { apiRequest } from '@/lib/auth';
import {
  InvTableCard,
  InvRow,
  InvStatusPill,
  InvToolbar,
  InvToolButton,
  InvLoading,
} from '@/components/inventory/InventoryShell';
import { CHANNEL_CONFIG, fmt, d, type HubData } from './types';

export function HubOverview({
  guideOpen,
  setGuideOpen,
}: {
  guideOpen: boolean;
  setGuideOpen: (v: boolean) => void;
}) {
  const [data, setData] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const shopData = await apiRequest('/shops/me');
      const sid = shopData?.id;
      if (!sid) {
        setLoading(false);
        return;
      }
      const res = await apiRequest(`/marketing/hub/shop/${sid}`).catch(() => null);
      if (!res) {
        setData(null);
        setLoading(false);
        return;
      }
      setData({
        totalCampaigns: Number(res?.totalCampaigns ?? 0),
        activeCampaigns: Number(res?.activeCampaigns ?? 0),
        totalReach: Number(res?.totalReach ?? 0),
        totalEngagement: Number(res?.totalEngagement ?? 0),
        totalRevenue: Number(res?.totalRevenue ?? 0),
        avgROI: Number(res?.avgROI ?? 0),
        campaigns: (res?.campaigns || []).map((c: any) => ({
          id: String(c.id),
          name: c.name || '---',
          channel: c.channel || 'email',
          status: c.status || 'active',
          sentCount: Number(c.sentCount ?? 0),
          openCount: Number(c.openCount ?? 0),
          clickCount: Number(c.clickCount ?? 0),
          revenue: Number(c.revenue ?? 0),
          startDate: c.startDate || '',
          endDate: c.endDate || '',
        })),
        channelStats: (res?.channelStats || []).map((cs: any) => ({
          channel: cs.channel || 'email',
          count: Number(cs.count ?? 0),
          reach: Number(cs.reach ?? 0),
          revenue: Number(cs.revenue ?? 0),
        })),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const exportCSV = () => {
    if (!data) return;
    const headers = ['Campaign', 'Channel', 'Status', 'Sent', 'Opened', 'Clicked', 'Revenue'];
    const rows = data.campaigns.map((c) => [
      c.name,
      c.channel,
      c.status,
      c.sentCount,
      c.openCount,
      c.clickCount,
      c.revenue,
    ]);
    const blob = new Blob([[headers, ...rows].map((r) => r.join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'marketing-hub.csv';
    link.click();
  };

  const STATUS_TONE: Record<string, 'emerald' | 'slate' | 'red' | 'amber'> = {
    active: 'emerald',
    scheduled: 'amber',
    paused: 'amber',
    ended: 'slate',
  };
  const STATUS_LABEL: Record<string, string> = {
    active: 'نشطة',
    scheduled: 'مجدولة',
    paused: 'متوقفة',
    ended: 'منتهية',
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 mt-4 pb-10">
      <InvToolbar
        hint={
          data ? (
            <>
              {fmt(data.totalCampaigns)} حملة • {fmt(data.activeCampaigns)} نشطة • وصول{' '}
              {fmt(data.totalReach)} • تفاعل {fmt(data.totalEngagement)}
              {data.totalRevenue > 0 && (
                <span className="text-emerald-600"> — إيرادات ج.م {fmt(data.totalRevenue)}</span>
              )}
              {data.avgROI !== 0 && (
                <span className={data.avgROI >= 0 ? 'text-emerald-600' : 'text-red-500'}>
                  {' '}
                  • ROI {data.avgROI.toFixed(1)}%
                </span>
              )}
            </>
          ) : undefined
        }
      >
        <InvToolButton onClick={refresh}>
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          تحديث
        </InvToolButton>
        <InvToolButton onClick={exportCSV}>
          <Download size={14} />
          تصدير CSV
        </InvToolButton>
      </InvToolbar>

      <div className="mt-4">
        {/* اختصارات القنوات — أزرار دائرية تصل لكل أقسام التسويق */}
        <div className="flex flex-wrap gap-2 mb-6">
          <Link
            href="/dashboard/marketing/campaigns"
            className="h-10 px-4 rounded-full bg-slate-900 text-white text-[12px] font-bold hover:bg-slate-700 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={14} />
            إنشاء حملة تسويقية
          </Link>
          <Link
            href="/dashboard/marketing/offers"
            className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Percent size={14} />
            إنشاء عرض ترويجي
          </Link>
          <Link
            href="/dashboard/marketing/offers?tab=coupons"
            className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Tag size={14} />
            كوبون تخفيض
          </Link>
          <Link
            href="/dashboard/marketing/messages"
            className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Send size={14} />
            إرسال رسالة مباشرة
          </Link>
          <Link
            href="/dashboard/marketing/loyalty-programs"
            className="h-10 px-4 rounded-full border border-slate-200 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Sparkles size={14} />
            برامج ولاء العملاء
          </Link>
        </div>

        {loading ? (
          <InvLoading />
        ) : !data || data.campaigns.length === 0 ? (
          <div className="space-y-6">
            {/* بطاقات الميزات التسويقية المتكاملة */}
            <div className="bg-gradient-to-l from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white">
              <div className="max-w-2xl">
                <span className="px-3 py-1 rounded-full text-[11px] font-black bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 inline-block mb-3">
                  منظومة التسويق الذكي
                </span>
                <h2 className="text-xl font-black mb-2">
                  أدوات تسويقية متكاملة لمضاعفة مبيعات متجرك
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ابدأ حملاتك الإعلانية عبر قنوات متعددة، قدّم عروضًا وكوبونات تجذب عملاءك، فعّل
                  برامج الولاء لزيادة تكرار الشراء، وتواصل بذكاء مع عملائك في كل مرحلة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link
                href="/dashboard/marketing/campaigns"
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                  <Megaphone size={20} />
                </div>
                <h3 className="font-black text-sm text-slate-900 mb-1">الحملات الإعلانية</h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-3">
                  أطلق حملاتك عبر الإيميل، الرسائل النصية، والإشعارات الموجهة لشرائح عملاء محددة.
                </p>
                <span className="text-xs font-bold text-indigo-600 group-hover:underline flex items-center gap-1">
                  بدء حملة جديدة ←
                </span>
              </Link>

              <Link
                href="/dashboard/marketing/offers"
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-amber-300 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                  <Percent size={20} />
                </div>
                <h3 className="font-black text-sm text-slate-900 mb-1">العروض والخصومات</h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-3">
                  أنشئ كوبونات تخفيض، خصومات على أقسام ومنتجات محددة، وعروض المواسم والأعياد.
                </p>
                <span className="text-xs font-bold text-amber-600 group-hover:underline flex items-center gap-1">
                  إدارة العروض ←
                </span>
              </Link>

              <Link
                href="/dashboard/marketing/messages"
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                  <MessageSquare size={20} />
                </div>
                <h3 className="font-black text-sm text-slate-900 mb-1">الرسائل والتواصل</h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-3">
                  تواصل عبر SMS وبريد إلكتروني بقوالب جاهزة لتأكيد الطلبات والحجوزات والتذكيرات.
                </p>
                <span className="text-xs font-bold text-emerald-600 group-hover:underline flex items-center gap-1">
                  إرسال رسائل ←
                </span>
              </Link>

              <Link
                href="/dashboard/marketing/loyalty-programs"
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-purple-300 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                  <Sparkles size={20} />
                </div>
                <h3 className="font-black text-sm text-slate-900 mb-1">برامج الولاء والمكافآت</h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-3">
                  امنح عملاءك نقاطًا مع كل طلب ومستويات ولاء حصرية لزيادة تكرار الشراء.
                </p>
                <span className="text-xs font-bold text-purple-600 group-hover:underline flex items-center gap-1">
                  إعداد نظام الولاء ←
                </span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* أداء القنوات */}
            {data.channelStats.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 mb-4">
                <h2 className="font-bold text-slate-900 text-sm mb-4">أداء قنوات التواصل</h2>
                <div className="space-y-3">
                  {data.channelStats.map((cs, i) => {
                    const config = CHANNEL_CONFIG[cs.channel] || CHANNEL_CONFIG.email;
                    const Icon = config.icon;
                    const maxRevenue = Math.max(...data.channelStats.map((c) => c.revenue), 1);
                    const widthPct = (cs.revenue / maxRevenue) * 100;
                    return (
                      <Link key={i} href={config.href} className="flex items-center gap-3 group">
                        <div className={`p-2 rounded-lg ${config.cls} shrink-0`}>
                          <Icon size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-700 group-hover:text-slate-900">
                              {config.label} — {cs.count} حملة
                            </span>
                            <span className="text-xs font-bold text-slate-900">
                              {fmt(cs.revenue)} ج.م
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#00E5FF] rounded-full transition-all"
                              style={{ width: `${Math.max(widthPct, 2)}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-xs text-slate-500 shrink-0 w-16 text-left">
                          {fmt(cs.reach)} وصول
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* الحملات */}
            <InvTableCard
              minWidthClass="min-w-[860px]"
              columns={[
                { label: 'الحملة', className: 'col-span-3' },
                { label: 'القناة', className: 'col-span-2' },
                { label: 'الحالة', className: 'col-span-2' },
                { label: 'وصلت', className: 'col-span-1' },
                { label: 'فتحت', className: 'col-span-1' },
                { label: 'نقرت', className: 'col-span-1' },
                { label: 'الإيرادات', className: 'col-span-2' },
              ]}
            >
              {data.campaigns.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <Megaphone size={28} className="mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-sm">
                    لا توجد حملات —{' '}
                    <Link
                      href="/dashboard/marketing/campaigns"
                      className="text-[#0098a8] underline"
                    >
                      ابدأ حملتك الأولى
                    </Link>
                  </p>
                </div>
              ) : (
                data.campaigns.slice(0, 15).map((c) => {
                  const config = CHANNEL_CONFIG[c.channel] || CHANNEL_CONFIG.email;
                  const Icon = config.icon;
                  return (
                    <InvRow key={c.id}>
                      <Link
                        href="/dashboard/marketing/campaigns"
                        className="col-span-3 font-bold text-slate-900 text-xs sm:text-sm truncate hover:text-teal-600"
                      >
                        {c.name}
                      </Link>
                      <div className="col-span-2">
                        <span
                          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-bold ${config.cls}`}
                        >
                          <Icon size={12} />
                          {config.label}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <InvStatusPill tone={STATUS_TONE[c.status] || 'slate'}>
                          {STATUS_LABEL[c.status] || c.status}
                        </InvStatusPill>
                      </div>
                      <div className="col-span-1 pr-3 text-slate-600 text-xs font-semibold">
                        {fmt(c.sentCount)}
                      </div>
                      <div className="col-span-1 pr-3 text-slate-600 text-xs font-semibold">
                        {fmt(c.openCount)}
                      </div>
                      <div className="col-span-1 pr-3 text-slate-600 text-xs font-semibold">
                        {fmt(c.clickCount)}
                      </div>
                      <div className="col-span-2 pr-4 font-bold text-emerald-600 text-xs sm:text-sm">
                        {fmt(c.revenue)} ج.م
                      </div>
                    </InvRow>
                  );
                })
              )}
            </InvTableCard>
          </>
        )}
      </div>

      {/* Guide */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6 flex-row-reverse">
              <h2 className="text-xl font-black text-slate-900">دليل مركز التسويق</h2>
              <button
                onClick={() => setGuideOpen(false)}
                className="p-2 hover:bg-slate-50 rounded-lg"
              >
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <div className="space-y-6 text-right">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Info size={18} className="text-slate-700" />
                  <h3 className="font-bold text-slate-900">وظيفة الصفحة</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  نقطة البداية لكل التسويق: نظرة على الحملات والقنوات والإيرادات، واختصارات لكل
                  الأدوات.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Target size={18} className="text-slate-700" />
                  <h3 className="font-bold text-slate-900">الأقسام الخمسة</h3>
                </div>
                <ul className="text-sm text-slate-600 space-y-1.5 pr-4">
                  <li>• مركز التسويق: النظرة العامة + بانرات الموقع</li>
                  <li>• الحملات: إنشاء ومتابعة الحملات</li>
                  <li>• العروض والخصومات: خصومات وكوبونات وموسمية</li>
                  <li>• الرسائل والتواصل: إيميل وSMS وإشعارات وقوالب</li>
                  <li>• برامج الولاء: النقاط والمستويات والمكافآت</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════ بانرات الموقع (الترويج) ═══════════════════════════

// Re-export helpers/locals referenced by tests or future splits.
export { fmt, d, CHANNEL_CONFIG };

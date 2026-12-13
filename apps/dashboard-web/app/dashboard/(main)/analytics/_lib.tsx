'use client';

/**
Pure helpers, period math, CSV export and the MiniBar sparkline for
 * the unified analytics page — extracted verbatim.
 */
import { TrendingUp, Users, Activity, ChartPie, Boxes, Landmark } from 'lucide-react';

/* ============================================================
 * Formatting & Helpers
 * ============================================================ */

export const fmt = (n: number) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
export const fmt2 = (n: number) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type PeriodKey =
  'this_month' | 'last_month' | 'quarter' | 'this_year' | '7d' | '30d' | 'all';

export function periodRange(p: PeriodKey): { from: string; to: string; label: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = (dt: Date) => dt.toISOString().split('T')[0];
  switch (p) {
    case '7d': {
      const past = new Date(now.getTime() - 7 * 86400000);
      return { from: d(past), to: d(now), label: 'آخر 7 أيام' };
    }
    case '30d': {
      const past = new Date(now.getTime() - 30 * 86400000);
      return { from: d(past), to: d(now), label: 'آخر 30 يوم' };
    }
    case 'this_month':
      return { from: d(new Date(y, m, 1)), to: d(new Date(y, m + 1, 0)), label: 'هذا الشهر' };
    case 'last_month':
      return { from: d(new Date(y, m - 1, 1)), to: d(new Date(y, m, 0)), label: 'الشهر الماضي' };
    case 'quarter': {
      const q = Math.floor(m / 3) * 3;
      return { from: d(new Date(y, q, 1)), to: d(new Date(y, q + 3, 0)), label: 'هذا الربع' };
    }
    case 'this_year':
      return { from: d(new Date(y, 0, 1)), to: d(new Date(y, 11, 31)), label: 'هذه السنة' };
    default:
      return { from: '', to: d(now), label: 'كل الفترات' };
  }
}

export function prevRange(p: PeriodKey): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = (dt: Date) => dt.toISOString().split('T')[0];
  switch (p) {
    case '7d': {
      const end = new Date(now.getTime() - 7 * 86400000);
      const start = new Date(now.getTime() - 14 * 86400000);
      return { from: d(start), to: d(end) };
    }
    case '30d': {
      const end = new Date(now.getTime() - 30 * 86400000);
      const start = new Date(now.getTime() - 60 * 86400000);
      return { from: d(start), to: d(end) };
    }
    case 'this_month':
      return { from: d(new Date(y, m - 1, 1)), to: d(new Date(y, m, 0)) };
    case 'last_month': {
      const pm = m - 2 < 0 ? 10 : m - 2;
      return { from: d(new Date(y, pm, 1)), to: d(new Date(y, pm + 1, 0)) };
    }
    case 'quarter': {
      const q = Math.floor(m / 3) * 3;
      const pq = q - 3 < 0 ? 9 : q - 3;
      const py = q - 3 < 0 ? y - 1 : y;
      return { from: d(new Date(py, pq, 1)), to: d(new Date(py, pq + 3, 0)) };
    }
    case 'this_year':
      return { from: d(new Date(y - 1, 0, 1)), to: d(new Date(y - 1, 11, 31)) };
    default:
      return { from: '', to: '' };
  }
}

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '30d', label: 'آخر 30 يوم' },
  { key: '7d', label: 'آخر 7 أيام' },
  { key: 'this_month', label: 'هذا الشهر' },
  { key: 'last_month', label: 'الشهر الماضي' },
  { key: 'quarter', label: 'هذا الربع' },
  { key: 'this_year', label: 'هذه السنة' },
  { key: 'all', label: 'الكل' },
];

export function downloadCSV(name: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
}

/** شريط تقدم أفقي نظيف للإحصائيات والتوزيعات */
export function MiniBar({
  label,
  value,
  max,
  color = 'bg-slate-900',
  suffix = '',
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
  suffix?: string;
}) {
  const pct = max > 0 ? Math.min((Math.abs(value) / max) * 100, 100) : 0;
  return (
    <div className="py-2">
      <div className="flex items-center justify-between mb-1">
        <span className="font-bold text-slate-700 text-xs sm:text-sm truncate">{label}</span>
        <span
          className="font-mono tabular-nums font-black text-slate-900 text-xs sm:text-sm whitespace-nowrap"
          dir="ltr"
        >
          {fmt2(value)}
          {suffix}
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ============================================================
 * Hub Pages Links (Clean List)
 * ============================================================ */

export type HubPage = {
  id: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  href: string;
  soon?: boolean;
};

export const ANALYTICS_PAGES: HubPage[] = [
  {
    id: 'kpi',
    label: 'المؤشرات الرئيسية',
    desc: 'أهم الأرقام التي تقيس صحة متجرك ونشاطك',
    icon: Activity,
    href: '/dashboard/analytics/insights?tab=kpi',
  },
  {
    id: 'charts',
    label: 'الرسوم البيانية المتقدمة',
    desc: 'الاتجاهات والمنحنيات المقارنة في شكل مرئي',
    icon: ChartPie,
    href: '/dashboard/analytics/insights?tab=charts',
  },
  {
    id: 'salesPerformance',
    label: 'أداء المبيعات والمنتجات',
    desc: 'المنتجات الأكثر مبيعاً وفترات الذروة',
    icon: TrendingUp,
    href: '/dashboard/analytics/performance?tab=sales',
  },
  {
    id: 'inventoryReports',
    label: 'تقارير المخزون والعمليات',
    desc: 'تنبيهات انخفاض المخزون والأصناف الراكدة',
    icon: Boxes,
    href: '/dashboard/analytics/operations?tab=operations?tab=inventory',
  },
  {
    id: 'customerInsights',
    label: 'تحليلات ونمو العملاء',
    desc: 'سلوك العملاء: الجدد، المتكررون، والقيمة الدائمة',
    icon: Users,
    href: '/dashboard/analytics/customers?tab=insights',
  },
  {
    id: 'financeAnalytics',
    label: 'التقارير المالية والمدفوعات',
    desc: 'التدفق النقدي، طرق التحصيل، والمصروفات',
    icon: Landmark,
    href: '/dashboard/analytics/finance?tab=finance',
  },
];

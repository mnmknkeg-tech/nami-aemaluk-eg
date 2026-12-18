/**
 * Pure data transforms for the dashboard home page — KPI table,
 * order-status distribution, combined activity feed. Extracted
 * verbatim from page.tsx useMemos so they stay unit-testable.
 */
import { ShoppingCart, Eye, Users, DollarSign, CalendarDays } from 'lucide-react';
import {
  analyticsHref,
  bookingStatusMeta,
  fmtEGP,
  fmtNum,
  fmtShortId,
  pctDelta,
} from './_overview/helpers';

export interface KpisInput {
  statByLabel: Record<string, number>;
  prevByLabel: Record<string, number>;
  completedBookingsRevenue: number;
  pendingCount: number;
  pendingBookingsCount: number;
  todayBookings: any[];
  bookings: any[];
  bookingModuleEnabled: boolean;
  trend: any[];
}

export function buildKpis(i: KpisInput) {
  const {
    statByLabel,
    prevByLabel,
    completedBookingsRevenue,
    pendingCount,
    pendingBookingsCount,
    todayBookings,
    bookings,
    bookingModuleEnabled,
    trend,
  } = i;
  return [
    {
      key: 'Revenue',
      label: 'الإيرادات الإجمالية',
      value: fmtEGP((statByLabel.Revenue || 0) + completedBookingsRevenue),
      delta: pctDelta(statByLabel.Revenue || 0, prevByLabel.Revenue || 0),
      spark: trend.map((t) => t.revenue),
      icon: <DollarSign size={14} />,
      href: analyticsHref('/dashboard/analytics/performance?tab=sales', '/dashboard/sales'),
      sub:
        completedBookingsRevenue > 0
          ? `تشمل ${fmtEGP(completedBookingsRevenue)} حجوزات`
          : undefined,
    },
    {
      key: 'Orders',
      label: 'الطلبات',
      value: fmtNum(statByLabel.Orders || 0),
      delta: pctDelta(statByLabel.Orders || 0, prevByLabel.Orders || 0),
      spark: trend.map((t) => t.orders),
      icon: <ShoppingCart size={14} />,
      href: '/dashboard/sales',
      sub: pendingCount > 0 ? `${pendingCount} قيد الانتظار` : undefined,
    },
    ...(bookingModuleEnabled
      ? [
          {
            key: 'Bookings',
            label: 'الحجوزات والمواعيد',
            value: fmtNum(bookings.length),
            delta: null,
            spark: [] as number[],
            icon: <CalendarDays size={14} />,
            href: '/dashboard/bookings',
            sub:
              todayBookings.length > 0
                ? `${todayBookings.length} اليوم`
                : pendingBookingsCount > 0
                  ? `${pendingBookingsCount} بانتظار التأكيد`
                  : undefined,
          },
        ]
      : []),
    {
      key: 'Customers',
      label: 'العملاء',
      // كل عملاء المتجر المسجلين في دفتر العملاء (مش بس من معنده طلب مسجل دخول).
      value: fmtNum(statByLabel.Customers || 0),
      delta: pctDelta(statByLabel.NewCustomers || 0, prevByLabel.NewCustomers || 0),
      spark: [] as number[],
      icon: <Users size={14} />,
      href: analyticsHref('/dashboard/analytics/customers?tab=insights', '/dashboard/customers'),
      sub:
        (statByLabel.NewCustomers || 0) > 0
          ? `${fmtNum(statByLabel.NewCustomers || 0)} جديد في الفترة`
          : undefined,
    },
    {
      key: 'Views',
      label: 'الزوار',
      // جلسات زيارات حقيقية في نفس المربع: الموقع المنشور والتطبيق، كل واحد من مصدره.
      value: fmtNum((statByLabel.SiteVisitors || 0) + (statByLabel.AppVisitors || 0)),
      delta: null,
      spark: [] as number[],
      icon: <Eye size={14} />,
      href: analyticsHref('/dashboard/analytics/customers?tab=conversions', '/dashboard/website'),
      sub: `الموقع ${fmtNum(statByLabel.SiteVisitors || 0)} • التطبيق ${fmtNum(statByLabel.AppVisitors || 0)}`,
    },
  ];
}

export function buildStatusDistribution(orders: any[], statusMeta: any) {
  {
    const counts = new Map<string, number>();
    orders.forEach((o) => {
      const s = String(o.status || '').toUpperCase();
      counts.set(s, (counts.get(s) || 0) + 1);
    });
    const known = [
      'DELIVERED',
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY',
      'CANCELLED',
      'REFUNDED',
    ];
    const out: { name: string; value: number; color: string }[] = [];
    known.forEach((k) => {
      const v = counts.get(k);
      if (v) out.push({ name: statusMeta(k).label, value: v, color: statusMeta(k).color });
    });
    counts.forEach((v, k) => {
      if (!known.includes(k)) out.push({ name: statusMeta(k).label, value: v, color: '#94A3B8' });
    });
    return out;
  }
}

export function buildCombinedActivities(
  orders: any[],
  bookings: any[],
  recentTab: string,
  statusMeta: any
) {
  {
    const list: Array<{
      id: string;
      rawId?: string;
      kind: 'order' | 'booking';
      title: string;
      customer: string;
      phone?: string;
      statusLabel: string;
      statusChip: string;
      dateIso?: string;
      amount: number;
      href: string;
    }> = [];

    if (recentTab === 'all' || recentTab === 'orders') {
      orders.forEach((o) => {
        const sm = statusMeta(o.status);
        list.push({
          id: `order-${o.id}`,
          rawId: o.id,
          kind: 'order',
          title: fmtShortId(o.id),
          customer: o.customerName || o.customerPhone || 'عميل متجر',
          phone: o.customerPhone,
          statusLabel: sm.label,
          statusChip: sm.chip,
          dateIso: o.createdAt,
          amount: o.total || 0,
          href: '/dashboard/sales',
        });
      });
    }

    if (recentTab === 'all' || recentTab === 'bookings') {
      bookings.forEach((b) => {
        const bm = bookingStatusMeta(b.status);
        list.push({
          id: `booking-${b.id}`,
          rawId: b.id,
          kind: 'booking',
          title: b.itemName || 'حجز موعد',
          customer: b.customerName || 'عميل حجز',
          phone: b.customerPhone,
          statusLabel: bm.label,
          statusChip: bm.chip,
          dateIso: b.when,
          amount: b.price || 0,
          href: '/dashboard/bookings',
        });
      });
    }

    return list.sort(
      (a, b) => new Date(b.dateIso || 0).getTime() - new Date(a.dateIso || 0).getTime()
    );
  }
}

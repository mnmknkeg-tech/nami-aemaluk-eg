/**
 * Pure logic for the offers page — types, formatters, unified-row
 * builder. Extracted verbatim from page.tsx so the component stays a
 * thin orchestrator and the row rules stay testable.
 */

export type Discount = {
  id: string;
  name: string;
  nameAr: string;
  type: 'product' | 'category' | 'order' | 'bundle' | 'seasonal';
  discountType: 'percentage' | 'fixed';
  value: number;
  minOrderValue: number;
  maxDiscountValue: number;
  applicableProducts: string[];
  applicableCategories: string[];
  startDate: string;
  endDate: string;
  status: 'active' | 'inactive' | 'expired';
  usageCount: number;
  totalSavings: number;
  description: string;
};
export type Coupon = {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  type: 'percentage' | 'fixed' | 'free_shipping' | 'buy_x_get_y';
  value: number;
  minOrderValue: number;
  maxDiscountValue: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  status: 'active' | 'inactive' | 'expired';
  description: string;
};
export type SeasonalOffer = {
  id: string;
  name: string;
  description: string;
  occasion: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  categories: string[];
  startDate: string;
  endDate: string;
  status: 'scheduled' | 'active' | 'paused' | 'ended' | 'expired' | 'draft';
  bannerColor: string;
  usageCount: number;
  revenue: number;
};

export const TAB_IDS = ['all', 'discounts', 'coupons', 'seasonal', 'active', 'scheduled', 'ended'];

export const fmt = (n: number) => Number(n || 0).toLocaleString('en-US');
export const d = (s: string) => (s ? new Date(s).toLocaleDateString('ar-EG') : '—');

export type Row = {
  kind: 'discount' | 'coupon' | 'seasonal';
  id: string;
  title: string;
  sub: string;
  badge: string;
  valueLabel: string;
  conditions: string;
  period: string;
  usage: string;
  status: string;
  tone: 'emerald' | 'slate' | 'red' | 'amber';
};

export function buildRows(
  discounts: Discount[],
  coupons: Coupon[],
  seasonal: SeasonalOffer[],
  today: string
): Row[] {
  const out: Row[] = [];
  discounts.forEach((x) => {
    const ended = x.status === 'expired' || (x.endDate && x.endDate < today);
    out.push({
      kind: 'discount',
      id: x.id,
      title: x.name,
      sub: x.nameAr,
      badge:
        { product: 'منتج', category: 'فئة', order: 'طلب', bundle: 'حزمة', seasonal: 'موسم' }[
          x.type
        ] || x.type,
      valueLabel: x.discountType === 'percentage' ? `${x.value}%` : `ج.م ${fmt(x.value)}`,
      conditions:
        [
          x.minOrderValue > 0 ? `حد أدنى ${fmt(x.minOrderValue)}` : '',
          x.maxDiscountValue > 0 ? `أقصى ${fmt(x.maxDiscountValue)}` : '',
        ]
          .filter(Boolean)
          .join(' • ') || '—',
      period: `${d(x.startDate)} → ${d(x.endDate)}`,
      usage: `${fmt(x.usageCount)} استخدام • وفّر ${fmt(x.totalSavings)}`,
      status: x.status,
      tone: ended ? 'slate' : 'emerald',
    });
  });
  coupons.forEach((x) => {
    const ended = x.status === 'expired' || (x.endDate && x.endDate < today);
    out.push({
      kind: 'coupon',
      id: x.id,
      title: x.code,
      sub: x.name,
      badge:
        {
          percentage: 'نسبة',
          fixed: 'مبلغ',
          free_shipping: 'شحن مجاني',
          buy_x_get_y: 'اشترِ X احصل على Y',
        }[x.type] || x.type,
      valueLabel:
        x.type === 'percentage'
          ? `${x.value}%`
          : x.type === 'fixed'
            ? `ج.م ${fmt(x.value)}`
            : x.type === 'free_shipping'
              ? 'شحن مجاني'
              : 'X + Y',
      conditions:
        [
          x.minOrderValue > 0 ? `حد أدنى ${fmt(x.minOrderValue)}` : '',
          x.maxDiscountValue > 0 ? `أقصى ${fmt(x.maxDiscountValue)}` : '',
          x.usageLimit > 0 ? `حتى ${fmt(x.usageLimit)} مرة` : '',
        ]
          .filter(Boolean)
          .join(' • ') || '—',
      period: `${d(x.startDate)} → ${d(x.endDate)}`,
      usage: `${fmt(x.usedCount)}${x.usageLimit > 0 ? ` / ${fmt(x.usageLimit)}` : ''} استخدام`,
      status: x.status,
      tone: ended ? 'slate' : 'emerald',
    });
  });
  seasonal.forEach((x) => {
    const ended = ['ended', 'expired', 'paused'].includes(x.status);
    const scheduled = ['scheduled', 'draft'].includes(x.status);
    out.push({
      kind: 'seasonal',
      id: x.id,
      title: x.name,
      sub: x.occasion,
      badge: 'عرض موسمي',
      valueLabel:
        x.discountType === 'percentage' ? `${x.discountValue}%` : `ج.م ${fmt(x.discountValue)}`,
      conditions: (x.categories || []).length > 0 ? `فئات: ${x.categories.join('، ')}` : '—',
      period: `${d(x.startDate)} → ${d(x.endDate)}`,
      usage: `${fmt(x.usageCount)} استخدام • إيراد ${fmt(x.revenue)}`,
      status: x.status,
      tone: ended ? 'slate' : scheduled ? 'amber' : 'emerald',
    });
  });
  return out;
}

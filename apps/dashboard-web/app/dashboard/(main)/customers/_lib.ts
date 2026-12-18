/**
 * Customer domain types and source/status display labels for the
 * customers page — extracted verbatim.
 */

export type ShopCustomer = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  customerType: string;
  companyName: string;
  status: string;
  city: string;
  country: string;
  branch: string;
  source: string;
  segmentId: string;
  tags: string[];
  archived: boolean;
  loyaltyBalance: number;
  balanceDue: number;
  totalOrders: number;
  totalSpent: number;
  lastPurchaseAt: string | null;
  createdAt: string;
};

export type Tag = { id: string; name: string; nameAr?: string; color?: string };
export type Segment = { id: string; name: string; nameAr?: string };

export const SOURCE_LABELS: Record<string, string> = {
  pos: 'الكاشير',
  website: 'المتجر الإلكتروني',
  bookings: 'الحجوزات',
  services: 'الخدمات',
  manual: 'إضافة يدوية',
  import: 'استيراد',
  app: 'تطبيق العميل',
  customer: 'المتجر الإلكتروني',
};

export const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  active: { label: 'نشط', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  inactive: { label: 'غير نشط', cls: 'bg-slate-50 text-slate-600 border-slate-200' },
  blocked: { label: 'محظور', cls: 'bg-red-50 text-red-600 border-red-200' },
};

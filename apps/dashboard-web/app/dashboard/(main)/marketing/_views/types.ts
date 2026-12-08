import { Mail, MessageSquare, Bell, Tag, CalendarHeart, Percent } from 'lucide-react';

/**
 * Shared types, formatting helpers and channel config for the marketing hub.
 * Extracted verbatim from page.tsx (decomposition wave 2).
 */
export type HubCampaign = {
  id: string;
  name: string;
  channel: 'email' | 'sms' | 'push' | 'coupon' | 'seasonal' | 'discount';
  status: 'active' | 'scheduled' | 'paused' | 'ended';
  sentCount: number;
  openCount: number;
  clickCount: number;
  revenue: number;
  startDate: string;
  endDate: string;
};
export type HubData = {
  totalCampaigns: number;
  activeCampaigns: number;
  totalReach: number;
  totalEngagement: number;
  totalRevenue: number;
  avgROI: number;
  campaigns: HubCampaign[];
  channelStats: { channel: string; count: number; reach: number; revenue: number }[];
};
export type Promotion = {
  id: string;
  name: string;
  nameAr: string;
  type: 'banner' | 'popup' | 'slider' | 'sidebar' | 'custom';
  status: 'active' | 'inactive' | 'scheduled';
  startDate: string;
  endDate: string;
  priority: number;
  targetAudience: string;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  description: string;
  imageUrl: string;
};
export const fmt = (n: number) => Number(n || 0).toLocaleString('en-US');
export const d = (s: string) => (s ? new Date(s).toLocaleDateString('ar-EG') : '—');
export const CHANNEL_CONFIG: Record<
  string,
  { label: string; icon: any; cls: string; href: string }
> = {
  email: {
    label: 'إيميل',
    icon: Mail,
    cls: 'bg-blue-50 text-blue-600',
    href: '/dashboard/marketing/messages?tab=email',
  },
  sms: {
    label: 'SMS',
    icon: MessageSquare,
    cls: 'bg-green-50 text-green-600',
    href: '/dashboard/marketing/messages?tab=sms',
  },
  push: {
    label: 'إشعار',
    icon: Bell,
    cls: 'bg-purple-50 text-purple-600',
    href: '/dashboard/marketing/messages?tab=push',
  },
  coupon: {
    label: 'كوبون',
    icon: Tag,
    cls: 'bg-amber-50 text-amber-600',
    href: '/dashboard/marketing/offers?tab=coupons',
  },
  seasonal: {
    label: 'موسمي',
    icon: CalendarHeart,
    cls: 'bg-pink-50 text-pink-600',
    href: '/dashboard/marketing/offers?tab=seasonal',
  },
  discount: {
    label: 'خصم',
    icon: Percent,
    cls: 'bg-cyan-50 text-cyan-600',
    href: '/dashboard/marketing/offers?tab=discounts',
  },
};

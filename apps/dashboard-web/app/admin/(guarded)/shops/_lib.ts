/**
 * Pure types, status metadata and shop-display helpers for the
 * admin shops page — extracted verbatim from page.tsx.
 */
import { Tone } from '@/components/admin/ui';

export type StatusKey = 'all' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type ShopsTab = 'all' | 'new';

export const STATUS_META: Record<string, { label: string; tone: Tone }> = {
  APPROVED: { label: 'نشط', tone: 'green' },
  REJECTED: { label: 'مرفوض', tone: 'red' },
  SUSPENDED: { label: 'معلّق إدارياً', tone: 'purple' },
  PENDING: { label: 'قيد المراجعة', tone: 'amber' },
};

export const ownerPhone = (s: any) => {
  const raw = String(s?.owner?.phone || s?.owner_phone || s?.phone || '');
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('20')) return `+${digits}`;
  if (digits.startsWith('0')) return `+2${digits}`;
  return digits;
};
export const ownerName = (s: any) => String(s?.owner?.name || s?.name || 'متجر');
export const formatPhone = (p: string) => {
  const m = p.match(/^\+20(1[0125])(\d{4})(\d{4})$/);
  if (m) return `+20 ${m[1]} ${m[2]} ${m[3]}`;
  return p;
};

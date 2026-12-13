export type Complaint = {
  id: string;
  subject: string;
  subjectAr: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: 'open' | 'investigating' | 'pending' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  assignedTo: string;
  department: string;
  reportedDate: string;
  resolvedDate: string;
  resolution: string;
  followUpRequired: boolean;
  followUpDate: string;
  attachments: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

/**
 * Pure status/priority display config and the Complaint type for the
 * CRM complaints page — extracted verbatim (configs dedented).
 */

export const STATUS_CONFIG = {
  open: { label: 'مفتوح', color: 'bg-blue-50 text-blue-600' },
  investigating: { label: 'قيد التحقيق', color: 'bg-amber-50 text-amber-600' },
  pending: { label: 'معلق', color: 'bg-slate-50 text-slate-600' },
  resolved: { label: 'تم الحل', color: 'bg-green-50 text-green-600' },
  closed: { label: 'مغلق', color: 'bg-purple-50 text-purple-600' },
};

export const PRIORITY_CONFIG = {
  low: { label: 'منخفض', color: 'bg-slate-50 text-slate-600' },
  medium: { label: 'متوسط', color: 'bg-blue-50 text-blue-600' },
  high: { label: 'عالي', color: 'bg-amber-50 text-amber-600' },
  critical: { label: 'حرج', color: 'bg-red-50 text-red-600' },
};

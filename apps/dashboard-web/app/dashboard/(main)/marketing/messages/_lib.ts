/**
Pure types, formatters, channel metadata and message templates for
 * the marketing messages page — extracted verbatim.
 */
import { Mail, MessageSquare, Bell, Send } from 'lucide-react';

export type UnifiedMessage = {
  id: string;
  source: 'message' | 'email' | 'sms' | 'push';
  channel: 'email' | 'sms' | 'push' | 'in_app';
  title: string;
  sub: string;
  status: string;
  tone: 'emerald' | 'slate' | 'red' | 'amber';
  recipients: number;
  opened: number;
  clicked: number;
  extra: string;
  date: string;
  raw: any;
};

export const TAB_IDS = ['all', 'email', 'sms', 'push', 'templates', 'log'];
export const fmt = (n: number) => Number(n || 0).toLocaleString('en-US');
export const d = (s: string) =>
  s
    ? new Date(s).toLocaleString('ar-EG', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const statusTone = (s: string): 'emerald' | 'slate' | 'red' | 'amber' =>
  ['sent', 'delivered', 'opened'].includes(s)
    ? 'emerald'
    : s === 'failed'
      ? 'red'
      : s === 'scheduled'
        ? 'amber'
        : 'slate';
export const statusLabel = (s: string) =>
  ({
    draft: 'مسودة',
    scheduled: 'مجدول',
    sent: 'أُرسلت',
    delivered: 'وصلت',
    opened: 'تم الفتح',
    failed: 'فشل',
  })[s] || s;

// قوالب مدمجة — حسب القناة
export type Tpl = {
  id: string;
  name: string;
  channel: 'email' | 'sms' | 'push';
  icon: any;
  hint: string;
  subject: string;
  body: string;
};
export const TEMPLATES: Tpl[] = [
  {
    id: 'welcome',
    name: 'رسالة ترحيب',
    channel: 'email',
    icon: Mail,
    hint: 'عميل جديد يسجل',
    subject: 'أهلًا بيك عندنا 👋',
    body: 'أهلًا {اسم العميل}! سعدنا بانضمامك. كود خصم أول طلب: WELCOME10',
  },
  {
    id: 'order_confirm',
    name: 'تأكيد الطلب',
    channel: 'sms',
    icon: MessageSquare,
    hint: 'متاجر ومطاعم',
    subject: 'تم تأكيد طلبك',
    body: 'طلبك رقم {رقم الطلب} اتأكد وهيتم تحضيره فورًا. شكرًا لثقتك!',
  },
  {
    id: 'booking_confirm',
    name: 'تأكيد الحجز',
    channel: 'sms',
    icon: MessageSquare,
    hint: 'عيادات وخدمات',
    subject: 'تم تأكيد حجزك',
    body: 'حجزك بتاريخ {التاريخ} الساعة {الوقت} اتأكد. نستقبلك على موعد التزام.',
  },
  {
    id: 'reminder',
    name: 'تذكير',
    channel: 'push',
    icon: Bell,
    hint: 'مواعيد وسلال متروكة',
    subject: 'تذكير سريع',
    body: 'عندك موعد قريب — لا تنسى! أو منتجات في سلتك مستنياك.',
  },
  {
    id: 'payment',
    name: 'إشعار الدفع',
    channel: 'email',
    icon: Mail,
    hint: 'فاتورة مدفوعة',
    subject: 'إيصال دفع طلبك',
    body: 'استلمنا مبلغ {المبلغ} بنجاح. مرفق إيصال الدفع — شكرًا لك.',
  },
  {
    id: 'shipping',
    name: 'إشعار الشحن',
    channel: 'sms',
    icon: MessageSquare,
    hint: 'طلب خرج للتوصيل',
    subject: 'طلبك في الطريق',
    body: 'طلبك خرج للتوصيل ووصل المندوب رقم {رقم المندوب}. كن متواجدًا.',
  },
  {
    id: 'delivery',
    name: 'إشعار الاستلام',
    channel: 'push',
    icon: Bell,
    hint: 'طلب تم تسليمه',
    subject: 'تم التسليم ✅',
    body: 'طلبك اتسلّم. قيّم تجربتك واحصل على 50 نقطة ولاء!',
  },
  {
    id: 'marketing',
    name: 'رسالة تسويقية',
    channel: 'email',
    icon: Mail,
    hint: 'عروض وحملات',
    subject: 'عرض خاص لفترة محدودة',
    body: 'خصم 20% على تشكيلة مختارة لفترة محدودة — تسوق الآن!',
  },
  {
    id: 'followup',
    name: 'رسالة متابعة',
    channel: 'email',
    icon: Mail,
    hint: 'عميل غير نشط',
    subject: 'وحشتنا 😊',
    body: 'من فترة ما نشوفك! جهزنا لك خصم خاص لطلبك الجديد: BACK10',
  },
];

export const CHANNEL_META = {
  email: { label: 'إيميل', icon: Mail, cls: 'bg-blue-50 text-blue-600' },
  sms: { label: 'SMS', icon: MessageSquare, cls: 'bg-green-50 text-green-600' },
  push: { label: 'إشعار', icon: Bell, cls: 'bg-purple-50 text-purple-600' },
  in_app: { label: 'داخلي', icon: Send, cls: 'bg-slate-100 text-slate-600' },
} as const;

export const SOURCE_BASE = {
  message: '/messages',
  email: '/email-campaigns',
  sms: '/sms-campaigns',
  push: '/notifications',
} as const;

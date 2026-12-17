'use client';

import { useState } from 'react';
import { CheckCircle2, FileText, Loader2, MessageCircle } from 'lucide-react';
import { apiPath } from '@/lib/api';

interface PrescriptionSectionProps {
  shopId: string;
  /** واتساب الصيدلية — لرفع صورة الروشتة (الرفع داخل التطبيق للتاجر فقط). */
  whatsapp?: string;
}

function errMsg(data: unknown, fallback: string): string {
  const d = data as Record<string, any>;
  return (
    d?.message || d?.error?.message || (typeof d?.error === 'string' ? d.error : '') || fallback
  );
}

/**
 * PrescriptionSection — قسم «ابعت روشتتك» لمحلات الصيدلية (activity
 * health/صيدلية ومستحضرات). العميل بيكتب الأدوية أو يرفق صورة الروشتة
 * عبر واتساب الصيدلية، والطلب بيتسجل كحجز ضيف (/bookings/guest) بيشوفه
 * التاجر في لوحة الحجوزات ويرد عليه.
 */
export function PrescriptionSection({ shopId, whatsapp }: PrescriptionSectionProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingNumber, setBookingNumber] = useState('');
  // رسالة واتساب جاهزة بعد نجاح الإرسال — فيها بيانات الطلب وعليها الصورة.
  const [waText, setWaText] = useState('');

  /** wa.me بيقبل أرقام دولية من غير + أو مسافات. */
  const waNumber = (whatsapp || '').replace(/\D/g, '');
  const waHref = (text: string) =>
    waNumber ? `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}` : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setError('اكتب الأدوية المطلوبة أو وصف مختصر للروشتة');
      return;
    }
    if (phone.trim().length < 7) {
      setError('اكتب رقم موبايل صحيح عشان الصيدلية تقدر ترد عليك');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(apiPath('/bookings/guest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopId,
          itemId: 'prescription',
          itemName: 'طلب صرف روشتة',
          itemPrice: 0,
          customerName: name.trim() || 'عميل صيدلية',
          customerPhone: phone.trim(),
          notes: notes.trim(),
          bookingActivityType: 'pharmacy_prescription',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errMsg(data, 'فشل إرسال الطلب — حاول تاني'));
      const num = String(data?.data?.bookingNumber || '');
      setBookingNumber(num);
      // رسالة واتساب ملفوقة: بيانات العميل + قائمة الطلبات — الصورة العميل
      // يبعتها بنفسه في الشات (wa.me مش بيدعم إرفاق ملفات).
      const numLine = num ? `رقم الطلب في التطبيق: ${num}\n` : '';
      setWaText(
        `طلب روشتة من تطبيق «من مكانك»\n${numLine}الاسم: ${name.trim() || '—'}\nالموبايل: ${phone.trim()}\n\nالطلبات:\n${notes.trim()}\n\n(هبعت صورة الروشتة في الرسالة الجاية)`
      );
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'فشل إرسال الطلب — حاول تاني');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-brand-orange transition-colors';

  return (
    <section className="bg-white rounded-3xl border border-slate-200/70 shadow-card p-5 md:p-6">
      <div className="flex items-center gap-2 mb-1">
        <span className="w-8 h-8 rounded-xl bg-brand-orange-soft flex items-center justify-center">
          <FileText className="w-4 h-4 text-brand-orange-dark" />
        </span>
        <h3 className="text-lg md:text-xl font-black text-slate-900">ابعت روشتتك</h3>
      </div>
      <p className="text-xs font-bold text-slate-400 mb-4">
        اكتب الأدوية المطلوبة — والصيدلية هتراجع الطلب وتتواصل معاك بالأسعار والتوافر
      </p>

      {bookingNumber ? (
        <div className="rounded-2xl bg-green-50 border border-green-200 p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
          <p className="font-black text-green-700">تم استلام طلب الروشتة بنجاح</p>
          <p className="text-sm font-bold text-green-600 mt-1">
            رقم الطلب: <span className="font-black">{bookingNumber}</span>
          </p>
          {waHref(waText) && (
            <a
              href={waHref(waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-green-500 text-white font-black text-sm hover:bg-green-600 transition-colors shadow-lg shadow-green-500/25"
            >
              <MessageCircle className="w-4 h-4" />
              كمّل على واتساب الصيدلية — ابعت صورة الروشتة
            </a>
          )}
          <p className="text-xs font-semibold text-green-600/80 mt-3">
            {waHref(waText)
              ? 'الطلب اتسجل عند الصيدلية — وابعت صورة الروشتة في الشات عشان يجهزولك الأوردر'
              : 'الصيدلية هتتواصل معاك في أقرب وقت'}
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs font-black text-slate-500 mb-2">الأدوية المطلوبة</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="مثال: بانادول أدفانس علبة — فيرفيتين شراب — كونجستال ..."
              className={`${inputCls} resize-none`}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-slate-500 mb-2">الاسم</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-500 mb-2">رقم الموبايل</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                placeholder="01xxxxxxxxx"
                className={inputCls}
              />
            </div>
          </div>

          {error && <p className="text-xs font-black text-red-500">{error}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-brand-gradient text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'جاري الإرسال...' : 'إرسال الطلب'}
            </button>
            {waHref('عايز أبعت صورة روشتة لصيدليتكم من تطبيق «من مكانك»') && (
              <a
                href={waHref('عايز أبعت صورة روشتة لصيدليتكم من تطبيق «من مكانك»')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-green-50 text-green-600 font-black text-xs hover:bg-green-100 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                أو ابعت صورة الروشتة واتساب
              </a>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

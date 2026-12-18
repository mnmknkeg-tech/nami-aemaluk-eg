'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { apiPath } from '@/lib/api';

/** خدمة قابلة للحجز — نسخة خفيفة من BookingService للعرض العام. */
export interface BookingServiceLite {
  id: string;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  isActive: boolean;
}

interface AvailableSlotLite {
  startTime: string;
  endTime?: string;
  available?: boolean;
}

interface BookingsSectionProps {
  shopId: string;
  shopSlug: string;
  services: BookingServiceLite[];
}

/** رسالة الخطأ من أي envelope — message / error.message / error نصي. */
function errMsg(data: unknown, fallback: string): string {
  const d = data as Record<string, any>;
  return (
    d?.message || d?.error?.message || (typeof d?.error === 'string' ? d.error : '') || fallback
  );
}

function formatPrice(price: number, currency?: string): string {
  if (!price) return '';
  const cur = currency === 'EGP' || !currency ? 'ج.م' : currency;
  return `${price.toLocaleString('ar-EG')} ${cur}`;
}

function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

/**
 * BookingsSection — قسم الحجز في صفحة المتجر (عيادات/جيم/صالونات/أي نشاط
 * بيستقبل مواعيد). الخدمات المعرفة عند التاجر بتظهر من الباك إند العام
 * (/bookings/public/services)، ومن غيرها بيشتغل «طلب زيارة» سريع — الحجز
 * بيتسجل كضيف (/bookings/guest) من غير حساب.
 */
export function BookingsSection({ shopId, shopSlug, services }: BookingsSectionProps) {
  const hasServices = services.length > 0;
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<AvailableSlotLite[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotTime, setSlotTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingNumber, setBookingNumber] = useState('');

  // أول خدمة مختارة افتراضيًا
  useEffect(() => {
    if (hasServices && !serviceId && services[0]) setServiceId(services[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasServices]);

  // سلات الوقت بمجرد اختيار خدمة + تاريخ
  useEffect(() => {
    if (!hasServices || !serviceId || !date) return;
    let alive = true;
    setSlotsLoading(true);
    setSlotTime('');
    fetch(
      apiPath(
        `/bookings/public/slots?serviceId=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}`
      )
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        const list: AvailableSlotLite[] = Array.isArray(d?.data) ? d.data : [];
        setSlots(list.filter((s) => s && s.startTime && s.available !== false));
      })
      .catch(() => {
        if (alive) setSlots([]);
      })
      .finally(() => {
        if (alive) setSlotsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [serviceId, date, hasServices]);

  const selected = services.find((s) => s.id === serviceId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 7) {
      setError('اكتب اسمك ورقم موبايل صحيح عشان نأكد الحجز');
      return;
    }
    if (hasServices && !date) {
      setError('اختار تاريخ الموعد الأول');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const body: Record<string, unknown> = {
        shopId,
        itemId: hasServices ? selected!.id : 'visit-request',
        itemName: hasServices ? selected!.name : 'حجز موعد',
        itemPrice: hasServices ? selected!.price : 0,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        notes: notes.trim(),
      };
      if (hasServices) {
        body.serviceId = serviceId;
        body.bookingDate = date;
        if (slotTime) body.bookingTime = slotTime;
      }
      const res = await fetch(apiPath('/bookings/guest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errMsg(data, 'فشل الحجز — حاول تاني'));
      setBookingNumber(String(data?.data?.bookingNumber || 'تم'));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'فشل الحجز — حاول تاني');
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
          <CalendarCheck className="w-4 h-4 text-brand-orange-dark" />
        </span>
        <h3 className="text-lg md:text-xl font-black text-slate-900">احجز موعدك</h3>
      </div>
      <p className="text-xs font-bold text-slate-400 mb-4">
        اختار الخدمة والتاريخ المناسب — وهنأكدلك الموعد
      </p>

      {bookingNumber ? (
        <div className="rounded-2xl bg-green-50 border border-green-200 p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
          <p className="font-black text-green-700">تم استلام طلب الحجز بنجاح</p>
          <p className="text-sm font-bold text-green-600 mt-1">
            رقم الحجز: <span className="font-black">{bookingNumber}</span>
          </p>
          <p className="text-xs font-semibold text-green-600/80 mt-2">
            المحل هيتواصل معاك لتأكيد الموعد — احفظ الرقم للمتابعة
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {/* الخدمات — لو التاجر معرف خدمات حجز */}
          {hasServices && (
            <div>
              <label className="block text-xs font-black text-slate-500 mb-2">الخدمة</label>
              <div className="flex flex-wrap gap-2">
                {services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setServiceId(s.id);
                      setSlotTime('');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-black transition-colors border ${
                      serviceId === s.id
                        ? 'bg-brand-orange text-white border-brand-orange'
                        : 'bg-brand-orange-soft/60 text-brand-orange-dark border-transparent hover:bg-brand-orange-soft'
                    }`}
                  >
                    {s.nameAr || s.name}
                    {formatPrice(s.price, s.currency) && (
                      <span className="mr-1 opacity-80">· {formatPrice(s.price, s.currency)}</span>
                    )}
                    {s.durationMinutes > 0 && (
                      <span className="mr-1 opacity-70 inline-flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {s.durationMinutes}د
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* التاريخ + السلات — في وضع الخدمات بس */}
          {hasServices && (
            <>
              <div>
                <label className="block text-xs font-black text-slate-500 mb-2">تاريخ الموعد</label>
                <input
                  type="date"
                  min={todayISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputCls}
                />
              </div>
              {date && (
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2">
                    الوقت المتاح
                  </label>
                  {slotsLoading ? (
                    <p className="flex items-center gap-2 text-xs font-bold text-slate-400 py-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> جاري تحميل الأوقات...
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="text-xs font-bold text-slate-400 py-2">
                      مفيش أوقات متاحة اليوم ده — جرب تاريخ تاني أو ابعت الطلب وهنرد عليك
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((s) => (
                        <button
                          key={s.startTime}
                          type="button"
                          onClick={() => setSlotTime(s.startTime)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors border ${
                            slotTime === s.startTime
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {s.startTime}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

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
          <div>
            <label className="block text-xs font-black text-slate-500 mb-2">
              ملاحظات (اختياري)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="أي تفاصيل تحب توضحها..."
              className={`${inputCls} resize-none`}
            />
          </div>

          {error && <p className="text-xs font-black text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-brand-gradient text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitting ? 'جاري الحجز...' : 'تأكيد الحجز'}
          </button>
        </form>
      )}
    </section>
  );
}

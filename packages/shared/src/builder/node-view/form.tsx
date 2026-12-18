'use client';

// // ------------------------------------------------------------------- form
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: form

import { Check, Loader2, Send } from 'lucide-react';
import type { NodeViewScope } from './context';

export function renderForm(s: NodeViewScope) {
  const {
    ctx,
    node,
    theme,
    previewMode,
    onSubmitBooking,
    bookingTrackHref,
    getComputedStyles,
    renderChildren,
    formSubmitted,
    setFormSubmitted,
    inputValues,
    setInputValues,
    formBookingNumber,
    setFormBookingNumber,
    formSubmitting,
    setFormSubmitting,
    formError,
    setFormError,
  } = s;

  const fieldsList = node.props.fields || [
    { name: 'name', label: 'الاسم الكريم', type: 'text', placeholder: 'الاسم بالكامل' },
    { name: 'phone', label: 'رقم الهاتف / واتساب', type: 'tel', placeholder: '01xxxxxxxxx' },
    { notes: 'notes', label: 'ملاحظات', type: 'text', placeholder: 'اك��ب رسالتك...' },
  ];
  const primaryColor = theme.colors.primary;

  const submitSiteForm = async () => {
    if (ctx.previewMode) {
      // Template previews stay isolated: show the success state without posting.
      setFormError(null);
      setFormBookingNumber(null);
      setFormSubmitted(true);
      return;
    }
    if (!ctx.onSubmitBooking) {
      setFormError('خدمة الطلبات غير متاحة حاليًا — تواصل معنا هاتفيًا.');
      return;
    }
    let customerName = '';
    let customerPhone = '';
    const notesParts: string[] = [];
    fieldsList.forEach((f: any) => {
      const value = String(inputValues[f.name] || '').trim();
      if (!value) return;
      const label = String(f.label || '');
      const type = String(f.type || '');
      const fname = String(f.name || '').toLowerCase();
      if (
        type === 'tel' ||
        fname === 'phone' ||
        fname === 'tel' ||
        fname === 'mobile' ||
        /جوال|هاتف|موبايل|واتس/.test(label)
      ) {
        customerPhone = value;
      } else if (fname === 'name' || fname === 'fullname' || /اسم/.test(label)) {
        customerName = value;
      } else {
        notesParts.push(`${label}: ${value}`);
      }
    });
    if (customerName.length < 2) {
      setFormError('اكتب الاسم من فضلك');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setFormError('اكتب رقم موبايل صحيح');
      return;
    }
    setFormSubmitting(true);
    setFormError(null);
    try {
      const intentText = `${node.props.title || ''} ${node.props.subtitle || ''}`;
      const result = await ctx.onSubmitBooking({
        itemName: String(node.props.title || 'طلب من الموقع').slice(0, 120),
        customerName,
        customerPhone,
        notes: notesParts.join(' — ') || undefined,
        bookingActivityType: /حجز|موعد|استشارة/.test(intentText) ? 'APPOINTMENT' : 'QUOTE',
      });
      // onSubmitBooking مسموح لها ترجع void — نضيّق النوع قبل قراءة الرقم
      const booked = result || undefined;
      setFormBookingNumber(booked?.bookingNumber || null);
      setFormSubmitted(true);
      setInputValues({});
    } catch (err) {
      setFormError(
        err instanceof Error && err.message ? err.message : 'تعذر الإرسال الآن، جرّب تاني'
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-16">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-lg space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              {node.props.title || 'تواصل معنا واحجز موعدك'}
            </h2>
            {node.props.subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
                {node.props.subtitle}
              </p>
            )}
          </div>

          {formSubmitted ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-3 animate-in zoom-in-95 duration-200">
              <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
              <h3 className="text-lg font-bold text-emerald-900">تم استلام طلبك بنجاح!</h3>
              <p className="text-xs sm:text-sm text-emerald-700 leading-relaxed">
                طلبك اتحفظ في نظام التاجر — هيتم التواصل معك لتأكيد التفاصيل.
              </p>
              {formBookingNumber && (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">
                    رقم الطلب:{' '}
                    <span className="text-emerald-700" dir="ltr">
                      {formBookingNumber}
                    </span>
                  </p>
                  {ctx.bookingTrackHref && (
                    <a
                      href={ctx.bookingTrackHref(formBookingNumber)}
                      className="inline-block text-xs font-bold text-emerald-800 underline hover:text-emerald-950"
                    >
                      تتبع حالة الطلب
                    </a>
                  )}
                </div>
              )}
              <button
                onClick={() => {
                  setFormSubmitted(false);
                  setFormBookingNumber(null);
                  setFormError(null);
                }}
                className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950 pt-2"
              >
                إرسال طلب آخر
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitSiteForm();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {fieldsList.map((f: any, fIdx: number) => (
                  <div
                    key={f.name || fIdx}
                    className={
                      fIdx === fieldsList.length - 1 && fieldsList.length % 2 !== 0
                        ? 'sm:col-span-2'
                        : ''
                    }
                  >
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 text-right">
                      {f.label} {f.required && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type={f.type || 'text'}
                      placeholder={f.placeholder || ''}
                      required={f.required}
                      value={inputValues[f.name] || ''}
                      onChange={(e) => setInputValues({ ...inputValues, [f.name]: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none transition-colors text-right"
                      style={{ borderRadius: theme.radius.md || '10px' }}
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={formSubmitting}
                style={{
                  backgroundColor: primaryColor,
                  borderRadius: theme.radius.lg || '12px',
                }}
                className="w-full py-3 sm:py-3.5 text-white font-bold text-xs sm:text-sm shadow-md hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {formSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الإرسال...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{node.props.buttonText || 'إرسال الطلب'}</span>
                  </>
                )}
              </button>
              {formError && (
                <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 text-center">
                  {formError}
                </p>
              )}
            </form>
          )}
        </div>

        {renderChildren()}
      </div>
    </section>
  );
}

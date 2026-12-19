import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Navigation,
  Globe,
  Check,
  Layers,
  ShoppingBag,
  Wrench,
  PhoneCall,
  Layout,
  Tag,
  ArrowRight,
  UserCheck,
  Lock,
  Rocket,
  EyeOff,
  FolderTree,
  Sparkles,
  CalendarClock,
  BadgeDollarSign,
} from 'lucide-react';
import { useBuilder } from '../../context/BuilderContext';
import { useModalDismiss } from '../../context/hooks/useModalDismiss';
import { PagePlacementMode, AddPageOptions } from '../../types/builder';
import {
  PLACEMENT_OPTIONS,
  PAGE_TEMPLATE_OPTIONS,
  DEFAULT_PAGE_PLACEMENT,
  slugFromName,
  describePlacement,
  PageTemplateId,
} from './pages-panel/pagePanelUtils';

// ─── المرحلة 4 من خطة التبسيط: إضافة صفحة بثلاث خطوات ───────────────────────
// كانت نافذة واحدة بكل الحقول (553 سطرًا) مع آثار جانبية خفية: كل قالب
// يعدّل الاسم والموضع بصمت فيكسر ترتيب القرار. الآن ثلاث خطوات واضحة:
// 1) الاسم والقالب  2) موضع الظهور (افتراضيًا رابط في الهيدر تلقائيًا)
// 3) مراجعة وتأكيد. عقد AddPageOptions نفسه دون تغيير.

interface AddPageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TEMPLATE_ICONS: Record<PageTemplateId, React.ComponentType<{ className?: string }>> = {
  landing_page: Rocket,
  catalog_grid: ShoppingBag,
  hero_services: Wrench,
  contact_form: PhoneCall,
  product_page: Tag,
  login_page: Lock,
  register_page: UserCheck,
  booking_page: CalendarClock,
  subscriptions_page: BadgeDollarSign,
  blank: Layout,
};

const PLACEMENT_ICONS: Record<PagePlacementMode, React.ComponentType<{ className?: string }>> = {
  header_direct: Navigation,
  header_dropdown: FolderTree,
  standalone: EyeOff,
  header_and_footer: Globe,
};

const STEP_LABELS = ['الاسم والقالب', 'موضع الظهور', 'مراجعة وإنشاء'];

export const AddPageModal: React.FC<AddPageModalProps> = ({ isOpen, onClose }) => {
  const { addPage, getHeaderDropdownNavItems } = useBuilder();

  const { containerRef: addPageDialogRef, backdropProps: addPageBackdropProps } =
    useModalDismiss<HTMLDivElement>(isOpen, onClose);
  const availableDropdowns = getHeaderDropdownNavItems();

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  // عقد المرحلة 4: كل صفحة جديدة تظهر في الهيدر تلقائيًا — يمكن تغيير الموضع
  // في الخطوة التالية أو لاحقًا من إعدادات الصفحة.
  const [placement, setPlacement] = useState<PagePlacementMode>(DEFAULT_PAGE_PLACEMENT);
  const [headerTitle, setHeaderTitle] = useState('');
  const [parentNavId, setParentNavId] = useState('');
  const [dropdownDescription, setDropdownDescription] = useState('');
  const [dropdownBadge, setDropdownBadge] = useState('');
  const [includeHeaderFooter, setIncludeHeaderFooter] = useState(true);
  const [pageTemplate, setPageTemplate] = useState<PageTemplateId>('landing_page');

  const nameEdited = name.trim().length > 0 && name !== 'صفحة جديدة';

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slug || slug === slugFromName(name)) {
      setSlug(slugFromName(val));
    }
    if (!headerTitle || headerTitle === name) {
      setHeaderTitle(val);
    }
  };

  const handleTemplateClick = (option: (typeof PAGE_TEMPLATE_OPTIONS)[number]) => {
    setPageTemplate(option.id);
    // القالب يقترح اسمًا فقط عندما ترك التاجر الحقل فارغًا — بلا آثار
    // جانبية على الموضع (كانت هي التعقيد الخفي الذي كسر ترتيب القرار).
    if (option.presetName && !nameEdited) {
      setName(option.presetName);
      setSlug(option.presetSlug || slugFromName(option.presetName));
      if (!headerTitle || headerTitle === name) setHeaderTitle(option.presetName);
    }
  };

  const canLeaveStep1 = name.trim().length > 0 && slug.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 3 || !name.trim()) return;

    const options: AddPageOptions = {
      name: name.trim(),
      slug: slug.trim() || slugFromName(name),
      placement,
      headerTitle: headerTitle.trim() || name.trim(),
      parentNavId:
        placement === 'header_dropdown' ? parentNavId || availableDropdowns[0]?.id : undefined,
      dropdownDescription: dropdownDescription.trim(),
      dropdownBadge: dropdownBadge.trim(),
      includeHeaderFooter,
      pageTemplate,
    };

    addPage(options);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      id="add_page_modal_overlay"
      {...addPageBackdropProps}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        id="add_page_modal_card"
        ref={addPageDialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="إضافة صفحة جديدة"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col my-auto max-h-[90vh]"
      >
        {/* Modal Header + Step Indicator */}
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">إضافة صفحة جديدة</h3>
                <span className="text-[10px] text-slate-500">
                  ثلاث خطوات: الاسم والقالب، موضع الظهور، ثم المراجعة
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
            >
              ✕
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {STEP_LABELS.map((label, index) => {
              const stepNumber = index + 1;
              const isActive = stepNumber === step;
              const isDone = stepNumber < step;
              return (
                <React.Fragment key={label}>
                  {index > 0 && <div className="flex-1 h-px bg-slate-200" />}
                  <button
                    type="button"
                    onClick={() => {
                      if (stepNumber < step) setStep(stepNumber);
                      if (stepNumber === 2 && step === 1 && !canLeaveStep1) return;
                    }}
                    disabled={stepNumber > step && !(stepNumber === 1)}
                    className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : isDone
                          ? 'bg-blue-100 text-blue-800 cursor-pointer'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
                        isActive ? 'bg-white text-blue-700' : 'bg-white/70 text-slate-600'
                      }`}
                    >
                      {isDone ? '✓' : stepNumber}
                    </span>
                    {label}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* ─── الخطوة 1: الاسم والقالب ─── */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>الخطوة 1: اسم الصفحة ورابطها</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] font-bold text-slate-600 block mb-1">
                    اسم الصفحة *
                  </span>
                  <input
                    type="text"
                    placeholder="مثال: عروض 2025 الحصرية، باقات الصيانة"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium outline-hidden focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-600 block mb-1">
                    المسار الرابط (Slug) *
                  </span>
                  <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-blue-500 focus-within:bg-white transition-colors">
                    <span className="text-slate-400 font-mono text-[11px] select-none ml-1">/</span>
                    <input
                      type="text"
                      placeholder="exclusive-deals"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      required
                      className="w-full bg-transparent font-mono text-[11px] outline-hidden text-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>قالب الصفحة ومحتواها المبدئي</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAGE_TEMPLATE_OPTIONS.map((option) => {
                    const Icon = TEMPLATE_ICONS[option.id];
                    const selected = pageTemplate === option.id;
                    return (
                      <div
                        key={option.id}
                        onClick={() => handleTemplateClick(option)}
                        className={`p-2.5 rounded-xl border text-center cursor-pointer transition-all ${
                          option.id === 'landing_page'
                            ? 'col-span-2 sm:col-span-2 bg-gradient-to-l'
                            : ''
                        } ${
                          selected
                            ? 'bg-blue-50 border-blue-500 text-blue-950 font-bold ring-1 ring-blue-500/20'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 mx-auto mb-1 ${
                            option.id === 'landing_page'
                              ? selected
                                ? 'text-violet-600'
                                : 'text-violet-400'
                              : 'text-blue-600'
                          }`}
                        />
                        <span className="text-[11px] block">{option.label}</span>
                        {option.hint && (
                          <span className="text-[9px] block text-slate-500 mt-0.5">
                            {option.hint}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ─── الخطوة 2: موضع الظهور ─── */}
          {step === 2 && (
            <div className="space-y-3 animate-in fade-in">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-blue-600" />
                <span>الخطوة 2: أين تريد ظهور الصفحة وطريقة التوجيه؟</span>
              </label>
              <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                كل صفحة جديدة تظهر في الهيدر تلقائيًا كرابط جاهز — ويمكنك اختيار موضع آخر أدناه أو
                تغييره لاحقًا من إعدادات الصفحة.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PLACEMENT_OPTIONS.map((option) => {
                  const Icon = PLACEMENT_ICONS[option.mode];
                  const selected = placement === option.mode;
                  return (
                    <div
                      key={option.mode}
                      onClick={() => setPlacement(option.mode)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                        selected
                          ? 'bg-blue-50/80 border-blue-500 text-blue-950 shadow-xs ring-1 ring-blue-500/20'
                          : 'bg-slate-50/50 border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            selected ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-xs">
                            <span>{option.label}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {option.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {(placement === 'header_direct' || placement === 'header_and_footer') && (
                <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl space-y-2 animate-in fade-in">
                  <span className="text-[11px] font-bold text-blue-900 block">
                    النص الظاهر في شريط الهيدر
                  </span>
                  <input
                    type="text"
                    placeholder="مثال: العروض الخاصة"
                    value={headerTitle}
                    onChange={(e) => setHeaderTitle(e.target.value)}
                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                  />
                </div>
              )}

              {placement === 'header_dropdown' && (
                <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-xl space-y-3 animate-in fade-in">
                  <div>
                    <span className="text-[11px] font-bold text-blue-900 block mb-1">
                      اختر قسم الهيدر الأب:
                    </span>
                    <select
                      value={parentNavId || availableDropdowns[0]?.id || 'nav_link_2'}
                      onChange={(e) => setParentNavId(e.target.value)}
                      className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-xs font-medium outline-hidden focus:border-blue-500"
                    >
                      {availableDropdowns.map((drop) => (
                        <option key={drop.id} value={drop.id}>
                          {drop.title} ({drop.itemsCount} عناصر حالياً)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-blue-900 block mb-1">
                        الوصف المختصر للعنصر بالمنسدلة:
                      </span>
                      <input
                        type="text"
                        placeholder="مثال: أحدث العروض والأسعار الحصرية"
                        value={dropdownDescription}
                        onChange={(e) => setDropdownDescription(e.target.value)}
                        className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-blue-900 block mb-1">
                        شارة مميزة (Badge - اختياري):
                      </span>
                      <input
                        type="text"
                        placeholder="مثال: جديد، خصم 20%، حصري"
                        value={dropdownBadge}
                        onChange={(e) => setDropdownBadge(e.target.value)}
                        className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─── الخطوة 3: مراجعة وإنشاء ─── */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-blue-600" />
                <span>الخطوة 3: راجع قبل الإنشاء</span>
              </label>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">اسم الصفحة</span>
                  <span className="text-xs font-bold text-slate-900">{name || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">الرابط</span>
                  <span className="text-xs font-mono text-blue-700 font-bold">
                    /{slug || slugFromName(name)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">موضع الظهور</span>
                  <span className="text-xs font-bold text-slate-900">
                    {describePlacement(
                      placement,
                      availableDropdowns.find(
                        (d) => d.id === (parentNavId || availableDropdowns[0]?.id)
                      )?.title
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">القالب المبدئي</span>
                  <span className="text-xs font-bold text-slate-900">
                    {PAGE_TEMPLATE_OPTIONS.find((option) => option.id === pageTemplate)?.label}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between bg-slate-50/60 p-3 rounded-xl">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-500" />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      تضمين الهيدر والفوتر العامين
                    </span>
                    <span className="text-[10px] text-slate-500">
                      إبقاء شريط الهيدر وشريط الفوتر متصلين وموحدين في هذه الصفحة
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeHeaderFooter}
                    onChange={(e) => setIncludeHeaderFooter(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={step === 1 ? onClose : () => setStep(step - 1)}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer"
            >
              {step === 1 ? 'إلغاء' : 'السابق'}
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !canLeaveStep1) return;
                  setStep(step + 1);
                }}
                disabled={step === 1 && !canLeaveStep1}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-default text-white rounded-xl font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                <span>التالي: {STEP_LABELS[step]}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                <span>إنشاء وإضافة الصفحة</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

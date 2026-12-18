'use client';

/**
 * Reusable field & section primitives for the extended product form.
 * Extracted verbatim from ExtendedProductSections.tsx (decomposition wave 2).
 */
import { useState } from 'react';
import type { ChangeEvent, JSX, KeyboardEvent } from 'react';
import { Calendar, ChevronDown, Info, Trash2, X } from 'lucide-react';
import type { ProductOption } from './types';
import type { VarChip } from './types';

/* ------------------------------------------------------------------ */
/* Internal helpers                                                    */
/* ------------------------------------------------------------------ */

export const INPUT_CLS =
  'w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-teal-400 transition-colors';

export const LABEL_CLS = 'text-xs font-bold text-slate-500';

export const HELPER_CLS = 'text-[11px] leading-relaxed text-slate-400';

export const HEADER_ACTION_CLS =
  'flex h-7 shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 text-[11px] font-bold text-teal-700 transition-colors hover:bg-teal-50 focus:outline-none';

export const VAR_CHIP_CLS =
  'rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600 focus:outline-none';

export const STEPPER_BTN_CLS =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 focus:outline-none';

export function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* ignore */
  }
  return `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** شريحة صغيرة تُعرض داخل حقل الإدخال (لغة / رمز / وحدة) */
export function Chip({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <span className="flex h-6 select-none items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-bold text-slate-500">
      {children}
    </span>
  );
}

/** شريحة اللغة "AR ⌄" داخل حقول النصوص الترويجية */
export function LangChip(): JSX.Element {
  return (
    <Chip>
      AR
      <ChevronDown size={10} className="text-slate-400" aria-hidden />
    </Chip>
  );
}

/** تسمية حقل: أيقونة معلومات أو نجمة حمراء للحقول المطلوبة */
export function FieldLabel({
  label,
  required,
}: {
  label: string;
  required?: boolean;
}): JSX.Element {
  return (
    <span className="flex items-center gap-1">
      <span className={LABEL_CLS}>{label}</span>
      {required ? (
        <span aria-hidden className="text-[13px] font-bold leading-none text-red-500">
          *
        </span>
      ) : (
        <Info size={13} className="shrink-0 text-slate-300" aria-hidden />
      )}
    </span>
  );
}

export function Field({
  label,
  helper,
  required,
  chips,
  children,
}: {
  label: string;
  helper?: string;
  required?: boolean;
  chips?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block space-y-1.5">
        <FieldLabel label={label} required={required} />
        {children}
      </label>
      {chips ? <div className="mt-1.5">{chips}</div> : null}
      {helper ? <span className={`${HELPER_CLS} mt-1 block`}>{helper}</span> : null}
    </div>
  );
}

export function CheckboxField({
  label,
  helper,
  checked,
  onChange,
}: {
  label: string;
  helper?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div>
      <label className="flex cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.checked)}
          className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 accent-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
        />
        <span className="text-[13px] font-semibold text-slate-700">{label}</span>
      </label>
      {helper ? <p className={`${HELPER_CLS} mt-1 pr-7`}>{helper}</p> : null}
    </div>
  );
}

export function NumberInput({
  value,
  onChange,
  suffix,
  placeholder,
  rightChip,
}: {
  value: number | null | undefined;
  onChange: (next: number | null) => void;
  suffix?: string;
  placeholder?: string;
  rightChip?: string;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="numeric"
        className={`${INPUT_CLS}${suffix ? (suffix === '%' ? ' pl-8' : ' pl-14') : ''}${
          rightChip ? ' pr-10' : ''
        }`}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const raw = e.target.value;
          onChange(raw === '' ? null : Number(raw));
        }}
      />
      {rightChip ? (
        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
          <Chip>{rightChip}</Chip>
        </span>
      ) : null}
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center">
          <Chip>{suffix}</Chip>
        </span>
      ) : null}
    </div>
  );
}

/** حقل نصي مع شريحة اللغة "AR ⌄" على الحافة اليمنى */
export function TextField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}): JSX.Element {
  return (
    <div className="relative">
      <input
        type="text"
        className={`${INPUT_CLS} pr-14`}
        value={value}
        placeholder={placeholder}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
        <LangChip />
      </span>
    </div>
  );
}

/** حقل تاريخ مع أيقونة تقويم إرشادية على الحافة اليمنى */
export function DateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}): JSX.Element {
  return (
    <div className="relative">
      <input
        type="date"
        className={`${INPUT_CLS} pr-9`}
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      />
      <Calendar
        size={14}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300"
        aria-hidden
      />
    </div>
  );
}

/** شرائح متغيرات قابلة للنقر تُلحق قيمتها بالنص */
export function VarChips({
  chips,
  onPick,
}: {
  chips: VarChip[];
  onPick: (variable: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() => onPick(chip.variable)}
          className={VAR_CHIP_CLS}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

export function Section({
  title,
  open,
  onToggle,
  action,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex w-full cursor-pointer select-none items-center justify-between gap-3 bg-[#E0F7F6]/50 hover:bg-[#E0F7F6]/80 px-4 py-3 text-right transition-colors focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-teal-500 font-bold select-none text-base">❖</span>
          <h3 className="truncate text-sm font-bold text-slate-900">{title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action ? (
            <div
              className="flex items-center"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {action}
            </div>
          ) : null}
          <ChevronDown
            className={`h-4 w-4 text-teal-600 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden
          />
        </div>
      </div>
      {open ? <div className="space-y-3 bg-white p-4">{children}</div> : null}
    </div>
  );
}

/** صف خيار منتج: اسم الخيار + محرر قيم بوسوم + حذف */
export function OptionRow({
  option,
  onChange,
  onDelete,
}: {
  option: ProductOption;
  onChange: (next: ProductOption) => void;
  onDelete: () => void;
}): JSX.Element {
  const [draft, setDraft] = useState('');

  const addValue = () => {
    const val = draft.trim();
    setDraft('');
    if (!val || option.values.includes(val)) return;
    onChange({ ...option, values: [...option.values, val] });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <FieldLabel label="اسم الخيار" />
          <input
            type="text"
            className={INPUT_CLS}
            value={option.name}
            placeholder="مثال: نوع الورق أو المقاس"
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              onChange({ ...option, name: e.target.value })
            }
          />
        </div>
        <button
          type="button"
          aria-label="حذف الخيار"
          onClick={onDelete}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-red-200 hover:text-red-500 focus:outline-none"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div className="space-y-1">
        <FieldLabel label="القيم" />
        <input
          type="text"
          className={INPUT_CLS}
          value={draft}
          placeholder="اكتب قيمة ثم اضغط Enter"
          onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addValue();
            }
          }}
        />
        {option.values.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {option.values.map((val) => (
              <span
                key={val}
                className="inline-flex items-center gap-1 rounded-full border border-teal-100 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700"
              >
                {val}
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...option, values: option.values.filter((v) => v !== val) })
                  }
                  aria-label={`حذف القيمة ${val}`}
                  className="text-teal-400 transition-colors hover:text-teal-700"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

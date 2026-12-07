import React from 'react';
import {
  Rocket,
  PhoneCall,
  User,
  ShieldCheck,
  Building2,
  ShoppingBag,
  CalendarClock,
  BadgeDollarSign,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useBuilder } from '../../../context/BuilderContext';
import {
  PAGE_BLUEPRINTS,
  BLUEPRINT_CATEGORY_LABELS,
  type PageBlueprint,
  type PageBlueprintIcon,
  type PageBlueprintCategory,
} from './pageBlueprints';

// ─── الإضافة السريعة بمخططات جاهزة — تُرسم بالكامل من سجل pageBlueprints ────
// كانت كل بطاقة تحمل خياراتها مرمّزة يدويًا داخل switch عملاق يكرر ما في
// سجل القوالب؛ الآن مخطط واحد يغذي القائمة السريعة ومعالج الإضافة معًا،
// والصفحات الرئيسية (حجز/اشتراكات/متجر/تواصل/من نحن) تظهر في الهيدر
// تلقائيًا وفق عقد المرحلة 4، بينما تبقى الصفحات الخاصة مستقلة كما يجب.

const BLUEPRINT_ICONS: Record<PageBlueprintIcon, React.ComponentType<{ className?: string }>> = {
  rocket: Rocket,
  calendar: CalendarClock,
  badge: BadgeDollarSign,
  phone: PhoneCall,
  shopping: ShoppingBag,
  building: Building2,
  user: User,
  shield: ShieldCheck,
  plus: Plus,
};

const CATEGORY_ORDER: PageBlueprintCategory[] = ['essential', 'commerce', 'legal'];

const CATEGORY_CARD_STYLES: Record<PageBlueprintCategory, string> = {
  essential: 'bg-white hover:bg-violet-50 border-slate-200 hover:border-violet-300',
  services: 'bg-white hover:bg-emerald-50 border-slate-200 hover:border-emerald-300',
  commerce: 'bg-white hover:bg-purple-50 border-slate-200 hover:border-purple-300',
  legal: 'bg-white hover:bg-slate-100 border-slate-200 hover:border-slate-400',
};

const CATEGORY_ICON_STYLES: Record<PageBlueprintCategory, string> = {
  essential: 'text-violet-600',
  services: 'text-emerald-600',
  commerce: 'text-purple-600',
  legal: 'text-slate-600',
};

const FEATURED_CARD_STYLES: Record<PageBlueprintCategory, string> = {
  essential:
    'from-violet-50 to-blue-50 hover:from-violet-100 hover:to-blue-100 border-violet-300 hover:border-violet-400',
  services:
    'from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border-emerald-300 hover:border-emerald-400',
  commerce:
    'from-purple-50 to-fuchsia-50 hover:from-purple-100 hover:to-fuchsia-100 border-purple-300 hover:border-purple-400',
  legal:
    'from-slate-50 to-slate-100 hover:from-slate-100 hover:to-slate-200 border-slate-300 hover:border-slate-400',
};

const FEATURED_ICON_STYLES: Record<PageBlueprintCategory, string> = {
  essential: 'bg-violet-600',
  services: 'bg-emerald-600',
  commerce: 'bg-purple-600',
  legal: 'bg-slate-600',
};

const NEW_BADGE_STYLES: Record<PageBlueprintCategory, string> = {
  essential: 'bg-violet-600',
  services: 'bg-emerald-600',
  commerce: 'bg-purple-600',
  legal: 'bg-slate-600',
};

export const QuickPagePresets: React.FC = () => {
  const { addPage } = useBuilder();

  const addFromBlueprint = (blueprint: PageBlueprint) => {
    addPage({
      name: blueprint.name,
      slug: blueprint.slug,
      placement: blueprint.placement,
      headerTitle: blueprint.headerTitle,
      includeHeaderFooter: true,
      pageTemplate: blueprint.pageTemplate,
    });
  };

  const featured = PAGE_BLUEPRINTS.filter((blueprint) => blueprint.featured);
  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    blueprints: PAGE_BLUEPRINTS.filter(
      (blueprint) => !blueprint.featured && blueprint.category === category
    ),
  })).filter((group) => group.blueprints.length > 0);

  return (
    <div className="p-3 bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200/80 rounded-2xl space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>إضافة صفحة جاهزة بمخطط واحد (1-Click)</span>
        </span>
        <span className="text-[10px] text-blue-700 bg-blue-100/70 font-bold px-2 py-0.5 rounded-full">
          {PAGE_BLUEPRINTS.length} مخطط
        </span>
      </div>

      {/* المخططات المميزة: بطاقات عريضة بترتيب القرار */}
      <div className="space-y-1.5">
        {featured.map((blueprint) => {
          const Icon = BLUEPRINT_ICONS[blueprint.icon];
          return (
            <button
              key={blueprint.id}
              type="button"
              onClick={() => addFromBlueprint(blueprint)}
              className={`w-full col-span-2 flex items-center gap-2.5 p-2.5 bg-gradient-to-l ${FEATURED_CARD_STYLES[blueprint.category]} border rounded-xl text-right transition-all cursor-pointer group shadow-2xs`}
            >
              <div
                className={`w-8 h-8 rounded-lg ${FEATURED_ICON_STYLES[blueprint.category]} text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {blueprint.name} — بنقرة واحدة
                </span>
                <span className="text-[9px] text-slate-500 block truncate">
                  {blueprint.highlights}
                </span>
              </div>
              {blueprint.isNew && (
                <span
                  className={`text-[9px] ${NEW_BADGE_STYLES[blueprint.category]} text-white font-bold px-1.5 py-0.5 rounded-full shrink-0`}
                >
                  جديد
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* بقية المخططات مجمعة حسب الغرض */}
      {grouped.map((group) => (
        <div
          key={group.category}
          className="space-y-1.5 pt-1 border-t border-slate-200/70 first:border-0 first:pt-0"
        >
          <span className="text-[10px] font-bold text-slate-500 block">
            {BLUEPRINT_CATEGORY_LABELS[group.category]}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {group.blueprints.map((blueprint) => {
              const Icon = BLUEPRINT_ICONS[blueprint.icon];
              return (
                <button
                  key={blueprint.id}
                  type="button"
                  onClick={() => addFromBlueprint(blueprint)}
                  className={`flex items-center gap-2 p-2 ${CATEGORY_CARD_STYLES[blueprint.category]} border rounded-xl text-right transition-all cursor-pointer group shadow-2xs`}
                >
                  <Icon
                    className={`w-4 h-4 ${CATEGORY_ICON_STYLES[blueprint.category]} shrink-0 group-hover:scale-110 transition-transform`}
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-800 block truncate">
                      {blueprint.name}
                    </span>
                    <span className="text-[9px] text-slate-400 block truncate">
                      {blueprint.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <p className="text-[9px] text-slate-400 leading-relaxed">
        مخططات الحجز والاشتراكات والمتجر والتواصل ومن نحن تُضاف برابط مباشر في الهيدر تلقائيًا —
        ويمكن تغيير الموضع لاحقًا من إعدادات الصفحة.
      </p>
    </div>
  );
};

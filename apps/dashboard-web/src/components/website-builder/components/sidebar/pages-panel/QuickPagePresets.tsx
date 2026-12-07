import React from 'react';
import {
  Plus,
  PhoneCall,
  User,
  ShieldCheck,
  Building2,
  ShoppingBag,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { useBuilder } from '../../../context/BuilderContext';
import { slugFromName } from './pagePanelUtils';

// ─── المرحلة 4: قوالب الإضافة السريعة بنقرة واحدة — منفصلة عن قائمة الصفحات ──
type QuickPresetId = 'landing' | 'contact' | 'login' | 'privacy' | 'about' | 'catalog' | 'blank';

export const QuickPagePresets: React.FC = () => {
  const { addPage } = useBuilder();

  const handleQuickAddPreset = (type: QuickPresetId) => {
    switch (type) {
      case 'landing':
        addPage({
          name: 'عرض ترويجي خاص',
          slug: 'promo',
          placement: 'standalone',
          headerTitle: 'عرض خاص',
          includeHeaderFooter: true,
          pageTemplate: 'landing_page',
        });
        break;
      case 'contact':
        addPage({
          name: 'اتصل بنا وفروعنا',
          slug: 'contact',
          placement: 'standalone',
          headerTitle: 'اتصل بنا',
          includeHeaderFooter: true,
          pageTemplate: 'contact_form',
        });
        break;
      case 'login':
        addPage({
          name: 'تسجيل الدخول / حسابي',
          slug: 'login',
          placement: 'standalone',
          headerTitle: 'حسابي',
          includeHeaderFooter: true,
          pageTemplate: 'login_page',
        });
        break;
      case 'privacy':
        addPage({
          name: 'سياسة الخصوصية والشروط',
          slug: 'privacy-policy',
          placement: 'standalone',
          headerTitle: 'الخصوصية والشروط',
          includeHeaderFooter: true,
          pageTemplate: 'blank',
        });
        break;
      case 'about':
        addPage({
          name: 'من نحن وقصتنا',
          slug: 'about',
          placement: 'standalone',
          headerTitle: 'من نحن',
          includeHeaderFooter: true,
          pageTemplate: 'hero_services',
        });
        break;
      case 'catalog':
        addPage({
          name: 'كتالوج المتجر والعروض',
          slug: 'catalog',
          placement: 'standalone',
          headerTitle: 'الكتالوج',
          includeHeaderFooter: true,
          pageTemplate: 'catalog_grid',
        });
        break;
      case 'blank':
        addPage({
          name: 'صفحة جديدة مستقلة',
          slug: slugFromName(`page-${Date.now().toString(36)}`),
          placement: 'standalone',
          headerTitle: 'صفحة جديدة',
          includeHeaderFooter: true,
          pageTemplate: 'blank',
        });
        break;
    }
  };

  return (
    <div className="p-3 bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200/80 rounded-2xl space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>إضافة صفحة سريعة بنقرة واحدة (1-Click)</span>
        </span>
        <span className="text-[10px] text-blue-700 bg-blue-100/70 font-bold px-2 py-0.5 rounded-full">
          صفحات منفصلة
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {/* One-click landing page — full-width, top: the owner's biggest ask */}
        <button
          type="button"
          onClick={() => handleQuickAddPreset('landing')}
          className="col-span-2 flex items-center gap-2.5 p-2.5 bg-gradient-to-l from-violet-50 to-blue-50 hover:from-violet-100 hover:to-blue-100 border border-violet-300 hover:border-violet-400 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Rocket className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold text-violet-950 block truncate">
              صفحة هبوط جاهزة — بنقرة واحدة
            </span>
            <span className="text-[9px] text-violet-600 block truncate">
              هيرو + مميزات + أرقام موثوقية + آراء عملاء + زر طلب
            </span>
          </div>
          <span className="text-[9px] bg-violet-600 text-white font-bold px-1.5 py-0.5 rounded-full shrink-0">
            جديد
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('contact')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <PhoneCall className="w-4 h-4 text-emerald-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">
              اتصل بنا وفروعنا
            </span>
            <span className="text-[9px] text-slate-400 block truncate">نموذج + خريطة</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('login')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <User className="w-4 h-4 text-blue-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">تسجيل الدخول</span>
            <span className="text-[9px] text-slate-400 block truncate">حساب العميل</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('privacy')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">
              الخصوصية والشروط
            </span>
            <span className="text-[9px] text-slate-400 block truncate">صفحة قانونية</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('about')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <Building2 className="w-4 h-4 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">من نحن وقصتنا</span>
            <span className="text-[9px] text-slate-400 block truncate">نبذة وفريق العمل</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('catalog')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <ShoppingBag className="w-4 h-4 text-purple-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">الكتالوج الكامل</span>
            <span className="text-[9px] text-slate-400 block truncate">شبكة المنتجات</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAddPreset('blank')}
          className="flex items-center gap-2 p-2 bg-white hover:bg-slate-100 border border-slate-200 hover:border-slate-400 rounded-xl text-right transition-all cursor-pointer group shadow-2xs"
        >
          <Plus className="w-4 h-4 text-slate-600 shrink-0 group-hover:scale-110 transition-transform" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-800 block truncate">صفحة فارغة</span>
            <span className="text-[9px] text-slate-400 block truncate">تخصيص كامل</span>
          </div>
        </button>
      </div>
    </div>
  );
};

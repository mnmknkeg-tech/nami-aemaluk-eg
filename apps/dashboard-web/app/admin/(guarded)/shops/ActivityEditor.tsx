'use client';

/**
 * محرر النشاط والفئة (أدمن) — بيحدد أقسام المتجر في تطبيق «من مكانك».
 *
 * بيتحمّل ديناميكيًا بـ ssr:false من صفحة إدارة المتاجر عشان الـ catalog
 * الكبير للأنشطة ما يدخلش في باندل السيرفر — Worker اللوحة على Cloudflare
 * قريب من حد CPU بتاع الـ startup وكل جرام بيتحسب.
 */

import React, { useEffect, useState } from 'react';
import { Check, Edit } from 'lucide-react';
import { BUSINESS_ACTIVITY_GROUPS } from '@/lib/activities';
import { apiRequest } from '@/lib/auth';
import { useToast } from '@/components/settings/ToastProvider';
import { Spinner, BTN_SUCCESS } from '@/components/admin/ui';

// فئات المتاجر — نفس قيم Postgres enum "ShopCategory"
const CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: 'RETAIL', label: 'تجزئة / محلات' },
  { value: 'RESTAURANT', label: 'مطاعم وأغذية' },
  { value: 'SERVICE', label: 'خدمات' },
  { value: 'ELECTRONICS', label: 'إلكترونيات' },
  { value: 'FASHION', label: 'أزياء وملابس' },
  { value: 'FOOD', label: 'أطعمة وتموين' },
  { value: 'HEALTH', label: 'صحة وطبية' },
  { value: 'OTHER', label: 'أخرى' },
];

interface ActivityEditorProps {
  shop: any;
  onSaved: () => void;
}

export default function ActivityEditor({ shop, onSaved }: ActivityEditorProps) {
  const { toast } = useToast();
  const [editActivity, setEditActivity] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [saving, setSaving] = useState(false);

  // مزامنة المحرر مع بيانات المتجر المعروض
  useEffect(() => {
    setEditActivity(String(shop?.activity || ''));
    setEditCategory(String(shop?.category || ''));
  }, [shop?.id, shop?.activity, shop?.category]);

  const saveShopActivity = async () => {
    const id = String(shop?.id || '').trim();
    if (!id) return;
    setSaving(true);
    try {
      await apiRequest(`/shops/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activity: editActivity.trim(), category: editCategory }),
      });
      toast({
        title: 'تم تحديث النشاط — هيظهر في أقسام التطبيق خلال دقائق',
        variant: 'success',
      });
      onSaved();
    } catch (e: any) {
      toast({ title: String(e?.message || 'فشل تحديث النشاط'), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (!shop?.id) return null;

  return (
    <div className="rounded-3xl border border-cyan-200 bg-cyan-50/40 p-5">
      <div className="text-slate-900 font-black flex items-center gap-2 justify-end">
        <Edit size={16} /> النشاط والفئة — أقسام المتجر في التطبيق
      </div>
      <p className="text-[11px] font-bold text-slate-500 mt-2 leading-relaxed">
        النشاط هو اللي بيحدد قسم المتجر في تطبيق «من مكانك» — مثلاً «حجوزات ومواعيد» بيظهر في عيادات
        ومراكز طبية، و«صيدلية / مستحضرات» في قسم الصيدلية. التغيير بيتطبق على الأقسام خلال ٥ دقايق
        تقريبًا، والمتجر كمان لازم يكون عليه منتجات منشورة للتطبيق.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <label className="block text-right">
          <span className="text-slate-500 text-xs font-black">النشاط</span>
          <select
            value={editActivity}
            onChange={(e) => setEditActivity(e.target.value)}
            className="w-full mt-1.5 px-4 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          >
            <option value="">— بدون نشاط محدد —</option>
            {BUSINESS_ACTIVITY_GROUPS.map((group) => (
              <optgroup key={group.id} label={group.title}>
                {group.activities.map((activityItem) => (
                  <option key={activityItem.id} value={activityItem.title}>
                    {activityItem.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block text-right">
          <span className="text-slate-500 text-xs font-black">الفئة</span>
          <select
            value={editCategory}
            onChange={(e) => setEditCategory(e.target.value)}
            className="w-full mt-1.5 px-4 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex justify-start mt-4">
        <button
          disabled={saving || !editCategory}
          onClick={saveShopActivity}
          className={BTN_SUCCESS}
        >
          {saving ? <Spinner /> : <Check size={16} />} حفظ النشاط والفئة
        </button>
      </div>
    </div>
  );
}

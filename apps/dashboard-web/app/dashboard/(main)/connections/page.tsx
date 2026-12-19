'use client';

/**
 * صفحة الاتصالات المستقلة — أول جزء من مركز أدوات التاجر (Merchant Tool Engine).
 * الواجهة نفسها كانت سابقًا تبويبًا داخل الإعدادات؛ نُقلت هنا لتكون قسمًا
 * مستقلًا يكبر معه المحرك لاحقًا (الأتمتة، الأدوات، سجل العمليات...).
 */
import MerchantConnectionsPanel from '@/components/connections/MerchantConnectionsPanel';

export default function ConnectionsPage() {
  return (
    <div
      className="min-h-full bg-[#F4F5F7] text-slate-900"
      style={{ fontFamily: "'Cairo','Tajawal',system-ui,sans-serif" }}
    >
      <div className="p-4 sm:p-6 md:p-8">
        <MerchantConnectionsPanel />
      </div>
    </div>
  );
}

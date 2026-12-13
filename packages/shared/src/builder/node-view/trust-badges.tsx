'use client';

// // ------------------------------------------------------------ trust-badges
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: trust-badges, trust_badges

import { CheckCircle, CreditCard, Package, ShieldCheck, Star, Truck } from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderTrustBadges(s: NodeViewScope) {
  const { node, theme, getComputedStyles } = s;

  const badges = node.props.badges ||
    node.props.items || [
      { icon: 'Truck', label: 'توصيل سريع', sub: 'لجميع المحافظات' },
      { icon: 'CreditCard', label: 'دفع عند الاستلام', sub: 'بدون دفع مسبق' },
      { icon: 'ShieldCheck', label: 'ضمان الجودة', sub: 'استرداد مضمون' },
      { icon: 'Star', label: 'تقييم ممتاز', sub: '+1000 عميل سعيد' },
    ];
  return (
    <section id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div
          className={`grid gap-3 sm:gap-4 ${badges.length <= 2 ? 'grid-cols-1 sm:grid-cols-2' : badges.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}
        >
          {badges.map((b: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row items-center sm:items-start gap-2 sm:gap-3 p-3 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-sm transition-all text-center sm:text-right"
            >
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shrink-0 flex items-center justify-center"
                style={{
                  backgroundColor: withAlpha(theme.colors.primary, '15'),
                  color: theme.colors.primary,
                }}
              >
                {b.icon === 'Truck' && <Truck className="w-5 h-5" />}
                {b.icon === 'CreditCard' && <CreditCard className="w-5 h-5" />}
                {b.icon === 'ShieldCheck' && <ShieldCheck className="w-5 h-5" />}
                {b.icon === 'Star' && <Star className="w-5 h-5" />}
                {b.icon === 'Package' && <Package className="w-5 h-5" />}
                {!['Truck', 'CreditCard', 'ShieldCheck', 'Star', 'Package'].includes(b.icon) && (
                  <CheckCircle className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 break-words">{b.label}</div>
                {b.sub && (
                  <div className="text-[11px] text-slate-500 mt-0.5 break-words">{b.sub}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

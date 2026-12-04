'use client';

// // ----------------------------------------------------------------- footer
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: footer

import { Mail, MapPin, Phone, Sparkles } from 'lucide-react';
import type { NodeViewScope } from './context';

export function renderFooter(s: NodeViewScope) {
  const { node, website, shop, getComputedStyles, renderChildren } = s;

  const brandName = node.props.brandName || shop.name || website.name || 'المتجر الإلكتروني';
  const description =
    node.props.description || 'منصة متكاملة للتجارة والخدمات بأعلى معايير الجودة.';
  const isDarkText = node.props.textColorMode === 'dark_text';
  const headingClass = isDarkText ? 'text-slate-900' : 'text-white';
  const subheadClass = isDarkText ? 'text-slate-800' : 'text-slate-300';
  const bodyTextClass = isDarkText ? 'text-slate-600' : 'text-slate-400';
  const borderDivider = isDarkText ? 'border-slate-300/80' : 'border-slate-800';
  const bottomBorder = isDarkText ? 'border-slate-300/60' : 'border-slate-800/60';
  const badgeStyle = isDarkText
    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
    : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white';
  return (
    <footer id={node.id} style={getComputedStyles()} className="transition-all">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-12 text-right">
        <div
          className={`grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 pb-8 border-b ${borderDivider}`}
        >
          <div className="space-y-2.5">
            <h3 className={`text-base sm:text-lg font-black ${headingClass} break-words`}>
              {brandName}
            </h3>
            <p className={`text-xs ${bodyTextClass} leading-relaxed max-w-sm break-words`}>
              {description}
            </p>
          </div>
          <div className="space-y-2">
            <h4 className={`text-xs font-bold ${subheadClass} uppercase tracking-wider`}>
              معلومات التواصل
            </h4>
            <div className={`space-y-1.5 text-xs ${bodyTextClass}`}>
              {node.props.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span dir="ltr">{node.props.phone}</span>
                </div>
              )}
              {node.props.email && (
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>{node.props.email}</span>
                </div>
              )}
              {node.props.address && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{node.props.address}</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className={`text-xs font-bold ${subheadClass} uppercase tracking-wider`}>
              ضمان واعتماد
            </h4>
            <p className={`text-xs ${bodyTextClass} leading-relaxed`}>
              جميع المعاملات والخدمات مشمولة بضمان معتمد وفريق دعم فني متواجد على مدار الساعة.
            </p>
          </div>
        </div>

        <div
          className={`pt-6 pb-2 text-center flex flex-col sm:flex-row items-center justify-center gap-2 text-xs ${bodyTextClass} select-none border-t ${bottomBorder} mt-6`}
        >
          <span>
            {node.props.copyright ||
              `جميع الحقوق محفوظة © ${new Date().getFullYear()} ${brandName}`}
          </span>
          <span className="hidden sm:inline opacity-30">•</span>
          <a
            href="https://mnmknk.com"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${badgeStyle} border transition-all text-[11px] font-medium shadow-xs`}
          >
            <span>صنع بكل فخر عبر</span>
            <strong className="text-blue-400 font-extrabold flex items-center gap-1">
              <span>نمّي أعمالك</span>
              <Sparkles className="w-3 h-3 text-amber-400" />
            </strong>
          </a>
        </div>

        {renderChildren()}
      </div>
    </footer>
  );
}

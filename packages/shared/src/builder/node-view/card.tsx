'use client';

// // ------------------------------------------------------------------- card
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: card

import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderCard(s: NodeViewScope) {
  const { node, theme, waLink, getComputedStyles, renderChildren, faqOpen, setFaqOpen } = s;

  const special =
    node.props.icon ||
    node.props.specs ||
    node.props.quote ||
    node.props.question ||
    node.props.features;

  if (special) {
    return (
      <div
        id={node.id}
        style={getComputedStyles()}
        className="transition-all flex flex-col justify-between"
      >
        {/* BENTO FEATURE CARD */}
        {node.props.icon && (
          <div className="space-y-3">
            <div
              style={{
                backgroundColor: withAlpha(theme.colors.primary, '18'),
                color: theme.colors.primary,
                borderRadius: theme.radius.md || '10px',
              }}
              className="w-12 h-12 flex items-center justify-center"
            >
              {node.props.icon === 'ShieldCheck' && <ShieldCheck className="w-6 h-6" />}
              {node.props.icon === 'Truck' && <Truck className="w-6 h-6" />}
              {node.props.icon === 'CreditCard' && <CreditCard className="w-6 h-6" />}
            </div>
            <h3 className="text-lg font-bold text-slate-900">{node.props.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{node.props.description}</p>
            {node.props.tag && (
              <span
                style={{ color: theme.colors.primary }}
                className="inline-block text-[11px] font-semibold"
              >
                {node.props.tag} &larr;
              </span>
            )}
          </div>
        )}

        {/* TESTIMONIAL CARD */}
        {node.props.quote && (
          <div className="space-y-4">
            <div className="flex gap-1 text-amber-400">
              {[...Array(node.props.rating || 5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed italic">"{node.props.quote}"</p>
            <div className="pt-2 border-t border-slate-200/60">
              <h4 className="text-xs font-bold text-slate-900">{node.props.author}</h4>
              <span className="text-[11px] text-slate-500">{node.props.role}</span>
            </div>
          </div>
        )}

        {/* FAQ ITEM */}
        {node.props.question && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setFaqOpen(!faqOpen);
            }}
            className="space-y-2 select-none cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900">{node.props.question}</h4>
              <span className="text-slate-400 p-1">
                {faqOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </div>
            {faqOpen && (
              <p className="text-xs text-slate-600 leading-relaxed">{node.props.answer}</p>
            )}
          </div>
        )}

        {/* PRICING TIER */}
        {node.props.features && (
          <div className="space-y-4">
            {node.props.badge && (
              <span
                style={{
                  backgroundColor: theme.colors.primary,
                  borderRadius: theme.radius.full || '9999px',
                }}
                className="inline-block text-[11px] font-bold text-white px-2.5 py-0.5"
              >
                {node.props.badge}
              </span>
            )}
            <h3 className="text-lg font-bold">{node.props.title}</h3>
            <div
              style={{ color: theme.colors.primary }}
              className="text-2xl font-extrabold font-mono"
            >
              {node.props.price}
            </div>
            <div className="space-y-2 py-3 border-t border-slate-200/30 text-xs">
              {node.props.features.map((f: string, i: number) => (
                <div key={i} className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{f}</span>
                </div>
              ))}
            </div>
            <a
              href={waLink(`مرحبًا، أريد الاشتراك في: ${node.props.title || 'الباقة'}`) || '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.lg || '10px',
              }}
              className="block w-full py-2.5 text-white font-bold text-xs transition-all hover:opacity-90 active:scale-98 text-center"
            >
              {node.props.ctaText || 'اختيار الباقة'}
            </a>
          </div>
        )}

        {renderChildren()}
      </div>
    );
  }

  return (
    <div id={node.id} style={getComputedStyles()} className="transition-all">
      {renderChildren()}
    </div>
  );
}

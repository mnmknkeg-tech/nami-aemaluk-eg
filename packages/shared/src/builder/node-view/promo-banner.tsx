'use client';

// // ----------------------------------------------------------- promo-banner
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: promo-banner, promo_banner, announcement-bar, announcement_bar

import type { NodeViewScope } from './context';

export function renderPromoBanner(s: NodeViewScope) {
  const { node, theme, getComputedStyles } = s;

  return (
    <div
      id={node.id}
      style={{
        backgroundColor: node.props.bgColor || theme.colors.primary,
        color: node.props.textColor || '#ffffff',
        ...getComputedStyles(),
      }}
      className="w-full py-2.5 px-4 text-center text-xs sm:text-sm font-bold transition-all"
    >
      {node.props.emoji && <span className="mr-1.5">{node.props.emoji}</span>}
      {node.props.text || node.props.title || '🎉 عرض خاص! احجز الآن واحصل على خصم'}
      {node.props.link && (
        <a
          href={node.props.link}
          className="underline mr-2 hover:opacity-80 transition"
          target="_blank"
          rel="noopener noreferrer"
        >
          {node.props.linkText || 'تفاصيل'}
        </a>
      )}
    </div>
  );
}

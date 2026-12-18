'use client';

// default: {
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: default

import { withAlpha } from '../theme';
import { handlePublishedNodeInteraction as handleInteraction } from '../publishedInteractions';
import type { NodeViewScope } from './context';

export function renderUnknownNode(s: NodeViewScope) {
  const { ctx, node, theme, getComputedStyles, renderChildren } = s;

  return (
    <div id={node.id} style={getComputedStyles()} className="transition-all">
      {node.props.badge && node.props.title && (
        <div className="text-center mb-10 space-y-2 max-w-2xl mx-auto">
          <span
            className="text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider"
            style={{
              backgroundColor: withAlpha(theme.colors.primary, '12'),
              color: theme.colors.primary,
            }}
          >
            {node.props.badge}
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 leading-tight">
            {node.props.title}
          </h2>
          {node.props.subtitle && (
            <p className="text-sm text-slate-600 leading-relaxed">{node.props.subtitle}</p>
          )}
        </div>
      )}

      {node.props.value && node.props.label && (
        <div className="text-right">
          <div className="text-2xl font-black text-slate-900 font-mono">{node.props.value}</div>
          <div className="text-xs text-slate-500 font-medium">{node.props.label}</div>
        </div>
      )}

      {node.props.copyright && (
        <div className="w-full text-center text-xs text-slate-500">{node.props.copyright}</div>
      )}

      {node.props.heading && node.props.links && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            {node.props.heading}
          </h4>
          <div className="flex flex-col gap-1.5 text-xs text-slate-400">
            {node.props.links.map((link: unknown, i: number) => {
              const linkRecord =
                link && typeof link === 'object' ? (link as Record<string, any>) : undefined;
              const label =
                typeof link === 'string'
                  ? link
                  : String(linkRecord?.label || linkRecord?.title || '');
              return (
                <span
                  key={linkRecord?.id || `${label}-${i}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleInteraction(
                      e,
                      {
                        ...node,
                        destination: linkRecord?.destination,
                        props: {
                          ...node.props,
                          text: label,
                          url: linkRecord?.url,
                          href: linkRecord?.href,
                          pageId: linkRecord?.pageId,
                        },
                      },
                      ctx
                    );
                  }}
                  className="hover:text-white cursor-pointer transition-colors"
                >
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {node.props.heading && node.props.info && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            {node.props.heading}
          </h4>
          <div className="flex flex-col gap-1.5 text-xs text-slate-400">
            {node.props.info.map((inf: string, i: number) => (
              <span key={i}>{inf}</span>
            ))}
          </div>
        </div>
      )}

      {renderChildren()}
    </div>
  );
}

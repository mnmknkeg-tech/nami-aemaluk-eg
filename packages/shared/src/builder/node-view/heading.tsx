'use client';

// // ---------------------------------------------------------------- heading
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: heading

import { isBrandHeadingNode, resolveBrandLogoUrl } from '../publishedParity';
import { withAlpha } from '../theme';
import type { NodeViewScope } from './context';

export function renderHeading(s: NodeViewScope) {
  const { node, website, theme, shop, isNavNode, getComputedStyles, interactiveClick } = s;

  const tag = node.props.tag || 'h2';
  const headingClass = `transition-all ${isNavNode ? 'hover:opacity-80' : ''}`;
  const headingStyle = getComputedStyles();
  const text = node.props.text || 'عنوان المكون';
  const isStoreLogoNode = node.id === 'rest_logo' || node.id.startsWith('rest_logo__');
  // Editor parity: brand headings show the merchant logo, not plain text.
  const brandLogoUrl =
    !isStoreLogoNode && isBrandHeadingNode(node) ? resolveBrandLogoUrl(website, node) : null;

  const content = (
    <>
      {isStoreLogoNode && shop?.logoUrl ? (
        <img
          src={shop.logoUrl}
          alt={shop.name || 'شعار المتجر'}
          className="inline-block max-h-12 max-w-[200px] object-contain align-middle"
        />
      ) : brandLogoUrl ? (
        <img
          src={brandLogoUrl}
          alt={shop?.name || 'شعار المنشأة'}
          className="inline-block h-8 sm:h-9 w-auto max-w-[130px] object-contain rounded-lg align-middle"
        />
      ) : (
        text
      )}
      {node.props.badgeText && (
        <span
          style={{
            backgroundColor: withAlpha(theme.colors.primary, '20'),
            color: theme.colors.primary,
          }}
          className="mr-2 text-xs font-bold px-2 py-0.5 rounded-full inline-block align-middle"
        >
          {node.props.badgeText}
        </span>
      )}
    </>
  );

  if (tag === 'h1') {
    return (
      <h1 id={node.id} style={headingStyle} onClick={interactiveClick} className={headingClass}>
        {content}
      </h1>
    );
  }
  if (tag === 'h3') {
    return (
      <h3 id={node.id} style={headingStyle} onClick={interactiveClick} className={headingClass}>
        {content}
      </h3>
    );
  }
  if (tag === 'h4') {
    return (
      <h4 id={node.id} style={headingStyle} onClick={interactiveClick} className={headingClass}>
        {content}
      </h4>
    );
  }
  return (
    <h2 id={node.id} style={headingStyle} onClick={interactiveClick} className={headingClass}>
      {content}
    </h2>
  );
}

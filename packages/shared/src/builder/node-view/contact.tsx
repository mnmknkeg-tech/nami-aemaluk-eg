'use client';

// // --------------------------------------------------------- contact-section
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: contact, contact-section

import { ContactSectionView } from '../ContactSectionView';
import type { NodeViewScope } from './context';

export function renderContact(s: NodeViewScope) {
  const { node, theme, shop, waLink, getComputedStyles, renderChildren } = s;

  return (
    <ContactSectionView
      node={node}
      theme={theme}
      shop={shop}
      whatsappHref={waLink(`مرحبًا، أريد التواصل مع ${shop.name || 'المتجر'}`)}
      style={getComputedStyles()}
    >
      {renderChildren()}
    </ContactSectionView>
  );
}

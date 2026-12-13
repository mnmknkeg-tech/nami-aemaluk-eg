'use client';

// // ----------------------------------------------------- whatsapp-float button
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: whatsapp-float, whatsapp_button

import { MessageCircle } from 'lucide-react';
import type { NodeViewScope } from './context';

export function renderWhatsappFloat(s: NodeViewScope) {
  const { node, shop, waLink } = s;

  const waFloatHref = waLink(
    node.props.message || `مرحبًا، أريد التواصل مع ${shop.name || 'المتجر'}`
  );
  if (!waFloatHref) return null;
  return (
    <a
      id={node.id}
      href={waFloatHref}
      target="_blank"
      rel="noopener noreferrer"
      title="تواصل عبر واتساب"
      className="fixed bottom-5 left-5 z-50 w-14 h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full shadow-xl flex items-center justify-center transition-all active:scale-95 hover:scale-105"
      style={{ boxShadow: '0 4px 20px rgba(37, 211, 102, 0.4)' }}
    >
      <MessageCircle className="w-7 h-7" />
    </a>
  );
}

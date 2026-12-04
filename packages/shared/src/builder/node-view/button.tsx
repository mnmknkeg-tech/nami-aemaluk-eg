'use client';

// // ----------------------------------------------------------------- button
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: button

import React from 'react';
import { Mail, MapPin, MessageCircle, Phone, Sparkles, User } from 'lucide-react';
import { handlePublishedNodeInteraction as handleInteraction } from '../publishedInteractions';
import type { NodeViewScope } from './context';

export function renderButton(s: NodeViewScope) {
  const { ctx, node, website, onNavigatePage, getComputedStyles } = s;

  const btnText = node.props.text || 'زر الإجراء';
  const isHeaderCta =
    node.id === 'header_cta_btn' ||
    node.parentId === 'header_inner_container' ||
    node.id.includes('tmpl_cta_btn');

  return (
    <div className="inline-flex items-center gap-2">
      {/* Header Account / Login Button for Desktop */}
      {isHeaderCta &&
        website.settings?.auth?.enabled &&
        website.settings?.auth?.headerButton?.show !== false &&
        (() => {
          const btnStyle = website.settings?.auth?.headerButton?.style || 'icon_and_text';
          const btnLabel = website.settings?.auth?.headerButton?.text || 'تسجيل الدخول';
          const onAuthClick = (e: React.MouseEvent) => {
            e.stopPropagation();
            const targetPageId = website.settings?.auth?.headerButton?.targetPageId;
            const targetPage = targetPageId
              ? website.pages.find((p) => p.id === targetPageId)
              : website.pages.find(
                  (p) =>
                    p.slug === 'login' ||
                    p.id.includes('login') ||
                    p.name.includes('تسجيل الدخول') ||
                    p.slug === 'auth'
                );
            if (targetPage) {
              onNavigatePage(targetPage.id);
            } else {
              const authSec =
                document.querySelector('[data-type="auth"]') ||
                document.querySelector('#auth-section') ||
                document.querySelector('#comp_auth');
              if (authSec) {
                authSec.scrollIntoView({ behavior: 'smooth' });
              }
            }
          };

          if (btnStyle === 'icon') {
            return (
              <button
                type="button"
                onClick={onAuthClick}
                title="تسجيل الدخول / حسابي"
                className="p-2.5 rounded-xl border border-slate-200/80 bg-white/90 hover:bg-white text-slate-700 hover:text-blue-600 shadow-xs transition-all flex items-center justify-center cursor-pointer active:scale-95"
              >
                <User className="w-4 h-4" />
              </button>
            );
          }

          if (btnStyle === 'button') {
            return (
              <button
                type="button"
                onClick={onAuthClick}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <User className="w-3.5 h-3.5" />
                <span>{btnLabel}</span>
              </button>
            );
          }

          return (
            <button
              type="button"
              onClick={onAuthClick}
              className="px-3 py-2 rounded-xl border border-slate-200/80 bg-white/90 hover:bg-white text-slate-700 hover:text-blue-600 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>{btnLabel}</span>
            </button>
          );
        })()}
      <button
        id={node.id}
        style={getComputedStyles()}
        onClick={(e) => {
          e.stopPropagation();
          // If the button has no resolvable page target, fall back to WhatsApp.
          const hasTarget =
            node.destination ||
            node.props.url ||
            node.props.href ||
            node.props.link ||
            node.props.linkUrl ||
            node.props.targetUrl ||
            node.props.pageId ||
            node.props.targetPage ||
            node.props.targetPageId;
          if (hasTarget) {
            handleInteraction(e, node, ctx);
          }
        }}
        className="transition-all flex items-center justify-center gap-2 hover:opacity-90 active:scale-98 cursor-pointer"
      >
        {node.props.iconName === 'Sparkles' && <Sparkles className="w-4 h-4" />}
        {node.props.iconName === 'MessageCircle' && <MessageCircle className="w-4 h-4" />}
        {node.props.iconName === 'Phone' && <Phone className="w-4 h-4" />}
        {node.props.iconName === 'Mail' && <Mail className="w-4 h-4" />}
        {node.props.iconName === 'MapPin' && <MapPin className="w-4 h-4" />}
        <span>{btnText}</span>
      </button>
    </div>
  );
}

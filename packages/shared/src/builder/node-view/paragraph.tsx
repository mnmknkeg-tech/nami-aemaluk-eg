'use client';

// // -------------------------------------------------------------- paragraph
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: paragraph

import { ChevronDown } from 'lucide-react';
import { Fragment } from 'react';
import { handlePublishedNodeInteraction as handleInteraction } from '../publishedInteractions';
import type { NodeViewScope } from './context';

export function renderParagraph(s: NodeViewScope) {
  const {
    ctx,
    node,
    activePage,
    theme,
    isNavNode,
    isActiveLink,
    getComputedStyles,
    interactiveClick,
    openDropdown,
    setOpenDropdown,
    filterCategory,
    setFilterCategory,
  } = s;

  const text = node.props.text || 'نص توضيحي افتراضي للمكون.';
  const computed = getComputedStyles();

  if (isActiveLink) {
    computed.color = theme.colors.primary;
    computed.fontWeight = '700';
  }

  const hasDropdown = node.props.hasDropdown || !!node.props.dropdownItems;
  const dropdownItems = node.props.dropdownItems || [];

  if (hasDropdown && dropdownItems.length > 0) {
    return (
      <div
        id={node.id}
        onMouseEnter={() => setOpenDropdown(true)}
        onMouseLeave={() => setOpenDropdown(false)}
        className="relative inline-block"
      >
        <div
          style={computed}
          onClick={() => setOpenDropdown(!openDropdown)}
          className={`transition-all flex items-center gap-1.5 cursor-pointer ${isNavNode ? 'hover:opacity-80' : ''}`}
        >
          <span>{text}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${openDropdown ? 'rotate-180' : 'opacity-70'}`}
          />
        </div>

        {openDropdown && (
          <div
            style={{ direction: 'rtl' }}
            className="absolute top-full right-0 mt-2 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200 divide-y divide-slate-100"
          >
            <div className="px-3 py-2">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider block">
                تصفح الأقسام
              </span>
            </div>
            <div className="py-1 space-y-1">
              {dropdownItems.map((item: any) => (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenDropdown(false);
                    handleInteraction(
                      e,
                      {
                        ...node,
                        destination: item.destination,
                        props: {
                          ...node.props,
                          url: item.url,
                          pageId: item.pageId,
                          href: item.href,
                          linkUrl: item.linkUrl,
                        },
                      },
                      ctx
                    );
                  }}
                  className="p-2.5 rounded-xl hover:bg-blue-50 transition-colors cursor-pointer group flex items-start justify-between gap-2"
                >
                  <div>
                    <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                      {item.title}
                    </span>
                    {item.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-bold bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-600 px-2 py-0.5 rounded-full shrink-0 transition-colors">
                      {item.badge}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (node.id === 'fleet_filter_tabs' || node.props.isFilterTabs) {
    const filterPills = node.props.filterPills || [{ id: 'all', label: 'الكل' }];
    return (
      <div
        id={node.id}
        style={computed}
        className="transition-all flex flex-wrap items-center justify-center gap-2"
      >
        {filterPills.map((pill: any) => {
          const isPillActive = filterCategory === pill.id;
          return (
            <button
              key={pill.id}
              onClick={(e) => {
                e.stopPropagation();
                setFilterCategory(pill.id);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isPillActive
                  ? 'text-white shadow-md scale-105'
                  : 'bg-white/80 hover:bg-white text-slate-700 border border-slate-200/80 shadow-xs'
              }`}
              style={isPillActive ? { backgroundColor: theme.colors.primary } : undefined}
            >
              {pill.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (typeof text === 'string' && (text.includes(' • ') || text.includes(' | '))) {
    const delimiter = text.includes(' • ') ? ' �� ' : ' | ';
    const items: string[] = text.split(delimiter);
    return (
      <p id={node.id} style={computed} className="transition-all flex flex-wrap items-center gap-2">
        {items.map((item: string, index: number) => {
          const trimmed = item.trim();
          const navigationItem = node.props.navigationItems?.find(
            (candidate: { label?: string }) => candidate.label?.trim() === trimmed
          );
          const isItemActive =
            activePage.name.trim() === trimmed ||
            (trimmed === 'الرئيسية' && activePage.slug === 'home');
          return (
            <Fragment key={index}>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  handleInteraction(e, { ...node, destination: navigationItem?.destination }, ctx);
                }}
                className={`transition-colors hover:opacity-80 cursor-pointer ${isItemActive ? 'font-bold' : ''}`}
                style={isItemActive ? { color: theme.colors.primary } : undefined}
              >
                {trimmed}
              </span>
              {index < items.length - 1 && <span className="opacity-40 select-none">•</span>}
            </Fragment>
          );
        })}
      </p>
    );
  }

  return (
    <p
      id={node.id}
      style={computed}
      onClick={interactiveClick}
      className={`transition-all ${isNavNode ? 'hover:opacity-80' : ''}`}
    >
      {text}
    </p>
  );
}

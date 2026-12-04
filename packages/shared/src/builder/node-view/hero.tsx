'use client';

// // ------------------------------------------------------------------- hero
// مستخرج حرفيًا من NodeView.tsx (المرحلة 3) — بلا أي تغيير في المنطق.
// الحالات: hero

import { ArrowRight, Sparkles } from 'lucide-react';
import { isCompleteChildBasedHero, resolveHeroContent } from '../heroCompatibility';
import { withAlpha } from '../theme';
import { handlePublishedNodeInteraction as handleInteraction } from '../publishedInteractions';
import type { NodeViewScope } from './context';

export function renderHero(s: NodeViewScope) {
  const { ctx, node, website, viewport, theme, getComputedStyles, renderChildren } = s;

  const heroContent = resolveHeroContent(node, website.components);
  const heroStats = heroContent.stats;
  const primaryColor = theme.colors.primary;
  const mediaType = node.props?.mediaType === 'video' ? 'video' : 'image';
  const imageUrl = node.props?.imageUrl || heroContent.imageUrl;
  const videoUrl = node.props?.videoUrl;
  const mediaUrl = mediaType === 'video' ? videoUrl : imageUrl;
  const hasTextContent = Boolean(
    heroContent.badge ||
    heroContent.title ||
    heroContent.description ||
    heroContent.primaryCtaText ||
    heroContent.secondaryCtaText ||
    heroStats.length
  );
  const bannerHeight = {
    small: { desktop: 220, mobile: 180 },
    medium: { desktop: 340, mobile: 260 },
    large: { desktop: 520, mobile: 360 },
  }[node.props?.bannerHeight as 'small' | 'medium' | 'large'] || { desktop: 340, mobile: 260 };
  const showMediaOnly = Boolean(mediaUrl && (node.props?.bannerMediaOnly || !hasTextContent));

  if (showMediaOnly) {
    const mediaHeight = viewport === 'mobile' ? bannerHeight.mobile : bannerHeight.desktop;
    return (
      <section
        id={node.id}
        style={{
          ...getComputedStyles(),
          position: 'relative',
          width: '100%',
          height: `${mediaHeight}px`,
          minHeight: `${mediaHeight}px`,
          maxHeight: 'none',
          padding: 0,
          overflow: 'hidden',
        }}
        className="relative transition-all"
      >
        {mediaType === 'video' ? (
          <video
            src={videoUrl}
            poster={imageUrl || undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={heroContent.title || 'فيديو البنر'}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <img
            src={imageUrl}
            alt={heroContent.title || 'صورة البنر'}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        )}
      </section>
    );
  }

  if (isCompleteChildBasedHero(heroContent)) {
    return (
      <section
        id={node.id}
        style={{
          ...getComputedStyles(),
          ...(node.props?.bannerHeight
            ? {
                minHeight: `${viewport === 'mobile' ? bannerHeight.mobile : bannerHeight.desktop}px`,
              }
            : {}),
        }}
        className="transition-all"
      >
        {renderChildren()}
      </section>
    );
  }

  return (
    <section
      id={node.id}
      style={{
        ...getComputedStyles(),
        ...(node.props?.bannerHeight
          ? {
              minHeight: `${viewport === 'mobile' ? bannerHeight.mobile : bannerHeight.desktop}px`,
            }
          : {}),
      }}
      className="transition-all"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-4 sm:space-y-6 text-right">
            {heroContent.badge && !heroContent.childContent.badge && (
              <span
                style={{ backgroundColor: withAlpha(primaryColor, '15'), color: primaryColor }}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{heroContent.badge}</span>
              </span>
            )}

            {!heroContent.childContent.title && (
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight break-words">
                {heroContent.title}
                {heroContent.highlightTitle && (
                  <span style={{ color: primaryColor }} className="block sm:inline sm:mr-2">
                    {heroContent.highlightTitle}
                  </span>
                )}
              </h1>
            )}

            {heroContent.description && !heroContent.childContent.description && (
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed max-w-2xl break-words">
                {heroContent.description}
              </p>
            )}

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-4 pt-2">
              {heroContent.primaryCtaText && !heroContent.childContent.primaryCta && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleInteraction(
                      e,
                      {
                        ...node,
                        props: { ...node.props, url: heroContent.primaryCtaLink || '#items' },
                      },
                      ctx
                    );
                  }}
                  style={{
                    backgroundColor: primaryColor,
                    borderRadius: theme.radius.lg || '12px',
                  }}
                  className="w-full sm:w-auto px-5 sm:px-7 py-3 text-white font-bold text-xs sm:text-sm shadow-md hover:opacity-95 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 text-center"
                >
                  <span>{heroContent.primaryCtaText}</span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              )}

              {heroContent.secondaryCtaText && !heroContent.childContent.secondaryCta && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleInteraction(
                      e,
                      {
                        ...node,
                        props: {
                          ...node.props,
                          url: heroContent.secondaryCtaLink || '#contact',
                          pageId: 'page_contact',
                        },
                      },
                      ctx
                    );
                  }}
                  className="w-full sm:w-auto px-4 sm:px-6 py-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all cursor-pointer shrink-0 text-center justify-center flex items-center"
                >
                  <span>{heroContent.secondaryCtaText}</span>
                </button>
              )}
            </div>

            {heroStats.length > 0 && !heroContent.childContent.stats && (
              <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-6 border-t border-slate-200/80 text-center sm:text-right">
                {heroStats.map((stat: any, sIdx: number) => (
                  <div key={sIdx} className="space-y-0.5 min-w-0">
                    <div
                      style={{ color: primaryColor }}
                      className="text-base sm:text-2xl font-black font-mono truncate"
                    >
                      {stat.value}
                    </div>
                    <div className="text-[10px] sm:text-xs text-slate-500 font-medium truncate">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {mediaUrl && (mediaType === 'video' || !heroContent.childContent.image) && (
            <div className="lg:col-span-5 w-full">
              <div className="relative rounded-2xl overflow-hidden shadow-xl border border-slate-100 bg-slate-100 aspect-16/10 sm:aspect-square max-h-[340px] sm:max-h-none">
                {mediaType === 'video' ? (
                  <video
                    src={videoUrl}
                    poster={imageUrl || undefined}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    aria-label={heroContent.title || 'فيديو البنر'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={imageUrl}
                    alt={heroContent.title || 'صورة الواجهة'}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />
              </div>
            </div>
          )}
        </div>

        {renderChildren()}
      </div>
    </section>
  );
}

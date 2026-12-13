/**
 * Canonical URL and route contract shared by Dashboard, Marketplace and the
 * independent Merchant Storefront app.
 *
 * The single source of truth for published merchant sites is the Merchant
 * Storefront Cloudflare Worker:
 * https://merchant-storefront.mnmknk-eg.workers.dev/{slug}
 * (each builder page additionally at /{slug}/{pageSlug}). The legacy
 * /site/{slug} template is deprecated — the storefront middleware
 * 308-redirects any old link, and the marketplace-mode branch below exists
 * only for local marketplace development until its /site/* routes are
 * removed (Phase 1 of the builder simplification plan).
 */
const DEFAULT_STOREFRONT_ORIGIN = 'https://merchant-storefront.mnmknk-eg.workers.dev';
const DEFAULT_LOCAL_STOREFRONT_ORIGIN = 'http://localhost:5180';
const DEFAULT_LOCAL_MARKETPLACE_ORIGIN = 'http://localhost:5174';

/**
 * Marketplace /site/* routes are an explicit opt-in (set
 * NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE=marketplace on the Marketplace app).
 * The production default is the independent storefront, which serves every
 * merchant at /{slug} — this matches the real merchant-facing URL.
 */
function isMarketplaceMode(): boolean {
  return process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'marketplace';
}

function defaultStorefrontOrigin(): string {
  if (process.env.NODE_ENV === 'development') {
    return isMarketplaceMode() ? DEFAULT_LOCAL_MARKETPLACE_ORIGIN : DEFAULT_LOCAL_STOREFRONT_ORIGIN;
  }
  return DEFAULT_STOREFRONT_ORIGIN;
}

export function getMerchantStorefrontUrl(slug: string): string {
  const safeSlug = encodeURIComponent(slug);
  const configuredTemplate = process.env.NEXT_PUBLIC_MERCHANT_SITE_URL_TEMPLATE?.trim();
  if (configuredTemplate?.includes('{slug}')) {
    const isLegacySiteTemplate = configuredTemplate.includes('/site/{slug}');
    const allowLegacy = process.env.NEXT_PUBLIC_MERCHANT_ALLOW_LEGACY_SITE_URL === 'true';
    if (allowLegacy || !isLegacySiteTemplate) {
      return configuredTemplate.replace(/\{slug\}/g, safeSlug).replace(/\/$/, '');
    }
    // Stale legacy /site template — ignored unless rollback is explicitly enabled;
    // fall through to the default independent storefront below.
  }

  const configuredOrigin = process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_URL?.trim();
  const origin = (configuredOrigin || defaultStorefrontOrigin()).replace(/\/+$/, '');
  return `${origin}/${safeSlug}`;
}

export function getPublishedSitePath(slug: string, suffix = ''): string {
  const safeSlug = encodeURIComponent(slug);
  const prefix = isMarketplaceMode() ? `/site/${safeSlug}` : `/${safeSlug}`;
  const normalizedSuffix = suffix ? (suffix.startsWith('/') ? suffix : `/${suffix}`) : '';
  return `${prefix}${normalizedSuffix}`;
}

export function getBookingTrackPath(slug: string): string {
  return isMarketplaceMode() ? '/bookings/track' : `/${encodeURIComponent(slug)}/bookings/track`;
}

export function getMerchantOrderTrackPath(
  slug: string,
  orderId: string | number,
  fromPath: string
): string {
  const safeOrderId = encodeURIComponent(String(orderId));
  const path = isMarketplaceMode()
    ? `/track/${safeOrderId}`
    : `/${encodeURIComponent(slug)}/track/${safeOrderId}`;
  return `${path}?from=${encodeURIComponent(fromPath)}`;
}

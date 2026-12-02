/**
 * Canonical URL and route contract shared by Dashboard, Marketplace and the
 * independent Merchant Storefront app.
 *
 * Deployment split (temporary until the VPS migration):
 * - Merchant Storefront runs on Cloudflare Workers at
 *   https://merchant-storefront.mnmknk-eg.workers.dev/{slug}
 * - Dashboard, Marketplace and Business (landing) run on Vercel.
 */
const DEFAULT_STOREFRONT_ORIGIN = 'https://merchant-storefront.mnmknk-eg.workers.dev';
const DEFAULT_LOCAL_STOREFRONT_ORIGIN = 'http://localhost:5180';
const DEFAULT_LOCAL_MARKETPLACE_ORIGIN = 'http://localhost:5174';

function legacyUrlAllowed(): boolean {
  return process.env.NEXT_PUBLIC_MERCHANT_ALLOW_LEGACY_SITE_URL === 'true';
}

function isLegacySiteTemplate(template: string): boolean {
  return /\/site\/\{slug\}(?:\/|$)/i.test(template);
}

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

  if (
    configuredTemplate &&
    configuredTemplate.includes('{slug}') &&
    (legacyUrlAllowed() || !isLegacySiteTemplate(configuredTemplate))
  ) {
    return configuredTemplate.replace(/\{slug\}/g, safeSlug).replace(/\/$/, '');
  }

  const legacyTemplate = process.env.NEXT_PUBLIC_MERCHANT_BASE_URL?.trim();
  if (legacyUrlAllowed() && legacyTemplate?.includes('{slug}')) {
    return legacyTemplate.replace(/\{slug\}/g, safeSlug).replace(/\/$/, '');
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

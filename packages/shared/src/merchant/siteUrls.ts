/**
 * Canonical URL and route contract shared by Dashboard, Marketplace and the
 * independent Merchant Storefront app.
 *
 * The Merchant Storefront Cloudflare Worker is the ONLY publishing surface:
 * every merchant lives at https://merchant-storefront.mnmknk-eg.workers.dev/{slug}
 * and each builder page at /{slug}/{pageSlug}. The legacy /site/{slug} paths
 * were removed from the Marketplace app — the storefront middleware
 * 308-redirects any old link, so no code may ever emit them again.
 */
const DEFAULT_STOREFRONT_ORIGIN = 'https://merchant-storefront.mnmknk-eg.workers.dev';
const DEFAULT_LOCAL_STOREFRONT_ORIGIN = 'http://localhost:5180';

function defaultStorefrontOrigin(): string {
  if (process.env.NODE_ENV === 'development') {
    return DEFAULT_LOCAL_STOREFRONT_ORIGIN;
  }
  return DEFAULT_STOREFRONT_ORIGIN;
}

export function getMerchantStorefrontUrl(slug: string): string {
  const safeSlug = encodeURIComponent(slug);
  const configuredTemplate = process.env.NEXT_PUBLIC_MERCHANT_SITE_URL_TEMPLATE?.trim();
  if (configuredTemplate?.includes('{slug}')) {
    return configuredTemplate.replace(/\{slug\}/g, safeSlug).replace(/\/$/, '');
  }

  const configuredOrigin = process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_URL?.trim();
  const origin = (configuredOrigin || defaultStorefrontOrigin()).replace(/\/+$/, '');
  return `${origin}/${safeSlug}`;
}

export function getPublishedSitePath(slug: string, suffix = ''): string {
  const safeSlug = encodeURIComponent(slug);
  const normalizedSuffix = suffix ? (suffix.startsWith('/') ? suffix : `/${suffix}`) : '';
  return `/${safeSlug}${normalizedSuffix}`;
}

export function getBookingTrackPath(slug: string): string {
  return `/${encodeURIComponent(slug)}/bookings/track`;
}

export function getMerchantOrderTrackPath(
  slug: string,
  orderId: string | number,
  fromPath: string
): string {
  const safeOrderId = encodeURIComponent(String(orderId));
  const path = `/${encodeURIComponent(slug)}/track/${safeOrderId}`;
  return `${path}?from=${encodeURIComponent(fromPath)}`;
}

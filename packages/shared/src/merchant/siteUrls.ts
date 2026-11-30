/**
 * Canonical URL and route contract shared by Dashboard, Marketplace and the
 * independent Merchant Storefront app.
 *
 * The LIVE merchant storefront is the `/site/{slug}` route of the Marketplace
 * app — e.g. https://nami-aemaluk-marketplace-eg.vercel.app/site/al-islam.
 * The standalone storefront deployment (apps/merchant-storefront) is only
 * used when NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'standalone'.
 */
const DEFAULT_MARKETPLACE_STOREFRONT_ORIGIN =
  'https://nami-aemaluk-marketplace-eg.vercel.app';
const DEFAULT_STANDALONE_STOREFRONT_ORIGIN = 'https://nami-aemaluk-eg-fib3.vercel.app';
const DEFAULT_LOCAL_MARKETPLACE_ORIGIN = 'http://localhost:5174';
const DEFAULT_LOCAL_STANDALONE_ORIGIN = 'http://localhost:5180';

function isStandaloneMode(): boolean {
  return process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'standalone';
}

function defaultStorefrontOrigin(): string {
  if (process.env.NODE_ENV === 'development') {
    return isStandaloneMode()
      ? DEFAULT_LOCAL_STANDALONE_ORIGIN
      : DEFAULT_LOCAL_MARKETPLACE_ORIGIN;
  }
  return isStandaloneMode()
    ? DEFAULT_STANDALONE_STOREFRONT_ORIGIN
    : DEFAULT_MARKETPLACE_STOREFRONT_ORIGIN;
}

export function getMerchantStorefrontUrl(slug: string): string {
  const safeSlug = encodeURIComponent(slug);

  // An explicit URL template always wins — including the live Marketplace
  // `/site/{slug}` template (previously mis-labelled as "legacy").
  const configuredTemplate =
    process.env.NEXT_PUBLIC_MERCHANT_SITE_URL_TEMPLATE?.trim() ||
    process.env.NEXT_PUBLIC_MERCHANT_BASE_URL?.trim();
  if (configuredTemplate && configuredTemplate.includes('{slug}')) {
    return configuredTemplate.replace(/\{slug\}/g, safeSlug).replace(/\/+$/, '');
  }

  const origin = (
    process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_URL?.trim() || defaultStorefrontOrigin()
  ).replace(/\/+$/, '');
  return isStandaloneMode() ? `${origin}/${safeSlug}` : `${origin}/site/${safeSlug}`;
}

export function getPublishedSitePath(slug: string, suffix = ''): string {
  const safeSlug = encodeURIComponent(slug);
  const prefix =
    process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'standalone'
      ? `/${safeSlug}`
      : `/site/${safeSlug}`;
  const normalizedSuffix = suffix
    ? suffix.startsWith('/')
      ? suffix
      : `/${suffix}`
    : '';
  return `${prefix}${normalizedSuffix}`;
}

export function getBookingTrackPath(slug: string): string {
  return process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'standalone'
    ? `/${encodeURIComponent(slug)}/bookings/track`
    : '/bookings/track';
}

export function getMerchantOrderTrackPath(
  slug: string,
  orderId: string | number,
  fromPath: string
): string {
  const safeOrderId = encodeURIComponent(String(orderId));
  const path =
    process.env.NEXT_PUBLIC_MERCHANT_STOREFRONT_MODE === 'standalone'
      ? `/${encodeURIComponent(slug)}/track/${safeOrderId}`
      : `/track/${safeOrderId}`;
  return `${path}?from=${encodeURIComponent(fromPath)}`;
}

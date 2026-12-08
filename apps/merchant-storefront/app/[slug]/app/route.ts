import { api } from '@/lib/api';
import {
  buildFullSiteDocument,
  isFullSiteCode,
  normalizeWebsiteTree,
  readPageInjectionCode,
  resolveHomePage,
  type Website,
} from '@ray-eg/shared/builder';
import { getMerchantStorefrontUrl } from '@ray-eg/shared/merchant/siteUrls';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Standalone serving of a merchant's FULL-SITE code — a complete website the
 * merchant authored in the builder's code environment (pages/<slug>/body.html).
 *
 * The published page redirects here when the home page's body code is a
 * complete site (see isFullSiteCode): injecting that code via innerHTML keeps
 * <style> alive but never executes <script>, so interactive full-code sites
 * must be served as a real document. This route returns the merchant code as
 * the entire page — no platform chrome, scripts run natively.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let shopName = '';
  let website: Website | undefined;
  try {
    const data = await api.get<any>(`/shops/${slug}/website`, {
      revalidate: 0,
      tags: [`site:${slug}`],
    });
    shopName = String(data?.data?.shop?.name || '');
    website = data?.data?.config?.website
      ? normalizeWebsiteTree(data.data.config.website)
      : undefined;
  } catch {
    // API offline or unknown slug — an honest 404, never a fake page.
    return new Response('Not Found', { status: 404 });
  }

  const homePage = resolveHomePage(website || ({} as Website));
  if (!homePage) return new Response('Not Found', { status: 404 });

  const code = readPageInjectionCode(website!, homePage.id, 'body');
  if (!isFullSiteCode(code)) return new Response('Not Found', { status: 404 });

  const html = buildFullSiteDocument(code, shopName, getMerchantStorefrontUrl(slug));
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

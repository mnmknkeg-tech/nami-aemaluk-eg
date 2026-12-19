import { api } from '@/lib/api';
import {
  buildFullSiteDocument,
  buildFullSiteStylesheet,
  normalizeWebsiteTree,
  resolveHomePage,
  resolvePageFullSiteCode,
  type FullSiteData,
  type FullSitePageRef,
  type FullSiteProductData,
  type Website,
} from '@ray-eg/shared/builder';
import { getMerchantStorefrontUrl } from '@ray-eg/shared/merchant/siteUrls';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Fetch the shop profile + the products the merchant published to their
 * website surface (public endpoints, no auth). Any failure degrades to a
 * smaller siteData — the runtime falls back to a client-side fetch via the
 * /api/v1 proxy, and the document always gets served.
 */
async function loadSiteData(slug: string, website: Website | undefined): Promise<FullSiteData> {
  const fallback: FullSiteData = {
    shop: { slug, name: '', id: website?.tenantId || undefined },
    products: [],
  };
  try {
    const shopEnv = await api.get<any>(`/shops/${slug}`, { revalidate: 0, tags: [`site:${slug}`] });
    const shop = shopEnv?.data || {};
    const shopId = String(shop.id || website?.tenantId || '');
    let products: FullSiteProductData[] = [];
    if (shopId) {
      try {
        const productsEnv = await api.get<any>(
          `/products?shopId=${encodeURIComponent(shopId)}&surface=site&limit=100`,
          { revalidate: 0, tags: [`site:${slug}`] }
        );
        const list = Array.isArray(productsEnv?.data) ? productsEnv.data : [];
        products = list
          .filter((p: any) => p && p.id && p.name != null)
          .map((p: any) => ({
            id: String(p.id),
            name: String(p.name),
            price: Number(p.price) || 0,
            category: p.category != null ? String(p.category) : undefined,
            description: p.description != null ? String(p.description) : undefined,
            imageUrl: p.imageUrl != null ? String(p.imageUrl) : undefined,
            isActive: p.isActive !== false,
            stock: p.stock != null ? Number(p.stock) : null,
            trackStock: Boolean(p.trackStock),
          }));
      } catch {
        // Products offline — menu stays merchant-authored, checkout still works.
      }
    }
    return {
      shop: {
        id: shopId || undefined,
        slug,
        name: String(shop.name || ''),
        phone: shop.phone != null ? String(shop.phone) : undefined,
        logoUrl: shop.logoUrl != null ? String(shop.logoUrl) : undefined,
        category: shop.category != null ? String(shop.category) : undefined,
      },
      products,
    };
  } catch {
    return fallback;
  }
}

/**
 * Standalone serving of a merchant's FULL-SITE code — a complete website the
 * merchant authored in the builder's code environment (pages/<slug>/body.html).
 *
 * The published page redirects here when the home page's body code is a
 * complete site (see isFullSiteCode): injecting that code via innerHTML keeps
 * <style> alive but never executes <script>, so interactive full-code sites
 * must be served as a real document. This route returns the merchant code as
 * the entire page — no platform chrome, scripts run natively — plus the
 * dashboard's shop/products data and the runtime that connects the merchant's
 * menu and checkout to the dashboard (products + real guest orders).
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // A full-site code page may live on ANY builder page (not only home) —
  // the storefront redirect passes it here as ?p={pageSlug}.
  const requestedPageSlug = new URL(request.url).searchParams.get('p');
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
  const targetPage = requestedPageSlug
    ? (website?.pages || []).find((p) => (p.slug || p.id) === requestedPageSlug) || homePage
    : homePage;

  // The page's full-site code, wherever it lives: page-level body copy
  // (legacy) or the auto-unified full-site node (empty customBodyCode).
  // Reading only the body copy 404'd every unified site.
  const code = resolvePageFullSiteCode(website!, targetPage);
  if (!code.trim()) return new Response('Not Found', { status: 404 });

  const siteData = await loadSiteData(slug, website);
  if (!siteData.shop?.name) siteData.shop = { ...(siteData.shop || {}), name: shopName };

  // Builder pages ride as window.__RAY_PAGES__ (merchant code can link them);
  // the site-wide stylesheet rides as ray-site-css — full-site code stores its
  // styles in settings.branding.customCss, not inside the code, so without it
  // the published document renders raw.
  const pages: FullSitePageRef[] = (website?.pages || []).map((p) => ({
    name: p.name || p.slug || p.id,
    slug: p.slug || p.id,
    url: p.metadata?.isHomePage ? '/' : `/${p.slug || p.id}`,
    isHome: Boolean(p.metadata?.isHomePage),
  }));
  const html = buildFullSiteDocument(code, shopName, getMerchantStorefrontUrl(slug), siteData, {
    siteCss: buildFullSiteStylesheet(website!),
    pages,
  });
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

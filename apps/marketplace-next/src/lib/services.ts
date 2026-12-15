import { api } from './api';
import { normalizeImageUrl } from '@ray-eg/shared/utils/image-url';

export interface Shop {
  id: string;
  slug: string;
  name: string;
  bio?: string;
  logo?: string;
  logoUrl?: string;
  banner?: string;
  /** بنر الموقع كما يرجع من الخلفية (banner_url) — مصدر الغلاف في الماركت. */
  bannerUrl?: string;
  governorate?: string;
  city?: string;
  district?: string;
  /** إحداثيات المتجر — للترتيب حسب الأقرب والخريطة */
  latitude?: number;
  longitude?: number;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  activity?: string;
  category?: string;
  rating?: number;
  reviewCount?: number;
  followerCount?: number;
  isVerified?: boolean;
  isApproved?: boolean;
  isOpen?: boolean;
  socialLinks?: Record<string, string>;
  coverImage?: string;
  productCount?: number;
  pageDesign?: Record<string, any>;
  builderConfig?: Record<string, any>;
  /** هل التاجر لديه موقع منشور؟ يُستخدم فقط لإظهار رابط «الموقع الرسمي»
   *  في صفحة المتجر الموحدة؛ لا يغيّر تنقل Marketplace أو الثيم المعروض. */
  websitePublished?: boolean;
  /** إعدادات المتجر — منها layoutConfig.commerce اللي بتحدد طريقة البيع (سعر/سلة/حجز) */
  layoutConfig?: Record<string, any>;
  addons?: any[];
  isActive?: boolean;
}

export interface ShopAppBranding {
  /** لوجو الموقع (نفس الملف المستخدم في الموقع المنشور). */
  siteLogo: string;
  /** بنر/غلاف الموقع. */
  siteBanner: string;
  /** لوجو مرفوع خصيصًا للتطبيق من «إعدادات التطبيق». */
  appLogo: string;
  /** بنر مرفوع خصيصًا للتطبيق من «إعدادات التطبيق». */
  appBanner: string;
  /** «تفعيل لوجو الموقع» — مفعّل افتراضيًا حتى لا يرفع التاجر نفس الصورة مرتين. */
  useSiteLogo: boolean;
  /** «تفعيل بنر الموقع» — مفعّل افتراضيًا. */
  useSiteBanner: boolean;
  /** اللوجو الفعلي المعروض في التطبيق بعد تطبيق التفعيلات والبدائل. */
  logo: string;
  /** الغلاف الفعلي المعروض في التطبيق بعد تطبيق التفعيلات والبدائل. */
  banner: string;
  /** وصف قصير خاص بالتطبيق — المستهلك بيعرض shop.bio لو فاضي. */
  appBio: string;
}

/**
 * هوية المتجر كما تظهر في تطبيق الماركت (الكروت، البحث، صفحة المتجر الموحدة).
 *
 * الافتراضي: نفس لوجو/بنر الموقع — فالتاجر ما بيحتاجش يرفع الصور مرتين.
 * من «إعدادات التطبيق» في اللوحة يقدر يعطّل «تفعيل لوجو/بنر الموقع» ويرفع
 * صور مختلفة للتطبيق، وأي بديل ناقص بيرجع لصور الموقع بدل الأيقونة العامة.
 */
export function getShopAppBranding(shop: Shop): ShopAppBranding {
  const layout =
    shop.layoutConfig && typeof shop.layoutConfig === 'object' ? shop.layoutConfig : {};
  const app = layout.app && typeof layout.app === 'object' ? layout.app : {};
  const siteLogo = shop.logo || shop.logoUrl || '';
  const siteBanner = shop.coverImage || shop.banner || shop.bannerUrl || '';
  const appLogo = typeof app.logoUrl === 'string' ? app.logoUrl.trim() : '';
  const appBanner = typeof app.bannerUrl === 'string' ? app.bannerUrl.trim() : '';
  const useSiteLogo = app.useSiteLogo !== false;
  const useSiteBanner = app.useSiteBanner !== false;
  return {
    siteLogo,
    siteBanner,
    appLogo,
    appBanner,
    useSiteLogo,
    useSiteBanner,
    logo: (useSiteLogo ? siteLogo : '') || appLogo || siteLogo || '',
    banner: (useSiteBanner ? siteBanner : '') || appBanner || siteBanner || '',
    appBio: typeof app.appBio === 'string' ? app.appBio.trim() : '',
  };
}

export interface PublishedWebsite {
  published: boolean;
  publishedAt?: string;
  shop: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string;
    phone?: string;
    address?: string;
  };
  config: Record<string, any>;
}

/** Never promote a draft into public renderer input, even if supplied by mistake. */
export function getPublicBuilderConfig(
  website: PublishedWebsite | null | undefined
): Record<string, any> | undefined {
  if (!website?.published || !website.config || typeof website.config !== 'object') {
    return undefined;
  }
  return website.config;
}

/** خيار فرعي لإضافة المنتج (حجم كوب، مستوى شطة...). */
export interface ProductAddonVariant {
  id?: string;
  label: string;
  price: number;
}

/** إضافة على الطلب كما ترسلها الخلفية. */
export interface ProductAddon {
  id?: string;
  name: string;
  price?: number;
  imageUrl?: string;
  variants?: ProductAddonVariant[];
}

/**
 * بيانات إضافية يضيفها التاجر للمنتج (SEO، سعرات، منتج رقمي، حجز...).
 * الفهرس المفتوح يسمح بأي حقول مستقبلية من اللوحة بلا casts.
 */
export interface ProductExtraData {
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  calories?: string | number;
  preparationTime?: string | number;
  prepTime?: string | number;
  weight?: string | number;
  brand?: string;
  instructions?: string;
  digital?: { instructions?: string; fileType?: string } & Record<string, unknown>;
  digitalProduct?: unknown;
  booking?: { duration?: string; capacity?: number } & Record<string, unknown>;
  bookingDetails?: unknown;
  [key: string]: unknown;
}

export interface Product {
  id: string;
  shopId: string;
  shopName?: string;
  shopSlug?: string;
  name: string;
  description?: string;
  price?: number;
  oldPrice?: number;
  currency?: string;
  images?: string[];
  imageUrl?: string;
  category?: string;
  isAvailable?: boolean;
  /** تتبع المخزون — منتجات التجزئة true، أصناف المنيو/الخدمات false */
  trackStock?: boolean;
  /** المتبقي في المخزون — موجود فقط للأصناف التي تتبع المخزون */
  stock?: number;
  rating?: number;
  reviewCount?: number;
  tags?: string[];
  /** Optional override for the card link (e.g. shop-level offers). */
  href?: string;
  /** ظهور الصنف في تطبيق الماركت — مستقل عن ظهوره على موقع المتجر. */
  appActive?: boolean;
  /** إضافات الطلب القادمة من الخلفية. */
  addons?: ProductAddon[];
  /** خيارات الأحجام/الأنواع الخام القادمة من الخلفية. */
  menuVariants?: unknown[];
  /** أحجام المنتج كما ترسلها اللوحة (كائنات بسعر أو نصوص بسيطة). */
  sizes?: Array<string | { id?: string; label?: string; name?: string; price?: number }>;
  /** خيارات الباقات (6/12 قطعة...) كما ترسلها اللوحة. */
  packOptions?: Array<Record<string, unknown>>;
  /** ألوان المنتج كما ترسلها اللوحة. */
  colors?: Array<string | { name?: string; label?: string; value?: string; hex?: string }>;
  /** وحدة البيع — 'digital' أو 'booking' والباقي تجزئة عادية. */
  unit?: string;
  /** اسم العلامة التجارية إن وُجد. */
  brand?: string;
  /** بيانات يضيفها التاجر (سعرات، منتج رقمي...). */
  extraData?: ProductExtraData;
}

function normalizeProduct(raw: any, index = 0): Product {
  const product = raw || {};
  const images = Array.isArray(product.images)
    ? product.images
        .map((item: any) =>
          typeof item === 'string'
            ? item
            : item?.url || item?.src || item?.imageUrl || item?.image_url || ''
        )
        .map((image: unknown) => normalizeImageUrl(image))
        .filter(Boolean)
    : [];
  const imageUrl =
    normalizeImageUrl(
      product.imageUrl ||
        product.image_url ||
        product.image ||
        product.thumbnailUrl ||
        product.thumbnail ||
        images[0] ||
        ''
    ) ||
    images[0] ||
    '';
  const category =
    typeof product.category === 'object'
      ? product.category?.name || product.category?.title || product.category?.label || ''
      : product.category || product.categoryName || product.category_name || '';
  return {
    ...product,
    name: product.name || product.title || `منتج ${index + 1}`,
    imageUrl,
    images: images.length ? images : imageUrl ? [imageUrl] : [],
    category: String(category).trim(),
  } as Product;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  category: string;
  publishedAt: string;
  readTime?: string;
}

/**
 * فهرس المتاجر — عليه قرار التاجر في `layoutConfig.commerce`.
 *
 * `fresh: true` بيلغي كاش السيرفر (Data Cache) عشان الصفحة تبان على طول بعد ما
 * التاجر يغيّر إعداده. من غيرها كان لازم يتغير يفضل باين لحد 5 دقايق (300 ثانية).
 */
export async function getShops(take = 100, fresh = false): Promise<Shop[]> {
  try {
    const data = await api.get<any>(`/shops?take=${take}`, {
      revalidate: fresh ? 0 : 300,
      tags: ['shops'],
    });
    return Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
  } catch {
    return [];
  }
}

export async function getShopBySlug(slug: string, fresh = false): Promise<Shop | null> {
  try {
    const data = await api.get<any>(`/shops/${slug}`, {
      revalidate: fresh ? 0 : 300,
      tags: [`shop:${slug}`],
    });
    return data?.data ?? data;
  } catch {
    return null;
  }
}

/** Public content endpoint deliberately returns only builder_published_config. */
export async function getPublishedWebsiteBySlug(slug: string): Promise<PublishedWebsite | null> {
  try {
    const data = await api.get<any>(`/shops/${slug}/website`, {
      revalidate: 0,
      tags: [`site:${slug}`],
    });
    const website = data?.data?.shop ? data.data : data;
    return website?.shop ? (website as PublishedWebsite) : null;
  } catch {
    // A shop may have no published Builder snapshot; callers use legacy pageDesign.
    return null;
  }
}

/** الخريطة النشطة للمتجر (عامة) — صورة فضاء المتجر ونقاط ضغط على المنتجات.
 *  ترجع null بهدوء إن لم توجد خريطة أو فشل الجلب فلا تعطل صفحة المتجر. */
// surface: 'site' يعرض ما هو معروض في موقع المتجر فقط، والافتراضي (بدون قيمة)
// يعرض ما هو معروض في تطبيق الماركت (app_active) — كل سطح ليه علم مستقل عند التاجر.
export async function getProducts(
  shopId: string,
  limit = 12,
  surface?: 'site' | 'app',
  fresh = false
): Promise<Product[]> {
  try {
    // The public catalog endpoint filters by shopId — /shops/:id/products
    // does not exist on the backend and always came back empty.
    const surfaceQs = surface ? `&surface=${surface}` : '';
    const data = await api.get<any>(`/products?shopId=${shopId}&limit=${limit}${surfaceQs}`, {
      revalidate: fresh ? 0 : 300,
      tags: [`products:${shopId}`],
    });
    const items = Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
    return items.map((item: any, index: number) => normalizeProduct(item, index));
  } catch {
    return [];
  }
}

// أحدث المنتجات المعروضة في التطبيق — لتغذية أقسام الهوم الموحدة (بطاقة المنتج الموحدة).
export async function getLatestProducts(limit = 8): Promise<Product[]> {
  try {
    const data = await api.get<any>(`/products?limit=${limit}`, {
      revalidate: 300,
      tags: ['products:latest'],
    });
    return Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
  } catch {
    return [];
  }
}

// منتجات قسم معيّن (نشاط المتجر) — صفحات الأقسام في التطبيق بالبطاقة الموحدة.
export async function getProductsByActivity(activity: string, limit = 24): Promise<Product[]> {
  try {
    const data = await api.get<any>(
      `/products?shopActivity=${encodeURIComponent(activity)}&limit=${limit}`,
      {
        revalidate: 300,
        tags: [`products:activity:${activity}`],
      }
    );
    return Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
  } catch {
    return [];
  }
}

export function normalizeProductDetailResponse(response: any, expectedId: string): Product | null {
  const candidate = response?.data ?? response;
  const product = Array.isArray(candidate)
    ? candidate.find((item) => String(item?.id ?? '') === String(expectedId))
    : candidate;
  if (!product || typeof product !== 'object' || Array.isArray(product)) return null;
  if (String(product.id ?? '') !== String(expectedId)) return null;
  return product as Product;
}

export async function getProductById(
  id: string,
  opts?: { fresh?: boolean }
): Promise<Product | null> {
  try {
    const data = await api.get<any>(`/products/${id}`, {
      // fresh=true لصفحات التفاصيل: قرار الظهور عند التاجر لازم يشتغل فورًا —
      // منتج اتخفى من سطح ما لا يُسمح له بيفضل ظاهر من كاش قديم 5 دقايق.
      revalidate: opts?.fresh ? 0 : 300,
      tags: [`product:${id}`],
    });
    return normalizeProductDetailResponse(data, id);
  } catch {
    return null;
  }
}

/** Slug → backend shop-category enum (offers pages use friendly slugs). */
const OFFER_CATEGORY_MAP: Record<string, string> = {
  restaurants: 'RESTAURANT',
  restaurant: 'RESTAURANT',
  cafe: 'RESTAURANT',
  cafes: 'RESTAURANT',
  supermarket: 'RETAIL',
  market: 'RETAIL',
  grocery: 'RETAIL',
  retail: 'RETAIL',
  fashion: 'FASHION',
  electronics: 'ELECTRONICS',
  services: 'SERVICE',
  service: 'SERVICE',
  food: 'FOOD',
  foods: 'FOOD',
  health: 'HEALTH',
  pharmacy: 'HEALTH',
  other: 'OTHER',
};

/**
 * Backend OfferResponse → Product card shape.
 *
 * Offers carry `newPrice/oldPrice/title/imageUrl` (not the product fields the
 * cards read), so without this mapping every offer card rendered without a
 * price and linked to a non-existent `/product/{offerId}` page.
 */
function normalizeOfferToProduct(raw: any): Product {
  const offer = raw || {};
  const num = (v: any): number | undefined => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
    return undefined;
  };
  const oldPrice = num(offer.oldPrice ?? offer.old_price);
  const newPrice = num(offer.newPrice ?? offer.new_price);
  const productId = String(offer.productId ?? offer.product_id ?? '').trim();
  const shopSlug = String(offer.shopSlug ?? offer.shop_slug ?? '').trim();
  const image = normalizeImageUrl(offer.imageUrl || offer.image_url || '');
  return {
    ...offer,
    // Linked to the real product when the offer is tied to one; legacy
    // shop-level offers (no product) point to the shop page instead.
    id: productId || offer.id,
    href: productId ? undefined : shopSlug ? `/shop/${shopSlug}` : undefined,
    shopId: offer.shopId ?? offer.shop_id ?? '',
    shopName: offer.shopName ?? offer.shop_name ?? undefined,
    shopSlug: shopSlug || undefined,
    name: offer.title || offer.name || 'عرض خاص',
    description: offer.description || undefined,
    price: newPrice ?? oldPrice,
    oldPrice: oldPrice != null && newPrice != null && oldPrice > newPrice ? oldPrice : undefined,
    imageUrl: image || undefined,
    images: image ? [image] : undefined,
    category: offer.category || undefined,
  } as Product;
}

export async function getOffers(category?: string): Promise<Product[]> {
  try {
    const enumCategory = category
      ? (OFFER_CATEGORY_MAP[category.toLowerCase()] ?? category.toUpperCase())
      : '';
    const path = enumCategory ? `/offers?shopCategory=${enumCategory}` : '/offers';
    const data = await api.get<any>(path, { revalidate: 300, tags: ['offers'] });
    const list = Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
    return Array.isArray(list) ? list.map(normalizeOfferToProduct) : [];
  } catch {
    return [];
  }
}

export interface SeasonalOffer {
  id: string;
  name: string;
  description?: string;
  occasion: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  categories: string[];
  startDate: string;
  endDate: string;
  bannerColor: string;
  shopName?: string;
  shopSlug?: string;
  status?: 'active' | 'inactive' | 'expired' | string;
}

export async function getSeasonalOffers(): Promise<SeasonalOffer[]> {
  try {
    const data = await api.get<any>('/marketing/seasonal-offers/public', {
      revalidate: 300,
      tags: ['seasonal-offers'],
    });
    return Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
  } catch {
    return [];
  }
}

export async function getBlogPosts(): Promise<BlogPost[]> {
  try {
    const data = await api.get<any>('/blog', { revalidate: 3600, tags: ['blog'] });
    return Array.isArray(data) ? data : (data?.data ?? data?.items ?? []);
  } catch {
    return [];
  }
}

export async function getBlogPost(slug: string): Promise<BlogPost | null> {
  try {
    const data = await api.get<any>(`/blog/${slug}`, { revalidate: 3600, tags: [`blog:${slug}`] });
    return data?.data ?? data;
  } catch {
    return null;
  }
}

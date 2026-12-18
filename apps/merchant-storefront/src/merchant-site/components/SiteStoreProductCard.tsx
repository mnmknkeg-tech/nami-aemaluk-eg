'use client';

import Link from 'next/link';
import { Check, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import { getSiteProductImageUrl } from '@ray-eg/shared/builder';
import { useSiteCart } from '@/lib/site-cart';
import { productStockState } from '@/lib/stock';
import { SafeProductImage } from '@/components/SafeProductImage';

export function SiteStoreProductCard({
  product,
  siteSlug,
  shop,
}: {
  product: any;
  siteSlug: string;
  shop: any;
}) {
  const { addItem } = useSiteCart();
  const [added, setAdded] = useState(false);
  const image = getSiteProductImageUrl(product);
  const price = product.price ?? product.basePrice ?? product.base_price;
  const unavailable =
    product.isAvailable === false || product.isActive === false || product.is_active === false;
  // أصناف التجزئة بيتبع مخزونها → نفاد يمنع الطلب. أصناف المنيو/الخدمات مفتوحة.
  const soldOut = productStockState(product).soldOut;
  const blocked = unavailable || soldOut;

  const handleAdd = () => {
    if (blocked) return;
    addItem(product, shop);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[inherit] bg-white">
      <Link
        href={`/site/${siteSlug}/product/${product.id}`}
        className="block overflow-hidden bg-slate-100"
      >
        {image ? (
          <SafeProductImage
            src={image}
            alt={product.name || 'منتج'}
            width={640}
            height={480}
            sizes="(max-width: 768px) 100vw, 640px"
            className="aspect-[4/3] w-full object-cover transition duration-300 hover:scale-105"
          />
        ) : (
          <div className="grid aspect-[4/3] place-items-center text-sm font-bold text-slate-400">
            لا توجد صورة
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4 text-right">
        <div>
          <Link
            href={`/site/${siteSlug}/product/${product.id}`}
            className="line-clamp-2 text-base font-black text-slate-900 hover:underline"
          >
            {product.name}
          </Link>
          {Number(product.rating) > 0 && (
            <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {Number(product.rating).toFixed(1)}
            </span>
          )}
          {product.description && (
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">
              {product.description}
            </p>
          )}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-lg font-black text-slate-900">
            {price != null ? `${price} ج.م` : 'اطلب السعر'}
          </span>
          <button
            type="button"
            onClick={handleAdd}
            disabled={blocked}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-black text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-slate-400"
            style={blocked ? undefined : { backgroundColor: 'var(--site-primary, #2563eb)' }}
          >
            {blocked ? null : added ? (
              <Check className="h-4 w-4" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            {unavailable
              ? 'غير متوفر'
              : soldOut
                ? 'نفدت الكمية'
                : added
                  ? 'تمت الإضافة'
                  : 'أضف للسلة'}
          </button>
        </div>
      </div>
    </article>
  );
}

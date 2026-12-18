'use client';

import { useEffect } from 'react';
import { trackShopVisit } from '@/lib/visitSession';

/**
 * SiteVisitTracker — يسجّل زيارة المتجر من الموقع المنشور (source: 'site').
 * جلسة واحدة لكل زيارة — الباكند بيمنع تكرار نفس الجلسة للمتجر.
 * fire-and-forget: لا يرندر أي شيء ولا يؤثر على الصفحة.
 */
export function SiteVisitTracker({ shopId }: { shopId: string }) {
  useEffect(() => {
    if (shopId) trackShopVisit(shopId, 'site');
  }, [shopId]);
  return null;
}

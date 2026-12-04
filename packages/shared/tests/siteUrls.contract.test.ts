// اختبار عقد الروابط — العقد اللي لازم يفضل ثابت للأبد.
// أي تغيير في هذه المخرجات يكسر روابط التجار المنشورة → الاختبار يفشل قبل الدمج.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getBookingTrackPath,
  getMerchantOrderTrackPath,
  getMerchantStorefrontUrl,
  getPublishedSitePath,
} from '../src/merchant/siteUrls';

const TEMPLATE_ENV = 'NEXT_PUBLIC_MERCHANT_SITE_URL_TEMPLATE';
const ORIGIN_ENV = 'NEXT_PUBLIC_MERCHANT_STOREFRONT_URL';

describe('عقد روابط المواقع المنشورة (الاستقرار الدائم)', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of [TEMPLATE_ENV, ORIGIN_ENV]) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of [TEMPLATE_ENV, ORIGIN_ENV]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('رابط التاجر الافتراضي = أصل كلودفلر + الـ slug', () => {
    expect(getMerchantStorefrontUrl('my-shop')).toBe(
      'https://merchant-storefront.mnmknk-eg.workers.dev/my-shop'
    );
  });

  it('origin مخصص يتستخدم مع شيل الـ slash الزائد', () => {
    process.env[ORIGIN_ENV] = 'https://shops.example.com/';
    expect(getMerchantStorefrontUrl('my-shop')).toBe('https://shops.example.com/my-shop');
  });

  it('قالب مخصص يتغلب على الـ origin ويشيل الـ slash الزائد', () => {
    process.env[TEMPLATE_ENV] = 'https://sites.example.com/{slug}/';
    expect(getMerchantStorefrontUrl('my-shop')).toBe('https://sites.example.com/my-shop');
  });

  it('الـ slug بيتشفّر بأمان', () => {
    expect(getMerchantStorefrontUrl('متجري')).toBe(
      'https://merchant-storefront.mnmknk-eg.workers.dev/%D9%85%D8%AA%D8%AC%D8%B1%D9%8A'
    );
  });

  it('مسار الموقع المنشور = /{slug} دائمًا', () => {
    expect(getPublishedSitePath('shop')).toBe('/shop');
    expect(getPublishedSitePath('shop', '')).toBe('/shop');
    expect(getPublishedSitePath('shop', 'checkout')).toBe('/shop/checkout');
    expect(getPublishedSitePath('shop', '/checkout')).toBe('/shop/checkout');
    expect(getPublishedSitePath('shop', '/shop-page')).toBe('/shop/shop-page');
  });

  it('مسار تتبع الحجز = /{slug}/bookings/track', () => {
    expect(getBookingTrackPath('shop')).toBe('/shop/bookings/track');
  });

  it('مسار تتبع الطلب مع from مشفّر', () => {
    expect(getMerchantOrderTrackPath('shop', 'AB12', '/shop/checkout')).toBe(
      '/shop/track/AB12?from=%2Fshop%2Fcheckout'
    );
    expect(getMerchantOrderTrackPath('shop', 42, '/shop')).toBe('/shop/track/42?from=%2Fshop');
  });

  it('قانون حاسم: لا دالة عقد تُصدر مسار /site/ القديم أبدًا', () => {
    const outputs = [
      getMerchantStorefrontUrl('shop'),
      getPublishedSitePath('shop'),
      getPublishedSitePath('shop', 'checkout'),
      getBookingTrackPath('shop'),
      getMerchantOrderTrackPath('shop', '1', '/x'),
    ];
    for (const out of outputs) {
      expect(out.includes('/site/')).toBe(false);
    }
  });
});

# عقد محرك النشر الموحد (PublicSiteRenderer) — المرحلة 2 مكتملة

> مولد آليًا من `apps/merchant-storefront/__tests__/builder-publish-contract.test.ts` بـ `PARITY_REPORT=1`.
> التوازي 15/15 مع المحرك القديم أُثبت في 2026-12-07 ثم حُذف BuilderTreeRenderer (964 سطرًا) —
> أصبح PublicSiteRenderer عبر SiteCartBridge هو محرك النشر الوحيد لمواقع التجار.

| النوع           | يُرندر | يعرض علامة المحتوى | طول HTML |
| --------------- | ------ | ------------------ | -------- |
| `heading`       | نعم    | ✅                 | 2755     |
| `paragraph`     | نعم    | ✅                 | 2754     |
| `badge`         | نعم    | ✅                 | 2771     |
| `image`         | نعم    | ✅                 | 2843     |
| `button`        | نعم    | ✅                 | 2904     |
| `hero`          | نعم    | ✅                 | 4071     |
| `products`      | نعم    | ✅                 | 4755     |
| `testimonials`  | نعم    | ✅                 | 6873     |
| `features`      | نعم    | ✅                 | 2991     |
| `pricing`       | نعم    | ✅                 | 4457     |
| `card`          | نعم    | ✅                 | 3491     |
| `contact`       | نعم    | ✅                 | 5680     |
| `footer`        | نعم    | ✅                 | 4858     |
| `mobile_footer` | نعم    | ✅                 | 4830     |
| `custom-code`   | نعم    | ✅                 | 4974     |

**المسار الإنتاجي:** صفحة النشر `app/[slug]/[[...path]]` → `SiteCartBridge` → `PublicSiteRenderer`
(سلة موحدة حقيقية + حجز + مصادقة). أي فجوة مستقبلية تُوثق هنا وتُغطى بحالة جديدة في الاختبار.

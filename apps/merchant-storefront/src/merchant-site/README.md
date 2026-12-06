# merchant-site/ — كود موقع التاجر المنشور فقط

هذا الفولدر مخصص لحياة التاجر المستقلة خارج الماركت. أي ملف هنا يجب ألا
يستورد من كود الماركت (chrome، سلة الماركت، ميزات المتابعة/التقييم)، وأي
تعديل هنا يجب ألا يؤثر على صفحات الماركت.

## المحتويات

| الملف                                 | دوره                                                                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `checkout/SiteCheckout.tsx`           | الـ checkout الخاص بموقع التاجر المنشور (`/site/[slug]/checkout`) — سلة الموقع فقط، مسموح للزائر (guest)، متجر واحد، بدون أي brand من الماركت |
| `components/SiteCartBridge.tsx`       | يربط `PublicSiteRenderer` بسلة موقع التاجر ودرج السلة — هذا هو محرك النشر الوحيد بعد دمج المرحلة 2                                            |
| `components/SiteProductActions.tsx`   | أزرار الشراء/الحجز داخل صفحة منتج موقع التاجر                                                                                                 |
| `components/SiteStoreProductCard.tsx` | كارت المنتج بثيم موقع التاجر                                                                                                                  |
| `components/SiteBookingFlow.tsx`      | تدفق الحجز على موقع التاجر (`/site/[slug]/book`)                                                                                              |

> ملاحظة: مكونات `Published*` و`BuilderPrimitiveNodes` و`BuilderMobileFooterBar`
> القديمة حُذفت مع `BuilderTreeRenderer` في دمج المرحلة 2 — منطقها استُخرج حرفيًا
> إلى `packages/shared/src/builder/node-view/` ويُرندر عبر `PublicSiteRenderer`.

## قاعدة الفصل

- `src/market/` = كود الماركت فقط (المتصفح، الخريطة، الدليل، سلة الماركت).
- `src/merchant-site/` = كود موقع التاجر فقط (السلة الخاصة، الـ checkout
  الخاص، عارض الثيم الأصلي).
- `src/components/` و `src/lib/` = مشترك بين الاثنين (api، config، …).
- الـ `PublicSiteRenderer` نفسه يعيش في `packages/shared` لأنه مشترك مع
  لوحة التحكم (المعاينة) — أما ربطه بالسلة والـ checkout فهذا حصري لموقع
  التاجر، ولهذا يعيش هنا.

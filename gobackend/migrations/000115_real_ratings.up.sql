-- التقييمات الحقيقية — إصلاحات جذرية:
-- 1) منتجات مفيهاش عمود تقييم أصلًا — كل نجوم المنتجات كانت مش بتظهر مهما حصل.
-- 2) تطبيع target_type (ثوابت Go كانت "PRODUCT"/"SHOP" بحروف كبيرة وكل
--    الإضافات كانت بتفشل على CHECK القيد — الرجوع للحروف الصغيرة يوحد كل شيء).
-- 3) إرجاع حساب المتوسطات الحقيقية للجدولين — shops.rating/products.rating
--    لم تكن تُحدَّث أبدًا بعد إضافة تقييم، فكانت تبقى 0 للأبد.

ALTER TABLE products ADD COLUMN IF NOT EXISTS rating DOUBLE PRECISION NOT NULL DEFAULT 0;

UPDATE reviews SET target_type = LOWER(target_type) WHERE target_type <> LOWER(target_type);

UPDATE shops s
SET rating = agg.avg
FROM (
    SELECT target_id, ROUND(AVG(rating)::numeric, 1) AS avg
    FROM reviews
    WHERE target_type = 'shop'
    GROUP BY target_id
) agg
WHERE s.id::text = agg.target_id;

UPDATE products p
SET rating = agg.avg
FROM (
    SELECT target_id, ROUND(AVG(rating)::numeric, 1) AS avg
    FROM reviews
    WHERE target_type = 'product'
    GROUP BY target_id
) agg
WHERE p.id = agg.target_id;

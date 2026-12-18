UPDATE shops s
SET rating = agg.avg
FROM (
    SELECT target_id, ROUND(AVG(rating)::numeric, 1) AS avg
    FROM reviews
    WHERE target_type = 'shop' AND LOWER(target_type) = target_type
    GROUP BY target_id
) agg
WHERE s.id::text = agg.target_id;

UPDATE products p
SET rating = agg.avg
FROM (
    SELECT target_id, ROUND(AVG(rating)::numeric, 1) AS avg
    FROM reviews
    WHERE target_type = 'product' AND LOWER(target_type) = target_type
    GROUP BY target_id
) agg
WHERE p.id = agg.target_id;

ALTER TABLE products DROP COLUMN IF EXISTS rating;

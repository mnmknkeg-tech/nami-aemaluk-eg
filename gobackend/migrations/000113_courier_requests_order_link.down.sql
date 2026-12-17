DROP INDEX IF EXISTS idx_courier_requests_order;
ALTER TABLE courier_requests DROP COLUMN IF EXISTS order_id;

-- ربط طلب المندوب بالأوردر الحقيقي اللي بيتولد منه عند «تم التسليم» —
-- العمود بيمنع التحويل المكرر (NULL = لسه، 'converting:...' = جاري التحويل).
ALTER TABLE courier_requests ADD COLUMN IF NOT EXISTS order_id TEXT;

CREATE INDEX IF NOT EXISTS idx_courier_requests_order
    ON courier_requests(order_id) WHERE order_id IS NOT NULL;

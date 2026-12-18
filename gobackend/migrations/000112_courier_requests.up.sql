-- طلبات مندوب: التاجر يطلب توصيل شحنة أو أوردر خارج إتشables الماركت،
-- والأدمن يشوف الطلبات ويوجّه مناديبه يدويًا (المرحلة الأولى — بدون
-- تطبيق مناديب؛ الربط بشركات التوصيل الحقيقية يجي بعدين).
CREATE TABLE IF NOT EXISTS courier_requests (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    area TEXT NOT NULL DEFAULT '',
    package_desc TEXT NOT NULL,
    cod_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'NEW'
        CHECK (status IN ('NEW','IN_PROGRESS','DONE','CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_courier_requests_shop
    ON courier_requests(shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courier_requests_status
    ON courier_requests(status, created_at DESC);

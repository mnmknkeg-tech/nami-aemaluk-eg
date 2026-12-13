-- مفتاح اتصال MCP لكل تاجر: يوصّل أي شات (Claude وغيره) بموقع المتجر.
-- نخزّن هاش التوكن فقط — التوكن الخام يظهر للتاجر مرة واحدة عند الإنشاء.
CREATE TABLE "merchant_mcp_tokens" (
    "id"           TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    "shop_id"      TEXT NOT NULL REFERENCES "shops"("id") ON DELETE CASCADE,
    "token_hash"   TEXT NOT NULL UNIQUE,
    "token_hint"   TEXT NOT NULL DEFAULT '',
    "label"        TEXT NOT NULL DEFAULT 'اتصال الشات',
    "created_at"   TIMESTAMPTZ NOT NULL DEFAULT now(),
    "last_used_at" TIMESTAMPTZ,
    "revoked_at"   TIMESTAMPTZ
);

CREATE INDEX "idx_merchant_mcp_tokens_shop" ON "merchant_mcp_tokens"("shop_id");

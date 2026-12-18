-- جلسات الزيارات الحقيقية: كل جلسة متصفح/تطبيق = زيارة واحدة للمتجر مهما تنقل
-- الزائر بين الصفحات؛ إغلاق الموقع/التطبيق نهائيًا يبدأ جلسة جديدة.
-- source: 'site' = الموقع المنشور، 'app' = تطبيق العملاء.
CREATE TABLE IF NOT EXISTS visit_sessions (
    id           BIGSERIAL PRIMARY KEY,
    shop_id      UUID NOT NULL,
    session_id   TEXT NOT NULL,
    source       VARCHAR(10) NOT NULL DEFAULT 'site' CHECK (source IN ('site','app')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shop_id, session_id)
);

CREATE INDEX IF NOT EXISTS idx_visit_sessions_shop_source_time
    ON visit_sessions (shop_id, source, created_at DESC);

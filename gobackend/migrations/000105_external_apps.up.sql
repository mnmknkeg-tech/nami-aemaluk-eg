-- External apps: standalone products (Tables, image-map) launched from the
-- dashboard with a short-lived SSO token signed with APPS_SSO_SECRET (HS256).
-- `kind` distinguishes internal features from standalone external apps;
-- `launch_url` is where the dashboard opens the app after minting a token.
ALTER TABLE "apps" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'internal';
ALTER TABLE "apps" ADD COLUMN IF NOT EXISTS "launch_url" TEXT;

-- Seed the first real external app: تيبلز (tables management).
INSERT INTO apps (id, key, name, description, version, permissions, hooks, kind, launch_url, created_at, updated_at)
VALUES (
    gen_random_uuid(),
    'tables',
    'تيبلز',
    'إدارة طرايزات المطعم: خطة الطاولة والحجوزات ومتابعة الخدمة — تطبيق خارجي يتكامل مع متجرك ويفتح من داخل اللوحة',
    '1.0.0',
    '[]'::jsonb,
    '[]'::jsonb,
    'external',
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT (key) DO NOTHING;

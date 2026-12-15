-- Register مدار (shoppable image scenes) as an external app — the second
-- external app after تيبلز (000105/000106). The dashboard "فتح التطبيق"
-- button opens the standalone Madar deployment (Cloudflare Workers, with a
-- Vercel mirror) and hands over a short-lived SSO token signed with the
-- shared APPS_SSO_SECRET (HS256, aud 'external-apps'), which the app
-- verifies at POST /api/auth/sso-verify.
INSERT INTO apps (id, key, name, description, version, permissions, hooks, kind, launch_url, created_at, updated_at)
VALUES (
    gen_random_uuid(),
    'madar',
    'مدار',
    'نقاط على الصور: صورة واحدة فيها مجموعة منتجات، وكل نقطة على الصورة تحمل اسم المنتج وسعره — تصوير قابل للتسوق يُضمَّن في أي موقع ويتصل بسلّة Shopify ووزد وWooCommerce',
    '1.0.0',
    '[]'::jsonb,
    '[]'::jsonb,
    'external',
    'https://madar-app.mnmknk-eg.workers.dev/auth/sso',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT (key) DO UPDATE
SET launch_url = EXCLUDED.launch_url,
    kind = 'external',
    updated_at = CURRENT_TIMESTAMP;

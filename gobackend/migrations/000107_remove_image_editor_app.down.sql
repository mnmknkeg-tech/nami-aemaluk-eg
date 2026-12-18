-- Restore the image-editor app seed (pre-hooks shape, exactly as 000060
-- created it — hooks stayed NULL there).
INSERT INTO apps (id, key, name, description, version, permissions, created_at, updated_at)
VALUES (
    gen_random_uuid(),
    'image-editor',
    'محرر الصور التفاعلي',
    'حوّل صور منتجاتك إلى خرائط تفاعلية قابلة للنقر — اربط كل جزء من الصورة بمنتج يفتحه العميل مباشرة',
    '1.0.0',
    '[{"key":"products","label":"قراءة المنتجات"}]'::jsonb,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT (key) DO NOTHING;

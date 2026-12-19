-- تطبيق «الولاء والنقاط» يبقى عنصر رسمي في سوق التطبيقات: التاجر يثبته من
-- الإعدادات ← سوق التطبيقات، والتثبيت نفسه يفعّل برنامج الولاء للمتجر فورًا
-- (loyalty_settings.enabled = true) — فيظهر برنامج الولاء جاهزًا في قسم
-- التسويق من غير أي إعداد إضافي. تعطيل التطبيق أو إزالته يوقف البرنامج
-- (النقاط والسجلات بتتخزن زي ما هي، بس البطاقات بتختفي من تطبيق العميل).
--
-- المتاجر التي كانت تستخدم الولاء قبل هذا التطبيق تُثبَّت له تلقائيًا
-- (نفس حالة INSTALLED + مفعّل) حتى لا يتغير سلوكها الحالي.
INSERT INTO apps (id, key, name, description, version, permissions, hooks, kind, created_at, updated_at)
VALUES (
    gen_random_uuid(),
    'loyalty',
    'الولاء والنقاط',
    'نقاط ولاء وبطاقات ختم رقمية لعملائك: العميل يجمع نقاطًا مع كل طلب ويستبدلها بخصومات ومكافآت، وأختام الكروت تظهر في تطبيق العميل فورًا — إدارة كاملة من قسم التسويق (البرامج، العملاء، السجل، المكافآت)',
    '1.0.0',
    '[]'::jsonb,
    '[]'::jsonb,
    'internal',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT (key) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    kind = 'internal',
    updated_at = CURRENT_TIMESTAMP;

-- تثبيت تلقائي للمتاجر التي لديها إعدادات ولاء قائمة (أو برنامج مفعّل) —
-- حتى يظل قسم التسويق يعمل لديها بدون خطوة إضافية.
INSERT INTO shop_apps (id, shop_id, app_id, status, is_active, installed_at, updated_at)
SELECT gen_random_uuid()::text, ls.shop_id, a.id, 'INSTALLED', true, NOW(), NOW()
FROM loyalty_settings ls
CROSS JOIN (SELECT id FROM apps WHERE key = 'loyalty') a
WHERE (ls.enabled = true OR EXISTS (SELECT 1 FROM customers c WHERE c.shop_id = ls.shop_id AND COALESCE(c.loyalty_balance, 0) > 0))
  AND NOT EXISTS (
      SELECT 1 FROM shop_apps sa
      WHERE sa.shop_id = ls.shop_id AND sa.app_id = a.id AND sa.status = 'INSTALLED'
  );

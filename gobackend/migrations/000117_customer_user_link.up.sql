-- ربط حسابات العملاء بحسابات المستخدمين في التطبيق — أساس ميزة «بطاقاتي ونقاطي»:
-- العميل المسجل بش']}}</ هاتفه/إيميله>> لازم يشوف بطاقات ولائه ونقاطه في
-- الملف الشخصي في التطبيق. بدون الربط مفيش أي طريقة تعرف التطبيق إن العميل
-- اللي معاه حساب هو نفسه سجل العملاء اللي التاجر بيديله نقاط.

ALTER TABLE customers ADD COLUMN IF NOT EXISTS user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON customers(user_id);

-- 1) ربط من الطلبات: طلبات التطبيق عليها user_id و customer_id معًا.
UPDATE customers c
SET user_id = o.user_id
FROM orders o
WHERE o.customer_id = c.id
  AND o.user_id IS NOT NULL AND o.user_id <> ''
  AND c.user_id IS NULL;

-- 2) ربط بمطابقة الهاتف (أرقام فقط) أو الإيميل.
UPDATE customers c
SET user_id = u.id
FROM users u
WHERE c.user_id IS NULL
  AND (
    (
      u.phone IS NOT NULL AND u.phone <> ''
      AND c.phone <> ''
      AND regexp_replace(c.phone, '\D', '', 'g') <> ''
      AND regexp_replace(c.phone, '\D', '', 'g') = regexp_replace(u.phone, '\D', '', 'g')
    )
    OR (
      u.email IS NOT NULL AND u.email <> ''
      AND c.email <> ''
      AND LOWER(c.email) = LOWER(u.email)
    )
  );

-- إصلاح زر المتابعة — shop_followers.id عمود TEXT NOT NULL بدون Default
-- (سكيما Prisma)، والإدراج في FollowShop كان بيتجاهله → كل متابعة بتفشل
-- not-null violation (500) والزر بيبان ميّت في التطبيق. الجرس والأمان:
-- Default على مستوى القاعدة يحمي أي مسار إدراج تاني في المستقبل.

ALTER TABLE shop_followers ALTER COLUMN id SET DEFAULT (gen_random_uuid()::text);

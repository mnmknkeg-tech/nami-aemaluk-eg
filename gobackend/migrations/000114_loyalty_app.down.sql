-- عكس 000114: حذف تثبيتات تطبيق الولاء ثم حذف التطبيق نفسه.
DELETE FROM shop_apps
WHERE app_id = (SELECT id FROM apps WHERE key = 'loyalty');

DELETE FROM apps WHERE key = 'loyalty';

-- Remove the legacy image-map editor app from the marketplace. It never
-- shipped to merchants and its NULL-hooks seed row historically poisoned the
-- catalog scan. Deleting the catalog row also uninstalls it for every shop
-- (shop_apps.app_id FK → apps ON DELETE CASCADE).
DELETE FROM apps WHERE key = 'image-editor';

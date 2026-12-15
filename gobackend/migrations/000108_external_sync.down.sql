DROP TABLE IF EXISTS external_menu_links;
-- store_settings may not exist on a fresh disposable database (see 000108 up).
DO $$
BEGIN
    ALTER TABLE store_settings DROP COLUMN IF EXISTS ray_shop_id;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'store_settings.ray_shop_id cleanup skipped: %', SQLERRM;
END $$;

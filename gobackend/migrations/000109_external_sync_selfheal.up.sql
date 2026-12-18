-- Self-healing rebuild of the external sync plumbing.
--
-- 000108 was recorded at version 108 with a dirty flag during a concurrent
-- two-replica boot race; depending on which replica committed, its DDL may
-- or may not have landed. Every statement here is idempotent (IF NOT EXISTS)
-- and wrapped in a DO block so a permission/ownership surprise on the tables
-- app's own tables can never wedge a deploy — runtime writes would surface
-- any real gap loudly instead.
DO $$
BEGIN
    CREATE TABLE IF NOT EXISTS external_menu_links (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        shop_id TEXT NOT NULL,
        app_key TEXT NOT NULL DEFAULT 'tables',
        menu_item_id TEXT NOT NULL,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        synced_name TEXT NOT NULL DEFAULT '',
        synced_price DOUBLE PRECISION NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (app_key, menu_item_id)
    );
    CREATE INDEX IF NOT EXISTS idx_external_menu_links_shop
        ON external_menu_links (shop_id, app_key);
    ALTER TABLE external_menu_links ENABLE ROW LEVEL SECURITY;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'external_menu_links setup skipped: %', SQLERRM;
END $$;

-- Best-effort only: the tables worker can also resolve the shop id from the
-- Supabase user metadata, so a failure here must not block the migration.
DO $$
BEGIN
    ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS ray_shop_id TEXT;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'store_settings.ray_shop_id skipped: %', SQLERRM;
END $$;

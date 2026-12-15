-- External app sync plumbing, shared with the tables app (same Supabase
-- database; the app's worker reaches these through the service-role REST
-- API, which bypasses RLS).
--
-- external_menu_links: the stable bridge between a tables menu item and the
-- dashboard product it was imported from. Keeps product pushes idempotent
-- (upsert by menu_item_id) and lets pushed order lines reference real
-- products instead of name-matching.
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

-- No public/policy access at all: only the service role (worker) and the
-- backend itself may read or write this table.
ALTER TABLE external_menu_links ENABLE ROW LEVEL SECURITY;

-- Remember which dashboard shop a tables merchant belongs to. The worker
-- writes it during SSO launch; the order-push path reads it to know where
-- the order belongs.
--
-- store_settings belongs to the tables app's own schema (same Supabase
-- database): it exists on the production database but not on a fresh
-- disposable database (CI), so the ALTER is best-effort — 000109 self-heals
-- and runtime writes would surface any real gap loudly instead.
DO $$
BEGIN
    ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS ray_shop_id TEXT;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'store_settings.ray_shop_id skipped: %', SQLERRM;
END $$;

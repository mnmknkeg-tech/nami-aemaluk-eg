DELETE FROM apps WHERE key = 'tables';
ALTER TABLE "apps" DROP COLUMN IF EXISTS "launch_url";
ALTER TABLE "apps" DROP COLUMN IF EXISTS "kind";

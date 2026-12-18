-- Remove the shop image-map editor feature entirely.
-- The editor was replaced by an external standalone app, so its tables
-- are dropped. Historical migrations 000005/000101/000102 are kept on
-- disk for version-tracking; this migration removes their schema.
DROP TABLE IF EXISTS "shop_image_hotspots" CASCADE;
DROP TABLE IF EXISTS "shop_image_sections" CASCADE;
DROP TABLE IF EXISTS "shop_image_maps" CASCADE;

-- Best-effort restore of the image-map tables (reverse of 000104).
-- Reconstructed from 000005 + 000101 + 000102 definitions.

CREATE TABLE IF NOT EXISTS "shop_image_maps" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "title" TEXT,
    "image_url" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "ai_meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_image_maps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "shop_image_sections" (
    "id" TEXT NOT NULL,
    "map_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_image_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "shop_image_hotspots" (
    "id" TEXT NOT NULL,
    "map_id" TEXT NOT NULL,
    "section_id" TEXT,
    "product_id" TEXT,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION,
    "height" DOUBLE PRECISION,
    "label" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "price_override" DOUBLE PRECISION,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "ai_meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_image_hotspots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "shop_image_maps_shop_id_idx" ON "shop_image_maps"("shop_id");
  ALTER TABLE "shop_image_maps" ADD CONSTRAINT "shop_image_maps_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  ALTER TABLE "shop_image_sections" ADD CONSTRAINT "shop_image_sections_map_id_fkey" FOREIGN KEY ("map_id") REFERENCES "shop_image_maps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  ALTER TABLE "shop_image_hotspots" ADD CONSTRAINT "shop_image_hotspots_map_id_fkey" FOREIGN KEY ("map_id") REFERENCES "shop_image_maps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Align the shop image map tables with the image-map editor repository.
-- The Go repository (internal/domains/shopimagemap) persists maps with
-- name/layout columns and reads sections/hotspots with image_url, width,
-- height, shape and metadata columns — none of which existed in the
-- 000005 schema, so every editor write (create/save) failed with 500.

ALTER TABLE "shop_image_maps"
  ADD COLUMN IF NOT EXISTS "name" TEXT,
  ADD COLUMN IF NOT EXISTS "layout" JSONB;

-- The editor may create a map before an image is attached.
ALTER TABLE "shop_image_maps" ALTER COLUMN "image_url" DROP NOT NULL;

-- The repository INSERT does not set updated_at explicitly.
ALTER TABLE "shop_image_maps" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "shop_image_sections"
  ADD COLUMN IF NOT EXISTS "image_url" TEXT,
  ADD COLUMN IF NOT EXISTS "width" INTEGER,
  ADD COLUMN IF NOT EXISTS "height" INTEGER;

ALTER TABLE "shop_image_hotspots"
  ADD COLUMN IF NOT EXISTS "shape" TEXT,
  ADD COLUMN IF NOT EXISTS "metadata" JSONB;

-- The editor repository lets PostgreSQL generate map ids; 000005 created the
-- tables with "id" TEXT NOT NULL but no default, so every repository INSERT
-- failed with a null-id violation (SQLSTATE 23502).

ALTER TABLE "shop_image_maps" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "shop_image_sections" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "shop_image_hotspots" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

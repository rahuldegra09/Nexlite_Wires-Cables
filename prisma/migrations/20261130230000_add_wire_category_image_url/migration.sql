ALTER TABLE "WireCategory"
ADD COLUMN "imageUrl" TEXT;

UPDATE "WireCategory"
SET "imageUrl" = '/cables/nexlite-aerial-bunched-cable.webp'
WHERE "imageUrl" IS NULL
  AND (LOWER("name") LIKE '%aerial%' OR LOWER("slug") LIKE '%aerial%');

UPDATE "WireCategory"
SET "imageUrl" = '/cables/nexlite-house-wire.webp'
WHERE "imageUrl" IS NULL
  AND (LOWER("name") LIKE '%house wire%' OR LOWER("slug") LIKE '%house-wire%');

UPDATE "WireCategory"
SET "imageUrl" = '/cables/nexlite-pvc-flat-cable.webp'
WHERE "imageUrl" IS NULL
  AND (LOWER("name") LIKE '%flat cable%' OR LOWER("slug") LIKE '%flat-cable%');

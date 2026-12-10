UPDATE "WireCategory"
SET "imageUrl" = NULL
WHERE "imageUrl" IN (
  '/cables/nexlite-aerial-bunched-cable.webp',
  '/cables/nexlite-house-wire.webp',
  '/cables/nexlite-pvc-flat-cable.webp'
);

UPDATE "WireCategory" AS category
SET
  name = 'Submersible Cable',
  slug = 'submersible-cable',
  description = 'Explore the available sizes for this submersible cable configuration. Contact Nexlite to confirm suitability for your application.',
  "imageUrl" = '/media/cable-product-placeholder.svg',
  "updatedAt" = CURRENT_TIMESTAMP
FROM "WireMaterial" AS material
WHERE category."materialId" = material.id
  AND material.name = 'Submersible'
  AND lower(category.name) = 'zxcvb'
  AND NOT EXISTS (
    SELECT 1
    FROM "WireCategory" AS existing
    WHERE existing."materialId" = category."materialId"
      AND existing.slug = 'submersible-cable'
      AND existing.id <> category.id
  );

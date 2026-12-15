ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "contactPerson" TEXT,
  ADD COLUMN IF NOT EXISTS "imageUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE "Sale"
  ADD COLUMN IF NOT EXISTS "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "gstEnabled" BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE "Purchase"
  ADD COLUMN IF NOT EXISTS "supplierId" TEXT,
  ADD COLUMN IF NOT EXISTS "supplierNameSnapshot" TEXT;

CREATE TEMP TABLE "_purchase_supplier_legacy" (
  "sourceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT,
  "gstin" TEXT
);

DO $$
BEGIN
  IF to_regclass('"PurchaseVendor"') IS NOT NULL THEN
    EXECUTE '
      INSERT INTO "_purchase_supplier_legacy" ("sourceId", "name", "phone", "gstin")
      SELECT "id", "name", "phone", "gstNumber"
      FROM "PurchaseVendor"
      WHERE NULLIF(BTRIM("name"), '''') IS NOT NULL
    ';
  END IF;

  IF to_regclass('"PurchaseParty"') IS NOT NULL THEN
    EXECUTE '
      INSERT INTO "_purchase_supplier_legacy" ("sourceId", "name", "phone", "gstin")
      SELECT "id", "name", "phone", "gstNumber"
      FROM "PurchaseParty"
      WHERE NULLIF(BTRIM("name"), '''') IS NOT NULL
    ';
  END IF;
END $$;

WITH candidates AS (
  SELECT DISTINCT ON (LOWER(BTRIM("name")))
    "sourceId",
    BTRIM("name") AS "name",
    "phone",
    "gstin"
  FROM "_purchase_supplier_legacy"
  ORDER BY LOWER(BTRIM("name")), "sourceId"
),
ranked AS (
  SELECT
    candidates.*,
    ROW_NUMBER() OVER (PARTITION BY "gstin" ORDER BY "sourceId") AS "gstinRank"
  FROM candidates
)
INSERT INTO "Supplier" (
  "id", "name", "phone", "gstin", "status", "createdAt", "updatedAt"
)
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM "Supplier" s WHERE s."id" = ranked."sourceId")
      THEN 'legacy_supplier_' || MD5(ranked."sourceId" || ranked."name")
    ELSE ranked."sourceId"
  END,
  ranked."name",
  ranked."phone",
  CASE
    WHEN ranked."gstin" IS NOT NULL
      AND ranked."gstinRank" = 1
      AND NOT EXISTS (
        SELECT 1 FROM "Supplier" s WHERE s."gstin" = ranked."gstin"
      )
      THEN ranked."gstin"
    ELSE NULL
  END,
  'ACTIVE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM ranked
WHERE NOT EXISTS (
  SELECT 1
  FROM "Supplier" s
  WHERE LOWER(BTRIM(s."name")) = LOWER(BTRIM(ranked."name"))
);

DO $$
BEGIN
  IF to_regclass('"PurchaseVendor"') IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = 'Purchase'
        AND column_name = 'purchaseVendorId'
    )
  THEN
    EXECUTE '
      UPDATE "Purchase" p
      SET
        "supplierId" = COALESCE(p."supplierId", s."id"),
        "supplierNameSnapshot" = COALESCE(p."supplierNameSnapshot", l."name"),
        "partyPhone" = COALESCE(p."partyPhone", l."phone"),
        "partyGstin" = COALESCE(p."partyGstin", l."gstin")
      FROM "_purchase_supplier_legacy" l
      JOIN "Supplier" s ON LOWER(BTRIM(s."name")) = LOWER(BTRIM(l."name"))
      WHERE p."purchaseVendorId" = l."sourceId"
    ';
  END IF;

  IF to_regclass('"PurchaseParty"') IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = 'Purchase'
        AND column_name = 'purchasePartyId'
    )
  THEN
    EXECUTE '
      UPDATE "Purchase" p
      SET
        "supplierId" = COALESCE(p."supplierId", s."id"),
        "supplierNameSnapshot" = COALESCE(p."supplierNameSnapshot", l."name"),
        "partyPhone" = COALESCE(p."partyPhone", l."phone"),
        "partyGstin" = COALESCE(p."partyGstin", l."gstin")
      FROM "_purchase_supplier_legacy" l
      JOIN "Supplier" s ON LOWER(BTRIM(s."name")) = LOWER(BTRIM(l."name"))
      WHERE p."purchasePartyId" = l."sourceId"
    ';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'Purchase'
      AND column_name = 'vendorNameSnapshot'
  )
  THEN
    EXECUTE '
      UPDATE "Purchase" p
      SET
        "supplierNameSnapshot" = COALESCE(p."supplierNameSnapshot", p."vendorNameSnapshot"),
        "supplierId" = COALESCE(
          p."supplierId",
          (SELECT s."id" FROM "Supplier" s
           WHERE LOWER(BTRIM(s."name")) = LOWER(BTRIM(p."vendorNameSnapshot"))
           LIMIT 1)
        )
    ';
  END IF;
END $$;

UPDATE "Purchase" p
SET
  "supplierNameSnapshot" = COALESCE(p."supplierNameSnapshot", s."name"),
  "partyPhone" = COALESCE(p."partyPhone", s."phone"),
  "partyGstin" = COALESCE(p."partyGstin", s."gstin")
FROM "Supplier" s
WHERE p."supplierId" = s."id";

UPDATE "Purchase" p
SET "supplierId" = NULL
WHERE p."supplierId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Supplier" s WHERE s."id" = p."supplierId");

DELETE FROM "Sale"
WHERE "supplierId" IS NOT NULL
   OR "buyerType" = 'SUPPLIER';

DELETE FROM "Quotation"
WHERE "supplierId" IS NOT NULL
   OR "recipientType" = 'SUPPLIER';

UPDATE "Sale"
SET "buyerType" = 'CUSTOMER'
WHERE "buyerType" IS DISTINCT FROM 'CUSTOMER'
  AND "customerId" IS NOT NULL;

ALTER TABLE "Purchase"
  DROP CONSTRAINT IF EXISTS "Purchase_purchasePartyId_fkey",
  DROP CONSTRAINT IF EXISTS "Purchase_purchaseVendorId_fkey",
  DROP CONSTRAINT IF EXISTS "Purchase_supplierId_fkey",
  ADD CONSTRAINT "Purchase_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Purchase_supplierId_idx" ON "Purchase"("supplierId");

ALTER TABLE "Sale"
  DROP CONSTRAINT IF EXISTS "Sale_supplierId_fkey",
  DROP COLUMN IF EXISTS "supplierId";
DROP INDEX IF EXISTS "Sale_supplierId_idx";

ALTER TABLE "Quotation"
  DROP CONSTRAINT IF EXISTS "Quotation_supplierId_fkey",
  DROP COLUMN IF EXISTS "supplierId";
DROP INDEX IF EXISTS "Quotation_supplierId_idx";

ALTER TABLE "Purchase"
  DROP COLUMN IF EXISTS "purchasePartyId",
  DROP COLUMN IF EXISTS "purchaseVendorId",
  DROP COLUMN IF EXISTS "vendorNameSnapshot";

DROP TABLE IF EXISTS "PurchaseVendor" CASCADE;
DROP TABLE IF EXISTS "PurchaseParty" CASCADE;
DROP TABLE "_purchase_supplier_legacy";

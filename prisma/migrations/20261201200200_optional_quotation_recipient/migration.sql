ALTER TABLE "Quotation"
    ALTER COLUMN "customerName" DROP NOT NULL,
    ADD COLUMN "supplierId" TEXT,
    ADD COLUMN "recipientType" TEXT NOT NULL DEFAULT 'NONE';

UPDATE "Quotation"
SET "recipientType" = 'CUSTOMER'
WHERE "customerId" IS NOT NULL OR "customerName" IS NOT NULL;

CREATE INDEX "Quotation_supplierId_idx" ON "Quotation"("supplierId");

ALTER TABLE "Quotation"
ADD CONSTRAINT "Quotation_supplierId_fkey"
FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

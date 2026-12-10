-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "productNameSnapshot" TEXT,
ADD COLUMN     "purchaseProductVariantId" TEXT,
ADD COLUMN     "variantLabelSnapshot" TEXT,
ADD COLUMN     "weightPerUnitKg" DECIMAL(12,3);

-- AlterTable
ALTER TABLE "WireSize" ADD COLUMN     "defaultSaleRate" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "PurchaseProduct" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseProductVariant" (
    "id" TEXT NOT NULL,
    "purchaseProductId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "weightPerUnitKg" DECIMAL(12,3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseProduct_name_key" ON "PurchaseProduct"("name");

-- CreateIndex
CREATE INDEX "PurchaseProduct_category_idx" ON "PurchaseProduct"("category");

-- CreateIndex
CREATE INDEX "PurchaseProduct_isActive_idx" ON "PurchaseProduct"("isActive");

-- CreateIndex
CREATE INDEX "PurchaseProduct_sortOrder_idx" ON "PurchaseProduct"("sortOrder");

-- CreateIndex
CREATE INDEX "PurchaseProductVariant_purchaseProductId_idx" ON "PurchaseProductVariant"("purchaseProductId");

-- CreateIndex
CREATE INDEX "PurchaseProductVariant_unit_idx" ON "PurchaseProductVariant"("unit");

-- CreateIndex
CREATE INDEX "PurchaseProductVariant_isActive_idx" ON "PurchaseProductVariant"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseProductVariant_purchaseProductId_label_key" ON "PurchaseProductVariant"("purchaseProductId", "label");

-- CreateIndex
CREATE INDEX "PurchaseItem_purchaseProductVariantId_idx" ON "PurchaseItem"("purchaseProductVariantId");

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseProductVariantId_fkey" FOREIGN KEY ("purchaseProductVariantId") REFERENCES "PurchaseProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseProductVariant" ADD CONSTRAINT "PurchaseProductVariant_purchaseProductId_fkey" FOREIGN KEY ("purchaseProductId") REFERENCES "PurchaseProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN "tradeInCredit" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN "salvageEntryId" TEXT;

-- CreateTable
CREATE TABLE "SalvageEntry" (
    "id" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "creditAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "recoveredKg" DECIMAL(14,3),
    "saleId" TEXT,
    "wireSizeId" TEXT,
    "warehouseId" TEXT,
    "createdById" TEXT,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalvageEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecoveredMaterialMovement" (
    "id" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "movementType" TEXT NOT NULL,
    "quantityKg" DECIMAL(14,3) NOT NULL,
    "salvageEntryId" TEXT,
    "performedById" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecoveredMaterialMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryLowStockAlert" (
    "id" TEXT NOT NULL,
    "wireSizeId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "isLow" BOOLEAN NOT NULL DEFAULT false,
    "decision" TEXT,
    "availableMeters" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "triggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryLowStockAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SalvageEntry_sourceType_status_idx" ON "SalvageEntry"("sourceType", "status");
CREATE INDEX "SalvageEntry_material_status_idx" ON "SalvageEntry"("material", "status");
CREATE INDEX "SalvageEntry_saleId_idx" ON "SalvageEntry"("saleId");
CREATE INDEX "SalvageEntry_wireSizeId_idx" ON "SalvageEntry"("wireSizeId");
CREATE INDEX "SalvageEntry_warehouseId_idx" ON "SalvageEntry"("warehouseId");
CREATE INDEX "SalvageEntry_createdAt_idx" ON "SalvageEntry"("createdAt");
CREATE INDEX "RecoveredMaterialMovement_material_createdAt_idx" ON "RecoveredMaterialMovement"("material", "createdAt");
CREATE INDEX "RecoveredMaterialMovement_movementType_idx" ON "RecoveredMaterialMovement"("movementType");
CREATE INDEX "RecoveredMaterialMovement_salvageEntryId_idx" ON "RecoveredMaterialMovement"("salvageEntryId");
CREATE INDEX "InventoryLowStockAlert_isLow_decision_idx" ON "InventoryLowStockAlert"("isLow", "decision");
CREATE UNIQUE INDEX "InventoryLowStockAlert_wireSizeId_warehouseId_key" ON "InventoryLowStockAlert"("wireSizeId", "warehouseId");
CREATE INDEX "StockMovement_salvageEntryId_idx" ON "StockMovement"("salvageEntryId");

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_salvageEntryId_fkey" FOREIGN KEY ("salvageEntryId") REFERENCES "SalvageEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SalvageEntry" ADD CONSTRAINT "SalvageEntry_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SalvageEntry" ADD CONSTRAINT "SalvageEntry_wireSizeId_fkey" FOREIGN KEY ("wireSizeId") REFERENCES "WireSize"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SalvageEntry" ADD CONSTRAINT "SalvageEntry_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SalvageEntry" ADD CONSTRAINT "SalvageEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RecoveredMaterialMovement" ADD CONSTRAINT "RecoveredMaterialMovement_salvageEntryId_fkey" FOREIGN KEY ("salvageEntryId") REFERENCES "SalvageEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RecoveredMaterialMovement" ADD CONSTRAINT "RecoveredMaterialMovement_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InventoryLowStockAlert" ADD CONSTRAINT "InventoryLowStockAlert_wireSizeId_fkey" FOREIGN KEY ("wireSizeId") REFERENCES "WireSize"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InventoryLowStockAlert" ADD CONSTRAINT "InventoryLowStockAlert_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

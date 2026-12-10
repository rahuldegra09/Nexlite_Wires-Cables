ALTER TABLE "WireConfiguration"
ADD COLUMN "isWebsiteVisible" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "SalvageRecoveryBatch" (
    "id" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "recoveredKg" DECIMAL(14,3) NOT NULL,
    "sourceEntryCount" INTEGER NOT NULL,
    "sourceQuantityMeters" DECIMAL(14,3) NOT NULL,
    "notes" TEXT,
    "processedById" TEXT,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalvageRecoveryBatch_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "SalvageEntry"
ADD COLUMN "recoveryBatchId" TEXT;

ALTER TABLE "RecoveredMaterialMovement"
ADD COLUMN "recoveryBatchId" TEXT;

CREATE INDEX "SalvageRecoveryBatch_material_processedAt_idx"
ON "SalvageRecoveryBatch"("material", "processedAt");

CREATE INDEX "SalvageRecoveryBatch_processedById_idx"
ON "SalvageRecoveryBatch"("processedById");

CREATE INDEX "SalvageEntry_recoveryBatchId_idx"
ON "SalvageEntry"("recoveryBatchId");

CREATE UNIQUE INDEX "RecoveredMaterialMovement_recoveryBatchId_key"
ON "RecoveredMaterialMovement"("recoveryBatchId");

ALTER TABLE "SalvageEntry"
ADD CONSTRAINT "SalvageEntry_recoveryBatchId_fkey"
FOREIGN KEY ("recoveryBatchId") REFERENCES "SalvageRecoveryBatch"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SalvageRecoveryBatch"
ADD CONSTRAINT "SalvageRecoveryBatch_processedById_fkey"
FOREIGN KEY ("processedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RecoveredMaterialMovement"
ADD CONSTRAINT "RecoveredMaterialMovement_recoveryBatchId_fkey"
FOREIGN KEY ("recoveryBatchId") REFERENCES "SalvageRecoveryBatch"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

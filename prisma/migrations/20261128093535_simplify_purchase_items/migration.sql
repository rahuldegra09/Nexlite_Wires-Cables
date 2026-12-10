/*
  Warnings:

  - You are about to drop the column `supplierId` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `supplierName` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `itemName` on the `PurchaseItem` table. All the data in the column will be lost.
  - You are about to drop the column `itemType` on the `PurchaseItem` table. All the data in the column will be lost.
  - You are about to drop the column `specification` on the `PurchaseItem` table. All the data in the column will be lost.
  - You are about to drop the column `wireSizeId` on the `PurchaseItem` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Purchase" DROP CONSTRAINT "Purchase_supplierId_fkey";

-- DropForeignKey
ALTER TABLE "PurchaseItem" DROP CONSTRAINT "PurchaseItem_wireSizeId_fkey";

-- DropIndex
DROP INDEX "Purchase_supplierId_idx";

-- DropIndex
DROP INDEX "PurchaseItem_itemType_idx";

-- DropIndex
DROP INDEX "PurchaseItem_wireSizeId_idx";

-- AlterTable
ALTER TABLE "Purchase" DROP COLUMN "supplierId",
DROP COLUMN "supplierName";

-- AlterTable
ALTER TABLE "PurchaseItem" DROP COLUMN "itemName",
DROP COLUMN "itemType",
DROP COLUMN "specification",
DROP COLUMN "wireSizeId",
ADD COLUMN     "materialType" TEXT NOT NULL DEFAULT 'PVC';

-- CreateIndex
CREATE INDEX "PurchaseItem_materialType_idx" ON "PurchaseItem"("materialType");

/*
  Warnings:

  - You are about to drop the column `balanceDue` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `discount` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `paymentMethod` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `purchaseNumber` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `totalAmount` on the `Purchase` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `PurchaseItem` table. All the data in the column will be lost.
  - You are about to drop the column `unitPrice` on the `PurchaseItem` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `PurchaseItem` table. All the data in the column will be lost.
  - Added the required column `supplierName` to the `Purchase` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unitRate` to the `PurchaseItem` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Purchase" DROP CONSTRAINT "Purchase_supplierId_fkey";

-- DropIndex
DROP INDEX "Purchase_purchaseNumber_key";

-- DropIndex
DROP INDEX "PurchaseItem_itemName_idx";

-- AlterTable
ALTER TABLE "Purchase" DROP COLUMN "balanceDue",
DROP COLUMN "discount",
DROP COLUMN "paymentMethod",
DROP COLUMN "purchaseNumber",
DROP COLUMN "totalAmount",
ADD COLUMN     "supplierName" TEXT NOT NULL,
ALTER COLUMN "supplierId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PurchaseItem" DROP COLUMN "notes",
DROP COLUMN "unitPrice",
DROP COLUMN "updatedAt",
ADD COLUMN     "unitRate" DECIMAL(14,2) NOT NULL,
ALTER COLUMN "itemType" SET DEFAULT 'OTHER';

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "partyGstin" TEXT,
ADD COLUMN     "partyPhone" TEXT,
ADD COLUMN     "purchasePartyId" TEXT,
ADD COLUMN     "purchaseType" TEXT NOT NULL DEFAULT 'REGULAR';

-- CreateTable
CREATE TABLE "PurchaseParty" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "gstNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseParty_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PurchaseParty_name_idx" ON "PurchaseParty"("name");

-- CreateIndex
CREATE INDEX "PurchaseParty_gstNumber_idx" ON "PurchaseParty"("gstNumber");

-- CreateIndex
CREATE INDEX "PurchaseParty_phone_idx" ON "PurchaseParty"("phone");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_purchasePartyId_fkey" FOREIGN KEY ("purchasePartyId") REFERENCES "PurchaseParty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

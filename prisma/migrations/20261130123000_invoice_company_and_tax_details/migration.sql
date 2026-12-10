ALTER TABLE "Supplier" ADD COLUMN "gstin" TEXT;
ALTER TABLE "Customer" ADD COLUMN "gstin" TEXT;
ALTER TABLE "Customer" ADD COLUMN "state" TEXT;
ALTER TABLE "Customer" ADD COLUMN "postalCode" TEXT;

CREATE UNIQUE INDEX "Supplier_gstin_key" ON "Supplier"("gstin");
CREATE UNIQUE INDEX "Customer_gstin_key" ON "Customer"("gstin");

CREATE TABLE "CompanyProfile" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "companyName" TEXT,
    "legalName" TEXT,
    "gstin" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postalCode" TEXT,
    "declaration" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CompanyProfile_gstin_key" ON "CompanyProfile"("gstin");

ALTER TABLE "Sale"
    ADD COLUMN "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "billToGstin" TEXT,
    ADD COLUMN "billToAddress" TEXT,
    ADD COLUMN "billToCity" TEXT,
    ADD COLUMN "billToState" TEXT,
    ADD COLUMN "billToPostalCode" TEXT,
    ADD COLUMN "shipToName" TEXT,
    ADD COLUMN "shipToGstin" TEXT,
    ADD COLUMN "shipToAddress" TEXT,
    ADD COLUMN "shipToCity" TEXT,
    ADD COLUMN "shipToState" TEXT,
    ADD COLUMN "shipToPostalCode" TEXT,
    ADD COLUMN "deliveryNote" TEXT,
    ADD COLUMN "paymentTerms" TEXT,
    ADD COLUMN "referenceNumber" TEXT,
    ADD COLUMN "referenceDate" TIMESTAMP(3),
    ADD COLUMN "otherReferences" TEXT,
    ADD COLUMN "buyerOrderNumber" TEXT,
    ADD COLUMN "buyerOrderDate" TIMESTAMP(3),
    ADD COLUMN "dispatchDocNumber" TEXT,
    ADD COLUMN "deliveryNoteDate" TIMESTAMP(3),
    ADD COLUMN "dispatchDate" TIMESTAMP(3),
    ADD COLUMN "dispatchedThrough" TEXT,
    ADD COLUMN "destination" TEXT,
    ADD COLUMN "deliveryTerms" TEXT;

ALTER TABLE "SaleItem"
    ADD COLUMN "hsnCode" TEXT,
    ADD COLUMN "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "taxableValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "cgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "sgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "igstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

UPDATE "SaleItem" SET "taxableValue" = "lineTotal";

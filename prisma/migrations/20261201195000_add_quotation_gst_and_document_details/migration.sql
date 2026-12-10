ALTER TABLE "Quotation"
    ADD COLUMN "customerGstin" TEXT,
    ADD COLUMN "customerAddress" TEXT,
    ADD COLUMN "customerCity" TEXT,
    ADD COLUMN "customerState" TEXT,
    ADD COLUMN "customerPostalCode" TEXT,
    ADD COLUMN "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "taxKind" TEXT,
    ADD COLUMN "termsAndConditions" TEXT,
    ADD COLUMN "sellerCompanyName" TEXT,
    ADD COLUMN "sellerLegalName" TEXT,
    ADD COLUMN "sellerGstin" TEXT,
    ADD COLUMN "sellerPhone" TEXT,
    ADD COLUMN "sellerEmail" TEXT,
    ADD COLUMN "sellerAddress" TEXT,
    ADD COLUMN "sellerCity" TEXT,
    ADD COLUMN "sellerState" TEXT,
    ADD COLUMN "sellerPostalCode" TEXT,
    ADD COLUMN "sellerDeclaration" TEXT;

ALTER TABLE "QuotationItem"
    ADD COLUMN "hsnCode" TEXT,
    ADD COLUMN "taxableValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "cgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "sgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "igstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    ADD COLUMN "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

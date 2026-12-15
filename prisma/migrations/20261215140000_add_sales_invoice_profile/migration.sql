CREATE TABLE "SalesInvoiceProfile" (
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
    CONSTRAINT "SalesInvoiceProfile_pkey" PRIMARY KEY ("id")
);

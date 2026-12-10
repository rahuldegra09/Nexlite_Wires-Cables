CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "designation" TEXT,
    "department" TEXT,
    "joiningDate" DATE,
    "photoUrl" TEXT,
    "monthlySalary" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SalaryRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "baseSalary" DECIMAL(14,2) NOT NULL,
    "allowances" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netSalary" DECIMAL(14,2) NOT NULL,
    "amountPaid" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentMethod" TEXT,
    "reference" TEXT,
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SalaryPayment" (
    "id" TEXT NOT NULL,
    "salaryRecordId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMethod" TEXT,
    "reference" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalaryPayment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Employee_status_fullName_idx" ON "Employee"("status", "fullName");
CREATE INDEX "Employee_email_idx" ON "Employee"("email");
CREATE UNIQUE INDEX "SalaryRecord_employeeId_month_key" ON "SalaryRecord"("employeeId", "month");
CREATE INDEX "SalaryRecord_month_status_idx" ON "SalaryRecord"("month", "status");
CREATE INDEX "SalaryRecord_employeeId_idx" ON "SalaryRecord"("employeeId");
CREATE INDEX "SalaryPayment_salaryRecordId_paidAt_idx" ON "SalaryPayment"("salaryRecordId", "paidAt");

ALTER TABLE "SalaryRecord"
ADD CONSTRAINT "SalaryRecord_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SalaryPayment"
ADD CONSTRAINT "SalaryPayment_salaryRecordId_fkey"
FOREIGN KEY ("salaryRecordId") REFERENCES "SalaryRecord"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

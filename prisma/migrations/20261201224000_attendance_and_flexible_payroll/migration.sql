ALTER TABLE "Employee"
    ALTER COLUMN "monthlySalary" DROP NOT NULL,
    ADD COLUMN "payType" TEXT NOT NULL DEFAULT 'MONTHLY',
    ADD COLUMN "dailyRate" DECIMAL(12,2),
    ADD COLUMN "overtimeHourlyRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN "weeklyOffDay" TEXT NOT NULL DEFAULT 'SUNDAY';

ALTER TABLE "SalaryRecord"
    ADD COLUMN "payType" TEXT NOT NULL DEFAULT 'MONTHLY',
    ADD COLUMN "rateSnapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "elapsedScheduledDays" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "paidDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
    ADD COLUMN "regularPay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "attendanceDeduction" DECIMAL(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN "overtimeHours" DECIMAL(7,2) NOT NULL DEFAULT 0,
    ADD COLUMN "overtimeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

UPDATE "SalaryRecord"
SET
    "rateSnapshot" = "baseSalary",
    "regularPay" = "baseSalary";

ALTER TABLE "SalaryPayment"
ADD COLUMN "paymentType" TEXT NOT NULL DEFAULT 'PAYOUT';

CREATE TABLE "AttendanceRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "overtimeHours" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "overtimeRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "overtimeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AttendanceRecord_employeeId_date_key"
ON "AttendanceRecord"("employeeId", "date");
CREATE INDEX "AttendanceRecord_date_status_idx"
ON "AttendanceRecord"("date", "status");
CREATE INDEX "AttendanceRecord_employeeId_date_idx"
ON "AttendanceRecord"("employeeId", "date");

ALTER TABLE "AttendanceRecord"
ADD CONSTRAINT "AttendanceRecord_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

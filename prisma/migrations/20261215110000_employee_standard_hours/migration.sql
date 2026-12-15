ALTER TABLE "Employee"
ADD COLUMN "standardHoursPerDay" DECIMAL(4,2) NOT NULL DEFAULT 8;

ALTER TABLE "AttendanceRecord"
ADD COLUMN "standardHoursPerDaySnapshot" DECIMAL(4,2);

UPDATE "AttendanceRecord"
SET "standardHoursPerDaySnapshot" = 8
WHERE "standardHoursPerDaySnapshot" IS NULL;

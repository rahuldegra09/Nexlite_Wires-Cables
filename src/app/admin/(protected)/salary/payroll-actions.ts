"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import {
  currentLocalDate,
  getAttendanceData as loadAttendanceData,
  getSalaryRegisterData,
  parseDateKey,
  parseMonthKey,
  scheduledWorkdays,
} from "./data";

const MAX_AMOUNT_CENTS = 99_999_999_999;

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseMoney(value: string, label: string, required = false) {
  if (!value && !required) return 0;
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) {
    throw new Error(`${label} must be a valid amount with up to 2 decimals.`);
  }
  const cents = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_AMOUNT_CENTS) {
    throw new Error(`${label} is outside the allowed range.`);
  }
  if (required && cents === 0) throw new Error(`${label} must be greater than zero.`);
  return cents;
}

function parseHours(value: string, label = "Overtime hours") {
  if (!value) return 0;
  if (!/^(?:\d{1,2})(?:\.\d{1,2})?$/.test(value)) {
    throw new Error(`${label} must be a valid number.`);
  }
  const hundredths = Math.round(Number(value) * 100);
  if (hundredths < 0 || hundredths > 2400) {
    throw new Error(`${label} must be between 0 and 24.`);
  }
  return hundredths;
}

function amountString(cents: number) {
  return (cents / 100).toFixed(2);
}

function hoursString(hundredths: number) {
  return (hundredths / 100).toFixed(2);
}

function storedCents(value: { toString(): string } | null) {
  if (value === null) return 0;
  const cents = Math.round(Number(value.toString()) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error("Stored amount is outside the supported range.");
  }
  return cents;
}

function storedHours(value: { toString(): string }) {
  const hours = Math.round(Number(value.toString()) * 100);
  if (!Number.isSafeInteger(hours) || hours < 0 || hours > 2400) {
    throw new Error("Stored hours are invalid.");
  }
  return hours;
}

function paymentStatus(
  netCents: number,
  paidCents: number,
  openingBalanceCents = 0,
) {
  const closingBalanceCents = openingBalanceCents + netCents - paidCents;
  if (closingBalanceCents < 0) return "ADVANCE";
  if (closingBalanceCents === 0 && openingBalanceCents + netCents > 0) {
    return "PAID";
  }
  return paidCents > 0 ? "PARTIAL" : "UNPAID";
}

function monthBounds(month: Date) {
  return {
    start: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1)),
    end: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)),
    next: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)),
  };
}

function elapsedDaysForMonth(start: Date, end: Date) {
  const today = currentLocalDate();
  if (start > today) return new Date(start.getTime() - 86_400_000);
  return end < today ? end : today;
}

function attendancePaidDays(
  status: string,
  workedHours: { toString(): string } | null,
  standardHoursPerDay: { toString(): string } | null,
) {
  if (workedHours !== null) {
    const hoursHundredths = storedHours(workedHours);
    const targetHundredths =
      standardHoursPerDay === null ? 800 : storedHours(standardHoursPerDay);
    if (hoursHundredths >= targetHundredths) return 100;
    if (hoursHundredths >= targetHundredths / 2) return 50;
    return 0;
  }
  if (status === "PRESENT" || status === "PAID_LEAVE") return 100;
  if (status === "HALF_DAY") return 50;
  return 0;
}

function attendanceStatusForHours(
  workedHoursHundredths: number,
  standardHoursHundredths: number,
) {
  if (workedHoursHundredths >= standardHoursHundredths) return "PRESENT";
  if (workedHoursHundredths >= standardHoursHundredths / 2) return "HALF_DAY";
  return "ABSENT";
}

function currentEmployeeRateCents(employee: {
  payType: string;
  monthlySalary: { toString(): string } | null;
  dailyRate: { toString(): string } | null;
}) {
  const rate =
    employee.payType === "DAILY" ? employee.dailyRate : employee.monthlySalary;
  if (!rate) {
    throw new Error("This employee is missing their salary or daily rate.");
  }
  return storedCents(rate);
}

export async function getSalaryRegister(month: string) {
  await requirePermission("salary.payroll.view");
  return getSalaryRegisterData(month);
}

export async function createMonthlyPayroll(month: string) {
  const actor = await requirePermission("salary.payroll.create");
  const monthDate = parseMonthKey(month);
  const { start, end, next } = monthBounds(monthDate);
  const [employees, attendance, priorBalances] = await Promise.all([
    prisma.employee.findMany({
      where: {
        OR: [
          { status: "ACTIVE" },
          { attendanceRecords: { some: { date: { gte: start, lt: next } } } },
          { salaryRecords: { some: { month: monthDate } } },
        ],
      },
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        status: true,
        payType: true,
        monthlySalary: true,
        dailyRate: true,
        weeklyOffDay: true,
        joiningDate: true,
        attendanceRecords: {
          where: { date: { gte: start, lt: next } },
          select: {
            date: true,
            status: true,
            overtimeHours: true,
            overtimeAmount: true,
            standardHoursPerDaySnapshot: true,
          },
        },
        salaryRecords: {
          where: { month: monthDate },
          select: {
            id: true,
            payType: true,
            rateSnapshot: true,
            baseSalary: true,
            allowances: true,
            deductions: true,
            amountPaid: true,
          },
        },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: { date: { gte: start, lt: next } },
      select: {
        employeeId: true,
        date: true,
        status: true,
        workedHours: true,
        standardHoursPerDaySnapshot: true,
        overtimeHours: true,
        overtimeAmount: true,
      },
    }),
    prisma.salaryRecord.groupBy({
      by: ["employeeId"],
      where: { month: { lt: monthDate } },
      _sum: { netSalary: true, amountPaid: true },
    }),
  ]);
  const openingBalanceByEmployee = new Map(
    priorBalances.map((balance) => [
      balance.employeeId,
      storedCents(balance._sum.netSalary) -
        storedCents(balance._sum.amountPaid),
    ]),
  );
  const attendanceByEmployee = new Map<string, typeof attendance>();
  for (const entry of attendance) {
    const entries = attendanceByEmployee.get(entry.employeeId) ?? [];
    entries.push(entry);
    attendanceByEmployee.set(entry.employeeId, entries);
  }
  const elapsedEnd = elapsedDaysForMonth(start, end);

  const result = await prisma.$transaction(async (tx) => {
    let created = 0;
    for (const employee of employees) {
      const current = await tx.salaryRecord.findUnique({
        where: {
          employeeId_month: { employeeId: employee.id, month: monthDate },
        },
      });
      const snapshotPayType = current?.payType ?? employee.payType;
      const snapshotRate = current
        ? storedCents(current.rateSnapshot)
        : currentEmployeeRateCents(employee);
      const snapshotValue = current
        ? storedCents(current.baseSalary)
        : snapshotRate;
      const joiningDate =
        employee.joiningDate && employee.joiningDate > start
          ? employee.joiningDate
          : start;
      const scheduledDays =
        joiningDate <= end
          ? scheduledWorkdays(joiningDate, end, employee.weeklyOffDay)
          : 0;
      const monthlyWorkdays = scheduledWorkdays(
        start,
        end,
        employee.weeklyOffDay,
      );
      const elapsedEndForEmployee =
        elapsedEnd < joiningDate
          ? new Date(joiningDate.getTime() - 86_400_000)
          : elapsedEnd;
      const elapsedScheduledDays =
        elapsedEndForEmployee >= joiningDate
          ? scheduledWorkdays(
              joiningDate,
              elapsedEndForEmployee,
              employee.weeklyOffDay,
            )
          : 0;
      const rows = (attendanceByEmployee.get(employee.id) ?? []).filter(
        (row) => row.date >= joiningDate,
      );
      const paidDaysHundredths = rows.reduce(
        (sum, row) =>
          sum +
          attendancePaidDays(
            row.status,
            row.workedHours,
            row.standardHoursPerDaySnapshot,
          ),
        0,
      );
      const overtimeHundredths = rows.reduce(
        (sum, row) => sum + storedHours(row.overtimeHours),
        0,
      );
      const overtimeCents = rows.reduce(
        (sum, row) => sum + storedCents(row.overtimeAmount),
        0,
      );

      const regularPayCents =
        snapshotPayType === "MONTHLY"
          ? monthlyWorkdays > 0
            ? Math.round(
                (snapshotRate *
                  Math.min(paidDaysHundredths, monthlyWorkdays * 100)) /
                  (monthlyWorkdays * 100),
              )
            : 0
          : Math.round((snapshotRate * paidDaysHundredths) / 100);
      const expectedToDateCents =
        snapshotPayType === "MONTHLY" && monthlyWorkdays > 0
          ? Math.round(
              (snapshotRate * elapsedScheduledDays) / monthlyWorkdays,
            )
          : regularPayCents;
      const attendanceDeductionCents = Math.max(
        expectedToDateCents - regularPayCents,
        0,
      );
      const allowancesCents = current ? storedCents(current.allowances) : 0;
      const deductionsCents = current ? storedCents(current.deductions) : 0;
      const earningsCents =
        regularPayCents + overtimeCents + allowancesCents;
      if (deductionsCents > earningsCents) {
        throw new Error(
          `${employee.fullName}: deductions exceed earnings after attendance updates. Adjust the deductions first.`,
        );
      }
      const netCents = earningsCents - deductionsCents;
      if (netCents > MAX_AMOUNT_CENTS) {
        throw new Error(`${employee.fullName}: net salary exceeds the supported amount.`);
      }
      const amountPaidCents = current ? storedCents(current.amountPaid) : 0;
      const openingBalanceCents =
        openingBalanceByEmployee.get(employee.id) ?? 0;
      const data = {
        payType: snapshotPayType,
        rateSnapshot: amountString(snapshotRate),
        baseSalary: amountString(snapshotValue),
        scheduledDays,
        elapsedScheduledDays,
        paidDays: amountString(paidDaysHundredths),
        regularPay: amountString(regularPayCents),
        attendanceDeduction: amountString(attendanceDeductionCents),
        overtimeHours: hoursString(overtimeHundredths),
        overtimeAmount: amountString(overtimeCents),
        netSalary: amountString(netCents),
        status: paymentStatus(
          netCents,
          amountPaidCents,
          openingBalanceCents,
        ),
      };

      if (current) {
        const updated = await tx.salaryRecord.updateMany({
          where: {
            id: current.id,
            amountPaid: current.amountPaid,
            netSalary: current.netSalary,
            rateSnapshot: current.rateSnapshot,
          },
          data,
        });
        if (updated.count !== 1) {
          throw new Error(
            `${employee.fullName}: salary data changed while recalculating. Refresh and retry.`,
          );
        }
      } else {
        await tx.salaryRecord.create({
          data: {
            employeeId: employee.id,
            month: monthDate,
            ...data,
            allowances: "0.00",
            deductions: "0.00",
            amountPaid: "0.00",
          },
        });
        created += 1;
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "RECALCULATE_SALARY_PAYROLL",
        entityType: "SALARY_REGISTER",
        details: { month, employees: employees.length, created },
      },
    });
    return { created, updated: employees.length - created };
  });

  revalidatePath("/admin/salary");
  return result;
}

export async function updateSalaryRecord(
  recordId: string,
  formData: FormData,
) {
  const actor = await requirePermission("salary.payroll.edit");
  if (!recordId) throw new Error("Salary record not found.");
  const allowancesCents = parseMoney(
    formText(formData, "allowances"),
    "Other earnings",
  );
  const deductionsCents = parseMoney(
    formText(formData, "deductions"),
    "Other deductions",
  );
  const notes = formText(formData, "notes");
  if (notes.length > 1000) throw new Error("Salary notes are too long.");

  const current = await prisma.salaryRecord.findUnique({
    where: { id: recordId },
  });
  if (!current) throw new Error("Salary record not found.");
  const earningsCents =
    storedCents(current.regularPay) +
    storedCents(current.overtimeAmount) +
    allowancesCents;
  if (deductionsCents > earningsCents) {
    throw new Error("Deductions cannot exceed current earnings.");
  }
  const netCents = earningsCents - deductionsCents;
  if (netCents > MAX_AMOUNT_CENTS) {
    throw new Error("Net salary exceeds the supported amount.");
  }

  const prior = await prisma.salaryRecord.aggregate({
    where: {
      employeeId: current.employeeId,
      month: { lt: current.month },
    },
    _sum: { netSalary: true, amountPaid: true },
  });
  const openingBalanceCents =
    storedCents(prior._sum.netSalary) - storedCents(prior._sum.amountPaid);
  const result = await prisma.salaryRecord.updateMany({
    where: {
      id: recordId,
      netSalary: current.netSalary,
      amountPaid: current.amountPaid,
      allowances: current.allowances,
      deductions: current.deductions,
    },
    data: {
      allowances: amountString(allowancesCents),
      deductions: amountString(deductionsCents),
      netSalary: amountString(netCents),
      status: paymentStatus(
        netCents,
        storedCents(current.amountPaid),
        openingBalanceCents,
      ),
      notes: notes || null,
    },
  });
  if (result.count !== 1) {
    throw new Error("This salary record changed. Refresh and try again.");
  }

  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "UPDATE_SALARY_RECORD",
      entityType: "SALARY_RECORD",
      entityId: recordId,
    },
  });
  revalidatePath("/admin/salary");
  return { success: true };
}

export async function recordSalaryPayment(
  employeeId: string,
  month: string,
  formData: FormData,
) {
  const actor = await requirePermission("salary.payroll.pay");
  const monthDate = parseMonthKey(month);
  const amountCents = parseMoney(
    formText(formData, "amount"),
    "Payment amount",
    true,
  );
  const paymentType = formText(formData, "paymentType") || "PAYOUT";
  const paymentMethod = formText(formData, "paymentMethod");
  const reference = formText(formData, "reference");
  const notes = formText(formData, "notes");
  const paidAt = parseDateKey(formText(formData, "paidAt"));

  if (!["ADVANCE", "PAYOUT"].includes(paymentType)) {
    throw new Error("Choose whether this is an advance or salary payout.");
  }
  if (
    paymentMethod &&
    !["BANK_TRANSFER", "UPI", "CASH", "CHEQUE"].includes(paymentMethod)
  ) {
    throw new Error("Choose a valid payment method.");
  }
  if (paidAt > currentLocalDate()) {
    throw new Error("Payment date cannot be in the future.");
  }
  if (reference.length > 100 || notes.length > 500) {
    throw new Error("Payment details are too long.");
  }

  const payment = await prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        payType: true,
        monthlySalary: true,
        dailyRate: true,
      },
    });
    if (!employee) throw new Error("Employee not found.");
    const rate = currentEmployeeRateCents(employee);
    const current = await tx.salaryRecord.upsert({
      where: {
        employeeId_month: { employeeId, month: monthDate },
      },
      create: {
        employeeId,
        month: monthDate,
        payType: employee.payType,
        rateSnapshot: amountString(rate),
        baseSalary: amountString(rate),
        netSalary: "0.00",
        status: "ADVANCE",
      },
      update: {},
      select: {
        id: true,
        netSalary: true,
        amountPaid: true,
      },
    });
    const prior = await tx.salaryRecord.aggregate({
      where: {
        employeeId,
        month: { lt: monthDate },
      },
      _sum: { netSalary: true, amountPaid: true },
    });
    const openingBalanceCents =
      storedCents(prior._sum.netSalary) -
      storedCents(prior._sum.amountPaid);
    const paidCents = storedCents(current.amountPaid);
    const netCents = storedCents(current.netSalary);
    const newPaidCents = paidCents + amountCents;
    if (newPaidCents > MAX_AMOUNT_CENTS) {
      throw new Error("Total payments exceed the supported amount.");
    }
    const updated = await tx.salaryRecord.updateMany({
      where: {
        id: current.id,
        amountPaid: current.amountPaid,
        netSalary: current.netSalary,
      },
      data: {
        amountPaid: { increment: amountString(amountCents) },
        status: paymentStatus(
          netCents,
          newPaidCents,
          openingBalanceCents,
        ),
        paymentMethod: paymentMethod || null,
        reference: reference || null,
        paidAt,
      },
    });
    if (updated.count !== 1) {
      throw new Error("This salary record changed. Refresh and try again.");
    }
    const createdPayment = await tx.salaryPayment.create({
      data: {
        salaryRecordId: current.id,
        paymentType,
        amount: amountString(amountCents),
        paymentMethod: paymentMethod || null,
        reference: reference || null,
        notes: notes || null,
        paidAt,
      },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action:
          paymentType === "ADVANCE"
            ? "RECORD_SALARY_ADVANCE"
            : "RECORD_SALARY_PAYOUT",
        entityType: "SALARY_RECORD",
        entityId: current.id,
        details: { paymentId: createdPayment.id },
      },
    });
    return createdPayment;
  });

  revalidatePath("/admin/salary");
  return { paymentId: payment.id };
}

export async function getAttendanceForDate(day: string) {
  await requirePermission("salary.attendance.view");
  const parsedDate = parseDateKey(day);
  if (parsedDate > currentLocalDate()) {
    throw new Error("Attendance cannot be entered for a future date.");
  }
  return loadAttendanceData(day);
}

export async function getAttendanceHistory(month: string) {
  await requirePermission("salary.attendance.view");
  const monthDate = parseMonthKey(month);
  if (monthDate > currentLocalDate()) {
    throw new Error("Attendance history is only available through the current month.");
  }
  const nextMonth = new Date(
    Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1),
  );
  const records = await prisma.attendanceRecord.findMany({
    where: {
      date: { gte: monthDate, lt: nextMonth },
    },
    orderBy: [{ date: "desc" }, { employee: { fullName: "asc" } }],
    select: {
      id: true,
      date: true,
      status: true,
      workedHours: true,
      standardHoursPerDaySnapshot: true,
      overtimeHours: true,
      overtimeRate: true,
      overtimeAmount: true,
      notes: true,
      employee: {
        select: {
          id: true,
          fullName: true,
          designation: true,
          department: true,
          photoUrl: true,
        },
      },
    },
  });
  return {
    month,
    rows: records.map((record) => ({
      id: record.id,
      date: record.date.toISOString().slice(0, 10),
      status: record.status,
      workedHours:
        record.workedHours === null ? null : Number(record.workedHours),
      standardHoursPerDay:
        record.standardHoursPerDaySnapshot === null
          ? null
          : Number(record.standardHoursPerDaySnapshot),
      overtimeHours: Number(record.overtimeHours),
      overtimeRate: Number(record.overtimeRate),
      overtimeAmount: Number(record.overtimeAmount),
      notes: record.notes,
      employee: record.employee,
    })),
  };
}

export async function saveAttendance(
  day: string,
  entries: {
    employeeId: string;
    status: string;
    workedHours?: string;
    overtimeHours: string;
    notes: string;
  }[],
) {
  const actor = await requirePermission("salary.attendance.edit");
  const attendanceDate = parseDateKey(day);
  if (attendanceDate > currentLocalDate()) {
    throw new Error("Attendance cannot be entered for a future date.");
  }
  if (!Array.isArray(entries) || entries.length > 500) {
    throw new Error("Invalid attendance list.");
  }
  const allowedStatuses = [
    "PRESENT",
    "HALF_DAY",
    "ABSENT",
    "PAID_LEAVE",
    "UNPAID_LEAVE",
    "OFF",
  ];
  const ids = new Set<string>();
  const parsedEntries = entries.map((entry) => {
    if (
      !entry ||
      typeof entry.employeeId !== "string" ||
      ids.has(entry.employeeId)
    ) {
      throw new Error("Attendance list contains an invalid employee.");
    }
    ids.add(entry.employeeId);
    if (
      entry.workedHours !== undefined &&
      typeof entry.workedHours !== "string"
    ) {
      throw new Error("Worked hours must be a valid number.");
    }
    const workedHours =
      typeof entry.workedHours === "string" && entry.workedHours.trim()
        ? parseHours(entry.workedHours.trim(), "Worked hours")
        : null;
    const status = entry.status;
    if (!allowedStatuses.includes(status)) {
      throw new Error("Select an attendance status for every employee.");
    }
    const overtimeHours =
      workedHours === null ? parseHours(entry.overtimeHours) : 0;
    const notes = typeof entry.notes === "string" ? entry.notes.trim() : "";
    if (notes.length > 500) throw new Error("Attendance notes are too long.");
    return {
      employeeId: entry.employeeId,
      status,
      workedHours,
      overtimeHours,
      notes: notes || null,
    };
  });

  const employees = await prisma.employee.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      standardHoursPerDay: true,
      overtimeHourlyRate: true,
    },
  });
  if (employees.length !== ids.size) {
    throw new Error("Attendance refers to an employee that no longer exists.");
  }
  const savedEntries = await prisma.attendanceRecord.findMany({
    where: { employeeId: { in: [...ids] }, date: attendanceDate },
    select: {
      employeeId: true,
      standardHoursPerDaySnapshot: true,
    },
  });
  const savedStandardHoursByEmployee = new Map(
    savedEntries.map((entry) => [
      entry.employeeId,
      entry.standardHoursPerDaySnapshot === null
        ? null
        : storedHours(entry.standardHoursPerDaySnapshot),
    ]),
  );
  const rateByEmployee = new Map(
    employees.map((employee) => [
      employee.id,
      storedCents(employee.overtimeHourlyRate),
    ]),
  );
  const standardHoursByEmployee = new Map(
    employees.map((employee) => [
      employee.id,
      savedStandardHoursByEmployee.get(employee.id) ??
        storedHours(employee.standardHoursPerDay),
    ]),
  );
  const normalizedEntries = parsedEntries.map((entry) => {
    const standardHoursPerDay =
      standardHoursByEmployee.get(entry.employeeId) ?? 800;
    const status =
      entry.workedHours === null
        ? entry.status
        : attendanceStatusForHours(entry.workedHours, standardHoursPerDay);
    const overtimeHours =
      entry.workedHours === null
        ? entry.overtimeHours
        : Math.max(0, entry.workedHours - standardHoursPerDay);
    if (status === "ABSENT" && overtimeHours > 0) {
      throw new Error("An absent employee cannot have overtime hours.");
    }
    if (status === "OFF" && overtimeHours > 0) {
      throw new Error("Mark an employee present to record overtime on a day off.");
    }
    return {
      ...entry,
      status,
      overtimeHours,
      standardHoursPerDay,
    };
  });
  const result = await prisma.$transaction(async (tx) => {
    for (const entry of normalizedEntries) {
      const overtimeRateCents = rateByEmployee.get(entry.employeeId) ?? 0;
      const overtimeAmountCents = Math.round(
        (entry.overtimeHours * overtimeRateCents) / 100,
      );
      await tx.attendanceRecord.upsert({
        where: {
          employeeId_date: {
            employeeId: entry.employeeId,
            date: attendanceDate,
          },
        },
        create: {
          employeeId: entry.employeeId,
          date: attendanceDate,
          status: entry.status,
          workedHours:
            entry.workedHours === null ? null : hoursString(entry.workedHours),
          standardHoursPerDaySnapshot: hoursString(entry.standardHoursPerDay),
          overtimeHours: hoursString(entry.overtimeHours),
          overtimeRate: amountString(overtimeRateCents),
          overtimeAmount: amountString(overtimeAmountCents),
          notes: entry.notes,
        },
        update: {
          status: entry.status,
          workedHours:
            entry.workedHours === null ? null : hoursString(entry.workedHours),
          standardHoursPerDaySnapshot: hoursString(entry.standardHoursPerDay),
          overtimeHours: hoursString(entry.overtimeHours),
          overtimeRate: amountString(overtimeRateCents),
          overtimeAmount: amountString(overtimeAmountCents),
          notes: entry.notes,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SAVE_DAILY_ATTENDANCE",
        entityType: "ATTENDANCE",
        details: { date: day, employeeCount: parsedEntries.length },
      },
    });
    return { saved: parsedEntries.length };
  });

  revalidatePath("/admin/salary/attendance");
  revalidatePath("/admin/salary");
  return result;
}

import { prisma } from "@/lib/prisma";

const WEEKDAYS = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

export function parseMonthKey(month: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) throw new Error("Choose a valid payroll month.");
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
}

export function parseDateKey(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error("Choose a valid date.");
  }
  const date = new Date(`${day}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== day
  ) {
    throw new Error("Choose a valid date.");
  }
  return date;
}

export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function monthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

export function weekdayKey(date: Date) {
  return WEEKDAYS[date.getUTCDay()];
}

export function currentLocalDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return parseDateKey(`${year}-${month}-${day}`);
}

export function scheduledWorkdays(
  from: Date,
  through: Date,
  weeklyOffDay: string,
) {
  if (through < from) return 0;
  let count = 0;
  for (
    let day = new Date(from);
    day <= through;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    if (weeklyOffDay === "NONE" || weekdayKey(day) !== weeklyOffDay) count += 1;
  }
  return count;
}

function monthBounds(month: Date) {
  const start = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
  const end = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0));
  return { start, end };
}

function elapsedThrough(month: Date, end: Date) {
  const today = currentLocalDate();
  if (month > today) return new Date(month.getTime() - 86_400_000);
  return end < today ? end : today;
}

function serializeEmployee(employee: {
  id: string;
  fullName: string;
  designation: string | null;
  department: string | null;
  photoUrl: string | null;
  payType: string;
  monthlySalary: unknown;
  dailyRate: unknown;
  standardHoursPerDay: unknown;
  overtimeHourlyRate: unknown;
  weeklyOffDay: string;
  status: string;
}) {
  return {
    ...employee,
    monthlySalary:
      employee.monthlySalary === null ? null : Number(employee.monthlySalary),
    dailyRate: employee.dailyRate === null ? null : Number(employee.dailyRate),
    standardHoursPerDay: Number(employee.standardHoursPerDay),
    overtimeHourlyRate: Number(employee.overtimeHourlyRate),
  };
}

function serializeRecord(record: {
  id: string;
  month: Date;
  payType: string;
  rateSnapshot: unknown;
  baseSalary: unknown;
  scheduledDays: number;
  elapsedScheduledDays: number;
  paidDays: unknown;
  regularPay: unknown;
  attendanceDeduction: unknown;
  overtimeHours: unknown;
  overtimeAmount: unknown;
  allowances: unknown;
  deductions: unknown;
  netSalary: unknown;
  amountPaid: unknown;
  status: string;
  notes: string | null;
  payments: {
    id: string;
    amount: unknown;
    paymentType: string;
    paymentMethod: string | null;
    reference: string | null;
    paidAt: Date;
    notes: string | null;
  }[];
}) {
  return {
    id: record.id,
    month: monthKey(record.month),
    payType: record.payType,
    rateSnapshot: Number(record.rateSnapshot),
    baseSalary: Number(record.baseSalary),
    scheduledDays: record.scheduledDays,
    elapsedScheduledDays: record.elapsedScheduledDays,
    paidDays: Number(record.paidDays),
    regularPay: Number(record.regularPay),
    attendanceDeduction: Number(record.attendanceDeduction),
    overtimeHours: Number(record.overtimeHours),
    overtimeAmount: Number(record.overtimeAmount),
    allowances: Number(record.allowances),
    deductions: Number(record.deductions),
    netSalary: Number(record.netSalary),
    amountPaid: Number(record.amountPaid),
    status: record.status,
    notes: record.notes,
    payments: record.payments.map((payment) => ({
      id: payment.id,
      amount: Number(payment.amount),
      paymentType: payment.paymentType,
      paymentMethod: payment.paymentMethod,
      reference: payment.reference,
      paidAt: payment.paidAt.toISOString(),
      notes: payment.notes,
    })),
  };
}

export async function getSalaryRegisterData(month: string) {
  const monthDate = parseMonthKey(month);
  const { start, end } = monthBounds(monthDate);
  const through = elapsedThrough(start, end);
  const nextMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const [employees, records, priorBalances, attendance] = await Promise.all([
    prisma.employee.findMany({
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        designation: true,
        department: true,
        photoUrl: true,
        payType: true,
        monthlySalary: true,
        dailyRate: true,
        standardHoursPerDay: true,
        overtimeHourlyRate: true,
        weeklyOffDay: true,
        status: true,
        joiningDate: true,
      },
    }),
    prisma.salaryRecord.findMany({
      where: { month: monthDate },
      include: {
        payments: {
          orderBy: { paidAt: "desc" },
          select: {
            id: true,
            amount: true,
            paymentType: true,
            paymentMethod: true,
            reference: true,
            paidAt: true,
            notes: true,
          },
        },
      },
    }),
    prisma.salaryRecord.groupBy({
      by: ["employeeId"],
      where: { month: { lt: monthDate } },
      _sum: { netSalary: true, amountPaid: true },
    }),
    prisma.attendanceRecord.findMany({
      where: { date: { gte: start, lt: nextMonth } },
      select: { employeeId: true, date: true },
    }),
  ]);
  const recordsByEmployee = new Map(
    records.map((record) => [record.employeeId, serializeRecord(record)]),
  );
  const openingByEmployee = new Map(
    priorBalances.map((balance) => [
      balance.employeeId,
      Number(balance._sum.netSalary ?? 0) - Number(balance._sum.amountPaid ?? 0),
    ]),
  );
  const attendanceByEmployee = new Map<string, Set<string>>();
  for (const entry of attendance) {
    const dates = attendanceByEmployee.get(entry.employeeId) ?? new Set<string>();
    dates.add(dateKey(entry.date));
    attendanceByEmployee.set(entry.employeeId, dates);
  }

  const rows = employees
    .map((employee) => {
      const record = recordsByEmployee.get(employee.id) ?? null;
      const openingBalance = openingByEmployee.get(employee.id) ?? 0;
      const isVisible =
        employee.status === "ACTIVE" ||
        record !== null ||
        Math.abs(openingBalance) >= 0.01;
      if (!isVisible) return null;

      const joined = employee.joiningDate && employee.joiningDate > start
        ? employee.joiningDate
        : start;
      const scheduledDays =
        joined <= end
          ? scheduledWorkdays(joined, end, employee.weeklyOffDay)
          : 0;
      const elapsedEnd = through < joined ? new Date(joined.getTime() - 86_400_000) : through;
      const elapsedScheduledDays =
        elapsedEnd >= joined
          ? scheduledWorkdays(joined, elapsedEnd, employee.weeklyOffDay)
          : 0;
      const markedDates = attendanceByEmployee.get(employee.id) ?? new Set<string>();
      let unmarkedDays = 0;
      if (elapsedEnd >= joined) {
        for (
          let day = new Date(joined);
          day <= elapsedEnd;
          day.setUTCDate(day.getUTCDate() + 1)
        ) {
          if (
            (employee.weeklyOffDay === "NONE" ||
              weekdayKey(day) !== employee.weeklyOffDay) &&
            !markedDates.has(dateKey(day))
          ) {
            unmarkedDays += 1;
          }
        }
      }

      return {
        employee: serializeEmployee(employee),
        record,
        openingBalance,
        closingBalance:
          openingBalance +
          (record?.netSalary ?? 0) -
          (record?.amountPaid ?? 0),
        scheduledDays,
        elapsedScheduledDays,
        unmarkedDays,
      };
    })
    .filter((row) => row !== null);

  return { month, rows };
}

export async function getAttendanceData(day: string) {
  const date = parseDateKey(day);
  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE" },
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      fullName: true,
      designation: true,
      department: true,
      photoUrl: true,
      payType: true,
      monthlySalary: true,
      dailyRate: true,
      standardHoursPerDay: true,
      overtimeHourlyRate: true,
      weeklyOffDay: true,
    },
  });
  const entries = await prisma.attendanceRecord.findMany({
    where: { date },
    select: {
      employeeId: true,
      status: true,
      workedHours: true,
      standardHoursPerDaySnapshot: true,
      overtimeHours: true,
      notes: true,
    },
  });
  const entriesByEmployee = new Map(
    entries.map((entry) => [entry.employeeId, entry]),
  );
  const isWeekdayOff = weekdayKey(date);
  const isToday = dateKey(date) === dateKey(currentLocalDate());

  return {
    date: day,
    rows: employees.map((employee) => {
      const entry = entriesByEmployee.get(employee.id);
      return {
        employee: serializeEmployee({
          ...employee,
          standardHoursPerDay:
            entry?.standardHoursPerDaySnapshot ?? employee.standardHoursPerDay,
          status: "ACTIVE",
        }),
        status:
          entry?.status ??
          (employee.weeklyOffDay === isWeekdayOff
            ? "OFF"
            : isToday
              ? "PRESENT"
              : ""),
        workedHours:
          entry?.workedHours !== null && entry?.workedHours !== undefined
            ? Number(entry.workedHours).toString()
            : !entry && isToday && employee.weeklyOffDay !== isWeekdayOff
              ? Number(employee.standardHoursPerDay).toString()
              : "",
        overtimeHours: entry ? Number(entry.overtimeHours) : 0,
        notes: entry?.notes ?? "",
      };
    }),
  };
}

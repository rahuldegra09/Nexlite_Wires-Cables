"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import {
  completeSubmission,
  findCompletedSubmission,
  getSubmissionId,
  registerSubmission,
} from "@/lib/submission-idempotency";

const MAX_AMOUNT_CENTS = 99_999_999_999;
const WEEKDAYS = [
  "NONE",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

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

function amountString(cents: number) {
  return (cents / 100).toFixed(2);
}

function validOptionalDate(value: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Enter a valid joining date.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Enter a valid joining date.");
  }
  return date;
}

function employeeFormData(formData: FormData) {
  const fullName = formText(formData, "fullName");
  const phone = formText(formData, "phone");
  const email = formText(formData, "email").toLowerCase();
  const photoUrl = formText(formData, "photoUrl");
  const status = formText(formData, "status") || "ACTIVE";
  const payType = formText(formData, "payType") || "MONTHLY";
  const monthlyValue = formText(formData, "monthlySalary");
  const dailyValue = formText(formData, "dailyRate");
  const monthlySalary =
    payType === "MONTHLY"
      ? parseMoney(monthlyValue, "Monthly salary", true)
      : null;
  const dailyRate =
    payType === "DAILY"
      ? parseMoney(dailyValue, "Daily rate", true)
      : null;
  const overtimeHourlyRate = parseMoney(
    formText(formData, "overtimeHourlyRate"),
    "Overtime hourly rate",
  );
  const weeklyOffDay = formText(formData, "weeklyOffDay") || "SUNDAY";

  if (fullName.length < 2 || fullName.length > 120) {
    throw new Error("Employee name must be between 2 and 120 characters.");
  }
  if (!["MONTHLY", "DAILY"].includes(payType)) {
    throw new Error("Choose a valid salary basis.");
  }
  if (!WEEKDAYS.includes(weeklyOffDay as (typeof WEEKDAYS)[number])) {
    throw new Error("Choose a valid weekly day off.");
  }
  if (
    phone &&
    (!/^[+\d\s().-]+$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7 ||
      phone.replace(/\D/g, "").length > 15)
  ) {
    throw new Error("Enter a valid phone number.");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  if (email.length > 254) throw new Error("Email address is too long.");
  if (photoUrl) {
    try {
      const url = new URL(photoUrl);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch {
      throw new Error("Photo URL must be a valid HTTP or HTTPS address.");
    }
    if (photoUrl.length > 2048) throw new Error("Photo URL is too long.");
  }
  if (!["ACTIVE", "INACTIVE"].includes(status)) {
    throw new Error("Choose a valid employee status.");
  }

  const designation = formText(formData, "designation");
  const department = formText(formData, "department");
  const address = formText(formData, "address");
  const notes = formText(formData, "notes");
  for (const [label, value, maxLength] of [
    ["Designation", designation, 100],
    ["Department", department, 100],
    ["Address", address, 500],
    ["Notes", notes, 2000],
  ] as const) {
    if (value.length > maxLength) throw new Error(`${label} is too long.`);
  }

  return {
    fullName,
    phone: phone || null,
    email: email || null,
    photoUrl: photoUrl || null,
    designation: designation || null,
    department: department || null,
    address: address || null,
    joiningDate: validOptionalDate(formText(formData, "joiningDate")),
    payType,
    monthlySalary: monthlySalary === null ? null : amountString(monthlySalary),
    dailyRate: dailyRate === null ? null : amountString(dailyRate),
    overtimeHourlyRate: amountString(overtimeHourlyRate),
    weeklyOffDay,
    status,
    notes: notes || null,
  };
}

function serializeEmployee(employee: {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  designation: string | null;
  department: string | null;
  joiningDate: Date | null;
  photoUrl: string | null;
  payType: string;
  monthlySalary: { toString(): string } | null;
  dailyRate: { toString(): string } | null;
  overtimeHourlyRate: { toString(): string };
  weeklyOffDay: string;
  status: string;
  notes: string | null;
  createdAt: Date;
}) {
  return {
    ...employee,
    joiningDate: employee.joiningDate?.toISOString().slice(0, 10) ?? null,
    createdAt: employee.createdAt.toISOString(),
    monthlySalary: employee.monthlySalary
      ? Number(employee.monthlySalary.toString())
      : null,
    dailyRate: employee.dailyRate ? Number(employee.dailyRate.toString()) : null,
    overtimeHourlyRate: Number(employee.overtimeHourlyRate.toString()),
  };
}

export async function createEmployee(formData: FormData) {
  const actor = await requirePermission("salary.employees.create");
  const data = employeeFormData(formData);
  const submissionId = getSubmissionId(formData);
  let employee;
  try {
    employee = await prisma.$transaction(async (tx) => {
      await registerSubmission(tx, submissionId, "CREATE_EMPLOYEE");
      const created = await tx.employee.create({ data });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "CREATE_EMPLOYEE",
          entityType: "EMPLOYEE",
          entityId: created.id,
        },
      });
      await completeSubmission(tx, submissionId, created.id);
      return created;
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "CREATE_EMPLOYEE",
    );
    if (!previous) throw error;

    const existing = await prisma.employee.findUnique({
      where: { id: previous.entityId },
    });
    if (!existing) throw error;
    employee = existing;
  }

  revalidatePath("/admin/salary");
  revalidatePath("/admin/salary/employees");
  revalidatePath("/admin/salary/attendance");
  return { employee: serializeEmployee(employee) };
}

export async function updateEmployee(
  employeeId: string,
  formData: FormData,
) {
  const actor = await requirePermission("salary.employees.edit");
  if (!employeeId) throw new Error("Employee not found.");
  const data = employeeFormData(formData);
  const existing = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { status: true },
  });
  if (!existing) throw new Error("Employee not found.");
  if (existing.status !== data.status) {
    await requirePermission("salary.employees.delete");
  }
  const employee = await prisma.$transaction(async (tx) => {
    const updated = await tx.employee.update({
      where: { id: employeeId },
      data,
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UPDATE_EMPLOYEE",
        entityType: "EMPLOYEE",
        entityId: updated.id,
      },
    });
    return updated;
  });

  revalidatePath("/admin/salary");
  revalidatePath("/admin/salary/employees");
  revalidatePath("/admin/salary/attendance");
  return { employee: serializeEmployee(employee) };
}

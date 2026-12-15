import { Suspense } from "react";

import { prisma } from "@/lib/prisma";
import PermissionGate from "@/components/admin/permission-gate";
import EmployeesWorkspace from "./employees-workspace";

async function EmployeesContent() {
  const employees = await prisma.employee.findMany({
    orderBy: [{ status: "asc" }, { fullName: "asc" }],
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      address: true,
      designation: true,
      department: true,
      joiningDate: true,
      photoUrl: true,
      payType: true,
      monthlySalary: true,
      dailyRate: true,
      standardHoursPerDay: true,
      overtimeHourlyRate: true,
      weeklyOffDay: true,
      status: true,
      notes: true,
      createdAt: true,
      _count: {
        select: {
          salaryRecords: true,
          attendanceRecords: true,
        },
      },
    },
  });

  return (
    <EmployeesWorkspace
      initialEmployees={employees.map(({ _count, ...employee }) => ({
          ...employee,
          joiningDate: employee.joiningDate?.toISOString().slice(0, 10) ?? null,
          createdAt: employee.createdAt.toISOString(),
          monthlySalary:
            employee.monthlySalary === null
              ? null
              : Number(employee.monthlySalary),
          dailyRate:
            employee.dailyRate === null ? null : Number(employee.dailyRate),
          standardHoursPerDay: Number(employee.standardHoursPerDay),
          overtimeHourlyRate: Number(employee.overtimeHourlyRate),
          canDelete:
            _count.salaryRecords === 0 && _count.attendanceRecords === 0,
        }))}
    />
  );
}

function EmployeesSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true">
      <div className="h-36 rounded-3xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-28 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-3xl bg-slate-200" />
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<EmployeesSkeleton />}>
      <PermissionGate permission="salary.employees.view">
        <EmployeesContent />
      </PermissionGate>
    </Suspense>
  );
}

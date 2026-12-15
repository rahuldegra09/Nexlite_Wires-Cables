import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getCurrentUserPermissions } from "@/lib/permissions";
import PermissionGate from "@/components/admin/permission-gate";
import ReportsWorkspace from "./reports-workspace";

async function ReportsContent() {
  const current = await getCurrentUserPermissions();
  const canViewPayroll =
    current.permissions.includes("salary.payroll.view");
  const canViewAudit = current.permissions.includes("users.view");
  const canExport = current.permissions.includes("reports.export");
  const [customers, suppliers, purchaseSuppliers, materials, employees] =
    await Promise.all([
      prisma.customer.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
        },
      }),

      prisma.supplier.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
        },
      }),

      prisma.supplier.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          gstin: true,
        },
      }),

      prisma.wireMaterial.findMany({
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
        },
      }),
      canViewPayroll
        ? prisma.employee.findMany({
            orderBy: { fullName: "asc" },
            select: { id: true, fullName: true },
          })
        : Promise.resolve([]),
    ]);

  return (
    <ReportsWorkspace
      customers={customers}
      suppliers={suppliers}
      purchaseSuppliers={purchaseSuppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        gstin: supplier.gstin,
      }))}
      materials={materials}
      employees={employees.map((employee) => ({
        id: employee.id,
        name: employee.fullName,
      }))}
      canViewPayroll={canViewPayroll}
      canViewAudit={canViewAudit}
      canExport={canExport}
    />
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-5">
          <div className="h-9 w-56 rounded bg-slate-200" />
          <div className="h-36 rounded-2xl bg-slate-200" />
          <div className="h-96 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <PermissionGate permission="reports.view">
        <ReportsContent />
      </PermissionGate>
    </Suspense>
  );
}
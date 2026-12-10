import { Suspense } from "react";
import { io } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUserPermissions } from "@/lib/permissions";
import PermissionGate from "@/components/admin/permission-gate";
import DashboardWorkspace from "./dashboard-workspace";

async function DashboardContent() {
  await io();
  const now = new Date();
  const trendStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
  );
  const currentMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const current = await getCurrentUserPermissions();
  const canViewPayroll = current.permissions.includes("salary.payroll.view");
  const canViewAttendance = current.permissions.includes(
    "salary.attendance.view",
  );
  const canCreateSales = current.permissions.includes("sales.create");
  const canCreatePurchases = current.permissions.includes("purchases.create");
  const canRecordSalesPayments = current.permissions.includes("sales.edit");
  const canRecordPurchasePayments = current.permissions.includes("purchases.edit");
  const canCreateInventory = current.permissions.includes("inventory.create");
  const canViewReports = current.permissions.includes("reports.view");

  const [
    inventoryTotals,
    sales,
    salesFinancials,
    recentSales,
    purchases,
    purchaseFinancials,
    recentPurchases,
    recentMovements,
    stockGroups,
    lowStockAlerts,
    movementGroups,
    scrapSales,
    payroll,
    activeEmployees,
    attendance,
  ] = await Promise.all([
    prisma.inventoryUnit.aggregate({
      where: { status: "ACTIVE", remainingLengthMeters: { gt: 0 } },
      _sum: { remainingLengthMeters: true },
      _count: { _all: true },
    }),
    prisma.sale.findMany({
      where: { saleDate: { gte: trendStart } },
      select: { saleDate: true, totalAmount: true, amountPaid: true, balanceDue: true },
    }),
    prisma.sale.aggregate({
      _sum: { totalAmount: true, amountPaid: true, balanceDue: true },
      _count: { _all: true },
    }),
    prisma.sale.findMany({
      take: 4,
      orderBy: { saleDate: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        customerName: true,
        saleDate: true,
        totalAmount: true,
        paymentStatus: true,
      },
    }),
    prisma.purchase.findMany({
      where: { purchaseDate: { gte: trendStart } },
      select: { purchaseDate: true, subtotal: true },
    }),
    prisma.purchase.aggregate({
      _sum: { subtotal: true, amountPaid: true },
      _count: { _all: true },
    }),
    prisma.purchase.findMany({
      take: 4,
      orderBy: { purchaseDate: "desc" },
      select: {
        id: true,
        referenceNumber: true,
        purchaseDate: true,
        subtotal: true,
        purchaseType: true,
        vendorNameSnapshot: true,
        purchaseParty: { select: { name: true } },
      },
    }),
    prisma.stockMovement.findMany({
      take: 4,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        movementType: true,
        quantityMeters: true,
        referenceNumber: true,
        createdAt: true,
        inventoryUnit: { select: { unitCode: true } },
      },
    }),
    prisma.inventoryUnit.groupBy({
      by: ["wireSizeId"],
      where: { status: "ACTIVE", remainingLengthMeters: { gt: 0 } },
      _sum: { remainingLengthMeters: true },
      _count: { _all: true },
      orderBy: { _sum: { remainingLengthMeters: "desc" } },
    }),
    prisma.inventoryLowStockAlert.findMany({
      where: { isLow: true, decision: null },
      orderBy: { triggeredAt: "asc" },
      select: {
        id: true,
        availableMeters: true,
        wireSize: {
          select: {
            sizeMm: true,
            configuration: {
              select: {
                coreLabel: true,
                category: {
                  select: {
                    name: true,
                    material: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.stockMovement.groupBy({
      by: ["movementType"],
      where: { createdAt: { gte: new Date(now.getTime() - 30 * 86_400_000) } },
      _sum: { quantityMeters: true },
      _count: { _all: true },
    }),
    prisma.recoveredMaterialMovement.aggregate({
      where: {
        movementType: "SCRAP_SALE",
        createdAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
      },
      _sum: { quantityKg: true, saleAmount: true },
      _count: { _all: true },
    }),
    canViewPayroll
      ? prisma.salaryRecord.aggregate({
          where: { month: currentMonth },
          _sum: { netSalary: true, amountPaid: true },
          _count: { _all: true },
        })
      : Promise.resolve(null),
    canViewPayroll
      ? prisma.employee.count({ where: { status: "ACTIVE" } })
      : Promise.resolve(0),
    canViewAttendance
      ? prisma.attendanceRecord.groupBy({
          by: ["status"],
          where: { date: today },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const stockSizes = stockGroups.length
    ? await prisma.wireSize.findMany({
        where: { id: { in: stockGroups.map((group) => group.wireSizeId) } },
        select: {
          id: true,
          sizeMm: true,
          configuration: {
            select: {
              coreLabel: true,
              category: {
                select: {
                  name: true,
                  material: { select: { name: true } },
                },
              },
            },
          },
        },
      })
    : [];
  const sizeById = new Map(stockSizes.map((size) => [size.id, size]));
  const materialStock = new Map<string, { meters: number; units: number }>();
  const stockBySize = stockGroups.map((group) => {
    const size = sizeById.get(group.wireSizeId);
    const material = size?.configuration.category.material.name ?? "Other";
    const value = materialStock.get(material) ?? { meters: 0, units: 0 };
    value.meters += Number(group._sum.remainingLengthMeters ?? 0);
    value.units += group._count._all;
    materialStock.set(material, value);
    return {
      id: group.wireSizeId,
      label: [
        material,
        size?.configuration.category.name,
        size?.configuration.coreLabel,
        size ? `${size.sizeMm.toString()} sq mm` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      meters: Number(group._sum.remainingLengthMeters ?? 0),
      units: group._count._all,
    };
  });

  const activities = [
    ...recentSales.map((sale) => ({
      id: `sale-${sale.id}`,
      kind: "Sale",
      title: sale.invoiceNumber,
      detail: sale.customerName,
      date: sale.saleDate.toISOString(),
      amount: Number(sale.totalAmount),
      status: sale.paymentStatus,
      href: `/admin/sales/${sale.id}`,
    })),
    ...recentPurchases.map((purchase) => ({
      id: `purchase-${purchase.id}`,
      kind: "Purchase",
      title: purchase.referenceNumber || "Purchase entry",
      detail:
        purchase.purchaseParty?.name ??
        purchase.vendorNameSnapshot ??
        (purchase.purchaseType === "LOCAL" ? "Local purchase" : "Purchase register"),
      date: purchase.purchaseDate.toISOString(),
      amount: Number(purchase.subtotal),
      status: purchase.purchaseType,
      href: "/admin/purchases",
    })),
    ...recentMovements.map((movement) => ({
      id: `movement-${movement.id}`,
      kind: "Stock",
      title: movement.movementType.replaceAll("_", " "),
      detail: `${movement.inventoryUnit.unitCode}${movement.referenceNumber ? ` · ${movement.referenceNumber}` : ""}`,
      date: movement.createdAt.toISOString(),
      amount: Number(movement.quantityMeters),
      status: "MOVEMENT",
      href: "/admin/inventory",
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  return (
    <DashboardWorkspace
      generatedAt={now.toISOString()}
      canViewPayroll={canViewPayroll}
      canViewAttendance={canViewAttendance}
      canCreateSales={canCreateSales}
      canCreatePurchases={canCreatePurchases}
      canRecordSalesPayments={canRecordSalesPayments}
      canRecordPurchasePayments={canRecordPurchasePayments}
      canCreateInventory={canCreateInventory}
      canViewReports={canViewReports}
      inventory={{
        units: inventoryTotals._count._all,
        meters: Number(inventoryTotals._sum.remainingLengthMeters ?? 0),
      }}
      sales={sales.map((sale) => ({
        date: sale.saleDate.toISOString(),
        total: Number(sale.totalAmount),
        paid: Number(sale.amountPaid),
        due: Number(sale.balanceDue),
      }))}
      salesFinancials={{
        total: Number(salesFinancials._sum.totalAmount ?? 0),
        paid: Number(salesFinancials._sum.amountPaid ?? 0),
        due: Number(salesFinancials._sum.balanceDue ?? 0),
        invoices: salesFinancials._count._all,
      }}
      purchases={purchases.map((purchase) => ({
        date: purchase.purchaseDate.toISOString(),
        total: Number(purchase.subtotal),
      }))}
      purchaseFinancials={{
        total: Number(purchaseFinancials._sum.subtotal ?? 0),
        paid: Number(purchaseFinancials._sum.amountPaid ?? 0),
        due: Math.max(
          0,
          Number(purchaseFinancials._sum.subtotal ?? 0) -
            Number(purchaseFinancials._sum.amountPaid ?? 0),
        ),
        entries: purchaseFinancials._count._all,
      }}
      stockBySize={stockBySize.slice(0, 5)}
      stockByMaterial={[...materialStock].map(([name, value]) => ({
        name,
        ...value,
      }))}
      lowStockAlerts={lowStockAlerts.map((alert) => ({
        id: alert.id,
        label: [
          alert.wireSize.configuration.category.material.name,
          alert.wireSize.configuration.category.name,
          alert.wireSize.configuration.coreLabel,
          `${alert.wireSize.sizeMm.toString()} sq mm`,
        ]
          .filter(Boolean)
          .join(" · "),
        meters: Number(alert.availableMeters),
      }))}
      inventoryFlow={{
        incomingMeters: movementGroups
          .filter((movement) => ["RECEIPT", "MANUFACTURE", "RECOVERY"].includes(movement.movementType))
          .reduce((sum, movement) => sum + Number(movement._sum.quantityMeters ?? 0), 0),
        incomingEntries: movementGroups
          .filter((movement) => ["RECEIPT", "MANUFACTURE", "RECOVERY"].includes(movement.movementType))
          .reduce((sum, movement) => sum + movement._count._all, 0),
        outgoingMeters: movementGroups
          .filter((movement) => ["SALE", "SCRAP", "SCRAP_SALE"].includes(movement.movementType))
          .reduce((sum, movement) => sum + Number(movement._sum.quantityMeters ?? 0), 0),
        outgoingEntries: movementGroups
          .filter((movement) => ["SALE", "SCRAP", "SCRAP_SALE"].includes(movement.movementType))
          .reduce((sum, movement) => sum + movement._count._all, 0),
      }}
      scrapSales={{
        kilograms: Number(scrapSales._sum.quantityKg ?? 0),
        proceeds: Number(scrapSales._sum.saleAmount ?? 0),
        entries: scrapSales._count._all,
      }}
      activities={activities}
      payroll={
        payroll
          ? {
              activeEmployees,
              records: payroll._count._all,
              net: Number(payroll._sum.netSalary ?? 0),
              paid: Number(payroll._sum.amountPaid ?? 0),
              presentToday:
                attendance.find((entry) => entry.status === "PRESENT")?._count._all ?? 0,
            }
          : null
      }
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-16 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
      <div className="h-[520px] rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PermissionGate permission="dashboard.view">
        <DashboardContent />
      </PermissionGate>
    </Suspense>
  );
}

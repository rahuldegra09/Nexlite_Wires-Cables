import "server-only";

import { LOW_STOCK_THRESHOLD_METERS } from "@/lib/inventory-constants";
import { getPendingLowStockAlerts } from "@/lib/inventory-alerts";
import { prisma } from "@/lib/prisma";

export type AdminNotification = {
  id: string;
  category: "Inventory" | "Sales" | "Quotations" | "Purchases" | "Payroll";
  severity: "urgent" | "attention" | "info";
  title: string;
  detail: string;
  href: string;
  lowStockAlertId?: string;
};

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export async function getAdminNotifications(
  permissions: string[],
): Promise<AdminNotification[]> {
  const can = (permission: string) => permissions.includes(permission);
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);
  nextWeek.setHours(23, 59, 59, 999);
  const currentMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  const lowStockPromise = can("inventory.adjust")
    ? getPendingLowStockAlerts()
    : can("inventory.view")
      ? prisma.inventoryLowStockAlert.findMany({
          where: { isLow: true, decision: null },
          include: {
            wireSize: {
              include: {
                configuration: {
                  include: {
                    category: { include: { material: true } },
                  },
                },
              },
            },
            warehouse: { select: { name: true } },
          },
          orderBy: { triggeredAt: "asc" },
          take: 12,
        }).then((alerts) =>
          alerts.map((alert) => ({
            id: alert.id,
            wireSizeId: alert.wireSizeId,
            warehouseId: alert.warehouseId,
            materialName: alert.wireSize.configuration.category.material.name,
            categoryName: alert.wireSize.configuration.category.name,
            coreLabel: alert.wireSize.configuration.coreLabel,
            sizeMm: alert.wireSize.sizeMm.toString(),
            warehouseName: alert.warehouse.name,
            availableMeters: Number(alert.availableMeters),
            thresholdMeters: LOW_STOCK_THRESHOLD_METERS,
          })),
        )
      : Promise.resolve([]);

  const [
    lowStockAlerts,
    scrapEntries,
    unpaidSales,
    expiringQuotations,
    unpaidPurchases,
    unpaidPayroll,
  ] = await Promise.all([
    lowStockPromise,
    can("inventory.view")
      ? prisma.salvageEntry.findMany({
          where: { status: "PENDING" },
          select: {
            id: true,
            material: true,
            quantity: true,
            unit: true,
            sourceType: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
          take: 8,
        })
      : Promise.resolve([]),
    can("sales.view")
      ? prisma.sale.findMany({
          where: {
            paymentStatus: { in: ["UNPAID", "PARTIAL"] },
            balanceDue: { gt: 0 },
          },
          select: {
            id: true,
            invoiceNumber: true,
            customerName: true,
            balanceDue: true,
            saleDate: true,
          },
          orderBy: { balanceDue: "desc" },
          take: 6,
        })
      : Promise.resolve([]),
    can("sales.view")
      ? prisma.quotation.findMany({
          where: {
            status: "OPEN",
            validUntil: { lte: nextWeek },
          },
          select: {
            id: true,
            quoteNumber: true,
            customerName: true,
            validUntil: true,
          },
          orderBy: { validUntil: "asc" },
          take: 6,
        })
      : Promise.resolve([]),
    can("purchases.view")
      ? prisma.purchase.findMany({
          where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] } },
          select: {
            id: true,
            referenceNumber: true,
            vendorNameSnapshot: true,
            purchaseDate: true,
            subtotal: true,
            amountPaid: true,
            purchaseParty: { select: { name: true } },
            purchaseVendor: { select: { name: true } },
          },
          orderBy: { purchaseDate: "asc" },
          take: 8,
        })
      : Promise.resolve([]),
    can("salary.payroll.view")
      ? prisma.salaryRecord.findMany({
          where: {
            month: { lte: currentMonth },
            status: { in: ["UNPAID", "PARTIAL"] },
          },
          select: {
            id: true,
            month: true,
            netSalary: true,
            amountPaid: true,
            employee: { select: { fullName: true } },
          },
          orderBy: [{ month: "asc" }, { employee: { fullName: "asc" } }],
          take: 8,
        })
      : Promise.resolve([]),
  ]);

  const notifications: AdminNotification[] = [
    ...lowStockAlerts.slice(0, 12).map((alert) => ({
      id: `low-stock:${alert.id}`,
      category: "Inventory" as const,
      severity: "urgent" as const,
      title: `Low stock · ${alert.materialName}`,
      detail: [
        alert.categoryName,
        alert.coreLabel,
        `${alert.sizeMm} mm · ${alert.warehouseName}`,
        `${alert.availableMeters.toLocaleString("en-IN", { maximumFractionDigits: 3 })} m available`,
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/inventory",
      lowStockAlertId: alert.id,
    })),
    ...scrapEntries.map((entry) => ({
      id: `scrap:${entry.id}`,
      category: "Inventory" as const,
      severity: "attention" as const,
      title:
        entry.sourceType === "LOW_STOCK_SCRAP"
          ? `Scrap recovery pending · ${entry.material}`
          : `Scrap entry needs review · ${entry.material}`,
      detail: `${Number(entry.quantity).toLocaleString("en-IN", { maximumFractionDigits: 3 })} ${entry.unit.toLowerCase()} waiting to be processed`,
      href: "/admin/inventory?tab=scrap",
    })),
    ...unpaidSales.map((sale) => ({
      id: `sale-due:${sale.id}`,
      category: "Sales" as const,
      severity: "attention" as const,
      title: `Payment due · ${sale.invoiceNumber}`,
      detail: `${sale.customerName} · ${money.format(Number(sale.balanceDue))} outstanding`,
      href: `/admin/sales/${sale.id}`,
    })),
    ...expiringQuotations.map((quotation) => {
      const expired =
        quotation.validUntil !== null && quotation.validUntil < today;
      return {
        id: `quotation-expiry:${quotation.id}`,
        category: "Quotations" as const,
        severity: expired ? ("urgent" as const) : ("attention" as const),
        title: expired
          ? `Quotation expired · ${quotation.quoteNumber}`
          : `Quotation expiring · ${quotation.quoteNumber}`,
        detail: `${quotation.customerName || "No customer"} · ${
          expired ? "Expired" : "Valid until"
        } ${quotation.validUntil?.toLocaleDateString("en-IN") ?? ""}`,
        href: `/admin/sales/quotations/${quotation.id}`,
      };
    }),
    ...unpaidPurchases
      .map((purchase) => ({
        purchase,
        due: Math.max(
          0,
          Number(purchase.subtotal) - Number(purchase.amountPaid),
        ),
      }))
      .filter(({ due }) => due > 0)
      .map(({ purchase, due }) => ({
        id: `purchase-due:${purchase.id}`,
        category: "Purchases" as const,
        severity: "info" as const,
        title: `Purchase payment pending · ${
          purchase.purchaseVendor?.name ??
          purchase.purchaseParty?.name ??
          purchase.vendorNameSnapshot ??
          "Vendor"
        }`,
        detail: `${purchase.referenceNumber || purchase.purchaseDate.toLocaleDateString("en-IN")} · ${money.format(due)} remaining`,
        href: "/admin/purchases",
      })),
    ...unpaidPayroll
      .map((record) => ({
        record,
        due: Math.max(
          0,
          Number(record.netSalary) - Number(record.amountPaid),
        ),
      }))
      .filter(({ due }) => due > 0)
      .map(({ record, due }) => ({
        id: `payroll-due:${record.id}`,
        category: "Payroll" as const,
        severity: record.month < currentMonth ? ("attention" as const) : ("info" as const),
        title: `Salary payment pending · ${record.employee.fullName}`,
        detail: `${record.month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} · ${money.format(due)} remaining`,
        href: "/admin/salary",
      })),
  ];

  const severityOrder = { urgent: 0, attention: 1, info: 2 } as const;
  return notifications
    .sort((left, right) => severityOrder[left.severity] - severityOrder[right.severity])
    .slice(0, 40);
}

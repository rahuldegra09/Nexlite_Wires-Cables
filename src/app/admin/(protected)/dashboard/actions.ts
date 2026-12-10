"use server";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

function parseDateBoundary(value: string, endOfDay: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Choose a valid start and end date.");
  }

  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Choose a valid start and end date.");
  }

  return date;
}

export async function getDashboardPeriodData(from: string, to: string) {
  await requirePermission("dashboard.view");

  const start = parseDateBoundary(from, false);
  const end = parseDateBoundary(to, true);
  if (start > end) {
    throw new Error("The start date cannot be later than the end date.");
  }

  const [sales, purchases] = await Promise.all([
    prisma.sale.findMany({
      where: { saleDate: { gte: start, lte: end } },
      select: { saleDate: true, totalAmount: true },
      orderBy: { saleDate: "asc" },
    }),
    prisma.purchase.findMany({
      where: { purchaseDate: { gte: start, lte: end } },
      select: { purchaseDate: true, subtotal: true },
      orderBy: { purchaseDate: "asc" },
    }),
  ]);

  return {
    sales: sales.map((sale) => ({
      date: sale.saleDate.toISOString(),
      total: Number(sale.totalAmount),
    })),
    purchases: purchases.map((purchase) => ({
      date: purchase.purchaseDate.toISOString(),
      total: Number(purchase.subtotal),
    })),
  };
}

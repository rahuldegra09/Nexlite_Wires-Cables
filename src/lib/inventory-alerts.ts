import "server-only";

import { prisma } from "@/lib/prisma";
import { LOW_STOCK_THRESHOLD_METERS } from "@/lib/inventory-constants";

export type LowStockAlertView = {
  id: string;
  wireSizeId: string;
  warehouseId: string;
  materialName: string;
  categoryName: string;
  coreLabel: string | null;
  sizeMm: string;
  warehouseName: string;
  availableMeters: number;
  thresholdMeters: number;
};

const keyOf = (wireSizeId: string, warehouseId: string) =>
  `${wireSizeId}\u0000${warehouseId}`;

export async function getPendingLowStockAlerts(): Promise<
  LowStockAlertView[]
> {
  const [balances, states] = await Promise.all([
    prisma.inventoryUnit.groupBy({
      by: ["wireSizeId", "warehouseId"],
      where: {
        status: "ACTIVE",
        remainingLengthMeters: { gt: 0 },
      },
      _sum: { remainingLengthMeters: true },
    }),
    prisma.inventoryLowStockAlert.findMany(),
  ]);

  const balanceByKey = new Map(
    balances.map((balance) => [
      keyOf(balance.wireSizeId, balance.warehouseId),
      Number(balance._sum.remainingLengthMeters ?? 0),
    ]),
  );
  const stateByKey = new Map(
    states.map((state) => [
      keyOf(state.wireSizeId, state.warehouseId),
      state,
    ]),
  );
  const pairs = new Map<string, { wireSizeId: string; warehouseId: string }>();

  for (const balance of balances) {
    pairs.set(keyOf(balance.wireSizeId, balance.warehouseId), {
      wireSizeId: balance.wireSizeId,
      warehouseId: balance.warehouseId,
    });
  }
  for (const state of states) {
    pairs.set(keyOf(state.wireSizeId, state.warehouseId), {
      wireSizeId: state.wireSizeId,
      warehouseId: state.warehouseId,
    });
  }

  const now = new Date();

  for (const [key, pair] of pairs) {
    const availableMeters = balanceByKey.get(key) ?? 0;
    const state = stateByKey.get(key);
    const isLow =
      availableMeters > 0 &&
      availableMeters <= LOW_STOCK_THRESHOLD_METERS;

    if (isLow && !state) {
      await prisma.inventoryLowStockAlert.create({
        data: {
          ...pair,
          isLow: true,
          availableMeters: availableMeters.toFixed(3),
          triggeredAt: now,
        },
      });
      continue;
    }

    if (isLow && state && !state.isLow) {
      await prisma.inventoryLowStockAlert.update({
        where: { id: state.id },
        data: {
          isLow: true,
          decision: null,
          availableMeters: availableMeters.toFixed(3),
          triggeredAt: now,
          reviewedAt: null,
        },
      });
      continue;
    }

    if (!isLow && state && state.isLow) {
      await prisma.inventoryLowStockAlert.update({
        where: { id: state.id },
        data: {
          isLow: false,
          decision: null,
          availableMeters: availableMeters.toFixed(3),
          reviewedAt: null,
        },
      });
      continue;
    }

    if (
      state &&
      state.isLow &&
      Number(state.availableMeters) !== availableMeters
    ) {
      await prisma.inventoryLowStockAlert.update({
        where: { id: state.id },
        data: { availableMeters: availableMeters.toFixed(3) },
      });
    }
  }

  const pending = await prisma.inventoryLowStockAlert.findMany({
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
  });

  return pending.map((alert) => ({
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
  }));
}

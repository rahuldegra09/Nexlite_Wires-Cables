import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import InventoryEntryForms from "./inventory-entry-forms";
import SalvageInventory from "./salvage-inventory";
import StockViews from "./stock-views";

function InventorySkeleton() {
  return <div className="animate-pulse space-y-6"><div className="h-10 w-48 rounded-lg bg-slate-200" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-36 rounded-2xl bg-slate-200" />)}</div><div className="h-96 rounded-3xl bg-slate-200" /></div>;
}

async function InventoryContent({
  mode,
  initialSection,
}: {
  mode: "overview" | "add-stock";
  initialSection?: "stock" | "records" | "scrap";
}) {
  const [inventoryUnits, wireSizes, warehouses, suppliers, stockMovements] =
    await Promise.all([
    prisma.inventoryUnit.findMany({
      orderBy: [
        { updatedAt: "desc" },
        { createdAt: "desc" },
        { id: "desc" },
      ],
      include: {
        wireSize: {
          include: {
            configuration: {
              include: { category: { include: { material: true } } },
            },
          },
        },
        warehouse: true,
        supplier: true,
      },
    }),
    prisma.wireSize.findMany({
      orderBy: [{ configuration: { category: { material: { sortOrder: "asc" } } } }, { sortOrder: "asc" }],
      include: { configuration: { include: { category: { include: { material: true } } } } },
    }),
    prisma.warehouse.findMany({ where: { status: "ACTIVE" }, orderBy: [{ name: "asc" }, { id: "asc" }] }),
    prisma.supplier.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
    prisma.stockMovement.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: {
        inventoryUnit: {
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
            warehouse: true,
            supplier: true,
          },
        },
        sale: { select: { id: true, invoiceNumber: true } },
      },
    }),
  ]);
  const [
    pendingSalvageEntries,
    processedSalvageEntries,
    recoveredMovements,
    recoveredBalanceGroups,
  ] =
    mode === "overview"
      ? await Promise.all([
          prisma.salvageEntry.findMany({
            where: { status: "PENDING" },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: {
              sale: { select: { id: true, invoiceNumber: true } },
              wireSize: {
                include: {
                  configuration: {
                    include: { category: { include: { material: true } } },
                  },
                },
              },
              warehouse: { select: { name: true } },
              recoveryBatch: {
                select: {
                  id: true,
                  recoveredKg: true,
                  sourceEntryCount: true,
                  sourceQuantityMeters: true,
                },
              },
            },
          }),
          prisma.salvageEntry.findMany({
            where: { status: "PROCESSED" },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 100,
            include: {
              sale: { select: { id: true, invoiceNumber: true } },
              wireSize: {
                include: {
                  configuration: {
                    include: { category: { include: { material: true } } },
                  },
                },
              },
              warehouse: { select: { name: true } },
              recoveryBatch: {
                select: {
                  id: true,
                  recoveredKg: true,
                  sourceEntryCount: true,
                  sourceQuantityMeters: true,
                },
              },
            },
          }),
          prisma.recoveredMaterialMovement.findMany({
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 50,
            include: {
              salvageEntry: { select: { referenceNumber: true } },
              recoveryBatch: {
                select: {
                  sourceEntryCount: true,
                  sourceQuantityMeters: true,
                },
              },
            },
          }),
          prisma.recoveredMaterialMovement.groupBy({
            by: ["material", "movementType"],
            _sum: { quantityKg: true, saleAmount: true },
          }),
        ])
      : [[], [], [], []] as const;
  const salvageEntries = [...pendingSalvageEntries, ...processedSalvageEntries];

  const catalogue = wireSizes.map((size) => ({
    id: size.id,
    materialName: size.configuration.category.material.name,
    categoryName: size.configuration.category.name,
    coreLabel: size.configuration.coreLabel,
    sizeMm: size.sizeMm.toString(),
    defaultSaleRate: size.defaultSaleRate === null ? null : Number(size.defaultSaleRate),
  }));

  const stockRecords = inventoryUnits.map((unit) => {
    const category = unit.wireSize.configuration.category;
    return {
      unitCode: unit.unitCode, unitType: unit.unitType,
      remainingMeters: Number(unit.remainingLengthMeters),
      status: unit.status,
      materialName: category.material.name, categoryName: category.name,
      coreLabel: unit.wireSize.configuration.coreLabel, sizeMm: unit.wireSize.sizeMm.toString(),
      warehouseName: unit.warehouse.name, supplierName: unit.supplier?.name ?? null,
    };
  });

  const movementCounts = new Map<string, number>();
  const availableByWireSize = new Map<string, number>();
  for (const unit of inventoryUnits) {
    if (unit.status !== "ACTIVE") continue;
    availableByWireSize.set(
      unit.wireSizeId,
      (availableByWireSize.get(unit.wireSizeId) ?? 0) +
        Number(unit.remainingLengthMeters),
    );
  }
  for (const movement of stockMovements) {
    const unitId = movement.inventoryUnitId;
    movementCounts.set(unitId, (movementCounts.get(unitId) ?? 0) + 1);
  }

  type LedgerEntry = {
    id: string;
    inventoryUnitId: string;
    unitCode: string;
    unitType: string;
    movementType: string;
    quantityPieces: number;
    quantityMeters: number;
    createdAt: string;
    notes: string | null;
    referenceNumber: string | null;
    saleId: string | null;
    invoiceNumber: string | null;
    materialName: string;
    categoryName: string;
    imageUrl: string | null;
    coreLabel: string | null;
    sizeMm: string;
    warehouseName: string;
    supplierName: string | null;
    currentStockMeters: number;
    canManageEntry: boolean;
  };
  const ledgerById = new Map<string, LedgerEntry>();

  for (const movement of stockMovements) {
    const unit = movement.inventoryUnit;
    const category = unit.wireSize.configuration.category;
    const isSale = movement.movementType === "SALE";
    const saleId = movement.sale?.id ?? null;
    const id =
      isSale && saleId
        ? `sale:${saleId}:${unit.wireSizeId}`
        : movement.id;
    const existing = ledgerById.get(id);

    if (existing) {
      existing.quantityMeters += Number(movement.quantityMeters);
      existing.quantityPieces += movement.quantityPieces;
      if (movement.createdAt.toISOString() > existing.createdAt) {
        existing.createdAt = movement.createdAt.toISOString();
      }
      continue;
    }

    ledgerById.set(id, {
      id,
      inventoryUnitId: unit.id,
      unitCode: unit.unitCode,
      unitType: unit.unitType,
      movementType: movement.movementType,
      quantityPieces: movement.quantityPieces,
      quantityMeters: Number(movement.quantityMeters),
      createdAt: movement.createdAt.toISOString(),
      notes: movement.notes,
      referenceNumber: movement.referenceNumber,
      saleId,
      invoiceNumber: movement.sale?.invoiceNumber ?? null,
      materialName: category.material.name,
      categoryName: category.name,
      imageUrl: category.imageUrl,
      coreLabel: unit.wireSize.configuration.coreLabel,
      sizeMm: unit.wireSize.sizeMm.toString(),
      warehouseName: unit.warehouse.name,
      supplierName: unit.supplier?.name ?? null,
      currentStockMeters:
        availableByWireSize.get(unit.wireSizeId) ?? 0,
      canManageEntry:
        !isSale &&
        ["MANUFACTURE", "RECEIPT"].includes(movement.movementType) &&
        movementCounts.get(unit.id) === 1,
    });
  }
  const ledger = [...ledgerById.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const scrapBalance = (material: string) =>
    recoveredBalanceGroups
      .filter((movement) => movement.material === material)
      .reduce(
        (balance, movement) =>
          balance +
          (movement.movementType === "RECOVERY" ? 1 : -1) *
            Number(movement._sum.quantityKg ?? 0),
        0,
      );
  const soldScrapKg = (material: string) =>
    Number(
      recoveredBalanceGroups.find(
        (movement) =>
          movement.material === material &&
          movement.movementType === "SCRAP_SALE",
      )?._sum.quantityKg ?? 0,
    );
  const scrapSaleProceeds = recoveredBalanceGroups
    .filter((movement) => movement.movementType === "SCRAP_SALE")
    .reduce(
      (total, movement) => total + Number(movement._sum.saleAmount ?? 0),
      0,
    );
  const salvageRows = salvageEntries.map((entry) => {
    const category = entry.wireSize?.configuration.category;
    return {
      id: entry.id,
      sourceType: entry.sourceType,
      material: entry.material,
      quantity: Number(entry.quantity),
      unit: entry.unit,
      creditAmount: Number(entry.creditAmount),
      status: entry.status,
      recoveredKg:
        entry.recoveredKg === null ? null : Number(entry.recoveredKg),
      recoveryBatchId: entry.recoveryBatchId,
      batchRecoveredKg:
        entry.recoveryBatch?.recoveredKg === undefined
          ? null
          : Number(entry.recoveryBatch.recoveredKg),
      batchSourceEntryCount: entry.recoveryBatch?.sourceEntryCount ?? null,
      batchSourceQuantityMeters:
        entry.recoveryBatch === null
          ? null
          : Number(entry.recoveryBatch.sourceQuantityMeters),
      createdAt: entry.createdAt.toISOString(),
      processedAt: entry.processedAt?.toISOString() ?? null,
      referenceNumber: entry.referenceNumber,
      notes: entry.notes,
      saleId: entry.sale?.id ?? null,
      invoiceNumber: entry.sale?.invoiceNumber ?? null,
      wireLabel: category
        ? `${category.material.name} · ${category.name} · ${entry.wireSize?.configuration.coreLabel ? `${entry.wireSize.configuration.coreLabel} · ` : ""}${entry.wireSize?.sizeMm.toString()} mm`
        : null,
      warehouseName: entry.warehouse?.name ?? null,
    };
  });
  const recoveredMovementRows = recoveredMovements.map((movement) => ({
    id: movement.id,
    material: movement.material,
    movementType: movement.movementType,
    quantityKg: Number(movement.quantityKg),
    saleAmount: Number(movement.saleAmount),
    notes: movement.notes,
    referenceNumber: movement.salvageEntry?.referenceNumber ?? null,
    batchSourceEntryCount: movement.recoveryBatch?.sourceEntryCount ?? null,
    batchSourceQuantityMeters:
      movement.recoveryBatch === null
        ? null
        : Number(movement.recoveryBatch.sourceQuantityMeters),
    createdAt: movement.createdAt.toISOString(),
  }));

  const emptyCatalogue = wireSizes.length === 0
    ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">No cable sizes found in the catalogue. Add cable sizes before receiving or manufacturing stock.</div>
    : null;

  return <div className="space-y-6">
    <InventoryEntryForms
      catalogue={catalogue}
      warehouses={warehouses.map((item) => ({ id: item.id, name: item.name, code: item.code }))}
      suppliers={suppliers.map((item) => ({ id: item.id, name: item.name }))}
      mode={mode}
      overview={
        <>
          {emptyCatalogue}
          <StockViews
            key={initialSection ?? "stock"}
            records={stockRecords}
            catalogue={catalogue}
            ledger={ledger}
            initialSection={initialSection ?? "stock"}
            scrapCount={salvageRows.length}
            scrapContent={
              <SalvageInventory
                entries={salvageRows}
                movements={recoveredMovementRows}
                copperBalanceKg={scrapBalance("COPPER")}
                aluminiumBalanceKg={scrapBalance("ALUMINIUM")}
                copperSoldKg={soldScrapKg("COPPER")}
                aluminiumSoldKg={soldScrapKg("ALUMINIUM")}
                scrapSaleProceeds={scrapSaleProceeds}
              />
            }
          />
        </>
      }
      emptyCatalogue={emptyCatalogue}
    />
  </div>;
}

export default function InventoryPageContent({
  mode,
  initialSection,
}: {
  mode: "overview" | "add-stock";
  initialSection?: "stock" | "records" | "scrap";
}) {
  return <Suspense fallback={<InventorySkeleton />}><InventoryContent mode={mode} initialSection={initialSection} /></Suspense>;
}

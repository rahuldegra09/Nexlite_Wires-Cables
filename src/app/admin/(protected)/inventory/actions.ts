 "use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { LOW_STOCK_THRESHOLD_METERS } from "@/lib/inventory-constants";
import {
  completeSubmission,
  findCompletedSubmission,
  getSubmissionId,
  isUniqueConstraintError,
  registerSubmission,
} from "@/lib/submission-idempotency";

const METRES_PER_BOX = 90;
const MAX_BOXES_PER_ENTRY = 11_111_111;
const MAX_STOCK_METRES = 999_999_999.999;

function parsePositiveQuantity(raw: string, label: string) {
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
    throw new Error(`Enter a valid ${label} with up to 3 decimal places.`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be greater than zero.`);
  }
  return value;
}

function normalizeSalvageMaterial(raw: string) {
  const material = raw.trim().toLowerCase();
  if (material.includes("copper")) return "COPPER";
  if (material.includes("alum")) return "ALUMINIUM";
  throw new Error(
    `Scrap recovery supports copper and aluminium cable only. This cable uses "${raw}".`,
  );
}

function revalidateInventoryViews() {
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin", "layout");
}

function readQuantity(formData: FormData) {
  const quantityMode = String(formData.get("quantityMode") || "loose");
  if (quantityMode === "boxes") {
    const raw = String(formData.get("boxCount") || "").trim();
    if (!/^[1-9]\d*$/.test(raw)) {
      throw new Error("Enter a valid number of boxes.");
    }
    const boxes = Number(raw);
    if (!Number.isSafeInteger(boxes) || boxes > MAX_BOXES_PER_ENTRY) {
      throw new Error(
        `Box count must be between 1 and ${MAX_BOXES_PER_ENTRY.toLocaleString("en-IN")} per entry.`,
      );
    }
    const totalMeters = boxes * METRES_PER_BOX;
    if (totalMeters > MAX_STOCK_METRES) {
      throw new Error("The stock quantity exceeds the maximum supported length.");
    }
    if (boxes > 1 && formData.get("confirmBoxBatch") !== "yes") {
      throw new Error(
        `Confirm adding ${boxes} boxes as one stock entry (${totalMeters} metres total).`,
      );
    }
    return { quantityMode, boxes, totalMeters };
  }

  if (quantityMode === "loose") {
    const raw = String(formData.get("looseMeters") || formData.get("lengthMeters") || "").trim();
    if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
      throw new Error("Enter a valid metre quantity with up to 3 decimal places.");
    }
    const metres = Number(raw);
    if (!Number.isFinite(metres) || metres <= 0) {
      throw new Error("Metres must be greater than zero.");
    }
    if (metres > MAX_STOCK_METRES) {
      throw new Error("The stock quantity exceeds the maximum supported length.");
    }
    return { quantityMode, boxes: 0, totalMeters: metres };
  }

  // Backward compatibility with the previous receive-stock form.
  const raw = String(formData.get("lengthMeters") || "").trim();
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
    throw new Error("Cable length must be a valid number.");
  }
  const metres = Number(raw);
  if (!Number.isFinite(metres) || metres <= 0) {
    throw new Error("Cable length must be greater than zero.");
  }
  if (metres > MAX_STOCK_METRES) {
    throw new Error("The stock quantity exceeds the maximum supported length.");
  }
  return { quantityMode: "legacy", boxes: 0, totalMeters: metres };
}

async function validateSelection(
  tx: Prisma.TransactionClient,
  wireSizeId: string,
  warehouseId: string,
) {
  if (!wireSizeId) throw new Error("Please complete the cable selection.");
  if (!warehouseId) throw new Error("Please select a warehouse.");

  const wireSize = await tx.wireSize.findUnique({
    where: { id: wireSizeId },
    include: {
      configuration: {
        include: { category: { include: { material: true } } },
      },
    },
  });
  if (!wireSize) throw new Error("Selected wire size was not found.");

  const warehouse = await tx.warehouse.findUnique({ where: { id: warehouseId } });
  if (!warehouse || warehouse.status !== "ACTIVE") {
    throw new Error("Selected warehouse is unavailable.");
  }

  return wireSize;
}

async function createStockUnit(args: {
  tx: Prisma.TransactionClient;
  wireSizeId: string;
  warehouseId: string;
  supplierId: string | null;
  boxes: number;
  totalMeters: number;
  unitType: string;
  movementType: "RECEIPT" | "MANUFACTURE";
  notes: string;
}): Promise<string> {
  const { tx, wireSizeId, warehouseId, supplierId, boxes, totalMeters, unitType, movementType, notes } = args;

  const unitCode = `NEX-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const inventoryUnit = await tx.inventoryUnit.create({
    data: {
      unitCode,
      unitType,
      wireSizeId,
      warehouseId,
      supplierId,
      initialLengthMeters: totalMeters.toFixed(3),
      remainingLengthMeters: totalMeters.toFixed(3),
      status: "ACTIVE",
    },
  });

  await tx.stockMovement.create({
    data: {
      inventoryUnitId: inventoryUnit.id,
      movementType,
      quantityPieces: boxes > 0 ? boxes : unitType === "LOOSE" ? 0 : 1,
      quantityMeters: totalMeters.toFixed(3),
      toWarehouseId: warehouseId,
      supplierId,
      referenceNumber: unitCode,
      notes: notes || (movementType === "MANUFACTURE" ? "Newly manufactured stock" : "Initial stock receipt"),
    },
  });

  return inventoryUnit.id;
}

export async function manufactureStock(formData: FormData) {
  await requirePermission("inventory.create");
  const submissionId = getSubmissionId(formData);

  const wireSizeId = String(formData.get("wireSizeId") || "").trim();
  const warehouseId = String(formData.get("warehouseId") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const quantity = readQuantity(formData);

  try {
    await prisma.$transaction(async (tx) => {
      await registerSubmission(tx, submissionId, "MANUFACTURE_STOCK");
      await validateSelection(tx, wireSizeId, warehouseId);
      const inventoryUnitId = await createStockUnit({
        tx,
        wireSizeId,
        warehouseId,
        supplierId: null,
        boxes: quantity.boxes,
        totalMeters: quantity.totalMeters,
        unitType: quantity.boxes > 0 ? "BOX" : "LOOSE",
        movementType: "MANUFACTURE",
        notes,
      });
      await completeSubmission(tx, submissionId, inventoryUnitId);
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "MANUFACTURE_STOCK",
    );
    if (previous) {
      revalidateInventoryViews();
      redirect("/admin/inventory?success=manufactured");
    }
    if (isUniqueConstraintError(error)) {
      throw new Error(
        "This stock entry was already submitted. Refresh inventory to see it.",
      );
    }
    throw error;
  }
  revalidateInventoryViews();
  redirect("/admin/inventory?success=manufactured");
}

export async function receiveStock(formData: FormData) {
  await requirePermission("inventory.create");
  const submissionId = getSubmissionId(formData);

  const wireSizeId = String(formData.get("wireSizeId") || "").trim();
  const warehouseId = String(formData.get("warehouseId") || "").trim();
  const supplierId = String(formData.get("supplierId") || "").trim() || null;
  const notes = String(formData.get("notes") || "").trim();
  const quantity = readQuantity(formData);
  const legacyUnitType = String(formData.get("unitType") || "ROLL").trim();

  if (quantity.quantityMode === "legacy" && !["ROLL", "COIL", "PIECE"].includes(legacyUnitType)) {
    throw new Error("Invalid inventory unit type.");
  }

  try {
    await prisma.$transaction(async (tx) => {
      await registerSubmission(tx, submissionId, "RECEIVE_STOCK");
      const wireSize = await validateSelection(tx, wireSizeId, warehouseId);

      if (supplierId) {
        const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
        if (!supplier || supplier.status !== "ACTIVE") {
          throw new Error("Selected supplier is unavailable.");
        }

        const materialId = wireSize.configuration.category.materialId;
        const supplierMaterial = await tx.supplierMaterial.findUnique({
          where: { supplierId_materialId: { supplierId, materialId } },
        });
        if (!supplierMaterial) {
          throw new Error("This supplier is not registered for the selected wire material.");
        }
      }

      const inventoryUnitId = await createStockUnit({
        tx,
        wireSizeId,
        warehouseId,
        supplierId,
        boxes: quantity.boxes,
        totalMeters: quantity.totalMeters,
        unitType: quantity.boxes > 0 ? "BOX" : quantity.quantityMode === "loose" ? "LOOSE" : legacyUnitType,
        movementType: "RECEIPT",
        notes,
      });
      await completeSubmission(tx, submissionId, inventoryUnitId);
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "RECEIVE_STOCK",
    );
    if (previous) {
      revalidateInventoryViews();
      redirect("/admin/inventory?success=received");
    }
    if (isUniqueConstraintError(error)) {
      throw new Error(
        "This stock entry was already submitted. Refresh inventory to see it.",
      );
    }
    throw error;
  }

  revalidateInventoryViews();
  redirect("/admin/inventory?success=received");
}

export async function updateInventoryEntry(formData: FormData) {
  await requirePermission("inventory.edit");

  const inventoryUnitId = String(formData.get("inventoryUnitId") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const quantity = readQuantity(formData);
  if (!inventoryUnitId) throw new Error("Select an inventory entry.");
  if (!["boxes", "loose"].includes(quantity.quantityMode)) {
    throw new Error("Select boxes or loose metres to edit this entry.");
  }
  if (notes.length > 1000) {
    throw new Error("Notes must be 1,000 characters or fewer.");
  }

  await prisma.$transaction(
    async (tx) => {
      const unit = await tx.inventoryUnit.findUnique({
        where: { id: inventoryUnitId },
        include: {
          movements: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true, movementType: true, saleId: true },
          },
        },
      });

      if (!unit) throw new Error("The inventory entry no longer exists.");
      if (
        (unit.unitType === "BOX" && quantity.quantityMode !== "boxes") ||
        (unit.unitType !== "BOX" && quantity.quantityMode !== "loose")
      ) {
        throw new Error("Keep the original box or loose-metre entry type.");
      }
      if (
        unit.movements.length !== 1 ||
        !["MANUFACTURE", "RECEIPT"].includes(unit.movements[0].movementType) ||
        unit.movements[0].saleId
      ) {
        throw new Error(
          "This entry has movement history. Entries with sales or other stock movements cannot be edited.",
        );
      }

      const updated = await tx.inventoryUnit.updateMany({
        where: {
          id: unit.id,
          initialLengthMeters: unit.initialLengthMeters,
          remainingLengthMeters: unit.remainingLengthMeters,
          status: unit.status,
        },
        data: {
          initialLengthMeters: quantity.totalMeters.toFixed(3),
          remainingLengthMeters: quantity.totalMeters.toFixed(3),
          status: "ACTIVE",
        },
      });

      if (updated.count !== 1) {
        throw new Error(
          "Stock changed while editing. Refresh the inventory and try again.",
        );
      }

      await tx.stockMovement.update({
        where: { id: unit.movements[0].id },
        data: {
          quantityPieces:
            quantity.boxes > 0
              ? quantity.boxes
              : unit.unitType === "LOOSE"
                ? 0
                : 1,
          quantityMeters: quantity.totalMeters.toFixed(3),
          notes: notes || null,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/dashboard");
  redirect("/admin/inventory?success=entry-updated");
}

export async function deleteInventoryEntry(formData: FormData) {
  await requirePermission("inventory.delete");
  const inventoryUnitId = String(formData.get("inventoryUnitId") || "").trim();
  if (!inventoryUnitId) throw new Error("Select an inventory entry.");

  await prisma.$transaction(
    async (tx) => {
      const unit = await tx.inventoryUnit.findUnique({
        where: { id: inventoryUnitId },
        include: {
          movements: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true, saleId: true, movementType: true },
          },
        },
      });

      if (!unit) throw new Error("The inventory entry no longer exists.");
      if (
        unit.movements.length !== 1 ||
        unit.movements[0].saleId ||
        !["MANUFACTURE", "RECEIPT"].includes(unit.movements[0].movementType)
      ) {
        throw new Error(
          "This entry has additional movement history and cannot be deleted. Keep it for stock and invoice audit records.",
        );
      }

      await tx.stockMovement.delete({ where: { id: unit.movements[0].id } });
      await tx.inventoryUnit.delete({ where: { id: unit.id } });
    },
    { isolationLevel: "Serializable" },
  );

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/dashboard");
  redirect("/admin/inventory?success=entry-deleted");
}

export async function getInventoryUnitHistory(inventoryUnitId: string) {
  await requirePermission("inventory.view");
  const id = inventoryUnitId.trim();
  if (!id) throw new Error("Select an inventory record.");

  const unit = await prisma.inventoryUnit.findUnique({
    where: { id },
    select: {
      id: true,
      movements: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          fromWarehouse: { select: { name: true } },
          toWarehouse: { select: { name: true } },
          performedBy: { select: { name: true } },
          sale: { select: { id: true, invoiceNumber: true } },
        },
      },
    },
  });

  if (!unit) throw new Error("The inventory record no longer exists.");

  return unit.movements.map((movement) => ({
    id: movement.id,
    movementType: movement.movementType,
    quantityPieces: movement.quantityPieces,
    quantityMeters: Number(movement.quantityMeters),
    createdAt: movement.createdAt.toISOString(),
    notes: movement.notes,
    referenceNumber: movement.referenceNumber,
    fromWarehouseName: movement.fromWarehouse?.name ?? null,
    toWarehouseName: movement.toWarehouse?.name ?? null,
    performedByName: movement.performedBy?.name ?? null,
    saleId: movement.sale?.id ?? null,
    invoiceNumber: movement.sale?.invoiceNumber ?? null,
  }));
}

export async function keepLowStockAlert(alertId: string) {
  await requirePermission("inventory.adjust");
  const id = alertId.trim();
  if (!id) throw new Error("Select a low-stock alert.");

  await prisma.$transaction(async (tx) => {
    const alert = await tx.inventoryLowStockAlert.findUnique({
      where: { id },
    });
    if (!alert || !alert.isLow || alert.decision) {
      throw new Error("This low-stock alert is no longer awaiting a decision.");
    }

    const balance = await tx.inventoryUnit.aggregate({
      where: {
        wireSizeId: alert.wireSizeId,
        warehouseId: alert.warehouseId,
        status: "ACTIVE",
        remainingLengthMeters: { gt: 0 },
      },
      _sum: { remainingLengthMeters: true },
    });
    const availableMeters = Number(balance._sum.remainingLengthMeters ?? 0);

    if (
      availableMeters <= 0 ||
      availableMeters > LOW_STOCK_THRESHOLD_METERS
    ) {
      throw new Error("Stock changed; refresh the inventory alert list.");
    }

    await tx.inventoryLowStockAlert.update({
      where: { id },
      data: {
        decision: "KEEP",
        availableMeters: availableMeters.toFixed(3),
        reviewedAt: new Date(),
      },
    });
  });

  revalidateInventoryViews();
  return { success: true };
}

export async function moveLowStockToScrap(alertId: string) {
  const actor = await requirePermission("inventory.adjust");
  const id = alertId.trim();
  if (!id) throw new Error("Select a low-stock alert.");

  await prisma.$transaction(
    async (tx) => {
      const alert = await tx.inventoryLowStockAlert.findUnique({
        where: { id },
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
        },
      });
      if (!alert || !alert.isLow || alert.decision) {
        throw new Error("This low-stock alert is no longer awaiting a decision.");
      }

      const units = await tx.inventoryUnit.findMany({
        where: {
          wireSizeId: alert.wireSizeId,
          warehouseId: alert.warehouseId,
          status: "ACTIVE",
          remainingLengthMeters: { gt: 0 },
        },
        orderBy: [{ receivedAt: "asc" }, { createdAt: "asc" }],
      });
      const availableMeters = units.reduce(
        (sum, unit) => sum + Number(unit.remainingLengthMeters),
        0,
      );
      if (
        availableMeters <= 0 ||
        availableMeters > LOW_STOCK_THRESHOLD_METERS
      ) {
        throw new Error("Stock changed; refresh the inventory alert list.");
      }

      const materialName =
        alert.wireSize.configuration.category.material.name;
      const salvage = await tx.salvageEntry.create({
        data: {
          sourceType: "LOW_STOCK_SCRAP",
          material: normalizeSalvageMaterial(materialName),
          quantity: availableMeters.toFixed(3),
          unit: "METER",
          status: "PENDING",
          wireSizeId: alert.wireSizeId,
          warehouseId: alert.warehouseId,
          createdById: actor.id,
          referenceNumber: `SCRAP-${alert.id}`,
          notes: `Moved from saleable stock after low-stock review (${materialName} / ${alert.wireSize.configuration.category.name} / ${alert.wireSize.sizeMm.toString()} mm).`,
        },
      });

      for (const unit of units) {
        const quantityMeters = Number(unit.remainingLengthMeters);
        const updated = await tx.inventoryUnit.updateMany({
          where: {
            id: unit.id,
            status: "ACTIVE",
            remainingLengthMeters: unit.remainingLengthMeters,
          },
          data: {
            remainingLengthMeters: "0.000",
            status: "DEPLETED",
          },
        });
        if (updated.count !== 1) {
          throw new Error(
            "Stock changed while moving it to scrap. The transaction was cancelled.",
          );
        }

        await tx.stockMovement.create({
          data: {
            inventoryUnitId: unit.id,
            movementType: "SCRAP",
            quantityMeters: quantityMeters.toFixed(3),
            fromWarehouseId: alert.warehouseId,
            referenceNumber: salvage.referenceNumber,
            salvageEntryId: salvage.id,
            performedById: actor.id,
            notes: "Removed from saleable stock and added to pending scrap recovery.",
          },
        });
      }

      await tx.inventoryLowStockAlert.update({
        where: { id },
        data: {
          decision: "SCRAP",
          availableMeters: "0.000",
          reviewedAt: new Date(),
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  revalidateInventoryViews();
  return { success: true };
}

export async function processSalvageEntry(formData: FormData) {
  const actor = await requirePermission("inventory.adjust");
  const id = String(formData.get("salvageEntryId") ?? "").trim();
  const recoveredKg = parsePositiveQuantity(
    String(formData.get("recoveredKg") ?? "").trim(),
    "recovered kilograms",
  );
  const notes = String(formData.get("notes") ?? "").trim();
  if (!id) throw new Error("Select a salvage entry.");
  if (notes.length > 1000) throw new Error("Notes must be 1,000 characters or fewer.");

  await prisma.$transaction(
    async (tx) => {
      const entry = await tx.salvageEntry.findUnique({ where: { id } });
      if (!entry || entry.status !== "PENDING") {
        throw new Error("This salvage entry has already been processed.");
      }
      if (entry.sourceType === "LOW_STOCK_SCRAP") {
        throw new Error(
          "Cable moved from low stock must be recovered with its material batch.",
        );
      }
      if (
        entry.unit === "KG" &&
        recoveredKg > Number(entry.quantity) + 0.000001
      ) {
        throw new Error(
          "Recovered kilograms cannot exceed the kilograms received.",
        );
      }

      const updated = await tx.salvageEntry.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status: "PROCESSED",
          recoveredKg: recoveredKg.toFixed(3),
          processedAt: new Date(),
          notes: notes || entry.notes,
        },
      });
      if (updated.count !== 1) {
        throw new Error("This salvage entry changed; refresh and try again.");
      }

      await tx.recoveredMaterialMovement.create({
        data: {
          material: entry.material,
          movementType: "RECOVERY",
          quantityKg: recoveredKg.toFixed(3),
          salvageEntryId: entry.id,
          performedById: actor.id,
          notes: notes || `Recovered from salvage entry ${entry.id}.`,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  revalidateInventoryViews();
  redirect("/admin/inventory?tab=scrap&success=recovery-recorded");
}

export async function processLowStockScrapBatch(formData: FormData) {
  const actor = await requirePermission("inventory.adjust");
  const material = String(formData.get("material") ?? "").trim();
  const recoveredKg = parsePositiveQuantity(
    String(formData.get("recoveredKg") ?? "").trim(),
    "recovered kilograms",
  );
  const notes = String(formData.get("notes") ?? "").trim();

  if (!["COPPER", "ALUMINIUM"].includes(material)) {
    throw new Error("Choose copper or aluminium.");
  }
  if (notes.length > 1000) {
    throw new Error("Notes must be 1,000 characters or fewer.");
  }

  await prisma.$transaction(
    async (tx) => {
      const entries = await tx.salvageEntry.findMany({
        where: {
          sourceType: "LOW_STOCK_SCRAP",
          material,
          status: "PENDING",
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });
      if (entries.length === 0) {
        throw new Error(`There are no pending ${material.toLowerCase()} scrap entries to recover.`);
      }
      if (entries.some((entry) => entry.unit !== "METER")) {
        throw new Error("Low-stock cable scrap contains an unexpected unit. Refresh and review the entries.");
      }

      const sourceQuantityMeters = Number(
        entries
          .reduce((sum, entry) => sum + Number(entry.quantity), 0)
          .toFixed(3),
      );
      const processedAt = new Date();
      const batch = await tx.salvageRecoveryBatch.create({
        data: {
          material,
          recoveredKg: recoveredKg.toFixed(3),
          sourceEntryCount: entries.length,
          sourceQuantityMeters: sourceQuantityMeters.toFixed(3),
          notes: notes || null,
          processedById: actor.id,
          processedAt,
        },
      });

      const updated = await tx.salvageEntry.updateMany({
        where: {
          id: { in: entries.map((entry) => entry.id) },
          sourceType: "LOW_STOCK_SCRAP",
          material,
          status: "PENDING",
        },
        data: {
          status: "PROCESSED",
          recoveryBatchId: batch.id,
          processedAt,
        },
      });
      if (updated.count !== entries.length) {
        throw new Error("The pending scrap entries changed. Refresh and record the recovery again.");
      }

      await tx.recoveredMaterialMovement.create({
        data: {
          material,
          movementType: "RECOVERY",
          quantityKg: recoveredKg.toFixed(3),
          recoveryBatchId: batch.id,
          performedById: actor.id,
          notes:
            notes ||
            `Combined recovery from ${entries.length} low-stock scrap entries (${sourceQuantityMeters.toFixed(3)} m).`,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  revalidateInventoryViews();
  redirect("/admin/inventory?tab=scrap&success=recovery-recorded");
}

export async function recordScrapMaterialSale(formData: FormData) {
  const actor = await requirePermission("inventory.adjust");
  const material = String(formData.get("material") ?? "").trim();
  let quantityKg: number;
  try {
    quantityKg = parsePositiveQuantity(
      String(formData.get("quantityKg") ?? "").trim(),
      "kilograms",
    );
  } catch (error) {
    return {
      status: "error" as const,
      message:
        error instanceof Error ? error.message : "Enter a valid quantity in kilograms.",
    };
  }
  const saleAmountRaw = String(formData.get("saleAmount") ?? "").trim();
  const saleAmount = Number(saleAmountRaw);
  const notes = String(formData.get("notes") ?? "").trim();

  if (!["COPPER", "ALUMINIUM"].includes(material)) {
    return { status: "error" as const, message: "Choose copper or aluminium." };
  }
  if (
    !/^\d+(\.\d{1,2})?$/.test(saleAmountRaw) ||
    !Number.isFinite(saleAmount) ||
    saleAmount <= 0
  ) {
    return {
      status: "error" as const,
      message: "Enter the total scrap sale amount with up to 2 decimals.",
    };
  }
  if (notes.length > 1000) {
    return {
      status: "error" as const,
      message: "Notes must be 1,000 characters or fewer.",
    };
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const movements = await tx.recoveredMaterialMovement.groupBy({
        by: ["movementType"],
        where: { material },
        _sum: { quantityKg: true },
      });
      const availableKg = movements.reduce(
        (sum, movement) =>
          sum +
          (movement.movementType === "RECOVERY"
            ? Number(movement._sum.quantityKg ?? 0)
            : -Number(movement._sum.quantityKg ?? 0)),
        0,
      );
      if (quantityKg > availableKg + 0.000001) {
        return {
          error:
            `Only ${Math.max(0, availableKg).toFixed(3)} kg of ${material.toLowerCase()} is available.`,
        };
      }

      await tx.recoveredMaterialMovement.create({
        data: {
          material,
          movementType: "SCRAP_SALE",
          quantityKg: quantityKg.toFixed(3),
          saleAmount: saleAmount.toFixed(2),
          performedById: actor.id,
          notes: notes || null,
        },
      });
      return { error: null };
    },
    { isolationLevel: "Serializable" },
  );

  if (result.error) {
    return { status: "error" as const, message: result.error };
  }

  revalidateInventoryViews();
  redirect("/admin/inventory?tab=scrap&success=scrap-sale-recorded");
}


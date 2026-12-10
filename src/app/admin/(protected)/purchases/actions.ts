
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";
import {
  completeSubmission,
  findCompletedSubmission,
  getSubmissionId,
  registerSubmission,
} from "@/lib/submission-idempotency";

const clean = (value: FormDataEntryValue | null) =>
  String(value ?? "").trim();
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

async function requireUser(permission: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw new Error("Unauthorized. Please sign in again.");
  }

  await requirePermission(permission);
  return session;
}

function refresh() {
  revalidatePath("/admin/purchases");
  revalidatePath("/admin/dashboard");
}

/* --------------------------------
   CATALOGUE: CREATE PRODUCT
--------------------------------- */

export async function createPurchaseProduct(formData: FormData) {
  await requireUser("purchases.create");

  const name = clean(formData.get("name"));
  const category = clean(formData.get("category"));
  const description = clean(formData.get("description"));
  const imageUrl = clean(formData.get("imageUrl"));

  if (!name || !category) {
    throw new Error("Product name and category are required.");
  }

  const variantsRaw = clean(formData.get("variantsJson"));

  let variants: unknown;

  try {
    variants = JSON.parse(variantsRaw || "[]");
  } catch {
    throw new Error("Invalid variants.");
  }

  if (!Array.isArray(variants) || variants.length === 0) {
    throw new Error("Add at least one purchase variant.");
  }

  const parsedVariants = variants.map((variant) => {
    if (!isRecord(variant)) {
      throw new Error("Every purchase variant must be an object.");
    }

    const weightValue = variant.weightPerUnitKg;

    return {
      label: String(variant.label ?? "").trim(),
      unit: String(variant.unit ?? "").trim(),
      weightPerUnitKg:
        weightValue === null || weightValue === undefined || weightValue === ""
          ? null
          : Number(weightValue),
    };
  });

  for (const variant of parsedVariants) {
    if (!variant.label || !variant.unit) {
      throw new Error("Every variant needs a label and unit.");
    }

    if (
      variant.weightPerUnitKg !== null &&
      (!Number.isFinite(variant.weightPerUnitKg) ||
        variant.weightPerUnitKg <= 0)
    ) {
      throw new Error("Variant weight must be greater than zero.");
    }
  }

  await prisma.purchaseProduct.create({
    data: {
      name,
      category,
      description: description || null,
      imageUrl: imageUrl || null,
      variants: {
        create: parsedVariants.map((variant, index) => ({
          label: variant.label,
          unit: variant.unit,
          weightPerUnitKg: variant.weightPerUnitKg,
          sortOrder: index,
        })),
      },
    },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   CATALOGUE: UPDATE PRODUCT
--------------------------------- */

export async function updatePurchaseProduct(formData: FormData) {
  await requireUser("purchases.edit");

  const id = clean(formData.get("id"));
  const name = clean(formData.get("name"));
  const category = clean(formData.get("category"));
  const description = clean(formData.get("description"));
  const imageUrl = clean(formData.get("imageUrl"));

  if (!id || !name || !category) {
    throw new Error("Product, name and category are required.");
  }

  await prisma.purchaseProduct.update({
    where: { id },
    data: {
      name,
      category,
      description: description || null,
      imageUrl: imageUrl || null,
    },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   CATALOGUE: ARCHIVE PRODUCT
--------------------------------- */

export async function archivePurchaseProduct(id: string) {
  await requireUser("purchases.delete");

  if (!id) throw new Error("Product ID is required.");

  await prisma.purchaseProduct.update({
    where: { id },
    data: { isActive: false },
  });

  await prisma.purchaseProductVariant.updateMany({
    where: { purchaseProductId: id },
    data: { isActive: false },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   CATALOGUE: ADD VARIANT
--------------------------------- */

export async function createPurchaseVariant(formData: FormData) {
  await requireUser("purchases.create");

  const purchaseProductId = clean(formData.get("purchaseProductId"));
  const label = clean(formData.get("label"));
  const unit = clean(formData.get("unit"));
  const weightValue = clean(formData.get("weightPerUnitKg"));

  if (!purchaseProductId || !label || !unit) {
    throw new Error("Product, variant label and unit are required.");
  }

  const weightPerUnitKg = weightValue ? Number(weightValue) : null;

  if (
    weightPerUnitKg !== null &&
    (!Number.isFinite(weightPerUnitKg) || weightPerUnitKg <= 0)
  ) {
    throw new Error("Enter a valid variant weight.");
  }

  const product = await prisma.purchaseProduct.findUnique({
    where: { id: purchaseProductId },
    select: { id: true, isActive: true },
  });

  if (!product?.isActive) {
    throw new Error("This catalogue product is not active.");
  }

  await prisma.purchaseProductVariant.create({
    data: {
      purchaseProductId,
      label,
      unit,
      weightPerUnitKg,
    },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   CATALOGUE: UPDATE VARIANT
--------------------------------- */

export async function updatePurchaseVariant(formData: FormData) {
  await requireUser("purchases.edit");

  const id = clean(formData.get("id"));
  const label = clean(formData.get("label"));
  const unit = clean(formData.get("unit"));
  const weightValue = clean(formData.get("weightPerUnitKg"));

  if (!id || !label || !unit) {
    throw new Error("Variant, label and unit are required.");
  }

  const weightPerUnitKg = weightValue ? Number(weightValue) : null;

  if (
    weightPerUnitKg !== null &&
    (!Number.isFinite(weightPerUnitKg) || weightPerUnitKg <= 0)
  ) {
    throw new Error("Enter a valid variant weight.");
  }

  await prisma.purchaseProductVariant.update({
    where: { id },
    data: {
      label,
      unit,
      weightPerUnitKg,
    },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   CATALOGUE: ARCHIVE VARIANT
--------------------------------- */

export async function archivePurchaseVariant(id: string) {
  await requireUser("purchases.delete");

  if (!id) throw new Error("Variant ID is required.");

  await prisma.purchaseProductVariant.update({
    where: { id },
    data: { isActive: false },
  });

  refresh();

  return { success: true };
}

/* --------------------------------
   PURCHASE: CREATE
--------------------------------- */

type SubmittedItem = {
  kind: "RAW" | "CABLE";
  purchaseProductVariantId: string;
  wireSizeId: string;
  quantity: number;
  unitRate: number;
};

function parsePurchase(formData: FormData) {
  const purchaseDateValue = clean(formData.get("purchaseDate"));
  const referenceNumber = clean(formData.get("referenceNumber")) || null;
  const notes = clean(formData.get("notes")) || null;

  const purchaseType = clean(formData.get("purchaseType")).toUpperCase();
  const vendorId = clean(formData.get("vendorId"));
  const partyName = clean(formData.get("partyName"));
  const partyPhone = clean(formData.get("partyPhone"));
  const partyGstin = clean(formData.get("partyGstin"));
  const amountPaid = Number(formData.get("amountPaid") ?? 0);

  if (!purchaseDateValue) {
    throw new Error("Select a purchase date.");
  }

  const purchaseDate = new Date(`${purchaseDateValue}T12:00:00`);

  if (Number.isNaN(purchaseDate.getTime())) {
    throw new Error("Enter a valid purchase date.");
  }

  if (!["REGULAR", "LOCAL_RECEIPT"].includes(purchaseType)) {
    throw new Error("Select a valid purchase source.");
  }

  if (purchaseType === "REGULAR" && !vendorId) {
    throw new Error("Select a vendor from the purchase catalogue.");
  }

  if (purchaseType === "LOCAL_RECEIPT" && !partyName) {
    throw new Error("Enter the local receipt name.");
  }

  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    throw new Error("Enter a valid amount paid.");
  }

  let submitted: unknown;

  try {
    submitted = JSON.parse(clean(formData.get("itemsJson")) || "[]");
  } catch {
    throw new Error("Invalid purchase items.");
  }

  if (!Array.isArray(submitted) || submitted.length === 0) {
    throw new Error("Add at least one purchase item.");
  }

  const items = submitted.map((item) => {
    if (!isRecord(item)) {
      throw new Error("Every purchase item must be an object.");
    }

    const kind = String(item.kind ?? "").toUpperCase();
    if (kind !== "RAW" && kind !== "CABLE") {
      throw new Error("Select a raw material or cable for every item.");
    }

    return {
      kind,
      purchaseProductVariantId: String(
        item.purchaseProductVariantId ?? "",
      ).trim(),
      wireSizeId: String(item.wireSizeId ?? "").trim(),
      quantity: Number(item.quantity),
      unitRate: Number(item.unitRate),
    } satisfies SubmittedItem;
  });

  for (const item of items) {
    if (item.kind === "RAW" && !item.purchaseProductVariantId) {
      throw new Error("Select a material variant for every item.");
    }

    if (item.kind === "CABLE" && !item.wireSizeId) {
      throw new Error("Select a cable material, category, core, and size for every cable item.");
    }

    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error("Every item must have a valid quantity.");
    }

    if (
      Math.round(item.quantity * 1000) !==
      item.quantity * 1000
    ) {
      throw new Error("Quantity supports up to 3 decimal places.");
    }

    if (!Number.isFinite(item.unitRate) || item.unitRate < 0) {
      throw new Error("Enter a valid rate for every item.");
    }
  }

  return {
    purchaseDate,
    referenceNumber,
    notes,
    purchaseType,
    vendorId,
    partyName,
    partyPhone,
    partyGstin,
    amountPaid,
    items,
  };
}

export async function createPurchase(formData: FormData) {
  const session = await requireUser("purchases.create");
  const data = parsePurchase(formData);
  const submissionId = getSubmissionId(formData);

  const variantIds = [
    ...new Set(
      data.items
        .filter((item) => item.kind === "RAW")
        .map((item) => item.purchaseProductVariantId),
    ),
  ];

  const variants = await prisma.purchaseProductVariant.findMany({
    where: {
      id: { in: variantIds },
      isActive: true,
      purchaseProduct: { isActive: true },
    },
    include: {
      purchaseProduct: true,
    },
  });

  if (variants.length !== variantIds.length) {
    throw new Error(
      "One or more selected materials are no longer active. Refresh the page."
    );
  }

  const wireSizeIds = [
    ...new Set(
      data.items
        .filter((item) => item.kind === "CABLE")
        .map((item) => item.wireSizeId),
    ),
  ];
  const wireSizes = await prisma.wireSize.findMany({
    where: { id: { in: wireSizeIds } },
    include: {
      configuration: {
        include: {
          category: {
            include: { material: true },
          },
        },
      },
    },
  });

  if (wireSizes.length !== wireSizeIds.length) {
    throw new Error(
      "One or more selected cable sizes are no longer available. Refresh the page.",
    );
  }

  const variantMap = new Map(
    variants.map((variant) => [variant.id, variant])
  );
  const wireSizeMap = new Map(wireSizes.map((size) => [size.id, size]));

  const items = data.items.map((item) => {
    if (item.kind === "CABLE") {
      const wireSize = wireSizeMap.get(item.wireSizeId);
      if (!wireSize) {
        throw new Error("Selected cable size was not found.");
      }

      const materialName = wireSize.configuration.category.material.name;
      const categoryName = wireSize.configuration.category.name;
      const coreLabel = wireSize.configuration.coreLabel;
      const sizeMm = wireSize.sizeMm.toString();

      return {
        materialType: materialName,
        purchaseProductVariantId: null,
        wireSizeId: wireSize.id,
        productNameSnapshot: materialName,
        variantLabelSnapshot: `${categoryName} · ${coreLabel || "Core not specified"} · ${sizeMm} sq mm`,
        weightPerUnitKg: null,
        wireCategoryNameSnapshot: categoryName,
        wireCoreLabelSnapshot: coreLabel,
        wireSizeMmSnapshot: sizeMm,
        quantity: item.quantity.toFixed(3),
        unit: "m",
        unitRate: item.unitRate.toFixed(2),
        lineTotal: (item.quantity * item.unitRate).toFixed(2),
      };
    }

    const variant = variantMap.get(item.purchaseProductVariantId);

    if (!variant) {
      throw new Error("Selected material variant was not found.");
    }

    return {
      materialType: variant.purchaseProduct.name,
      purchaseProductVariantId: variant.id,
      productNameSnapshot: variant.purchaseProduct.name,
      variantLabelSnapshot: variant.label,
      weightPerUnitKg: variant.weightPerUnitKg,
      quantity: item.quantity.toFixed(3),
      unit: variant.unit,
      unitRate: item.unitRate.toFixed(2),
      lineTotal: (item.quantity * item.unitRate).toFixed(2),
    };
  });

  const subtotal = Number(
    items.reduce(
      (sum, item) =>
        sum + Number(item.quantity) * Number(item.unitRate),
      0
    ).toFixed(2)
  );

  if (subtotal <= 0) {
    throw new Error("Purchase total must be greater than zero.");
  }

  if (data.amountPaid > subtotal) {
    throw new Error("Amount paid cannot exceed the purchase total.");
  }

  const balance = Number((subtotal - data.amountPaid).toFixed(2));

  const paymentStatus =
    balance <= 0
      ? "PAID"
      : data.amountPaid > 0
        ? "PARTIAL"
        : "UNPAID";

  const vendor =
    data.purchaseType === "REGULAR"
        ? await prisma.purchaseVendor.findUnique({
            where: { id: data.vendorId },
          })
        : null;

  if (data.purchaseType === "REGULAR" && !vendor) {
    throw new Error("The selected vendor no longer exists. Refresh and try again.");
  }

  const partyName = vendor?.name ?? data.partyName;
  const partyPhone = vendor ? vendor.phone : data.partyPhone;
  const partyGstin = vendor ? vendor.gstNumber : data.partyGstin;

  try {
    await prisma.$transaction(async (tx) => {
      await registerSubmission(tx, submissionId, "CREATE_PURCHASE");

      const party = await tx.purchaseParty.create({
        data: {
        name: partyName,
        phone: partyPhone || null,
        gstNumber: partyGstin || null,
        },
      });

      const purchase = await tx.purchase.create({
        data: {
          purchaseDate: data.purchaseDate,
          referenceNumber: data.referenceNumber,
          purchaseType: data.purchaseType,
          purchasePartyId: party.id,
          purchaseVendorId: vendor?.id ?? null,
          vendorNameSnapshot: vendor?.name ?? null,
          partyPhone: partyPhone || null,
          partyGstin: partyGstin || null,
          paymentStatus,
          amountPaid: data.amountPaid.toFixed(2),
          subtotal: subtotal.toFixed(2),
          notes: data.notes,
          createdById: session.user.id,
          items: {
            create: items,
          },
        },
      });

      await completeSubmission(tx, submissionId, purchase.id);
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "CREATE_PURCHASE",
    );
    if (!previous) throw error;
  }

  refresh();

  return { success: true };
}

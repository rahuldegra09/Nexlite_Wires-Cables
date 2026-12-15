"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";

async function requireUser(permission: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) throw new Error("Unauthorized. Please sign in again.");
  await requirePermission(permission);
  return session;
}

function clean(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function required(value: string, label: string) {
  if (!value) throw new Error(`${label} is required.`);
  return value;
}

function refreshCatalogue() {
  revalidatePath("/admin/purchases/catalogue");
  revalidatePath("/admin/purchases");
}

export async function createPurchaseProduct(formData: FormData) {
  await requireUser("purchases.create");

  const name = required(clean(formData.get("name")), "Material name");
  const category = required(clean(formData.get("category")), "Category");
  const sortOrderRaw = clean(formData.get("sortOrder")) || "0";
  const sortOrder = Number(sortOrderRaw);

  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new Error("Sort order must be a non-negative whole number.");
  }

  const variantLabels = formData.getAll("variantLabel").map((v) => String(v).trim());
  const variantUnits = formData.getAll("variantUnit").map((v) => String(v).trim());
  const variantWeights = formData.getAll("variantWeight").map((v) => String(v).trim());

  const variants = variantLabels.map((label, index) => ({
    label,
    unit: variantUnits[index] ?? "",
    weight: variantWeights[index] ?? "",
  })).filter((v) => v.label || v.unit || v.weight);

  if (!variants.length) throw new Error("Add at least one variant or purchase unit.");
  for (const variant of variants) {
    required(variant.label, "Variant label");
    required(variant.unit, "Variant unit");
    if (variant.weight && (!Number.isFinite(Number(variant.weight)) || Number(variant.weight) <= 0)) {
      throw new Error("Variant weight must be a positive number.");
    }
  }

  await prisma.purchaseProduct.create({
    data: {
      name,
      category,
      sortOrder,
      isActive: true,
      variants: {
        create: variants.map((variant, index) => ({
          label: variant.label,
          unit: variant.unit,
          weightPerUnitKg: variant.weight || null,
          sortOrder: index,
          isActive: true,
        })),
      },
    },
  });

  refreshCatalogue();
  redirect("/admin/purchases/catalogue?tab=catalogue&success=created");
}

export async function updatePurchaseProduct(formData: FormData) {
  await requireUser("purchases.edit");

  const id = required(clean(formData.get("productId")), "Material");
  const name = required(clean(formData.get("name")), "Material name");
  const category = required(clean(formData.get("category")), "Category");
  const sortOrder = Number(clean(formData.get("sortOrder")) || "0");

  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new Error("Sort order must be a non-negative whole number.");
  }

  await prisma.purchaseProduct.update({
    where: { id },
    data: { name, category, sortOrder },
  });

  refreshCatalogue();
  redirect("/admin/purchases/catalogue?tab=catalogue&success=updated");
}

export async function setPurchaseProductActive(formData: FormData) {
  await requireUser("purchases.edit");

  const id = required(clean(formData.get("productId")), "Material");
  const isActive = clean(formData.get("isActive")) === "true";

  await prisma.purchaseProduct.update({
    where: { id },
    data: { isActive },
  });

  refreshCatalogue();
  redirect("/admin/purchases/catalogue?tab=catalogue&success=status");
}

export async function createPurchaseVariant(formData: FormData) {
  await requireUser("purchases.create");

  const purchaseProductId = required(clean(formData.get("productId")), "Material");
  const label = required(clean(formData.get("label")), "Variant label");
  const unit = required(clean(formData.get("unit")), "Unit");
  const weight = clean(formData.get("weightPerUnitKg"));

  if (weight && (!Number.isFinite(Number(weight)) || Number(weight) <= 0)) {
    throw new Error("Weight must be a positive number.");
  }

  const product = await prisma.purchaseProduct.findUnique({
    where: { id: purchaseProductId },
    select: { id: true, isActive: true },
  });

  if (!product || !product.isActive) {
    throw new Error("Select an active material.");
  }

  const currentCount = await prisma.purchaseProductVariant.count({
    where: { purchaseProductId },
  });

  await prisma.purchaseProductVariant.create({
    data: {
      purchaseProductId,
      label,
      unit,
      weightPerUnitKg: weight || null,
      sortOrder: currentCount,
      isActive: true,
    },
  });

  refreshCatalogue();
  redirect("/admin/purchases/catalogue?tab=catalogue&success=variant");
}

export async function setPurchaseVariantActive(formData: FormData) {
  await requireUser("purchases.edit");

  const id = required(clean(formData.get("variantId")), "Variant");
  const isActive = clean(formData.get("isActive")) === "true";

  await prisma.purchaseProductVariant.update({
    where: { id },
    data: { isActive },
  });

  refreshCatalogue();
  redirect("/admin/purchases/catalogue?tab=catalogue&success=variant-status");
}

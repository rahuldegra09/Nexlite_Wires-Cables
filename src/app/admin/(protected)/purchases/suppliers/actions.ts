
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeGstin } from "@/lib/gstin";
import { requirePermission } from "@/lib/permissions";

async function requireSession(permission: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    throw new Error("Unauthorized. Please log in.");
  }

  await requirePermission(permission);
  return session;
}

function readSupplierForm(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const contactPerson = String(formData.get("contactPerson") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const gstin = normalizeGstin(String(formData.get("gstin") || ""));
  const imageUrl = String(formData.get("imageUrl") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const city = String(formData.get("city") || "").trim();
  const state = String(formData.get("state") || "").trim();
  const postalCode = String(formData.get("postalCode") || "").trim();

  const materialIds = [
    ...new Set(
      formData
        .getAll("materialIds")
        .map((value) => String(value).trim())
        .filter(Boolean)
    ),
  ];

  if (!name) {
    throw new Error("Supplier name is required.");
  }

  if (phone && !/^[+\d][\d\s()-]{6,19}$/.test(phone)) {
    throw new Error("Please enter a valid mobile number.");
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }

  if (postalCode && !/^\d{6}$/.test(postalCode)) {
    throw new Error("Please enter a valid 6-digit Indian postal code.");
  }

  if (imageUrl) {
    try {
      const url = new URL(imageUrl);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error();
      }
    } catch {
      throw new Error("Please enter a valid HTTP or HTTPS image URL.");
    }
  }

  return {
    name,
    contactPerson: contactPerson || null,
    phone: phone || null,
    email: email || null,
    gstin,
    imageUrl: imageUrl || null,
    address: address || null,
    city: city || null,
    state: state || null,
    postalCode: postalCode || null,
    materialIds,
  };
}

async function validateMaterialIds(materialIds: string[]) {
  if (materialIds.length === 0) return;

  const materials = await prisma.wireMaterial.findMany({
    where: {
      id: { in: materialIds },
    },
    select: { id: true },
  });

  if (materials.length !== materialIds.length) {
    throw new Error("One or more selected materials are invalid.");
  }
}

export async function createSupplier(formData: FormData) {
  await requireSession("suppliers.create");

  const data = readSupplierForm(formData);

  await validateMaterialIds(data.materialIds);

  const { materialIds, ...supplierData } = data;

  try {
    await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.create({
        data: {
          ...supplierData,
          status: "ACTIVE",
        },
      });

      if (materialIds.length > 0) {
        await tx.supplierMaterial.createMany({
          data: materialIds.map((materialId) => ({
            supplierId: supplier.id,
            materialId,
          })),
        });
      }
    });
  } catch (error) {
    console.error("Create supplier failed:", error);
    redirect("/admin/purchases/suppliers?error=create");
  }

  revalidatePath("/admin/purchases/suppliers");
  revalidatePath("/admin/dashboard");

  redirect("/admin/purchases/suppliers?success=created");
}

export async function updateSupplier(formData: FormData) {
  await requireSession("suppliers.edit");

  const id = String(formData.get("id") || "").trim();

  if (!id) {
    throw new Error("Supplier ID is missing.");
  }

  const data = readSupplierForm(formData);

  await validateMaterialIds(data.materialIds);

  const { materialIds, ...supplierData } = data;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.supplier.update({
        where: { id },
        data: supplierData,
      });

      await tx.supplierMaterial.deleteMany({
        where: { supplierId: id },
      });

      if (materialIds.length > 0) {
        await tx.supplierMaterial.createMany({
          data: materialIds.map((materialId) => ({
            supplierId: id,
            materialId,
          })),
        });
      }
    });
  } catch (error) {
    console.error("Update supplier failed:", error);
    redirect("/admin/purchases/suppliers?error=update");
  }

  revalidatePath("/admin/purchases/suppliers");
  revalidatePath("/admin/dashboard");

  redirect("/admin/purchases/suppliers?success=updated");
}

export async function toggleSupplierStatus(formData: FormData) {
  await requireSession("suppliers.edit");

  const id = String(formData.get("id") || "").trim();
  const status = String(formData.get("status") || "").trim();

  if (!id || !["ACTIVE", "INACTIVE"].includes(status)) {
    throw new Error("Invalid supplier status.");
  }

  await prisma.supplier.update({
    where: { id },
    data: { status },
  });

  revalidatePath("/admin/purchases/suppliers");
  revalidatePath("/admin/dashboard");

  redirect("/admin/purchases/suppliers?success=status");
}

export async function deleteSupplier(formData: FormData) {
  await requireSession("suppliers.delete");

  const id = String(formData.get("id") || "").trim();

  if (!id) {
    throw new Error("Supplier ID is missing.");
  }

  await prisma.supplier.delete({
    where: { id },
  });

  revalidatePath("/admin/purchases/suppliers");
  revalidatePath("/admin/dashboard");

  redirect("/admin/purchases/suppliers?success=deleted");
}

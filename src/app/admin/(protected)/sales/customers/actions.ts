"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { normalizeGstin } from "@/lib/gstin";
import { requirePermission } from "@/lib/permissions";

function readCustomer(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const contactPerson = String(formData.get("contactPerson") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const gstin = normalizeGstin(String(formData.get("gstin") ?? ""));
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim();
  const postalCode = String(formData.get("postalCode") ?? "").trim();

  if (!name) throw new Error("Customer name is required.");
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
      if (!["http:", "https:"].includes(new URL(imageUrl).protocol)) {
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
  };
}

export async function createCustomer(formData: FormData) {
  await requirePermission("customers.create");
  await prisma.customer.create({ data: readCustomer(formData) });
  revalidatePath("/admin/sales/customers");
  revalidatePath("/admin/sales");
  redirect("/admin/sales/customers?success=created");
}

export async function updateCustomer(formData: FormData) {
  await requirePermission("customers.edit");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) throw new Error("Customer ID is missing.");
  await prisma.customer.update({ where: { id }, data: readCustomer(formData) });
  revalidatePath("/admin/sales/customers");
  revalidatePath("/admin/sales");
  redirect("/admin/sales/customers?success=updated");
}

export async function setCustomerStatus(formData: FormData) {
  await requirePermission("customers.edit");
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!id || !["ACTIVE", "INACTIVE"].includes(status)) {
    throw new Error("Invalid customer status.");
  }
  await prisma.customer.update({ where: { id }, data: { status } });
  revalidatePath("/admin/sales/customers");
  revalidatePath("/admin/sales");
  redirect("/admin/sales/customers?success=status");
}

export async function deleteCustomer(formData: FormData) {
  await requirePermission("customers.delete");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) throw new Error("Customer ID is missing.");
  await prisma.customer.delete({ where: { id } });
  revalidatePath("/admin/sales/customers");
  revalidatePath("/admin/sales");
  redirect("/admin/sales/customers?success=deleted");
}

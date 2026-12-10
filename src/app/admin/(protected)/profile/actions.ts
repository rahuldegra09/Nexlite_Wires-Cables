"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { GSTIN_PATTERN, normalizeGstin } from "@/lib/gstin";
import { prisma } from "@/lib/prisma";

export type CompanyProfileFormValues = {
  companyName: string;
  legalName: string;
  gstin: string;
  cgstRate: string;
  sgstRate: string;
  igstRate: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  declaration: string;
};

export type CompanyProfileActionState = {
  status: "idle" | "error";
  message: string;
  field?: string;
  values?: CompanyProfileFormValues;
};

export async function saveCompanyProfile(
  _previousState: CompanyProfileActionState,
  formData: FormData,
): Promise<CompanyProfileActionState> {
  await requirePermission("profile.edit");

  const companyName = String(formData.get("companyName") ?? "").trim();
  const legalName = String(formData.get("legalName") ?? "").trim();
  const gstinValue = String(formData.get("gstin") ?? "").trim().toUpperCase();
  const cgstRateValue = String(formData.get("cgstRate") ?? "0").trim() || "0";
  const sgstRateValue = String(formData.get("sgstRate") ?? "0").trim() || "0";
  const igstRateValue = String(formData.get("igstRate") ?? "0").trim() || "0";
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim();
  const postalCode = String(formData.get("postalCode") ?? "").trim();
  const declaration = String(formData.get("declaration") ?? "").trim();
  const values = {
    companyName,
    legalName,
    gstin: gstinValue,
    cgstRate: cgstRateValue,
    sgstRate: sgstRateValue,
    igstRate: igstRateValue,
    phone,
    email,
    address,
    city,
    state,
    postalCode,
    declaration,
  };
  const invalid = (
    message: string,
    field?: string,
  ): CompanyProfileActionState => ({
    status: "error",
    message,
    field,
    values,
  });

  if (!companyName) {
    return invalid("Company display name is required.", "companyName");
  }
  if (gstinValue && !GSTIN_PATTERN.test(gstinValue)) {
    return invalid(
      "Enter the 15-character GSTIN exactly as shown on your registration.",
      "gstin",
    );
  }
  if (
    !/^\d{1,3}(\.\d{1,2})?$/.test(cgstRateValue) ||
    !/^\d{1,3}(\.\d{1,2})?$/.test(sgstRateValue) ||
    !/^\d{1,3}(\.\d{1,2})?$/.test(igstRateValue) ||
    Number(cgstRateValue) > 100 ||
    Number(sgstRateValue) > 100 ||
    Number(igstRateValue) > 100
  ) {
    return invalid("Enter each GST component rate between 0 and 100 with up to 2 decimals.");
  }
  const cgstRate = Number(cgstRateValue);
  const sgstRate = Number(sgstRateValue);
  const igstRate = Number(igstRateValue);
  const gstin = normalizeGstin(gstinValue);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return invalid("Enter a valid company email.", "email");
  }
  if (phone && !/^[+\d][\d\s()-]{6,19}$/.test(phone)) {
    return invalid("Enter a valid company phone number.", "phone");
  }
  if (postalCode && !/^\d{6}$/.test(postalCode)) {
    return invalid("Enter a valid 6-digit Indian postal code.", "postalCode");
  }
  if ((gstin || state || city || address) && (!state || !city || !address)) {
    return invalid("Complete the company address, city, and state.");
  }

  await prisma.companyProfile.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      companyName,
      legalName: legalName || null,
      gstin,
      cgstRate: cgstRate.toFixed(2),
      sgstRate: sgstRate.toFixed(2),
      igstRate: igstRate.toFixed(2),
      phone: phone || null,
      email: email || null,
      address: address || null,
      city: city || null,
      state: state || null,
      postalCode: postalCode || null,
      declaration: declaration || null,
    },
    update: {
      companyName,
      legalName: legalName || null,
      gstin,
      cgstRate: cgstRate.toFixed(2),
      sgstRate: sgstRate.toFixed(2),
      igstRate: igstRate.toFixed(2),
      phone: phone || null,
      email: email || null,
      address: address || null,
      city: city || null,
      state: state || null,
      postalCode: postalCode || null,
      declaration: declaration || null,
    },
  });

  revalidatePath("/admin/profile");
  revalidatePath("/admin/sales");
  revalidatePath("/admin/sales/add-sale");
  redirect("/admin/profile?saved=1");
}

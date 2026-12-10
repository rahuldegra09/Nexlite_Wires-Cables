"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GSTIN_PATTERN, normalizeGstin } from "@/lib/gstin";
import { calculateInvoiceTax } from "@/lib/invoice-tax";
import { requirePermission } from "@/lib/permissions";
import {
  getQuotationTaxKind,
} from "@/lib/quotation-tax";

const hasAtMostTwoDecimals = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function createQuotation(formData: FormData) {
  const actor = await requirePermission("sales.create");
  const recipientType = String(formData.get("recipientType") ?? "NONE");
  if (!["NONE", "CUSTOMER", "SUPPLIER"].includes(recipientType)) {
    throw new Error("Choose a valid quotation recipient type.");
  }
  const customerId =
    recipientType === "CUSTOMER"
      ? String(formData.get("customerId") ?? "").trim() || null
      : null;
  const supplierId =
    recipientType === "SUPPLIER"
      ? String(formData.get("supplierId") ?? "").trim() || null
      : null;
  const customerNameInput = String(formData.get("customerName") ?? "").trim();
  const customerPhoneInput = String(formData.get("customerPhone") ?? "").trim();
  const customerGstinInput = normalizeGstin(
    String(formData.get("customerGstin") ?? ""),
  );
  const customerAddressInput =
    String(formData.get("customerAddress") ?? "").trim() || null;
  const customerCityInput =
    String(formData.get("customerCity") ?? "").trim() || null;
  const customerStateInput =
    String(formData.get("customerState") ?? "").trim() || null;
  const customerPostalCodeInput =
    String(formData.get("customerPostalCode") ?? "").trim() || null;
  const validUntilInput = String(formData.get("validUntil") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const termsAndConditions =
    String(formData.get("termsAndConditions") ?? "").trim() || null;
  const discount = Number(formData.get("discount") ?? 0);
  const rawItems = String(formData.get("itemsJson") ?? "[]");

  if (notes.length > 2000 || (termsAndConditions?.length ?? 0) > 2000) {
    throw new Error("Terms and notes must be 2,000 characters or fewer.");
  }
  if (
    !Number.isFinite(discount) ||
    discount < 0 ||
    !hasAtMostTwoDecimals(discount) ||
    discount > 999_999_999_999.99
  ) {
    throw new Error("Enter a valid discount with up to 2 decimal places.");
  }

  let validUntil: Date | null = null;
  if (validUntilInput) {
    validUntil = new Date(`${validUntilInput}T00:00:00.000Z`);
    if (Number.isNaN(validUntil.getTime())) {
      throw new Error("Enter a valid quotation expiry date.");
    }
  }

  let parsedItems: unknown;
  try {
    parsedItems = JSON.parse(rawItems);
  } catch {
    throw new Error("The quotation items could not be read.");
  }
  if (
    !Array.isArray(parsedItems) ||
    parsedItems.length === 0 ||
    parsedItems.length > 100 ||
    !parsedItems.every(isRecord)
  ) {
    throw new Error("Add between 1 and 100 products to the quotation.");
  }

  const items = parsedItems.map((item) => {
    const wireSizeId = String(item.wireSizeId ?? "").trim();
    const quantityInput = String(item.quantityMeters ?? "").trim();
    const unitPriceInput = String(item.unitPrice ?? "").trim();
    const quantityMeters = Number(quantityInput);
    const unitPrice = Number(unitPriceInput);
    if (
      !wireSizeId ||
      !quantityInput ||
      !unitPriceInput ||
      !Number.isFinite(quantityMeters) ||
      quantityMeters <= 0 ||
      quantityMeters > 999_999_999.999 ||
      Math.round(quantityMeters * 1000) !== quantityMeters * 1000 ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      unitPrice > 9_999_999_999.99 ||
      !hasAtMostTwoDecimals(unitPrice)
    ) {
      throw new Error("Enter a valid product, quantity, and unit price.");
    }
    return { wireSizeId, quantityMeters, unitPrice };
  });

  const [customer, supplier, wireSizes, company] = await Promise.all([
    customerId
      ? prisma.customer.findUnique({ where: { id: customerId } })
      : null,
    supplierId
      ? prisma.supplier.findUnique({ where: { id: supplierId } })
      : null,
    prisma.wireSize.findMany({
      where: { id: { in: [...new Set(items.map((item) => item.wireSizeId))] } },
      include: {
        configuration: {
          include: { category: { include: { material: true } } },
        },
      },
    }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
  ]);
  if (customerId && !customer) {
    throw new Error("The selected customer could not be found.");
  }
  if (supplierId && !supplier) {
    throw new Error("The selected supplier could not be found.");
  }
  const wireSizeById = new Map(wireSizes.map((wireSize) => [wireSize.id, wireSize]));
  if (wireSizeById.size !== new Set(items.map((item) => item.wireSizeId)).size) {
    throw new Error("One or more selected catalogue products no longer exist.");
  }

  const recipient = recipientType === "NONE" ? null : customer ?? supplier;
  const customerName =
    recipient?.name ?? (recipientType === "NONE" ? null : customerNameInput || null);
  const customerPhone =
    recipient?.phone ?? (recipientType === "NONE" ? null : customerPhoneInput || null);
  const customerGstin =
    recipient?.gstin ?? (recipientType === "NONE" ? null : customerGstinInput || null);
  const customerAddress =
    recipient?.address ?? (recipientType === "NONE" ? null : customerAddressInput);
  const customerCity =
    recipient?.city ?? (recipientType === "NONE" ? null : customerCityInput);
  const customerState =
    recipient?.state ?? (recipientType === "NONE" ? null : customerStateInput);
  const customerPostalCode =
    recipient?.postalCode ??
    (recipientType === "NONE" ? null : customerPostalCodeInput);
  if (customerName && customerName.length > 200) {
    throw new Error("Recipient name must be 200 characters or fewer.");
  }
  if (customerPhone && customerPhone.length > 40) {
    throw new Error("Enter a customer phone number up to 40 characters.");
  }
  if (
    [customerAddress, customerCity, customerState, customerPostalCode].some(
      (value) => value && value.length > 200,
    )
  ) {
    throw new Error("Customer address details must be 200 characters or fewer.");
  }
  if (customerPostalCode && !/^\d{6}$/.test(customerPostalCode)) {
    throw new Error("Enter a valid 6-digit customer postal code.");
  }
  if (customerGstin && !GSTIN_PATTERN.test(customerGstin)) {
    throw new Error("Enter a valid 15-character GSTIN or leave it empty.");
  }

  const cgstRate = Number(company?.cgstRate ?? 0);
  const sgstRate = Number(company?.sgstRate ?? 0);
  const igstRate = Number(company?.igstRate ?? 0);
  if (
    [cgstRate, sgstRate, igstRate].some(
      (rate) => !Number.isFinite(rate) || rate < 0 || rate > 100,
    )
  ) {
    throw new Error("Company GST rates are invalid. Update the Company Profile.");
  }
  const hasConfiguredTaxRates = cgstRate > 0 || sgstRate > 0 || igstRate > 0;
  const localRatesConfigured = cgstRate > 0 || sgstRate > 0;
  const buyerTaxState =
    customerState || (recipientType === "NONE" ? company?.state : null);
  const taxKind = getQuotationTaxKind({
    sellerGstin: company?.gstin,
    buyerGstin: customerGstin,
    sellerState: company?.state,
    buyerState: buyerTaxState,
  });
  if (
    hasConfiguredTaxRates &&
    (!company?.gstin ||
      !company.state ||
      !(buyerTaxState || customerGstin))
  ) {
    throw new Error(
      "Set the company GSTIN and state in Company Profile, then provide the recipient or place-of-supply state to calculate GST.",
    );
  }
  if (hasConfiguredTaxRates && !taxKind) {
    throw new Error(
      "GST place of supply could not be determined. Provide the recipient state or a valid recipient GSTIN.",
    );
  }
  if (
    taxKind === "INTER" &&
    localRatesConfigured &&
    igstRate === 0
  ) {
    throw new Error(
      "Set the IGST rate separately in Company Profile for interstate quotations.",
    );
  }
  if (
    taxKind === "INTRA" &&
    !localRatesConfigured &&
    igstRate > 0
  ) {
    throw new Error(
      "Set CGST and SGST rates separately in Company Profile for intrastate quotations.",
    );
  }

  const itemRows = items.map((item) => {
    const wireSize = wireSizeById.get(item.wireSizeId)!;
    const category = wireSize.configuration.category;
    const description = [
      category.material.name,
      category.name,
      wireSize.configuration.coreLabel,
      `${wireSize.sizeMm.toString()} sq mm`,
    ]
      .filter(Boolean)
      .join(" · ");
    const lineTotal =
      Math.round(item.quantityMeters * item.unitPrice * 100) / 100;
    if (lineTotal > 999_999_999_999.99) {
      throw new Error("A quotation line amount exceeds the supported limit.");
    }
    return {
      wireSizeId: item.wireSizeId,
      description,
      quantityMeters: item.quantityMeters.toFixed(3),
      unitPrice: item.unitPrice.toFixed(2),
      lineTotal: lineTotal.toFixed(2),
      lineTotalValue: lineTotal,
      hsnCode: wireSize.hsnCode,
    };
  });
  const subtotal = Math.round(
    itemRows.reduce((total, item) => total + item.lineTotalValue, 0) * 100,
  ) / 100;
  const hasTaxableItems =
    taxKind === "INTER"
      ? igstRate > 0
      : taxKind === "INTRA" && localRatesConfigured;
  if (
    hasTaxableItems &&
    itemRows.some((item) => !/^\d{4,8}$/.test(item.hsnCode ?? ""))
  ) {
    throw new Error(
      "Enter a valid 4–8 digit HSN/SAC code for every taxable quotation item.",
    );
  }
  if (subtotal > 999_999_999_999.99) {
    throw new Error("The quotation subtotal exceeds the supported limit.");
  }
  if (discount > subtotal) {
    throw new Error("Discount cannot be greater than the quotation subtotal.");
  }
  const taxCalculation = calculateInvoiceTax(
    itemRows.map((item) => ({
      lineTotal: item.lineTotalValue,
      cgstRate,
      sgstRate,
      igstRate,
    })),
    discount,
    taxKind,
  );
  const totalAmount = taxCalculation.totalAmount;
  if (totalAmount > 999_999_999_999.99) {
    throw new Error("The quotation total exceeds the supported limit.");
  }
  const quoteNumber = `QT-${new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`;

  const quotation = await prisma.quotation.create({
    data: {
      quoteNumber,
      recipientType,
      customerName,
      customerPhone: customerPhone || null,
      customerGstin,
      customerAddress,
      customerCity,
      customerState,
      customerPostalCode,
      validUntil,
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      taxAmount: taxCalculation.taxAmount.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      taxKind,
      notes: notes || null,
      termsAndConditions,
      createdBy: { connect: { id: actor.id } },
      ...(customer ? { customer: { connect: { id: customer.id } } } : {}),
      ...(supplier ? { supplier: { connect: { id: supplier.id } } } : {}),
      sellerCompanyName: company?.companyName ?? null,
      sellerLegalName: company?.legalName ?? null,
      sellerGstin: company?.gstin ?? null,
      sellerPhone: company?.phone ?? null,
      sellerEmail: company?.email ?? null,
      sellerAddress: company?.address ?? null,
      sellerCity: company?.city ?? null,
      sellerState: company?.state ?? null,
      sellerPostalCode: company?.postalCode ?? null,
      sellerDeclaration: company?.declaration ?? null,
      items: {
        create: itemRows.map((item, index) => {
          const taxLine = taxCalculation.lines[index];
          return {
            wireSize: { connect: { id: item.wireSizeId } },
            description: item.description,
            quantityMeters: item.quantityMeters,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
            hsnCode: item.hsnCode,
            taxableValue: taxLine.taxableValue.toFixed(2),
            cgstRate: taxLine.cgstRate.toFixed(2),
            cgstAmount: taxLine.cgstAmount.toFixed(2),
            sgstRate: taxLine.sgstRate.toFixed(2),
            sgstAmount: taxLine.sgstAmount.toFixed(2),
            igstRate: taxLine.igstRate.toFixed(2),
            igstAmount: taxLine.igstAmount.toFixed(2),
          };
        }),
      },
    },
    select: { id: true },
  });

  revalidatePath("/admin/sales/quotations");
  revalidatePath("/admin/sales");
  redirect(`/admin/sales/quotations/${quotation.id}`);
}

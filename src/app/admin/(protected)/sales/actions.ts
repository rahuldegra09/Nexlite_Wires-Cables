"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { normalizeGstin } from "@/lib/gstin";
import { calculateInvoiceTax, getTaxKind } from "@/lib/invoice-tax";
import { requirePermission } from "@/lib/permissions";
import {
  completeSubmission,
  findCompletedSubmission,
  getSubmissionId,
  isUniqueConstraintError,
  registerSubmission,
} from "@/lib/submission-idempotency";

const money = (value: number) => value.toFixed(2);
const metres = (value: number) => value.toFixed(3);
const paymentMethods = new Set([
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Cheque",
]);
const hasAtMostTwoDecimals = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
const optionalText = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim() || null;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function createSale(formData: FormData) {
  await requirePermission("sales.create");
  const submissionId = getSubmissionId(formData);
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const buyerType = String(
    formData.get("buyerType") ?? "WALK_IN"
  ).trim();
  const gstEnabled = String(formData.get("gstEnabled") ?? "") === "on";

  const customerIdInput = String(
    formData.get("customerId") ?? ""
  ).trim();

  const newCustomerName = String(
    formData.get("newCustomerName") ?? ""
  ).trim();

  const newCustomerPhone = String(
    formData.get("newCustomerPhone") ?? ""
  ).trim();

  const newCustomerEmail = String(
    formData.get("newCustomerEmail") ?? ""
  ).trim();
  const newCustomerGstin = normalizeGstin(
    String(formData.get("newCustomerGstin") ?? ""),
  );
  const newCustomerAddress = optionalText(formData, "newCustomerAddress");
  const newCustomerCity = optionalText(formData, "newCustomerCity");
  const newCustomerState = optionalText(formData, "newCustomerState");
  const newCustomerPostalCode = optionalText(
    formData,
    "newCustomerPostalCode",
  );
  const paymentMethod = String(
    formData.get("paymentMethod") ?? ""
  ).trim();
  const sellerCompanyName = optionalText(formData, "sellerCompanyName");
  const sellerLegalName = optionalText(formData, "sellerLegalName");
  const sellerGstin = normalizeGstin(
    String(formData.get("sellerGstin") ?? ""),
  );
  const sellerPhone = optionalText(formData, "sellerPhone");
  const sellerEmail = optionalText(formData, "sellerEmail");
  const sellerAddress = optionalText(formData, "sellerAddress");
  const sellerCity = optionalText(formData, "sellerCity");
  const sellerState = optionalText(formData, "sellerState");
  const sellerPostalCode = optionalText(formData, "sellerPostalCode");
  const sellerDeclaration = optionalText(formData, "sellerDeclaration");
  const sellerProfileSource = String(
    formData.get("sellerProfileSource") ?? "SAVED",
  );
  if (!["SAVED", "COMPANY"].includes(sellerProfileSource)) {
    throw new Error("Choose a valid invoice seller profile.");
  }

  const notes = String(
    formData.get("notes") ?? ""
  ).trim();
  const shipTo = {
    name: optionalText(formData, "shipToName"),
    gstin: normalizeGstin(String(formData.get("shipToGstin") ?? "")),
    address: optionalText(formData, "shipToAddress"),
    city: optionalText(formData, "shipToCity"),
    state: optionalText(formData, "shipToState"),
    postalCode: optionalText(formData, "shipToPostalCode"),
  };
  const postalCodes = [
    sellerPostalCode,
    newCustomerPostalCode,
    shipTo.postalCode,
  ].filter((code): code is string => Boolean(code));
  if (postalCodes.some((code) => !/^\d{6}$/.test(code))) {
    throw new Error("Enter a valid 6-digit Indian postal code.");
  }
  if (
    sellerEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sellerEmail)
  ) {
    throw new Error("Enter a valid seller email address.");
  }
  if (sellerPhone && !/^[+\d][\d\s()-]{6,19}$/.test(sellerPhone)) {
    throw new Error("Enter a valid seller phone number.");
  }
  if (
    (sellerCompanyName?.length ?? 0) > 160 ||
    (sellerLegalName?.length ?? 0) > 160 ||
    (sellerAddress?.length ?? 0) > 500 ||
    (sellerCity?.length ?? 0) > 100 ||
    (sellerState?.length ?? 0) > 100 ||
    (sellerDeclaration?.length ?? 0) > 2000
  ) {
    throw new Error("One or more seller details exceed the allowed length.");
  }

  const discount = Number(formData.get("discount") ?? 0);
  const discountPercent = Number(formData.get("discountPercent") ?? 0);
  const hasTradeIn = String(formData.get("hasTradeIn") ?? "") === "yes";
  const tradeInMaterial = String(formData.get("tradeInMaterial") ?? "").trim();
  const tradeInQuantityRaw = String(formData.get("tradeInQuantity") ?? "").trim();
  const tradeInQuantity = hasTradeIn ? Number(tradeInQuantityRaw) : 0;
  const tradeInUnit = String(formData.get("tradeInUnit") ?? "").trim();
  const tradeInCredit = hasTradeIn
    ? Number(formData.get("tradeInCredit") ?? 0)
    : 0;
  const amountPaidInput = String(formData.get("amountPaid") ?? "").trim();
  const amountPaid = Number(amountPaidInput);

  const rawItems = String(formData.get("itemsJson") ?? "[]");

  if (!["CUSTOMER", "WALK_IN"].includes(buyerType)) {
    throw new Error("Select a valid buyer type.");
  }

  if (!amountPaidInput) {
    throw new Error("Enter the amount received before creating the invoice.");
  }
  if (!paymentMethods.has(paymentMethod)) {
    throw new Error("Choose a payment method before creating the invoice.");
  }

  if (
    !Number.isFinite(discount) ||
    discount < 0 ||
    !Number.isFinite(discountPercent) ||
    discountPercent < 0 ||
    discountPercent > 100 ||
    !Number.isFinite(amountPaid) ||
    amountPaid < 0 ||
    !hasAtMostTwoDecimals(discount) ||
    !hasAtMostTwoDecimals(discountPercent) ||
    !Number.isFinite(tradeInCredit) ||
    tradeInCredit < 0 ||
    !hasAtMostTwoDecimals(tradeInCredit) ||
    !Number.isFinite(tradeInQuantity) ||
    !hasAtMostTwoDecimals(amountPaid)
  ) {
    throw new Error("Enter valid discount and payment amounts with up to 2 decimals.");
  }

  if (
    hasTradeIn &&
    (!["COPPER", "ALUMINIUM"].includes(tradeInMaterial) ||
      !Number.isFinite(tradeInQuantity) ||
      tradeInQuantity <= 0 ||
      Math.round(tradeInQuantity * 1000) !== tradeInQuantity * 1000 ||
      !["KG", "METER"].includes(tradeInUnit) ||
      tradeInCredit <= 0)
  ) {
    throw new Error(
      "A trade-in needs copper or aluminium, a positive quantity in kg or metres, and a positive credit amount.",
    );
  }
  if (!hasTradeIn && tradeInCredit !== 0) {
    throw new Error("Enable the trade-in option before applying a trade-in credit.");
  }

  let parsedItems: unknown;

  try {
    parsedItems = JSON.parse(rawItems);
  } catch {
    throw new Error("The sale items could not be read.");
  }

  if (
    !Array.isArray(parsedItems) ||
    parsedItems.length === 0 ||
    !parsedItems.every(isRecord)
  ) {
    throw new Error("Add at least one wire item.");
  }

  if (
    parsedItems.some(
      (item) =>
        typeof item.unitPrice !== "number" &&
        (typeof item.unitPrice !== "string" || !item.unitPrice.trim()),
    )
  ) {
    throw new Error(
      "Each item needs a wire size, positive quantity, and valid price.",
    );
  }

  const items = parsedItems.map((item) => ({
    wireSizeId: String(item.wireSizeId ?? "").trim(),
    quantityMeters: Number(item.quantityMeters),
    unitPrice: Number(item.unitPrice),
    saveDefaultSaleRate: item.saveDefaultSaleRate === true,
    hsnCode: String(item.hsnCode ?? "").trim(),
  }));

  for (const item of items) {
    if (
      !item.wireSizeId ||
      !Number.isFinite(item.quantityMeters) ||
      item.quantityMeters <= 0 ||
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice < 0 ||
      !hasAtMostTwoDecimals(item.unitPrice)
    ) {
      throw new Error(
        "Each item needs a wire size, positive quantity, and valid price."
      );
    }

    if (item.hsnCode && !/^\d{4,8}$/.test(item.hsnCode)) {
      throw new Error("Enter a valid 4–8 digit HSN/SAC code.");
    }

    if (
      Math.round(item.quantityMeters * 1000) !==
      item.quantityMeters * 1000
    ) {
      throw new Error(
        "Cable quantity supports up to 3 decimal places."
      );
    }
  }

  // Calculate each line after rounding it to the stored currency precision.
  const lineTotals = items.map((item) =>
    Number((item.quantityMeters * item.unitPrice).toFixed(2))
  );

  const subtotal = Number(
    lineTotals.reduce((sum, value) => sum + value, 0).toFixed(2)
  );

  const percentageDiscountAmount = Number(
    (subtotal * discountPercent / 100).toFixed(2),
  );
  const totalDiscount =
    discount + percentageDiscountAmount + tradeInCredit;

  if (totalDiscount > subtotal) {
    throw new Error("Discounts and trade-in credit cannot exceed the subtotal.");
  }

  const invoiceNumber = `NX-${new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "")}-${randomUUID()
    .slice(0, 6)
    .toUpperCase()}`;

  try {
    await prisma.$transaction(
    async (tx) => {
      await registerSubmission(tx, submissionId, "CREATE_SALE");

      const warehouse = await tx.warehouse.findFirst({
        where: { status: "ACTIVE" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      });

      if (!warehouse) {
        throw new Error("No active warehouse is available for this sale.");
      }
      const warehouseId = warehouse.id;

      let customerId: string | null = null;
      let customerName = "Walk-in Customer";
      let customerPhone: string | null = null;
      let buyerGstin: string | null = null;
      let buyerAddress: string | null = null;
      let buyerCity: string | null = null;
      let buyerState: string | null = null;
      let buyerPostalCode: string | null = null;

      if (buyerType === "CUSTOMER") {
        if (customerIdInput) {
          const customer = await tx.customer.findUnique({
            where: { id: customerIdInput },
          });

          if (!customer || customer.status !== "ACTIVE") {
            throw new Error("The selected customer is not active.");
          }

          customerId = customer.id;
          customerName = customer.name;
          customerPhone = customer.phone;
          buyerGstin = customer.gstin;
          buyerAddress = customer.address;
          buyerCity = customer.city;
          buyerState = customer.state;
          buyerPostalCode = customer.postalCode;
        } else {
          if (!newCustomerName) {
            throw new Error("Enter a customer name or select a customer.");
          }

          const existingByPhone = newCustomerPhone
            ? await tx.customer.findUnique({
                where: { phone: newCustomerPhone },
              })
            : null;

          const existingByEmail =
            !existingByPhone && newCustomerEmail
              ? await tx.customer.findUnique({
                  where: { email: newCustomerEmail },
                })
              : null;

          const existing = existingByPhone ?? existingByEmail;

          const customer =
            existing ??
            (await tx.customer.create({
              data: {
                name: newCustomerName,
                phone: newCustomerPhone || null,
                email: newCustomerEmail || null,
                gstin: newCustomerGstin,
                address: newCustomerAddress,
                city: newCustomerCity,
                state: newCustomerState,
                postalCode: newCustomerPostalCode,
              },
            }));

          customerId = customer.id;
          customerName = customer.name;
          customerPhone = customer.phone;
          buyerGstin = customer.gstin;
          buyerAddress = customer.address;
          buyerCity = customer.city;
          buyerState = customer.state;
          buyerPostalCode = customer.postalCode;
        }
      }

      const company = await tx.companyProfile.findUnique({
        where: { id: "default" },
      });
      const savedSalesInvoiceProfile =
        await tx.salesInvoiceProfile.findUnique({
          where: { id: "default" },
        });
      const sellerDetails =
        sellerProfileSource === "COMPANY"
          ? {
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
            }
          : {
              sellerCompanyName: formData.has("sellerCompanyName")
                ? sellerCompanyName
                : savedSalesInvoiceProfile?.companyName ?? null,
              sellerLegalName: formData.has("sellerLegalName")
                ? sellerLegalName
                : savedSalesInvoiceProfile?.legalName ?? null,
              sellerGstin: formData.has("sellerGstin")
                ? sellerGstin
                : savedSalesInvoiceProfile?.gstin ?? null,
              sellerPhone: formData.has("sellerPhone")
                ? sellerPhone
                : savedSalesInvoiceProfile?.phone ?? null,
              sellerEmail: formData.has("sellerEmail")
                ? sellerEmail
                : savedSalesInvoiceProfile?.email ?? null,
              sellerAddress: formData.has("sellerAddress")
                ? sellerAddress
                : savedSalesInvoiceProfile?.address ?? null,
              sellerCity: formData.has("sellerCity")
                ? sellerCity
                : savedSalesInvoiceProfile?.city ?? null,
              sellerState: formData.has("sellerState")
                ? sellerState
                : savedSalesInvoiceProfile?.state ?? null,
              sellerPostalCode: formData.has("sellerPostalCode")
                ? sellerPostalCode
                : savedSalesInvoiceProfile?.postalCode ?? null,
              sellerDeclaration: formData.has("sellerDeclaration")
                ? sellerDeclaration
                : savedSalesInvoiceProfile?.declaration ?? null,
            };
      const cgstRate = Number(company?.cgstRate ?? 0);
      const sgstRate = Number(company?.sgstRate ?? 0);
      const igstRate = Number(company?.igstRate ?? 0);
      const gstRatesValid = [cgstRate, sgstRate, igstRate].every(
        (rate) => Number.isFinite(rate) && rate >= 0 && rate <= 100,
      );
      const applyGst = gstEnabled && gstRatesValid;
      const taxKind = applyGst
        ? getTaxKind({
            sellerGstin: sellerDetails.sellerGstin,
            buyerGstin: shipTo.gstin ?? (shipTo.state ? null : buyerGstin),
            sellerState: sellerDetails.sellerState,
            buyerState:
              shipTo.state ??
              buyerState ??
              (buyerType === "WALK_IN" ? sellerDetails.sellerState : null),
          })
        : null;
      const savedHsnCodes = await prisma.wireSize.findMany({
        where: { id: { in: items.map((item) => item.wireSizeId) } },
        select: { id: true, hsnCode: true },
      });
      const hsnBySizeId = new Map(
        savedHsnCodes.map((wireSize) => [wireSize.id, wireSize.hsnCode]),
      );
      for (const item of items) {
        const savedHsnCode = hsnBySizeId.get(item.wireSizeId);
        if (savedHsnCode) item.hsnCode = savedHsnCode;
      }
      const taxCalculation = calculateInvoiceTax(
        items.map((item, index) => ({
          lineTotal: lineTotals[index],
          cgstRate: applyGst ? cgstRate : 0,
          sgstRate: applyGst ? sgstRate : 0,
          igstRate: applyGst ? igstRate : 0,
        })),
        totalDiscount,
        taxKind,
      );
      const total = taxCalculation.totalAmount;
      if (amountPaid > total) {
        throw new Error("Amount received cannot exceed the invoice total.");
      }
      const balance = Number((total - amountPaid).toFixed(2));
      const paymentStatus =
        balance <= 0
          ? "PAID"
          : amountPaid > 0
            ? "PARTIAL"
            : "UNPAID";

      const sale = await tx.sale.create({
        data: {
          invoiceNumber,
          buyerType,
          customerId,
          customerName,
          customerPhone,
          subtotal: money(subtotal),
          discount: money(discount),
          discountPercent: money(discountPercent),
          tradeInCredit: money(tradeInCredit),
          taxAmount: money(taxCalculation.taxAmount),
          gstEnabled,
          totalAmount: money(total),
          amountPaid: money(amountPaid),
          balanceDue: money(balance),
          paymentStatus,
          paymentMethod: paymentMethod || null,
          notes: notes || null,
          createdById: session.user.id,
          ...sellerDetails,
          billToGstin: buyerGstin,
          billToAddress: buyerAddress,
          billToCity: buyerCity,
          billToState: buyerState,
          billToPostalCode: buyerPostalCode,
          shipToName: shipTo.name ?? customerName,
          shipToGstin: shipTo.gstin ?? buyerGstin,
          shipToAddress: shipTo.address ?? buyerAddress,
          shipToCity: shipTo.city ?? buyerCity,
          shipToState: shipTo.state ?? buyerState,
          shipToPostalCode: shipTo.postalCode ?? buyerPostalCode,
        },
      });

      if (sellerProfileSource === "SAVED") {
        await tx.salesInvoiceProfile.upsert({
          where: { id: "default" },
          create: {
            id: "default",
            companyName: sellerDetails.sellerCompanyName,
            legalName: sellerDetails.sellerLegalName,
            gstin: sellerDetails.sellerGstin,
            phone: sellerDetails.sellerPhone,
            email: sellerDetails.sellerEmail,
            address: sellerDetails.sellerAddress,
            city: sellerDetails.sellerCity,
            state: sellerDetails.sellerState,
            postalCode: sellerDetails.sellerPostalCode,
            declaration: sellerDetails.sellerDeclaration,
          },
          update: {
            companyName: sellerDetails.sellerCompanyName,
            legalName: sellerDetails.sellerLegalName,
            gstin: sellerDetails.sellerGstin,
            phone: sellerDetails.sellerPhone,
            email: sellerDetails.sellerEmail,
            address: sellerDetails.sellerAddress,
            city: sellerDetails.sellerCity,
            state: sellerDetails.sellerState,
            postalCode: sellerDetails.sellerPostalCode,
            declaration: sellerDetails.sellerDeclaration,
          },
        });
      }

      if (hasTradeIn) {
        await tx.salvageEntry.create({
          data: {
            sourceType: "TRADE_IN",
            material: tradeInMaterial,
            quantity: tradeInQuantity.toFixed(3),
            unit: tradeInUnit,
            creditAmount: money(tradeInCredit),
            status: "PENDING",
            saleId: sale.id,
            warehouseId,
            createdById: session.user.id,
            referenceNumber: invoiceNumber,
            notes: `Customer trade-in received with invoice ${invoiceNumber}.`,
          },
        });
      }

      for (let index = 0; index < items.length; index++) {
        const item = items[index];
        const lineTotal = lineTotals[index];

        const wireSize = await tx.wireSize.findUnique({
          where: { id: item.wireSizeId },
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

        if (!wireSize) {
          throw new Error(
            "A selected wire size no longer exists in the catalogue."
          );
        }

        if (
          item.saveDefaultSaleRate &&
          (wireSize.defaultSaleRate === null ||
            Number(wireSize.defaultSaleRate) === 0)
        ) {
          await tx.wireSize.update({
            where: { id: wireSize.id },
            data: { defaultSaleRate: money(item.unitPrice) },
          });
        }
        if (wireSize.hsnCode) {
          item.hsnCode = wireSize.hsnCode;
        } else if (item.hsnCode) {
          await tx.wireSize.update({
            where: { id: wireSize.id },
            data: { hsnCode: item.hsnCode },
          });
        }

        // Oldest received stock is consumed first.
        const units = await tx.inventoryUnit.findMany({
          where: {
            wireSizeId: item.wireSizeId,
            warehouseId,
            status: "ACTIVE",
            remainingLengthMeters: { gt: 0 },
          },
          orderBy: [
            { receivedAt: "asc" },
            { createdAt: "asc" },
          ],
        });

        const available = units.reduce(
          (sum, unit) =>
            sum + Number(unit.remainingLengthMeters),
          0
        );

        if (available + 0.000001 < item.quantityMeters) {
          const category = wireSize.configuration.category;

          throw new Error(
            `Insufficient stock for ${category.material.name} / ${category.name} / ${wireSize.sizeMm.toString()} Sq mm. Available: ${available.toFixed(3)} m; requested: ${item.quantityMeters.toFixed(3)} m.`
          );
        }

        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            wireSizeId: item.wireSizeId,
            quantityMeters: metres(item.quantityMeters),
            unitPrice: money(item.unitPrice),
            lineTotal: money(lineTotal),
            hsnCode: item.hsnCode || null,
            taxableValue: money(taxCalculation.lines[index].taxableValue),
            cgstRate: taxCalculation.lines[index].cgstRate.toFixed(2),
            cgstAmount: money(taxCalculation.lines[index].cgstAmount),
            sgstRate: taxCalculation.lines[index].sgstRate.toFixed(2),
            sgstAmount: money(taxCalculation.lines[index].sgstAmount),
            igstRate: taxCalculation.lines[index].igstRate.toFixed(2),
            igstAmount: money(taxCalculation.lines[index].igstAmount),
          },
        });

        let remainingToDeduct = item.quantityMeters;

        for (const unit of units) {
          if (remainingToDeduct <= 0.000001) {
            break;
          }

          const current = Number(unit.remainingLengthMeters);
          const deducted = Math.min(current, remainingToDeduct);

          const nextRemaining = Math.max(
            0,
            Number((current - deducted).toFixed(3))
          );

          // Conditional update prevents a stale stock value being used.
          const updated = await tx.inventoryUnit.updateMany({
            where: {
              id: unit.id,
              status: "ACTIVE",
              remainingLengthMeters: unit.remainingLengthMeters,
            },
            data: {
              remainingLengthMeters: metres(nextRemaining),
              status:
                nextRemaining <= 0 ? "DEPLETED" : "ACTIVE",
            },
          });

          if (updated.count !== 1) {
            throw new Error(
              "Stock changed while this sale was being processed. Please try again."
            );
          }

          await tx.stockMovement.create({
            data: {
              inventoryUnitId: unit.id,
              movementType: "SALE",
              quantityPieces: 0,
              quantityMeters: metres(deducted),
              fromWarehouseId: warehouseId,
              referenceNumber: invoiceNumber,
              saleId: sale.id,
              performedById: session.user.id,
              notes: `Sale invoice ${invoiceNumber}`,
            },
          });

          remainingToDeduct = Number(
            (remainingToDeduct - deducted).toFixed(3)
          );
        }

        if (remainingToDeduct > 0.000001) {
          throw new Error(
            "Unable to deduct the full requested quantity. The transaction was cancelled."
          );
        }
      }

      await completeSubmission(tx, submissionId, sale.id);
    },
    {
      isolationLevel: "Serializable",
    },
    );
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "CREATE_SALE",
    );
    if (previous) {
      const previousSale = await prisma.sale.findUnique({
        where: { id: previous.entityId },
        select: { invoiceNumber: true },
      });
      if (previousSale) {
        revalidatePath("/admin/sales");
        revalidatePath("/admin/inventory");
        revalidatePath("/admin/inventory/categories");
        revalidatePath("/admin", "layout");
        redirect(
          `/admin/sales?success=${encodeURIComponent(previousSale.invoiceNumber)}`,
        );
      }
    }

    if (isUniqueConstraintError(error)) {
      throw new Error(
        "This sale was already submitted. Refresh the sales register to see it.",
      );
    }
    throw error;
  }

  revalidatePath("/admin/sales");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/inventory/categories");
  revalidatePath("/admin", "layout");

  redirect(
    `/admin/sales?success=${encodeURIComponent(invoiceNumber)}`
  );
}

export type InvoiceParticularsFormValues = {
  deliveryNote: string;
  paymentTerms: string;
  referenceNumber: string;
  referenceDate: string;
  otherReferences: string;
  buyerOrderNumber: string;
  buyerOrderDate: string;
  dispatchDocNumber: string;
  deliveryNoteDate: string;
  dispatchDate: string;
  dispatchedThrough: string;
  destination: string;
  deliveryTerms: string;
};

export type InvoiceParticularsActionState = {
  message: string;
  values?: InvoiceParticularsFormValues;
};

const invoiceParticularsTextFields = [
  "deliveryNote",
  "paymentTerms",
  "referenceNumber",
  "otherReferences",
  "buyerOrderNumber",
  "dispatchDocNumber",
  "dispatchedThrough",
  "destination",
  "deliveryTerms",
] as const;

const invoiceParticularsDateFields = [
  "referenceDate",
  "buyerOrderDate",
  "deliveryNoteDate",
  "dispatchDate",
] as const;

function isValidInvoiceDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export async function saveInvoiceParticulars(
  _previousState: InvoiceParticularsActionState,
  formData: FormData,
): Promise<InvoiceParticularsActionState> {
  await requirePermission("sales.edit");

  const id = String(formData.get("saleId") ?? "").trim();
  const values: InvoiceParticularsFormValues = {
    deliveryNote: String(formData.get("deliveryNote") ?? "").trim(),
    paymentTerms: String(formData.get("paymentTerms") ?? "").trim(),
    referenceNumber: String(formData.get("referenceNumber") ?? "").trim(),
    referenceDate: String(formData.get("referenceDate") ?? "").trim(),
    otherReferences: String(formData.get("otherReferences") ?? "").trim(),
    buyerOrderNumber: String(formData.get("buyerOrderNumber") ?? "").trim(),
    buyerOrderDate: String(formData.get("buyerOrderDate") ?? "").trim(),
    dispatchDocNumber: String(formData.get("dispatchDocNumber") ?? "").trim(),
    deliveryNoteDate: String(formData.get("deliveryNoteDate") ?? "").trim(),
    dispatchDate: String(formData.get("dispatchDate") ?? "").trim(),
    dispatchedThrough: String(formData.get("dispatchedThrough") ?? "").trim(),
    destination: String(formData.get("destination") ?? "").trim(),
    deliveryTerms: String(formData.get("deliveryTerms") ?? "").trim(),
  };
  const invalid = (message: string): InvoiceParticularsActionState => ({
    message,
    values,
  });

  if (!id) return invalid("Invoice ID is missing.");

  const oversizedField = invoiceParticularsTextFields.find(
    (field) => values[field].length > 160,
  );
  if (oversizedField) {
    return invalid("Invoice particulars must be 160 characters or fewer.");
  }

  const invalidDate = invoiceParticularsDateFields.find(
    (field) => values[field] && !isValidInvoiceDate(values[field]),
  );
  if (invalidDate) return invalid(`Enter a valid ${invalidDate}.`);

  const dateValue = (field: (typeof invoiceParticularsDateFields)[number]) =>
    values[field]
      ? new Date(`${values[field]}T00:00:00.000Z`)
      : null;

  await prisma.sale.update({
    where: { id },
    data: {
      deliveryNote: values.deliveryNote || null,
      paymentTerms: values.paymentTerms || null,
      referenceNumber: values.referenceNumber || null,
      referenceDate: dateValue("referenceDate"),
      otherReferences: values.otherReferences || null,
      buyerOrderNumber: values.buyerOrderNumber || null,
      buyerOrderDate: dateValue("buyerOrderDate"),
      dispatchDocNumber: values.dispatchDocNumber || null,
      deliveryNoteDate: dateValue("deliveryNoteDate"),
      dispatchDate: dateValue("dispatchDate"),
      dispatchedThrough: values.dispatchedThrough || null,
      destination: values.destination || null,
      deliveryTerms: values.deliveryTerms || null,
    },
  });

  revalidatePath(`/admin/sales/${id}`);
  revalidatePath("/admin/sales");
  redirect(`/admin/sales/${id}?updated=1`);
}
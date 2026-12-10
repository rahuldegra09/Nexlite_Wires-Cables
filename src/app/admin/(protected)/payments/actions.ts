"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import {
  completeSubmission,
  findCompletedSubmission,
  getSubmissionId,
  registerSubmission,
} from "@/lib/submission-idempotency";
import { paymentMethods } from "./payment-methods";

const MAX_AMOUNT_CENTS = 99_999_999_999_999;

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseAmount(value: string) {
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) {
    throw new Error("Enter a valid payment amount with up to 2 decimals.");
  }

  const cents = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_AMOUNT_CENTS) {
    throw new Error("Payment amount must be greater than zero.");
  }

  return cents;
}

function parsePaymentDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Select a valid payment date.");
  }

  const paidAt = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(paidAt.getTime()) || paidAt.toISOString().slice(0, 10) !== value) {
    throw new Error("Select a valid payment date.");
  }

  return paidAt;
}

function storedCents(value: { toString(): string }) {
  const cents = Math.round(Number(value.toString()) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error("The stored payment balance is invalid.");
  }
  return cents;
}

function amountString(cents: number) {
  return (cents / 100).toFixed(2);
}

function parsePayment(formData: FormData) {
  const documentId = formText(formData, "documentId");
  const amountCents = parseAmount(formText(formData, "amount"));
  const paidAt = parsePaymentDate(formText(formData, "paidAt"));
  const paymentMethod = formText(formData, "paymentMethod");
  const referenceNumber = formText(formData, "referenceNumber");
  const notes = formText(formData, "notes");

  if (!documentId) throw new Error("Select an invoice or purchase.");
  if (!paymentMethods.some((method) => method.value === paymentMethod)) {
    throw new Error("Select a valid payment method.");
  }
  if (referenceNumber.length > 120) {
    throw new Error("Payment reference must be 120 characters or fewer.");
  }
  if (notes.length > 500) {
    throw new Error("Payment notes must be 500 characters or fewer.");
  }

  return {
    documentId,
    amountCents,
    paidAt,
    paymentMethod,
    referenceNumber: referenceNumber || null,
    notes: notes || null,
  };
}

export async function recordSalePayment(formData: FormData) {
  const actor = await requirePermission("sales.edit");
  const payment = parsePayment(formData);
  const submissionId = getSubmissionId(formData);

  try {
    await prisma.$transaction(async (tx) => {
    await registerSubmission(tx, submissionId, "RECORD_SALE_PAYMENT");

    const sale = await tx.sale.findUnique({
      where: { id: payment.documentId },
      select: {
        id: true,
        amountPaid: true,
        balanceDue: true,
      },
    });

    if (!sale) throw new Error("The selected invoice could not be found.");

    const currentPaidCents = storedCents(sale.amountPaid);
    const currentDueCents = storedCents(sale.balanceDue);
    if (payment.amountCents > currentDueCents) {
      throw new Error("Payment cannot be greater than the invoice balance due.");
    }

    const nextDueCents = currentDueCents - payment.amountCents;
    const update = await tx.sale.updateMany({
      where: {
        id: sale.id,
        amountPaid: sale.amountPaid,
        balanceDue: sale.balanceDue,
      },
      data: {
        amountPaid: amountString(currentPaidCents + payment.amountCents),
        balanceDue: amountString(nextDueCents),
        paymentStatus: nextDueCents === 0 ? "PAID" : "PARTIAL",
      },
    });

    if (update.count !== 1) {
      throw new Error("This invoice balance changed. Refresh and try again.");
    }

    const createdPayment = await tx.salePayment.create({
      data: {
        saleId: sale.id,
        amount: amountString(payment.amountCents),
        paymentMethod: payment.paymentMethod,
        referenceNumber: payment.referenceNumber,
        notes: payment.notes,
        paidAt: payment.paidAt,
        createdById: actor.id,
      },
    });
    await completeSubmission(tx, submissionId, createdPayment.id);
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "RECORD_SALE_PAYMENT",
    );
    if (!previous) throw error;
  }

  revalidatePath("/admin/sales");
  revalidatePath("/admin/sales/payments");
  revalidatePath(`/admin/sales/${payment.documentId}`);
  revalidatePath("/admin/dashboard");

  return { success: true };
}

export async function recordPurchasePayment(formData: FormData) {
  const actor = await requirePermission("purchases.edit");
  const payment = parsePayment(formData);
  const submissionId = getSubmissionId(formData);

  try {
    await prisma.$transaction(async (tx) => {
    await registerSubmission(tx, submissionId, "RECORD_PURCHASE_PAYMENT");

    const purchase = await tx.purchase.findUnique({
      where: { id: payment.documentId },
      select: {
        id: true,
        amountPaid: true,
        subtotal: true,
      },
    });

    if (!purchase) throw new Error("The selected purchase could not be found.");

    const currentPaidCents = storedCents(purchase.amountPaid);
    const totalCents = storedCents(purchase.subtotal);
    const currentDueCents = totalCents - currentPaidCents;

    if (currentDueCents <= 0) {
      throw new Error("This purchase has no balance due.");
    }
    if (payment.amountCents > currentDueCents) {
      throw new Error("Payment cannot be greater than the purchase balance due.");
    }

    const nextPaidCents = currentPaidCents + payment.amountCents;
    const nextDueCents = totalCents - nextPaidCents;
    const update = await tx.purchase.updateMany({
      where: {
        id: purchase.id,
        amountPaid: purchase.amountPaid,
        subtotal: purchase.subtotal,
      },
      data: {
        amountPaid: amountString(nextPaidCents),
        paymentStatus: nextDueCents === 0 ? "PAID" : "PARTIAL",
      },
    });

    if (update.count !== 1) {
      throw new Error("This purchase balance changed. Refresh and try again.");
    }

    const createdPayment = await tx.purchasePayment.create({
      data: {
        purchaseId: purchase.id,
        amount: amountString(payment.amountCents),
        paymentMethod: payment.paymentMethod,
        referenceNumber: payment.referenceNumber,
        notes: payment.notes,
        paidAt: payment.paidAt,
        createdById: actor.id,
      },
    });
    await completeSubmission(tx, submissionId, createdPayment.id);
    });
  } catch (error) {
    const previous = await findCompletedSubmission(
      submissionId,
      "RECORD_PURCHASE_PAYMENT",
    );
    if (!previous) throw error;
  }

  revalidatePath("/admin/purchases");
  revalidatePath("/admin/purchases/payments");
  revalidatePath("/admin/dashboard");

  return { success: true };
}

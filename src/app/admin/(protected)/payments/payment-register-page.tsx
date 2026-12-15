import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PaymentRegister from "./payment-register";

type PaymentKind = "sales" | "purchases";

type PaymentHistoryEntry = {
  id: string;
  documentNumber: string;
  partyName: string;
  amount: number;
  paidAt: string;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
  recordedBy: string | null;
  openingPayment: boolean;
};

type PaymentDocument = {
  id: string;
  documentNumber: string;
  partyName: string;
  documentDate: string;
  total: number;
  paid: number;
  due: number;
  status: string;
  detailsHref: string | null;
  payments: PaymentHistoryEntry[];
};

export function PaymentRegisterSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-24 rounded-2xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-28 rounded-2xl bg-slate-200" />
        <div className="h-28 rounded-2xl bg-slate-200" />
        <div className="h-28 rounded-2xl bg-slate-200" />
      </div>
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

function cents(value: { toString(): string }) {
  const parsed = Number(value.toString());
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error("A payment record contains an invalid amount.");
  }
  return Math.round(parsed * 100);
}

async function loadSalesRegister() {
  const sales = await prisma.sale.findMany({
    orderBy: { saleDate: "asc" },
    select: {
      id: true,
      invoiceNumber: true,
      customerName: true,
      saleDate: true,
      totalAmount: true,
      amountPaid: true,
      balanceDue: true,
      paymentStatus: true,
      paymentMethod: true,
      payments: {
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        include: { createdBy: { select: { name: true } } },
      },
    },
  });

  const documents: PaymentDocument[] = [];
  const history: PaymentHistoryEntry[] = [];

  for (const sale of sales) {
    const paidCents = cents(sale.amountPaid);
    const recordedCents = sale.payments.reduce(
      (sum, payment) => sum + cents(payment.amount),
      0,
    );
    if (recordedCents > paidCents) {
      throw new Error(`Payment records exceed the paid total for ${sale.invoiceNumber}.`);
    }

    const payments: PaymentHistoryEntry[] = sale.payments.map((payment) => ({
      id: payment.id,
      documentNumber: sale.invoiceNumber,
      partyName: sale.customerName,
      amount: cents(payment.amount) / 100,
      paidAt: payment.paidAt.toISOString(),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      notes: payment.notes,
      recordedBy: payment.createdBy?.name ?? null,
      openingPayment: false,
    }));

    const openingCents = paidCents - recordedCents;
    if (openingCents > 0) {
      payments.push({
        id: `opening-${sale.id}`,
        documentNumber: sale.invoiceNumber,
        partyName: sale.customerName,
        amount: openingCents / 100,
        paidAt: sale.saleDate.toISOString(),
        paymentMethod: sale.paymentMethod || "Recorded with invoice",
        referenceNumber: null,
        notes: "Opening payment recorded when this invoice was created.",
        recordedBy: null,
        openingPayment: true,
      });
    }

    payments.sort(
      (first, second) =>
        new Date(second.paidAt).getTime() - new Date(first.paidAt).getTime(),
    );

    documents.push({
      id: sale.id,
      documentNumber: sale.invoiceNumber,
      partyName: sale.customerName,
      documentDate: sale.saleDate.toISOString(),
      total: cents(sale.totalAmount) / 100,
      paid: paidCents / 100,
      due: cents(sale.balanceDue) / 100,
      status: sale.paymentStatus,
      detailsHref: `/admin/sales/${sale.id}`,
      payments,
    });
    history.push(...payments);
  }

  return { documents, history };
}

async function loadPurchaseRegister() {
  const purchases = await prisma.purchase.findMany({
    orderBy: { purchaseDate: "asc" },
    select: {
      id: true,
      purchaseDate: true,
      referenceNumber: true,
      supplierNameSnapshot: true,
      supplier: { select: { name: true } },
      subtotal: true,
      amountPaid: true,
      paymentStatus: true,
      payments: {
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        include: { createdBy: { select: { name: true } } },
      },
    },
  });

  const documents: PaymentDocument[] = [];
  const history: PaymentHistoryEntry[] = [];

  for (const purchase of purchases) {
    const partyName =
      purchase.supplierNameSnapshot ?? purchase.supplier?.name ?? "Unknown party";
    const documentNumber =
      purchase.referenceNumber || `PUR-${purchase.id.slice(-6).toUpperCase()}`;
    const paidCents = cents(purchase.amountPaid);
    const totalCents = cents(purchase.subtotal);
    const recordedCents = purchase.payments.reduce(
      (sum, payment) => sum + cents(payment.amount),
      0,
    );
    if (recordedCents > paidCents) {
      throw new Error(`Payment records exceed the paid total for ${documentNumber}.`);
    }

    const payments: PaymentHistoryEntry[] = purchase.payments.map((payment) => ({
      id: payment.id,
      documentNumber,
      partyName,
      amount: cents(payment.amount) / 100,
      paidAt: payment.paidAt.toISOString(),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      notes: payment.notes,
      recordedBy: payment.createdBy?.name ?? null,
      openingPayment: false,
    }));

    const openingCents = paidCents - recordedCents;
    if (openingCents > 0) {
      payments.push({
        id: `opening-${purchase.id}`,
        documentNumber,
        partyName,
        amount: openingCents / 100,
        paidAt: purchase.purchaseDate.toISOString(),
        paymentMethod: "Recorded with purchase",
        referenceNumber: null,
        notes: "Opening payment recorded when this purchase was created.",
        recordedBy: null,
        openingPayment: true,
      });
    }

    payments.sort(
      (first, second) =>
        new Date(second.paidAt).getTime() - new Date(first.paidAt).getTime(),
    );

    const dueCents = Math.max(0, totalCents - paidCents);
    documents.push({
      id: purchase.id,
      documentNumber,
      partyName,
      documentDate: purchase.purchaseDate.toISOString(),
      total: totalCents / 100,
      paid: paidCents / 100,
      due: dueCents / 100,
      status: dueCents === 0 ? "PAID" : paidCents > 0 ? "PARTIAL" : "UNPAID",
      detailsHref: null,
      payments,
    });
    history.push(...payments);
  }

  return { documents, history };
}

async function PaymentRegisterData({
  kind,
  initialDocumentId,
}: {
  kind: PaymentKind;
  initialDocumentId?: string;
}) {
  const { documents, history } =
    kind === "sales" ? await loadSalesRegister() : await loadPurchaseRegister();

  const openDocuments = documents
    .filter((document) => document.due > 0)
    .sort(
      (first, second) =>
        new Date(first.documentDate).getTime() -
        new Date(second.documentDate).getTime(),
    );
  const recentPayments = history
    .sort(
      (first, second) =>
        new Date(second.paidAt).getTime() - new Date(first.paidAt).getTime(),
    )
    .slice(0, 12);

  return (
    <PaymentRegister
      kind={kind}
      documents={openDocuments}
      recentPayments={recentPayments}
      initialDocumentId={initialDocumentId}
      summary={{
        outstanding: openDocuments.reduce((sum, document) => sum + document.due, 0),
        openCount: openDocuments.length,
        paidTotal: documents.reduce((sum, document) => sum + document.paid, 0),
      }}
    />
  );
}

export default function PaymentRegisterPage({
  kind,
  initialDocumentId,
}: {
  kind: PaymentKind;
  initialDocumentId?: string;
}) {
  return (
    <Suspense fallback={<PaymentRegisterSkeleton />}>
      <PaymentRegisterData kind={kind} initialDocumentId={initialDocumentId} />
    </Suspense>
  );
}

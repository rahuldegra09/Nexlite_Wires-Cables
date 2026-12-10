import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { amountInWords } from "@/lib/inr-amount-in-words";
import PermissionGate from "@/components/admin/permission-gate";
import QuotationPrintButton from "../quotation-print-button";

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function QuotationSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true">
      <div className="h-8 w-56 rounded bg-slate-200" />
      <div className="h-[720px] rounded-xl bg-slate-200" />
    </div>
  );
}

async function QuotationDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { items: { orderBy: { createdAt: "asc" } } },
  });
  if (!quotation) notFound();

  const cgst = quotation.items.reduce(
    (total, item) => total + Number(item.cgstAmount),
    0,
  );
  const sgst = quotation.items.reduce(
    (total, item) => total + Number(item.sgstAmount),
    0,
  );
  const igst = quotation.items.reduce(
    (total, item) => total + Number(item.igstAmount),
    0,
  );
  const cgstRate = Number(quotation.items[0]?.cgstRate ?? 0);
  const sgstRate = Number(quotation.items[0]?.sgstRate ?? 0);
  const igstRate = Number(quotation.items[0]?.igstRate ?? 0);
  const companyName =
    quotation.sellerCompanyName ??
    quotation.sellerLegalName ??
    "Business profile not configured";
  const sellerAddress = [
    quotation.sellerAddress,
    quotation.sellerCity,
    quotation.sellerState,
    quotation.sellerPostalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const buyerAddress = [
    quotation.customerAddress,
    quotation.customerCity,
    quotation.customerState,
    quotation.customerPostalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const recipientLabel =
    quotation.recipientType === "SUPPLIER" ? "Supplier" : "Customer";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link
            href="/admin/sales/quotations"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            ← Back to Quotations
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Quotation {quotation.quoteNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Customer copy with product and GST breakdown
          </p>
        </div>
        <QuotationPrintButton />
      </div>

      <article
        id="quotation-print"
        className="quotation-print-page mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-violet-700">
              Quotation
            </h2>
            <p className="mt-3 text-xs text-slate-500">
              Quotation#{" "}
              <span className="ml-3 font-bold text-slate-900">
                {quotation.quoteNumber}
              </span>
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Quotation Date{" "}
              <span className="ml-3 font-bold text-slate-900">
                {date(quotation.quoteDate)}
              </span>
            </p>
            {quotation.validUntil && (
              <p className="mt-1 text-xs text-slate-500">
                Valid until{" "}
                <span className="ml-3 font-bold text-slate-900">
                  {date(quotation.validUntil)}
                </span>
              </p>
            )}
          </div>
          <div className="min-w-40 text-right">
            <p className="text-lg font-extrabold tracking-tight text-slate-900">
              {companyName}
            </p>
            {quotation.sellerLegalName &&
              quotation.sellerLegalName !== quotation.sellerCompanyName && (
                <p className="mt-1 text-xs text-slate-600">
                  {quotation.sellerLegalName}
                </p>
              )}
            {quotation.sellerGstin && (
              <p className="mt-1 text-xs text-slate-600">
                GSTIN: {quotation.sellerGstin}
              </p>
            )}
          </div>
        </header>

        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md bg-slate-50 p-5">
            <p className="text-xs text-slate-500">Quotation by</p>
            <p className="mt-1 font-semibold text-slate-900">{companyName}</p>
            {sellerAddress && (
              <p className="mt-2 text-xs leading-5 text-slate-700">
                <span className="text-slate-500">Address </span>
                {sellerAddress}
              </p>
            )}
            {quotation.sellerGstin && (
              <p className="mt-2 text-xs text-slate-700">
                <span className="text-slate-500">GSTIN </span>
                {quotation.sellerGstin}
              </p>
            )}
            {quotation.sellerPhone && (
              <p className="mt-2 text-xs text-slate-700">
                <span className="text-slate-500">Phone </span>
                {quotation.sellerPhone}
              </p>
            )}
          </div>
          <div className="rounded-md bg-slate-50 p-5">
            <p className="text-xs text-slate-500">Quotation to</p>
            <p className="mt-1 font-semibold text-slate-900">
              {quotation.customerName || "Not specified"}
              {quotation.customerName && ` · ${recipientLabel}`}
            </p>
            {buyerAddress && (
              <p className="mt-2 text-xs leading-5 text-slate-700">
                <span className="text-slate-500">Address </span>
                {buyerAddress}
              </p>
            )}
            {quotation.customerGstin && (
              <p className="mt-2 text-xs text-slate-700">
                <span className="text-slate-500">GSTIN </span>
                {quotation.customerGstin}
              </p>
            )}
            {quotation.customerPhone && (
              <p className="mt-2 text-xs text-slate-700">
                <span className="text-slate-500">Phone </span>
                {quotation.customerPhone}
              </p>
            )}
          </div>
        </section>

        <section className="my-4 grid gap-2 text-xs sm:grid-cols-2">
          <div className="flex justify-between gap-3 px-1">
            <span className="text-slate-500">Place of supply</span>
            <span className="font-bold text-slate-900">
              {quotation.customerState || "—"}
            </span>
          </div>
          <div className="flex justify-between gap-3 px-1">
            <span className="text-slate-500">Country of supply</span>
            <span className="font-bold text-slate-900">India</span>
          </div>
        </section>

        <div className="quotation-print-items overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs print:min-w-0">
            <thead>
              <tr className="bg-violet-700 text-white">
                <th className="rounded-l-lg px-3 py-3">Item / description</th>
                <th className="px-3 py-3 text-right">Qty.</th>
                <th className="px-3 py-3 text-right">Rate</th>
                <th className="rounded-r-lg px-3 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {quotation.items.map((item, index) => (
                <tr
                  key={item.id}
                  className={index % 2 === 0 ? "bg-white" : "bg-slate-50"}
                >
                  <td className="px-3 py-3 font-medium text-slate-900">
                    {index + 1}. {item.description}
                    {item.hsnCode && (
                      <span className="mt-1 block text-[10px] font-normal text-slate-500">
                        HSN/SAC {item.hsnCode}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {Number(item.quantityMeters).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 3,
                    })}{" "}
                    Mtr
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {money(Number(item.unitPrice))}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {money(Number(item.lineTotal))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1.1fr)_minmax(250px,0.9fr)]">
          <div className="space-y-5">
            {quotation.termsAndConditions && (
              <div>
                <h3 className="text-sm font-bold text-violet-800">
                  Terms and Conditions
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                  {quotation.termsAndConditions}
                </p>
              </div>
            )}
            {quotation.notes && (
              <div>
                <h3 className="text-sm font-bold text-violet-800">
                  Additional Notes
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                  {quotation.notes}
                </p>
              </div>
            )}
            {quotation.sellerDeclaration && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Declaration
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                  {quotation.sellerDeclaration}
                </p>
              </div>
            )}
          </div>
          <div className="space-y-3">
            <div className="flex justify-between gap-4 text-sm text-slate-600">
              <span>Sub total</span>
              <span className="tabular-nums">
                {money(Number(quotation.subtotal))}
              </span>
            </div>
            {Number(quotation.discount) > 0 && (
              <div className="flex justify-between gap-4 text-sm font-medium text-emerald-700">
                <span>
                  Discount
                  {Number(quotation.subtotal) > 0
                    ? ` (${((Number(quotation.discount) / Number(quotation.subtotal)) * 100).toFixed(2)}%)`
                    : ""}
                </span>
                <span className="tabular-nums">
                  − {money(Number(quotation.discount))}
                </span>
              </div>
            )}
            {Number(quotation.taxAmount) > 0 &&
              (quotation.taxKind === "INTER" ? (
                <div className="flex justify-between gap-4 text-sm text-slate-600">
                  <span>IGST ({igstRate.toFixed(2)}%)</span>
                  <span className="tabular-nums">{money(igst)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between gap-4 text-sm text-slate-600">
                    <span>CGST ({cgstRate.toFixed(2)}%)</span>
                    <span className="tabular-nums">{money(cgst)}</span>
                  </div>
                  <div className="flex justify-between gap-4 text-sm text-slate-600">
                    <span>SGST ({sgstRate.toFixed(2)}%)</span>
                    <span className="tabular-nums">{money(sgst)}</span>
                  </div>
                </>
              ))}
            <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-lg font-extrabold text-slate-950">
              <span>Total</span>
              <span className="tabular-nums">
                {money(Number(quotation.totalAmount))}
              </span>
            </div>
            <div className="border-t border-slate-200 pt-3">
              <p className="text-[10px] text-slate-500">
                Quotation total (in words)
              </p>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-900">
                {amountInWords(Number(quotation.totalAmount))}
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap items-end justify-between gap-8 border-t border-slate-200 pt-5">
          <div>
            {quotation.sellerEmail && (
              <p className="mt-2 text-xs text-slate-600">
                {quotation.sellerEmail}
              </p>
            )}
          </div>
          <div className="min-w-48 text-right">
            <p className="text-xs font-semibold text-slate-700">
              For {companyName}
            </p>
            <div className="mt-12 border-t border-slate-400 pt-1 text-[10px] text-slate-500">
              Authorized signature
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function QuotationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<QuotationSkeleton />}>
      <PermissionGate permission="sales.view">
        <QuotationDetailContent params={params} />
      </PermissionGate>
    </Suspense>
  );
}

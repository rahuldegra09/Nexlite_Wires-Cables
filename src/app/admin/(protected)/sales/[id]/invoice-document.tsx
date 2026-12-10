"use client";

import { Fragment, useMemo, useState } from "react";
import { Settings2 } from "lucide-react";
import { amountInWords } from "@/lib/inr-amount-in-words";

type InvoiceParty = {
  name: string;
  gstin: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  phone: string | null;
  email: string | null;
};

type InvoiceItem = {
  id: string;
  description: string;
  hsnCode: string | null;
  quantityMeters: number;
  unitPrice: number;
  lineTotal: number;
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
};

export type InvoiceDocumentData = {
  invoiceNumber: string;
  saleDate: string;
  buyerType: string;
  billTo: InvoiceParty;
  shipTo: InvoiceParty;
  company: {
    companyName: string | null;
    legalName: string | null;
    gstin: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    declaration: string | null;
  };
  deliveryNote: string | null;
  paymentTerms: string | null;
  referenceNumber: string | null;
  referenceDate: string | null;
  otherReferences: string | null;
  buyerOrderNumber: string | null;
  buyerOrderDate: string | null;
  dispatchDocNumber: string | null;
  deliveryNoteDate: string | null;
  dispatchDate: string | null;
  dispatchedThrough: string | null;
  destination: string | null;
  deliveryTerms: string | null;
  paymentMethod: string | null;
  paymentStatus: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  tradeInCredit: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  notes: string | null;
};

const copyTypes = [
  "Original for recipient",
  "Duplicate for transporter",
  "Office copy",
] as const;

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function partyAddress(party: InvoiceParty) {
  return [party.address, party.city, party.state, party.postalCode]
    .filter(Boolean)
    .join(", ");
}

function InformationCell({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="invoice-document__info-cell min-w-0 border-b border-r border-slate-400 p-2.5 last:border-r-0">
      <p className="text-[10px] leading-4 text-slate-500">{label}</p>
      <p className="mt-0.5 min-h-4 break-words text-xs font-medium text-slate-900">
        {value || "—"}
      </p>
    </div>
  );
}

export default function InvoiceDocument({
  invoice,
}: {
  invoice: InvoiceDocumentData;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copyType, setCopyType] =
    useState<(typeof copyTypes)[number]>(copyTypes[0]);
  const [showPaymentSummary, setShowPaymentSummary] = useState(true);

  const taxGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        hsnCode: string;
        taxableValue: number;
        cgstRate: number;
        cgstAmount: number;
        sgstRate: number;
        sgstAmount: number;
        igstRate: number;
        igstAmount: number;
      }
    >();
    for (const item of invoice.items) {
      const key = `${item.hsnCode ?? "—"}:${item.cgstRate}:${item.sgstRate}:${item.igstRate}`;
      const current = groups.get(key) ?? {
        hsnCode: item.hsnCode || "—",
        taxableValue: 0,
        cgstRate: item.cgstRate,
        cgstAmount: 0,
        sgstRate: item.sgstRate,
        sgstAmount: 0,
        igstRate: item.igstRate,
        igstAmount: 0,
      };
      current.taxableValue += item.taxableValue;
      current.cgstAmount += item.cgstAmount;
      current.sgstAmount += item.sgstAmount;
      current.igstAmount += item.igstAmount;
      groups.set(key, current);
    }
    return [...groups.values()];
  }, [invoice.items]);

  const totalQuantity = invoice.items.reduce(
    (sum, item) => sum + item.quantityMeters,
    0,
  );
  const companyAddress = [
    invoice.company.address,
    invoice.company.city,
    invoice.company.state,
    invoice.company.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const hasTax = invoice.taxAmount > 0;
  const stateCode = invoice.billTo.gstin?.slice(0, 2) ?? null;

  return (
    <article
      id="invoice-print"
      className="invoice-print-page relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-sm sm:p-6 print:overflow-visible print:rounded-none print:border-0 print:p-0 print:shadow-none"
    >
      <div className="mb-4 flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          aria-expanded={settingsOpen}
          aria-controls="invoice-display-settings"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Settings2 size={16} />
          Invoice settings
        </button>
      </div>

      {settingsOpen && (
        <section
          id="invoice-display-settings"
          className="mb-5 grid gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 motion-safe:animate-[dashboard-enter_240ms_ease-out_both] sm:grid-cols-2 print:hidden"
        >
          <label className="space-y-1.5 text-sm font-semibold text-slate-700">
            Print copy
            <select
              value={copyType}
              onChange={(event) => {
                const nextCopy = event.target.value as (typeof copyTypes)[number];
                setCopyType(nextCopy);
                setShowPaymentSummary(nextCopy !== "Duplicate for transporter");
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              {copyTypes.map((copy) => (
                <option key={copy} value={copy}>
                  {copy}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 self-end rounded-xl border border-indigo-100 bg-white px-3 py-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showPaymentSummary}
              onChange={(event) => setShowPaymentSummary(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Include payment summary on print
          </label>
        </section>
      )}

      <header className="invoice-document__header relative border border-slate-400 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
        <div className="relative border-b border-slate-400 px-4 py-3 text-center">
          <h1 className="text-lg font-black uppercase tracking-wide">
            {hasTax && invoice.company.gstin ? "Tax Invoice" : "Sales Invoice"}
          </h1>
          <p className="absolute right-3 top-1/2 -translate-y-1/2 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-600 sm:text-xs">
            {copyType}
          </p>
        </div>
        <div className="grid sm:grid-cols-2">
          <section className="border-b border-slate-400 p-4 sm:border-b-0 sm:border-r">
            <h2 className="text-base font-black uppercase tracking-wide">
              {invoice.company.companyName || "Company profile not configured"}
            </h2>
            {invoice.company.legalName &&
              invoice.company.legalName !== invoice.company.companyName && (
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {invoice.company.legalName}
                </p>
              )}
            {companyAddress && (
              <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-700">
                {companyAddress}
              </p>
            )}
            {invoice.company.gstin && (
              <p className="mt-2 text-xs">
                GSTIN/UIN: <strong>{invoice.company.gstin}</strong>
              </p>
            )}
            {invoice.company.state && (
              <p className="text-xs text-slate-700">
                State: {invoice.company.state}
                {invoice.company.gstin
                  ? ` · Code ${invoice.company.gstin.slice(0, 2)}`
                  : ""}
              </p>
            )}
            {(invoice.company.phone || invoice.company.email) && (
              <p className="mt-1 break-words text-xs text-slate-700">
                {[invoice.company.phone, invoice.company.email]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </section>
          <div className="grid grid-cols-2">
            <InformationCell label="Invoice No." value={invoice.invoiceNumber} />
            <InformationCell label="Dated" value={formatDate(invoice.saleDate)} />
            <InformationCell label="Delivery Note" value={invoice.deliveryNote} />
            <InformationCell
              label="Mode / Terms of Payment"
              value={invoice.paymentTerms || invoice.paymentMethod}
            />
            <InformationCell
              label="Reference No. & Date"
              value={
                invoice.referenceNumber
                  ? `${invoice.referenceNumber} · ${formatDate(invoice.referenceDate)}`
                  : null
              }
            />
            <InformationCell label="Other References" value={invoice.otherReferences} />
            <InformationCell
              label="Buyer's Order No. & Date"
              value={
                invoice.buyerOrderNumber
                  ? `${invoice.buyerOrderNumber} · ${formatDate(invoice.buyerOrderDate)}`
                  : null
              }
            />
            <InformationCell
              label="Dispatch Doc No."
              value={invoice.dispatchDocNumber}
            />
            <InformationCell
              label="Delivery Note Date"
              value={formatDate(invoice.deliveryNoteDate)}
            />
            <InformationCell
              label="Dispatch Date"
              value={formatDate(invoice.dispatchDate)}
            />
          </div>
        </div>
      </header>

      <div className="invoice-document__parties mt-3 grid border border-slate-400 sm:grid-cols-2 motion-safe:animate-[dashboard-enter_360ms_ease-out_both] motion-safe:delay-75">
        <section className="border-b border-slate-400 p-4 sm:border-b-0 sm:border-r">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Consignee (Ship to)
          </p>
          <h2 className="mt-1.5 text-sm font-bold">{invoice.shipTo.name}</h2>
          {partyAddress(invoice.shipTo) && (
            <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-700">
              {partyAddress(invoice.shipTo)}
            </p>
          )}
          {invoice.shipTo.gstin && (
            <p className="mt-1 text-xs">GSTIN/UIN: {invoice.shipTo.gstin}</p>
          )}
          {invoice.shipTo.state && (
            <p className="text-xs text-slate-700">
              State: {invoice.shipTo.state}
              {invoice.shipTo.gstin
                ? ` · Code ${invoice.shipTo.gstin.slice(0, 2)}`
                : ""}
            </p>
          )}
        </section>
        <section className="p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Buyer (Bill to) · {invoice.buyerType.replaceAll("_", " ")}
          </p>
          <h2 className="mt-1.5 text-sm font-bold">{invoice.billTo.name}</h2>
          {partyAddress(invoice.billTo) && (
            <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-700">
              {partyAddress(invoice.billTo)}
            </p>
          )}
          {invoice.billTo.gstin && (
            <p className="mt-1 text-xs">GSTIN/UIN: {invoice.billTo.gstin}</p>
          )}
          {invoice.billTo.state && (
            <p className="text-xs text-slate-700">
              State: {invoice.billTo.state}
              {stateCode ? ` · Code ${stateCode}` : ""}
            </p>
          )}
          {(invoice.billTo.phone || invoice.billTo.email) && (
            <p className="mt-1 break-words text-xs text-slate-600">
              {[invoice.billTo.phone, invoice.billTo.email]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </section>
      </div>

      {copyType === "Duplicate for transporter" &&
        (invoice.dispatchedThrough ||
          invoice.destination ||
          invoice.deliveryTerms) && (
        <section className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 print:hidden">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
            Transport details
          </h2>
          <div className="mt-2 grid gap-2 text-xs text-slate-700 sm:grid-cols-3">
            <p>
              <strong>Dispatched through:</strong>{" "}
              {invoice.dispatchedThrough || "—"}
            </p>
            <p>
              <strong>Destination:</strong> {invoice.destination || "—"}
            </p>
            <p>
              <strong>Terms of delivery:</strong> {invoice.deliveryTerms || "—"}
            </p>
          </div>
        </section>
      )}
      {copyType === "Duplicate for transporter" && (
        <section className="mt-3 hidden rounded-lg border border-slate-400 p-3 print:block">
          <h2 className="text-xs font-bold uppercase">Transport copy details</h2>
          <p className="mt-1 text-xs">
            {invoice.dispatchedThrough
              ? `Transporter: ${invoice.dispatchedThrough} · `
              : ""}
            {invoice.destination ? `Destination: ${invoice.destination} · ` : ""}
            {invoice.deliveryTerms ? `Terms: ${invoice.deliveryTerms}` : ""}
          </p>
          <p className="mt-1 text-xs">{partyAddress(invoice.shipTo)}</p>
        </section>
      )}

      <div className="invoice-document__items mt-4 overflow-x-auto print:overflow-visible motion-safe:animate-[dashboard-enter_360ms_ease-out_both] motion-safe:delay-150">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs print:min-w-0">
          <thead>
            <tr className="bg-slate-100 font-bold uppercase tracking-wide text-slate-700 print:bg-slate-100">
              <th className="border border-slate-400 px-2 py-2">Sl No.</th>
              <th className="border border-slate-400 px-2 py-2">
                Description of Goods
              </th>
              <th className="border border-slate-400 px-2 py-2">HSN/SAC</th>
              <th className="border border-slate-400 px-2 py-2 text-right">
                Quantity
              </th>
              <th className="border border-slate-400 px-2 py-2 text-right">
                Rate
              </th>
              <th className="border border-slate-400 px-2 py-2 text-center">
                Per
              </th>
              <th className="border border-slate-400 px-2 py-2 text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, index) => (
              <Fragment key={item.id}>
                <tr className="align-top">
                  <td className="border-x border-slate-400 px-2 py-2.5">
                    {index + 1}
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5 font-semibold">
                    {item.description}
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5">
                    {item.hsnCode || "—"}
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5 text-right whitespace-nowrap">
                    {item.quantityMeters.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 3,
                    })}{" "}
                    Mtr
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5 text-right whitespace-nowrap">
                    {item.unitPrice.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5 text-center">
                    Mtr
                  </td>
                  <td className="border-x border-slate-400 px-2 py-2.5 text-right font-semibold whitespace-nowrap">
                    {money(item.lineTotal)}
                  </td>
                </tr>
                {item.sgstRate > 0 && (
                  <tr key={`${item.id}:sgst`}>
                    <td
                      colSpan={2}
                      className="border-x border-slate-400 px-2 py-1 text-right italic"
                    >
                      SGST OUTPUT@{item.sgstRate}%
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {item.sgstRate}
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-center">
                      %
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {money(item.sgstAmount)}
                    </td>
                  </tr>
                )}
                {item.cgstRate > 0 && (
                  <tr key={`${item.id}:cgst`}>
                    <td
                      colSpan={2}
                      className="border-x border-slate-400 px-2 py-1 text-right italic"
                    >
                      CGST OUTPUT@{item.cgstRate}%
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {item.cgstRate}
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-center">
                      %
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {money(item.cgstAmount)}
                    </td>
                  </tr>
                )}
                {item.igstRate > 0 && (
                  <tr key={`${item.id}:igst`}>
                    <td
                      colSpan={2}
                      className="border-x border-slate-400 px-2 py-1 text-right italic"
                    >
                      IGST OUTPUT@{item.igstRate}%
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1" />
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {item.igstRate}
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-center">
                      %
                    </td>
                    <td className="border-x border-slate-400 px-2 py-1 text-right">
                      {money(item.igstAmount)}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            {invoice.discount > 0 && (
              <tr>
                <td colSpan={6} className="border-x border-slate-400 px-2 py-2 text-right">
                  Additional discount
                </td>
                <td className="border-x border-slate-400 px-2 py-2 text-right">
                  − {money(invoice.discount)}
                </td>
              </tr>
            )}
            {invoice.tradeInCredit > 0 && (
              <tr>
                <td colSpan={6} className="border-x border-slate-400 px-2 py-2 text-right">
                  Old cable trade-in credit
                </td>
                <td className="border-x border-slate-400 px-2 py-2 text-right">
                  − {money(invoice.tradeInCredit)}
                </td>
              </tr>
            )}
            <tr>
              <td colSpan={3} className="border border-slate-400 px-2 py-2 text-right font-bold">
                Total
              </td>
              <td className="border border-slate-400 px-2 py-2 text-right font-semibold whitespace-nowrap">
                {totalQuantity.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 3,
                })}{" "}
                Mtr
              </td>
              <td colSpan={2} className="border border-slate-400 px-2 py-2" />
              <td className="border border-slate-400 px-2 py-2 text-right text-sm font-black whitespace-nowrap">
                {money(invoice.totalAmount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="invoice-document__amount-words mt-3 grid gap-3 border border-slate-400 p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className="text-[10px] font-semibold text-slate-500">
            Amount Chargeable (in words)
          </p>
          <p className="mt-1 text-xs font-bold">{amountInWords(invoice.totalAmount)}</p>
        </div>
        <p className="text-right text-[10px] text-slate-500">E. &amp; O.E.</p>
      </div>

      {taxGroups.length > 0 && (
        <section className="invoice-document__tax mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-[10px] sm:text-xs print:min-w-0">
            <thead>
              <tr className="bg-slate-100 text-center font-semibold text-slate-700">
                <th rowSpan={2} className="border border-slate-400 px-2 py-1.5">
                  HSN/SAC
                </th>
                <th rowSpan={2} className="border border-slate-400 px-2 py-1.5">
                  Taxable Value
                </th>
                {taxGroups.some((group) => group.cgstRate > 0) && (
                  <>
                    <th colSpan={2} className="border border-slate-400 px-2 py-1.5">
                      CGST
                    </th>
                    <th colSpan={2} className="border border-slate-400 px-2 py-1.5">
                      SGST/UTGST
                    </th>
                  </>
                )}
                {taxGroups.some((group) => group.igstRate > 0) && (
                  <th colSpan={2} className="border border-slate-400 px-2 py-1.5">
                    IGST
                  </th>
                )}
                <th rowSpan={2} className="border border-slate-400 px-2 py-1.5">
                  Total Tax
                </th>
              </tr>
              <tr className="bg-slate-50 text-center text-slate-600">
                {taxGroups.some((group) => group.cgstRate > 0) && (
                  <>
                    <th className="border border-slate-400 px-2 py-1">Rate</th>
                    <th className="border border-slate-400 px-2 py-1">Amount</th>
                    <th className="border border-slate-400 px-2 py-1">Rate</th>
                    <th className="border border-slate-400 px-2 py-1">Amount</th>
                  </>
                )}
                {taxGroups.some((group) => group.igstRate > 0) && (
                  <>
                    <th className="border border-slate-400 px-2 py-1">Rate</th>
                    <th className="border border-slate-400 px-2 py-1">Amount</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {taxGroups.map((group) => (
                <tr key={`${group.hsnCode}:${group.cgstRate}:${group.igstRate}`}>
                  <td className="border border-slate-400 px-2 py-1.5">{group.hsnCode}</td>
                  <td className="border border-slate-400 px-2 py-1.5 text-right">{money(group.taxableValue)}</td>
                  {taxGroups.some((row) => row.cgstRate > 0) && (
                    <>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{group.cgstRate ? `${group.cgstRate}%` : "—"}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{money(group.cgstAmount)}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{group.sgstRate ? `${group.sgstRate}%` : "—"}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{money(group.sgstAmount)}</td>
                    </>
                  )}
                  {taxGroups.some((row) => row.igstRate > 0) && (
                    <>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{group.igstRate ? `${group.igstRate}%` : "—"}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right">{money(group.igstAmount)}</td>
                    </>
                  )}
                  <td className="border border-slate-400 px-2 py-1.5 text-right font-semibold">
                    {money(group.cgstAmount + group.sgstAmount + group.igstAmount)}
                  </td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="border border-slate-400 px-2 py-1.5 text-right">Total</td>
                <td className="border border-slate-400 px-2 py-1.5 text-right">
                  {money(taxGroups.reduce((sum, group) => sum + group.taxableValue, 0))}
                </td>
                {taxGroups.some((row) => row.cgstRate > 0) && (
                  <>
                    <td className="border border-slate-400 px-2 py-1.5" />
                    <td className="border border-slate-400 px-2 py-1.5 text-right">{money(taxGroups.reduce((sum, group) => sum + group.cgstAmount, 0))}</td>
                    <td className="border border-slate-400 px-2 py-1.5" />
                    <td className="border border-slate-400 px-2 py-1.5 text-right">{money(taxGroups.reduce((sum, group) => sum + group.sgstAmount, 0))}</td>
                  </>
                )}
                {taxGroups.some((row) => row.igstRate > 0) && (
                  <>
                    <td className="border border-slate-400 px-2 py-1.5" />
                    <td className="border border-slate-400 px-2 py-1.5 text-right">{money(taxGroups.reduce((sum, group) => sum + group.igstAmount, 0))}</td>
                  </>
                )}
                <td className="border border-slate-400 px-2 py-1.5 text-right">
                  {money(invoice.taxAmount)}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 border border-slate-400 px-3 py-2 text-xs">
            Tax Amount (in words): <strong>{amountInWords(invoice.taxAmount)}</strong>
          </p>
        </section>
      )}

      <section className="invoice-document__summary mt-3 grid gap-0 border border-slate-400 sm:grid-cols-2 motion-safe:animate-[dashboard-enter_360ms_ease-out_both] motion-safe:delay-200">
        <div className="border-b border-slate-400 p-4 sm:border-b-0 sm:border-r">
          {invoice.notes && (
            <div className="mb-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Notes
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">
                {invoice.notes}
              </p>
            </div>
          )}
          {invoice.company.declaration && (
            <div className="border-t border-slate-200 pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Declaration
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-700">
                {invoice.company.declaration}
              </p>
            </div>
          )}
        </div>
        {showPaymentSummary && (
          <div className="space-y-2 p-4">
            <div className="flex justify-between gap-4 text-xs text-slate-600">
              <span>Subtotal</span>
              <span>{money(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between gap-4 text-xs text-slate-600">
                <span>Additional discount</span>
                <span>− {money(invoice.discount)}</span>
              </div>
            )}
            {invoice.tradeInCredit > 0 && (
              <div className="flex justify-between gap-4 text-xs text-slate-600">
                <span>Old cable trade-in credit</span>
                <span>− {money(invoice.tradeInCredit)}</span>
              </div>
            )}
            <div className="flex justify-between gap-4 text-xs text-slate-600">
              <span>Total tax</span>
              <span>{money(invoice.taxAmount)}</span>
            </div>
            <div className="flex justify-between gap-4 border-t border-slate-300 pt-2 text-sm font-bold text-slate-950">
              <span>Invoice total</span>
              <span>{money(invoice.totalAmount)}</span>
            </div>
            <div className="flex justify-between gap-4 text-xs text-slate-600">
              <span>Amount received</span>
              <span>{money(invoice.amountPaid)}</span>
            </div>
            <div className="flex justify-between gap-4 text-xs font-semibold text-rose-700">
              <span>
                Balance due ·{" "}
                {invoice.paymentStatus === "PARTIAL"
                  ? "PARTIALLY PAID"
                  : invoice.paymentStatus}
              </span>
              <span>{money(invoice.balanceDue)}</span>
            </div>
            {invoice.paymentStatus === "PAID" && (
              <div className="flex justify-end pt-2">
                <span className="rotate-[-4deg] rounded-md border-2 border-rose-700 px-4 py-1 text-lg font-black tracking-[0.2em] text-rose-700">
                  PAID
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="invoice-document__footer mt-3 flex flex-wrap items-end justify-between gap-6 border border-slate-400 p-4 motion-safe:animate-[dashboard-enter_360ms_ease-out_both] motion-safe:delay-300">
        <div className="min-w-48 text-right">
          <p className="text-xs font-semibold text-slate-700">
            For {invoice.company.companyName || "Company"}
          </p>
          <div className="mt-10 border-t border-slate-400 pt-1 text-[10px] text-slate-500">
            Authorized signatory
          </div>
        </div>
      </footer>
    </article>
  );
}

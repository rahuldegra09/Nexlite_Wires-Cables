"use client";

import {
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock3,
  CreditCard,
  FileText,
  Search,
  X,
} from "lucide-react";
import AdminPageHeader from "@/components/admin/layout/admin-page-header";
import AnimatedNumber from "@/components/admin/animated-number";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import { recordPurchasePayment, recordSalePayment } from "./actions";
import { paymentMethodLabel, paymentMethods } from "./payment-methods";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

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

type Props = {
  kind: PaymentKind;
  documents: PaymentDocument[];
  recentPayments: PaymentHistoryEntry[];
  initialDocumentId?: string;
  summary: {
    outstanding: number;
    openCount: number;
    paidTotal: number;
  };
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function localToday() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function PaymentRegister({
  kind,
  documents,
  recentPayments,
  initialDocumentId,
  summary,
}: Props) {
  const router = useRouter();
  const isSales = kind === "sales";
  const accent = isSales ? "indigo" : "teal";
  const theme = isSales
    ? {
        link: "text-indigo-700",
        button: "bg-indigo-600 hover:bg-indigo-700 focus-visible:ring-indigo-500",
        softBackground: "bg-indigo-50/70",
        accentText: "text-indigo-700",
      }
    : {
        link: "text-teal-700",
        button: "bg-teal-600 hover:bg-teal-700 focus-visible:ring-teal-500",
        softBackground: "bg-teal-50/70",
        accentText: "text-teal-700",
      };
  const entity = isSales ? "invoice" : "purchase";
  const pageTitle = isSales ? "Customer Receipts" : "Supplier Payments";
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    documents.some((document) => document.id === initialDocumentId)
      ? initialDocumentId ?? null
      : null,
  );
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(() =>
    documents.some((document) => document.id === initialDocumentId)
      ? localToday()
      : "",
  );
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, startTransition] = useTransition();
  useBusyIndicator(pending);
  const paymentSubmissionLock = useRef(false);
  const paymentSubmissionId = useRef<string | null>(null);

  const filteredDocuments = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return documents;
    return documents.filter((document) =>
      [
        document.documentNumber,
        document.partyName,
        document.status,
        document.total,
        document.paid,
        document.due,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [documents, query]);

  const selectedDocument =
    documents.find((document) => document.id === selectedId) ?? null;
  const numericAmount = Number(amount);
  const validAmount =
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    Math.round(numericAmount * 100) <= Math.round((selectedDocument?.due ?? 0) * 100);

  function closePaymentForm() {
    setSelectedId(null);
    paymentSubmissionId.current = null;
    setAmount("");
    setReferenceNumber("");
    setNotes("");
    setSuccess("");
  }

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDocument || !validAmount) return;
    if (paymentSubmissionLock.current) return;
    paymentSubmissionLock.current = true;

    const formData = new FormData(event.currentTarget);
    formData.set("documentId", selectedDocument.id);
    const submissionId =
      paymentSubmissionId.current ?? window.crypto.randomUUID();
    paymentSubmissionId.current = submissionId;
    formData.set("_submissionId", submissionId);
    setSuccess("");

    startTransition(async () => {
      try {
        if (isSales) {
          await recordSalePayment(formData);
        } else {
          await recordPurchasePayment(formData);
        }

        closePaymentForm();
        setSuccess(
          `${isSales ? "Customer receipt" : "Supplier payment"} recorded successfully.`,
        );
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to record payment.",
        );
      } finally {
        paymentSubmissionLock.current = false;
      }
    });
  }

  return (
    <div className="admin-page-content space-y-6 px-1 sm:px-2">
      <AdminPageHeader
        title={pageTitle}
        description={
          isSales
            ? "Record customer payments against existing invoices and track balances."
            : "Record payments made to suppliers against existing purchases."
        }
        tone={accent}
      />

      <nav
        aria-label="Payment registers"
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
      >
        <Link
          href="/admin/sales/payments"
          aria-current={isSales ? "page" : undefined}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
            isSales
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <ArrowDownLeft size={16} />
          Customer receipts
        </Link>
        <Link
          href="/admin/purchases/payments"
          aria-current={!isSales ? "page" : undefined}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
            !isSales
              ? "bg-teal-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <ArrowUpRight size={16} />
          Supplier payments
        </Link>
      </nav>

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <Check size={17} />
          {success}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Outstanding"
          value={
            <AnimatedNumber
              value={summary.outstanding}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          description={isSales ? "Customer balances to collect" : "Supplier balances to pay"}
          icon={<Clock3 size={19} />}
          tone="amber"
        />
        <SummaryCard
          label={isSales ? "Invoices with balance" : "Purchases with balance"}
          value={<AnimatedNumber value={summary.openCount} />}
          description="Open items in this register"
          icon={<FileText size={19} />}
          tone={accent}
        />
        <SummaryCard
          label={isSales ? "Received to date" : "Paid to date"}
          value={
            <AnimatedNumber
              value={summary.paidTotal}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          description={isSales ? "Across recorded invoices" : "Across recorded purchases"}
          icon={<CreditCard size={19} />}
          tone="emerald"
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-slate-900">
              {isSales ? "Invoices awaiting payment" : "Purchases awaiting payment"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose a record to add a payment without changing its original total.
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search
              size={16}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${entity}, party, or balance`}
              aria-label={`Search ${entity} payments`}
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 sm:px-5">{isSales ? "Invoice" : "Purchase"}</th>
                <th className="px-4 py-3 sm:px-5">{isSales ? "Customer" : "Supplier / party"}</th>
                <th className="px-4 py-3 sm:px-5">Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance due</th>
                <th className="px-4 py-3 text-right sm:px-5">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocuments.map((document) => (
                <tr
                  key={document.id}
                  className="border-t border-slate-100 transition hover:bg-slate-50/80"
                >
                  <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-800 sm:px-5">
                    {document.detailsHref ? (
                      <Link
                        href={document.detailsHref}
                        className={`${theme.link} hover:underline`}
                      >
                        {document.documentNumber}
                      </Link>
                    ) : (
                      document.documentNumber
                    )}
                  </td>
                  <td className="max-w-56 truncate px-4 py-4 text-slate-600 sm:px-5">
                    {document.partyName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-500">
                    {formatDate(document.documentDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-slate-600">
                    {money(document.total)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-slate-600">
                    {money(document.paid)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-rose-700">
                    {money(document.due)}
                  </td>
                  <td className="px-4 py-4 text-right sm:px-5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(document.id);
                        setAmount("");
                        setPaidAt(localToday());
                        setSuccess("");
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-white shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${theme.button}`}
                    >
                      <CreditCard size={14} />
                      Record payment
                    </button>
                  </td>
                </tr>
              ))}
              {filteredDocuments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <span className="grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                        <Check size={20} />
                      </span>
                      <p className="mt-3 font-semibold text-slate-800">
                        {documents.length === 0
                          ? "Everything is settled"
                          : "No matching records"}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {documents.length === 0
                          ? "There are no outstanding balances to record here."
                          : "Try another invoice, party, or balance search."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <h2 className="font-semibold text-slate-900">Recent payment activity</h2>
          <p className="mt-1 text-xs text-slate-500">
            Payments remain listed individually for a clear audit trail.
          </p>
        </div>
        {recentPayments.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {recentPayments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {payment.partyName}
                    <span className="mx-2 font-normal text-slate-300">·</span>
                    <span className="font-medium text-slate-600">
                      {payment.documentNumber}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(payment.paidAt)} ·{" "}
                    {paymentMethodLabel(payment.paymentMethod)}
                    {payment.referenceNumber ? ` · Ref ${payment.referenceNumber}` : ""}
                    {payment.openingPayment ? " · Opening payment" : ""}
                  </p>
                </div>
                <p className="whitespace-nowrap text-sm font-bold text-emerald-700">
                  {money(payment.amount)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            Recorded payments will appear here.
          </p>
        )}
      </section>

      {selectedDocument && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePaymentForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-payment-title"
            className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className={`flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6 ${theme.softBackground}`}>
              <div>
                <p className={`text-xs font-bold uppercase tracking-[0.15em] ${theme.accentText}`}>
                  {isSales ? "Customer receipt" : "Supplier payment"}
                </p>
                <h2 id="record-payment-title" className="mt-1 text-xl font-bold text-slate-900">
                  Record payment
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {selectedDocument.documentNumber} · {selectedDocument.partyName}
                </p>
              </div>
              <button
                type="button"
                onClick={closePaymentForm}
                aria-label="Close payment form"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-white hover:text-slate-900"
              >
                <X size={18} />
              </button>
            </div>

            <form aria-busy={pending} onSubmit={submitPayment} className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:gap-4 sm:p-4">
                <AmountSummary label="Invoice total" amount={selectedDocument.total} />
                <AmountSummary label="Paid so far" amount={selectedDocument.paid} />
                <AmountSummary label="Balance due" amount={selectedDocument.due} highlight />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-semibold text-slate-700">
                  Amount received (₹)
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    max={selectedDocument.due}
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="Enter amount"
                    required
                    autoFocus
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-base font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-semibold text-slate-700">
                  Payment date
                  <input
                    name="paidAt"
                    type="date"
                    value={paidAt}
                    onChange={(event) => setPaidAt(event.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-semibold text-slate-700">
                  Payment method
                  <select
                    name="paymentMethod"
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-semibold text-slate-700">
                  Reference <span className="font-normal text-slate-400">optional</span>
                  <input
                    name="referenceNumber"
                    value={referenceNumber}
                    onChange={(event) => setReferenceNumber(event.target.value)}
                    maxLength={120}
                    placeholder="Transaction or cheque number"
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
                Notes <span className="font-normal text-slate-400">optional</span>
                <textarea
                  name="notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="Add a note about this payment"
                  className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </label>

              {amount && Number.isFinite(numericAmount) && numericAmount > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                  <span className="text-slate-600">Balance after this payment</span>
                  <strong className={numericAmount > selectedDocument.due ? "text-rose-700" : "text-slate-900"}>
                    {money(Math.max(0, selectedDocument.due - numericAmount))}
                  </strong>
                </div>
              )}

              {selectedDocument.payments.length > 0 && (
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Previous payments
                  </p>
                  <div className="mt-2 space-y-2">
                    {selectedDocument.payments.slice(0, 3).map((payment) => (
                      <div key={payment.id} className="flex justify-between gap-3 text-xs">
                        <span className="text-slate-500">
                          {formatDate(payment.paidAt)} · {paymentMethodLabel(payment.paymentMethod)}
                        </span>
                        <strong className="whitespace-nowrap text-slate-700">{money(payment.amount)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closePaymentForm}
                  disabled={pending}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending || !validAmount || !paidAt}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${theme.button}`}
                >
                  <CreditCard size={16} />
                  {pending ? "Saving payment..." : "Submit payment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
  icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  description: string;
  icon: ReactNode;
  tone: "amber" | "indigo" | "teal" | "emerald";
}) {
  const tones = {
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    teal: "bg-teal-50 text-teal-700",
    emerald: "bg-emerald-50 text-emerald-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
          {icon}
        </span>
      </div>
    </article>
  );
}

function AmountSummary({
  label,
  amount,
  highlight = false,
}: {
  label: string;
  amount: number;
  highlight?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
        {label}
      </p>
      <p className={`mt-1 truncate text-sm font-bold sm:text-base ${highlight ? "text-rose-700" : "text-slate-900"}`}>
        {money(amount)}
      </p>
    </div>
  );
}


"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";

import {
  generateReport,
  type ReportFilters,
  type ReportResult,
} from "./actions";
import { createReportWorkbook } from "./excel-export";

import {
  Activity,
  ArrowDownToLine,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  FileBarChart2,
  FileSpreadsheet,
  Filter,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
  X,
  TrendingUp,
  Database,
  Sparkles,
  HandCoins,
  Boxes,
  Recycle,
  ClipboardCheck,
  ShieldCheck,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";

type Party = {
  id: string;
  name: string;
};

type Vendor = Party & {
  gstNumber: string | null;
};

type Props = {
  customers: Party[];
  suppliers: Party[];
  vendors: Vendor[];
  materials: Party[];
  employees: Party[];
  canViewPayroll: boolean;
  canViewAudit: boolean;
  canExport: boolean;
};

type Kind = ReportFilters["reportType"];

const reportOptions: {
  id: Kind;
  title: string;
  description: string;
  icon: typeof ShoppingCart;
  color: string;
  iconColor: string;
}[] = [
  {
    id: "sales",
    title: "Sales",
    description: "Invoices, buyers, revenue and collections",
    icon: ShoppingCart,
    color: "from-indigo-500 to-blue-600",
    iconColor: "text-indigo-600",
  },
  {
    id: "purchases",
    title: "Purchases",
    description: "Vendor and local purchase register",
    icon: ShoppingBag,
    color: "from-violet-500 to-purple-600",
    iconColor: "text-violet-600",
  },
  {
    id: "inventory",
    title: "Inventory",
    description: "Current stock, warehouse and supplier",
    icon: Package,
    color: "from-emerald-500 to-teal-600",
    iconColor: "text-emerald-600",
  },
  {
    id: "movements",
    title: "Stock movements",
    description: "Receipts, sales deductions and transfers",
    icon: Activity,
    color: "from-orange-500 to-amber-600",
    iconColor: "text-orange-600",
  },
  {
    id: "party-ledger",
    title: "Sales party report",
    description: "Customer and supplier sales transactions",
    icon: Users,
    color: "from-pink-500 to-rose-600",
    iconColor: "text-pink-600",
  },
  {
    id: "payroll",
    title: "Payroll",
    description: "Monthly salary, payments and outstanding",
    icon: Wallet,
    color: "from-indigo-500 to-violet-600",
    iconColor: "text-indigo-600",
  },
  {
    id: "sales-payments",
    title: "Customer receipts",
    description: "Customer payments and invoice collections",
    icon: HandCoins,
    color: "from-emerald-500 to-teal-600",
    iconColor: "text-emerald-600",
  },
  {
    id: "purchase-payments",
    title: "Supplier payments",
    description: "Payments recorded against purchases",
    icon: Wallet,
    color: "from-teal-500 to-cyan-600",
    iconColor: "text-teal-600",
  },
  {
    id: "contacts",
    title: "Contacts",
    description: "Customer, supplier and vendor directory",
    icon: Users,
    color: "from-pink-500 to-rose-600",
    iconColor: "text-pink-600",
  },
  {
    id: "catalogue",
    title: "Product catalogue",
    description: "Cable sizes and purchase material variants",
    icon: Boxes,
    color: "from-cyan-500 to-sky-600",
    iconColor: "text-cyan-600",
  },
  {
    id: "scrap",
    title: "Scrap & recovery",
    description: "Salvage entries, recovered materials and proceeds",
    icon: Recycle,
    color: "from-amber-500 to-orange-600",
    iconColor: "text-amber-600",
  },
  {
    id: "attendance",
    title: "Attendance",
    description: "Employee attendance and overtime register",
    icon: ClipboardCheck,
    color: "from-blue-500 to-indigo-600",
    iconColor: "text-blue-600",
  },
  {
    id: "audit",
    title: "Audit trail",
    description: "Administrative activity history",
    icon: ShieldCheck,
    color: "from-slate-600 to-slate-800",
    iconColor: "text-slate-600",
  },
];

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

const labelClass =
  "block text-xs font-semibold tracking-wide text-slate-600";

const moneyish = (value: string | number) => String(value);

export default function ReportsWorkspace({
  customers,
  suppliers,
  vendors,
  materials,
  employees,
  canViewPayroll,
  canViewAudit,
  canExport,
}: Props) {
  const [kind, setKind] = useState<Kind>("sales");

  const [result, setResult] = useState<ReportResult | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [partyId, setPartyId] = useState("");
  const [partyType, setPartyType] = useState("CUSTOMER");

  const [gstin, setGstin] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [material, setMaterial] = useState("");
  const [search, setSearch] = useState("");

  const parties = useMemo(() => {
    if (kind === "payroll" || kind === "attendance") {
      return employees.map((item) => ({
        ...item,
        type: "EMPLOYEE",
      }));
    }

    if (kind === "purchases" || kind === "purchase-payments") {
      return vendors.map((item) => ({
        ...item,
        type: "VENDOR",
      }));
    }

    if (kind === "inventory" || kind === "movements") {
      return suppliers.map((item) => ({
        ...item,
        type: "SUPPLIER",
      }));
    }

    if (kind === "sales-payments" || kind === "party-ledger") {
      return [
        ...customers.map((item) => ({ ...item, type: "CUSTOMER" })),
        ...suppliers.map((item) => ({ ...item, type: "SUPPLIER" })),
      ];
    }

    return [];
  }, [kind, customers, suppliers, vendors, employees]);

  const activeOption = reportOptions.find((item) => item.id === kind);
  const activeTitle = activeOption?.title ?? "Report";

  const isMoney =
    kind === "sales" ||
    kind === "purchases" ||
    kind === "party-ledger" ||
    kind === "payroll";

  const visibleReportOptions = reportOptions.filter(
    (option) =>
      (option.id !== "payroll" || canViewPayroll) &&
      (option.id !== "audit" || canViewAudit),
  );

  const chartData = result?.chart ?? [];
  const previewColumns = result
    ? result.columns.map((column, index) => ({ column, index })).slice(0, 8)
    : [];
  const supportsDateFilter = kind !== "contacts" && kind !== "catalogue";
  const supportsMaterialFilter = [
    "purchases",
    "inventory",
    "movements",
    "catalogue",
    "scrap",
  ].includes(kind);

  function changeKind(next: Kind) {
    setKind(next);
    setPartyId("");
    setGstin("");
    setMaterial("");
    setPaymentStatus("");
    setResult(null);
    setError("");
  }

  function resetFilters() {
    setFrom("");
    setTo("");
    setPartyId("");
    setPartyType("CUSTOMER");
    setGstin("");
    setPaymentStatus("");
    setMaterial("");
    setSearch("");
    setResult(null);
    setError("");
  }

  function onGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (from && to && from > to) {
      const message = "The start date cannot be later than the end date.";
      setError(message);
      notifyAdminError(message);
      return;
    }

    const data = new FormData();

    data.set("reportType", kind);
    data.set("from", from);
    data.set("to", to);
    data.set("partyId", partyId);
    data.set("partyType", partyType);
    data.set("gstin", gstin);
    data.set("paymentStatus", paymentStatus);
    data.set("material", material);
    data.set("search", search);

    setError("");
    setResult(null);

    startTransition(async () => {
      try {
        const report = await generateReport(data);
        setResult(report);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to generate report. Please try again.";
        setError(message);
        notifyAdminError(message);
      }
    });
  }

  async function downloadExcel() {
    if (!result || !canExport) return;
    try {
      const workbook = await createReportWorkbook(result);
      const blob = new Blob([workbook], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeName = result.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      link.href = url;
      link.download = `${safeName || "business-report"}-${result.generatedAt.slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to export the Excel report.";
      setError(message);
      notifyAdminError(message);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* PAGE HEADER */}
      <header className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-indigo-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-48 w-48 rounded-full bg-blue-100/60 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[10px] font-bold text-indigo-700">
              <Sparkles size={14} />
              Business intelligence
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Reports studio
            </h1>

            <p className="mt-1.5 max-w-2xl text-xs leading-5 text-slate-500 sm:text-sm">
              Explore your business performance with detailed sales,
              purchase, inventory and stock movement reports.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] font-medium text-slate-500 sm:text-xs">
              <span className="inline-flex items-center gap-1.5">
                <Database size={14} className="text-emerald-600" />
                Live database reports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileBarChart2 size={14} className="text-indigo-600" />
                Custom report filters
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ArrowDownToLine size={14} className="text-violet-600" />
                Excel export
              </span>
            </div>
          </div>

          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-700 text-white shadow-lg shadow-indigo-200 sm:flex">
            <BarChart3 size={30} strokeWidth={1.5} />
          </div>
        </div>
      </header>

      {/* REPORT CATEGORY SELECTOR */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Select report
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose the information you want to analyse.
            </p>
          </div>

          <span className="hidden rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:inline-flex">
            {visibleReportOptions.length} report categories
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {visibleReportOptions.map((option) => {
            const Icon = option.icon;
            const selected = kind === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => changeKind(option.id)}
                aria-pressed={selected}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-indigo-500/10 ${
                  selected
                    ? "border-indigo-300 bg-indigo-50/70 shadow-md shadow-indigo-100"
                    : "border-slate-200 bg-white hover:border-indigo-200"
                }`}
              >
                {selected && (
                  <span className="absolute right-3 top-3">
                    <CheckCircle2 size={17} className="text-indigo-600" />
                  </span>
                )}

                <div
                  className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-110 ${
                    selected
                      ? `bg-gradient-to-br ${option.color} text-white shadow-md`
                      : "bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                  }`}
                >
                  <Icon size={20} />
                </div>

                <p
                  className={`text-sm font-bold ${
                    selected ? "text-indigo-950" : "text-slate-900"
                  }`}
                >
                  {option.title}
                </p>

                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  {option.description}
                </p>

                <div
                  className={`mt-4 h-1 rounded-full transition-all duration-300 ${
                    selected
                      ? "w-full bg-indigo-500"
                      : "w-8 bg-slate-200 group-hover:w-full group-hover:bg-indigo-300"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* FILTER FORM */}
      <form
        onSubmit={onGenerate}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-md"
      >
        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-5 py-5 dark:border-slate-800 dark:bg-none dark:bg-slate-900 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Filter size={19} />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">
                Configure {activeTitle} report
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Use the filters below to narrow down your report.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
            {/* FROM DATE */}
            <label className={labelClass}>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} />
                From date
              </span>
              <input
                type="date"
                value={from}
                disabled={!supportsDateFilter}
                max={to || undefined}
                onChange={(event) => setFrom(event.target.value)}
                className={inputClass}
              />
            </label>

            {/* TO DATE */}
            <label className={labelClass}>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} />
                To date
              </span>
              <input
                type="date"
                value={to}
                disabled={!supportsDateFilter}
                min={from || undefined}
                onChange={(event) => setTo(event.target.value)}
                className={inputClass}
              />
            </label>

            {/* PARTY */}
            <label className={labelClass}>
              {kind === "payroll" || kind === "attendance"
                ? "Employee"
                : kind === "purchases" || kind === "purchase-payments"
                ? "Purchase vendor"
                : kind === "inventory" || kind === "movements"
                  ? "Supplier"
                  : "Customer / Supplier"}

              <select
                value={partyId}
                disabled={parties.length === 0}
                onChange={(event) => {
                  const selectedId = event.target.value;
                  setPartyId(selectedId);

                  const found = parties.find(
                    (party) => party.id === selectedId
                  );

                  if (found) {
                    setPartyType(found.type);
                  }
                }}
                className={inputClass}
              >
                <option value="">All parties</option>
                {parties.map((party) => (
                  <option
                    key={`${party.type}-${party.id}`}
                    value={party.id}
                  >
                    {party.name} ({party.type.toLowerCase()})
                  </option>
                ))}
              </select>
            </label>

            {/* PAYMENT STATUS */}
            <label className={labelClass}>
              Payment status
              <select
                value={paymentStatus}
                onChange={(event) => setPaymentStatus(event.target.value)}
                disabled={!isMoney}
                className={inputClass}
              >
                <option value="">All statuses</option>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="UNPAID">Unpaid</option>
              </select>
            </label>

            {/* GSTIN */}
            <label className={labelClass}>
              GSTIN / GST number
              <input
                value={gstin}
                onChange={(event) => setGstin(event.target.value)}
                placeholder={
                  kind === "purchases" || kind === "purchase-payments"
                    ? "Enter vendor GSTIN"
                    : "Available for purchase vendors"
                }
                disabled={kind !== "purchases" && kind !== "purchase-payments"}
                className={inputClass}
              />
              {(kind === "purchases" || kind === "purchase-payments") && (
                <span className="mt-1 block text-[10px] font-normal text-slate-400">
                  Filter purchase records by vendor GST number.
                </span>
              )}
            </label>

            {/* MATERIAL */}
            <label className={labelClass}>
              Material
              <select
                value={material}
                onChange={(event) => setMaterial(event.target.value)}
                disabled={!supportsMaterialFilter}
                className={inputClass}
              >
                <option value="">All materials</option>
                {materials.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            {/* SEARCH */}
            <label className={`${labelClass} sm:col-span-2`}>
              Search records
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search invoice, reference, unit code or party..."
                  className={`${inputClass} pl-10`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </label>
          </div>

          {/* FORM FOOTER */}
          <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs leading-5 text-slate-400">
              <CalendarDays size={15} className="shrink-0" />
              Leave dates empty to include all available records.
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={resetFilters}
                disabled={pending}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw size={15} />
                Reset filters
              </button>

              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-11 min-w-44 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 text-sm font-bold text-white shadow-md shadow-indigo-200 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-700 hover:to-blue-700 hover:shadow-lg disabled:cursor-wait disabled:opacity-70"
              >
                {pending ? (
                  <>
                    <RefreshCw size={17} className="animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <BarChart3 size={17} />
                    Generate report
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
            >
              <X size={17} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}
        </div>
      </form>

      {/* REPORT GENERATION LOADER */}
      {pending && (
        <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white p-8 shadow-sm">
          <div className="mx-auto flex max-w-sm flex-col items-center text-center">
            <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet size={28} />
              <span className="absolute -right-1 -top-1 h-4 w-4 animate-ping rounded-full bg-indigo-400 opacity-50" />
              <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white bg-indigo-600" />
            </div>

            <h3 className="text-lg font-bold text-slate-900">
              Preparing your report
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Collecting records, calculating totals and arranging your
              report. This may take a moment.
            </p>

            <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-indigo-500 to-blue-500" />
            </div>

            <p className="mt-3 text-[11px] font-semibold uppercase tracking-widest text-indigo-500">
              Please wait
            </p>
          </div>
        </section>
      )}

      {/* REPORT PREVIEW */}
      {result && !pending && (
        <section
          id="report-print"
          className="report-result space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          {/* REPORT HEADER */}
          <div className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
            <div>
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                <CheckCircle2 size={14} />
                Report ready
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                NEXLITE Wires & Cables
              </h2>

              <p className="mt-1 text-lg font-semibold text-slate-700">
                {result.title}
              </p>

              <p className="mt-2 text-xs text-slate-400">
                Generated{" "}
                {new Date(result.generatedAt).toLocaleString("en-IN")}
              </p>

              {(result.filters.from || result.filters.to) && (
                <p className="mt-1 text-xs text-slate-500">
                  Reporting period: {result.filters.from || "Beginning"} to{" "}
                  {result.filters.to || "Present"}
                </p>
              )}
            </div>

            <div className="no-print flex flex-wrap gap-2">
              {canExport && (
                <button
                  type="button"
                  onClick={downloadExcel}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md"
                >
                  <FileSpreadsheet size={16} />
                  Export Excel workbook
                </button>
              )}
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <X size={15} />
                Close
              </button>
            </div>
          </div>

          {/* SUMMARY */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp size={17} className="text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-800">
                Report summary
              </h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {result.summary.map((item, index) => (
                <div
                  key={item.label}
                  className="group rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 to-white p-4 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-100 hover:shadow-md dark:border-slate-800 dark:bg-none dark:bg-slate-800 dark:hover:border-indigo-700"
                >
                  <p className="text-xs font-semibold text-slate-500">
                    {item.label}
                  </p>

                  <p className="mt-2 break-words text-xl font-bold tracking-tight text-slate-900">
                    {moneyish(item.value)}
                  </p>

                  <div
                    className={`mt-3 h-1 w-10 rounded-full transition-all duration-300 group-hover:w-full ${
                      index % 2 === 0 ? "bg-indigo-500" : "bg-blue-500"
                    }`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* REPORT NOTE */}
          {result.note && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs font-semibold text-amber-800">
                Report note
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                {result.note}
              </p>
            </div>
          )}

          {/* CHART */}
          {chartData.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Report breakdown
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Visual representation of your report data
                  </p>
                </div>

                <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                  <BarChart3 size={18} />
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{
                      top: 10,
                      right: 12,
                      left: 4,
                      bottom: 5,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />

                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <YAxis
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <Tooltip
                      cursor={{ fill: "#eef2ff" }}
                      formatter={(value) =>
                        Number(value).toLocaleString("en-IN")
                      }
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #e2e8f0",
                        fontSize: 12,
                      }}
                    />

                    <Bar
                      dataKey="value"
                      fill="#4f46e5"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={54}
                      animationDuration={900}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* REPORT TABLE */}
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Detailed records
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Key fields for quick review. The Excel workbook includes every report column.
                </p>
              </div>

              <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                {result.rows.length.toLocaleString("en-IN")} records
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[850px] border-collapse text-left text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    {previewColumns.map(({ column }) => (
                      <th
                        key={column}
                        className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-bold uppercase tracking-wide text-slate-500"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {result.rows.length ? (
                    result.rows.map((row, index) => (
                      <tr
                        key={index}
                        className="border-b border-slate-100 transition-colors duration-150 last:border-0 hover:bg-indigo-50/40"
                      >
                        {previewColumns.map(({ index: cellIndex }) => (
                          <td
                            key={cellIndex}
                            className="whitespace-nowrap px-4 py-3 text-slate-700"
                          >
                            {String(row[cellIndex] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={Math.max(previewColumns.length, 1)}
                        className="px-4 py-16 text-center"
                      >
                        <div className="mx-auto flex max-w-xs flex-col items-center">
                          <div className="mb-3 rounded-2xl bg-slate-100 p-4 text-slate-400">
                            <FileSpreadsheet size={26} />
                          </div>
                          <p className="font-semibold text-slate-700">
                            No records found
                          </p>
                          <p className="mt-1 text-xs leading-5 text-slate-400">
                            Try changing your filters or selecting a wider
                            date range.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* REPORT FOOTER */}
          <div className="flex flex-col justify-between gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-400 sm:flex-row">
            <p>NEXLITE Wires & Cables · Internal business report</p>
            <p>
              End of report ·{" "}
              {result.rows.length.toLocaleString("en-IN")} detail rows
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

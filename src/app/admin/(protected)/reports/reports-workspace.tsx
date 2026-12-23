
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
  BarChart3,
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
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Party = {
  id: string;
  name: string;
};

type PurchaseSupplier = Party & {
  gstin: string | null;
};

type Props = {
  customers: Party[];
  suppliers: Party[];
  purchaseSuppliers: PurchaseSupplier[];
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
    description: "Supplier and local purchase register",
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
    description: "Customer and supplier directory",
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
    description: "Employee workday targets, hours worked and overtime",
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
  "mt-2 h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 outline-none transition duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800";

const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300";

const moneyish = (value: string | number) => String(value);

function indiaDateKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function shiftDateKey(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function ReportsWorkspace({
  customers,
  suppliers,
  purchaseSuppliers,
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
  useBusyIndicator(pending);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [partyId, setPartyId] = useState("");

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
      return purchaseSuppliers.map((item) => ({
        ...item,
        type: "SUPPLIER",
      }));
    }

    if (kind === "inventory" || kind === "movements") {
      return suppliers.map((item) => ({
        ...item,
        type: "SUPPLIER",
      }));
    }

    if (kind === "sales-payments" || kind === "party-ledger") {
      return customers.map((item) => ({ ...item, type: "CUSTOMER" }));
    }

    if (kind === "sales") {
      return customers.map((item) => ({ ...item, type: "CUSTOMER" }));
    }

    return [];
  }, [kind, customers, suppliers, purchaseSuppliers, employees]);

  const activeOption = reportOptions.find((item) => item.id === kind);
  const activeTitle = activeOption?.title ?? "Report";
  const ActiveReportIcon = activeOption?.icon ?? FileBarChart2;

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
  const supportsPartyFilter = [
    "sales",
    "purchases",
    "inventory",
    "movements",
    "party-ledger",
    "payroll",
    "sales-payments",
    "purchase-payments",
    "attendance",
  ].includes(kind);
  const supportsGstinFilter =
    kind === "purchases" || kind === "purchase-payments";

  function applyDatePreset(preset: "today" | "week" | "month" | "all") {
    if (preset === "all") {
      setFrom("");
      setTo("");
      return;
    }
    const today = indiaDateKey();
    const startDate =
      preset === "today"
        ? today
        : preset === "week"
          ? shiftDateKey(today, -6)
          : `${today.slice(0, 7)}-01`;
    setFrom(startDate);
    setTo(today);
  }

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
    <div className="space-y-6 pb-10 motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-2xl shadow-indigo-950/15 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-20 -top-32 size-96 rounded-full bg-indigo-500/25 blur-3xl motion-safe:animate-[dashboard-glow_18s_ease-in-out_infinite_alternate]" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 size-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.07)_1px,transparent_0)] bg-[size:24px_24px] opacity-40" />

        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-100 backdrop-blur-md">
              <Sparkles size={14} className="text-cyan-300" />
              Business intelligence
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Reports, at a glance.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
              Turn live business records into clear answers. Pick a report,
              keep only the filters you need, and export the complete detail.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur">
                <Database size={14} className="text-emerald-300" />
                Live data
              </span>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur">
                <Filter size={14} className="text-indigo-300" />
                Focused filters
              </span>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur">
                <FileSpreadsheet size={14} className="text-cyan-300" />
                Excel ready
              </span>
            </div>
          </div>

          <div className="relative hidden w-full max-w-[300px] shrink-0 rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-black/10 backdrop-blur-xl motion-safe:animate-[dashboard-enter_650ms_ease-out_both] lg:block">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200">
                  Report workspace
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  Your data, in context
                </p>
              </div>
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-400 to-cyan-400 text-slate-950 shadow-lg shadow-cyan-950/30">
                <BarChart3 size={20} />
              </span>
            </div>
            <div className="mt-5 flex h-20 items-end gap-2" aria-hidden="true">
              {[30, 48, 37, 64, 51, 82, 68, 96].map((height, index) => (
                <span
                  key={index}
                  className={`flex-1 rounded-t-md ${
                    index === 7
                      ? "bg-gradient-to-t from-cyan-500 to-cyan-300"
                      : "bg-gradient-to-t from-indigo-500/50 to-indigo-300/80"
                  }`}
                  style={{ height: `${height}%`, animationDelay: `${index * 45}ms` }}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] font-medium text-slate-400">
              <span>Choose a report to begin</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-300" />
                Workspace ready
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
              Start with a view
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Report library
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {activeTitle} is selected · {visibleReportOptions.length} views available
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-[10px] font-semibold text-slate-500 sm:flex dark:bg-slate-800">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Choose one to update the workspace
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-6">
          {visibleReportOptions.map((option) => {
            const Icon = option.icon;
            const selected = kind === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => changeKind(option.id)}
                aria-pressed={selected}
                className={`group relative isolate min-h-[132px] overflow-hidden rounded-2xl border p-3.5 text-left transition duration-300 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-indigo-500/15 sm:p-4 motion-safe:animate-[dashboard-enter_380ms_ease-out_both] ${
                  selected
                    ? "border-indigo-300 bg-gradient-to-br from-white via-indigo-50/80 to-cyan-50/80 shadow-lg shadow-indigo-100/70 ring-1 ring-indigo-200 dark:from-indigo-950/70 dark:via-slate-900 dark:to-cyan-950/40"
                    : "border-slate-200/80 bg-white hover:border-indigo-200 hover:bg-gradient-to-br hover:from-white hover:to-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-800"
                }`}
              >
                {selected && <span className="absolute -right-8 -top-8 -z-10 size-24 rounded-full bg-indigo-300/20 blur-2xl" />}
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex size-9 items-center justify-center rounded-xl transition duration-300 group-hover:rotate-[-4deg] group-hover:scale-110 ${
                    selected
                      ? `bg-gradient-to-br ${option.color} text-white shadow-md`
                      : "bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                  >
                    <Icon size={17} />
                  </span>
                  {selected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200">
                      <CheckCircle2 size={11} /> Active
                    </span>
                  ) : (
                    <span className="pt-1 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500 dark:text-slate-600">
                      <FileBarChart2 size={13} />
                    </span>
                  )}
                </div>
                <p className={`mt-3 text-xs font-bold leading-4 ${selected ? "text-indigo-950 dark:text-white" : "text-slate-800 dark:text-slate-100"}`}>
                  {option.title}
                </p>
                <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* FILTER FORM */}
      <form
        onSubmit={onGenerate}
        className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-200/50 transition-shadow duration-300 hover:shadow-2xl hover:shadow-indigo-100/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10"
      >
        <div className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-r from-indigo-50/80 via-white to-cyan-50/60 px-5 py-5 dark:border-slate-800 dark:from-indigo-950/30 dark:via-slate-900 dark:to-cyan-950/20 sm:px-6">
          <div className="pointer-events-none absolute -right-10 -top-20 size-48 rounded-full bg-indigo-200/30 blur-3xl dark:bg-indigo-500/10" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeOption?.color ?? "from-indigo-500 to-blue-600"} text-white shadow-lg shadow-indigo-900/15`}>
                <ActiveReportIcon size={21} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">
                  Report builder
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  {activeTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeOption?.description}
                </p>
              </div>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200/80 bg-white/80 px-3 py-1.5 text-[10px] font-semibold text-slate-600 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-300">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full motion-safe:animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Ready to generate
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Refine results <span className="font-normal text-slate-400">· only relevant filters are shown</span>
            </p>
            {supportsDateFilter && (
              <div className="flex flex-wrap gap-1.5" aria-label="Quick date ranges">
                {([
                  ["today", "Today"],
                  ["week", "7 days"],
                  ["month", "This month"],
                  ["all", "All dates"],
                ] as const).map(([preset, label]) => {
                  const active =
                    preset === "all"
                      ? !from && !to
                      : preset === "today"
                        ? from === indiaDateKey() && to === indiaDateKey()
                        : preset === "week"
                          ? from === shiftDateKey(indiaDateKey(), -6) &&
                            to === indiaDateKey()
                          : from === `${indiaDateKey().slice(0, 7)}-01` &&
                            to === indiaDateKey();
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyDatePreset(preset)}
                      className={`rounded-full border px-3 py-1.5 text-[10px] font-bold transition duration-200 ${
                        active
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                          : "border-slate-200 bg-white text-slate-500 hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {supportsDateFilter && (
              <>
                <label className={labelClass}>
                  From date
                  <input
                    type="date"
                    value={from}
                    max={to || undefined}
                    onChange={(event) => setFrom(event.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  To date
                  <input
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(event) => setTo(event.target.value)}
                    className={inputClass}
                  />
                </label>
              </>
            )}

            {supportsPartyFilter && (
              <label className={labelClass}>
                {kind === "payroll" || kind === "attendance"
                  ? "Employee"
                  : kind === "purchases" || kind === "purchase-payments"
                    ? "Purchase supplier"
                    : kind === "inventory" || kind === "movements"
                      ? "Supplier"
                      : "Customer"}
                <select
                  value={partyId}
                  disabled={parties.length === 0}
                  onChange={(event) => setPartyId(event.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {kind === "payroll" || kind === "attendance"
                      ? "All employees"
                      : kind === "purchases" ||
                          kind === "purchase-payments" ||
                          kind === "inventory" ||
                          kind === "movements"
                        ? "All suppliers"
                        : "All customers"}
                  </option>
                  {parties.map((party) => (
                    <option key={`${party.type}-${party.id}`} value={party.id}>
                      {party.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {isMoney && (
              <label className={labelClass}>
                Payment status
                <select
                  value={paymentStatus}
                  onChange={(event) => setPaymentStatus(event.target.value)}
                  className={inputClass}
                >
                  <option value="">All statuses</option>
                  <option value="PAID">Paid</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="UNPAID">Unpaid</option>
                </select>
              </label>
            )}

            {supportsGstinFilter && (
              <label className={labelClass}>
                Supplier GSTIN
                <input
                  value={gstin}
                  onChange={(event) => setGstin(event.target.value)}
                  placeholder="Enter GSTIN"
                  className={inputClass}
                />
              </label>
            )}

            {supportsMaterialFilter && (
              <label className={labelClass}>
                Material
                <select
                  value={material}
                  onChange={(event) => setMaterial(event.target.value)}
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
            )}

            <label className={`${labelClass} ${supportsDateFilter ? "xl:col-span-2" : ""}`}>
              Search records
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search a name, invoice, reference or status..."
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
          <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <p className="flex items-center gap-2 text-xs leading-5 text-slate-400">
              <Sparkles size={14} className="shrink-0 text-indigo-400" />
              {supportsDateFilter
                ? "Leave dates empty to include all available records."
                : "This report includes all available records."}
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={resetFilters}
                disabled={pending}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RefreshCw size={15} />
                Reset filters
              </button>

              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-11 min-w-44 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/25 disabled:cursor-wait disabled:opacity-70"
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
        <section className="overflow-hidden rounded-3xl border border-indigo-100 bg-white p-8 shadow-xl shadow-indigo-100/40 dark:border-slate-800 dark:bg-slate-900">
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

      {!result && !pending && (
        <section className="relative isolate overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-indigo-50/30 to-cyan-50/40 p-6 shadow-sm motion-safe:animate-[dashboard-enter_500ms_ease-out_both] sm:p-8 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
          <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-indigo-200/20 blur-3xl dark:bg-indigo-500/10" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className={`flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeOption?.color ?? "from-indigo-500 to-blue-600"} text-white shadow-xl shadow-indigo-900/15`}>
              <ActiveReportIcon size={25} />
            </div>
            <div className="max-w-2xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">
                Your next insight
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Build your {activeTitle.toLowerCase()} report
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-slate-500 dark:text-slate-400">
                {supportsDateFilter
                  ? "Choose a quick date range or refine the filters above. Your report preview will appear here."
                  : "Set any available filters above. Your report preview will appear here."}
              </p>
            </div>
            <div className="sm:ml-auto">
              <div className="flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-3 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                <span className="flex size-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <FileSpreadsheet size={16} />
                </span>
                Export includes every column
              </div>
            </div>
          </div>
        </section>
      )}

      {/* REPORT PREVIEW */}
      {result && !pending && (
        <section
          id="report-print"
          className="report-result overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-2xl shadow-slate-300/25 motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20"
        >
          <div className="relative isolate overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-5 py-6 text-white sm:px-7 sm:py-8">
            <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-indigo-500/20 blur-3xl" />
            <div className="pointer-events-none absolute bottom-0 left-1/3 h-24 w-1/2 bg-gradient-to-r from-transparent via-cyan-400/10 to-transparent blur-2xl" />
            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200">
                <CheckCircle2 size={14} />
                Report ready
              </div>
                <p className="text-xs font-semibold text-indigo-200">
                  NEXLITE WIRES &amp; CABLES
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                  {result.title}
                </h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-300">
                  <span>
                    Generated {new Date(result.generatedAt).toLocaleString("en-IN")}
                  </span>
                  {(result.filters.from || result.filters.to) && (
                    <span>
                      Period: {result.filters.from || "Beginning"} —{" "}
                      {result.filters.to || "Present"}
                    </span>
                  )}
                  <span>{result.rows.length.toLocaleString("en-IN")} records</span>
                </div>
              </div>

              <div className="no-print flex flex-wrap gap-2">
                {canExport && (
                  <button
                    type="button"
                    onClick={downloadExcel}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-indigo-950 shadow-lg shadow-black/10 transition duration-200 hover:-translate-y-0.5 hover:bg-cyan-50"
                  >
                    <FileSpreadsheet size={16} />
                    Export Excel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <X size={15} />
                  Close
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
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
                  className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg dark:border-slate-800 dark:from-slate-900 dark:to-slate-800/80 dark:hover:border-indigo-800"
                >
                  <span className={`absolute -right-5 -top-5 size-20 rounded-full blur-2xl transition-opacity group-hover:opacity-100 ${index % 2 === 0 ? "bg-indigo-200/40 opacity-60 dark:bg-indigo-500/15" : "bg-cyan-200/40 opacity-60 dark:bg-cyan-500/15"}`} />
                  <p className="text-xs font-semibold text-slate-500">
                    {item.label}
                  </p>

                  <p className="relative mt-2 break-words text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {moneyish(item.value)}
                  </p>

                  <div
                    className={`mt-4 h-1 w-10 rounded-full transition-all duration-300 group-hover:w-16 ${
                      index % 2 === 0 ? "bg-gradient-to-r from-indigo-500 to-blue-500" : "bg-gradient-to-r from-cyan-500 to-teal-400"
                    }`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* REPORT NOTE */}
          {result.note && (
            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-white px-4 py-3 dark:border-amber-900/60 dark:from-amber-950/30 dark:to-slate-900">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                Report note
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-700 dark:text-amber-200">
                {result.note}
              </p>
            </div>
          )}

          {/* CHART */}
          {chartData.length > 0 && (
            <div className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/70 p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950/70">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Report breakdown
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    A visual breakdown of the generated records
                  </p>
                </div>

                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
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
                      cursor={{ fill: "#eef2ff", opacity: 0.7 }}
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

              <span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
                {result.rows.length.toLocaleString("en-IN")} records
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-sm dark:border-slate-800">
              <table className="w-full min-w-[850px] border-collapse text-left text-xs">
                <thead className="bg-slate-50/90 dark:bg-slate-800/80">
                  <tr>
                    {previewColumns.map(({ column }) => (
                      <th
                        key={column}
                        className="whitespace-nowrap border-b border-slate-200 px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:border-slate-700 dark:text-slate-300"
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
                        className="border-b border-slate-100 transition-colors duration-200 last:border-0 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:bg-indigo-950/30"
                      >
                        {previewColumns.map(({ index: cellIndex }) => (
                          <td
                            key={cellIndex}
                            className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700 dark:text-slate-200"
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
                          <div className="mb-3 rounded-2xl bg-slate-100 p-4 text-slate-400 dark:bg-slate-800">
                            <FileSpreadsheet size={26} />
                          </div>
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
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
          <div className="flex flex-col justify-between gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-400 sm:flex-row dark:border-slate-800">
            <p>NEXLITE Wires & Cables · Internal business report</p>
            <p>
              End of report ·{" "}
              {result.rows.length.toLocaleString("en-IN")} detail rows
            </p>
          </div>
          </div>
        </section>
      )}
    </div>
  );
}

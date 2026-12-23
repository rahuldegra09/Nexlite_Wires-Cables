"use client";

import {
  useEffect,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AnimatedNumber from "@/components/admin/animated-number";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  PackagePlus,
  Plus,
  RefreshCw,
  ReceiptText,
  TriangleAlert,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  HandCoins,
  BadgeIndianRupee,
  Recycle,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getDashboardPeriodData } from "./actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type Period = "30D" | "12M" | "CUSTOM";
type Transaction = { date: string; total: number };
type PeriodData = { sales: Transaction[]; purchases: Transaction[] };
type ActivityItem = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  date: string;
  amount: number;
  status: string;
  href: string;
};

type Props = {
  generatedAt: string;
  canViewPayroll: boolean;
  canViewAttendance: boolean;
  canCreateSales: boolean;
  canCreatePurchases: boolean;
  canRecordSalesPayments: boolean;
  canRecordPurchasePayments: boolean;
  canCreateInventory: boolean;
  canViewReports: boolean;
  inventory: { units: number; meters: number };
  sales: Array<Transaction & { paid: number; due: number }>;
  salesFinancials: {
    total: number;
    paid: number;
    due: number;
    invoices: number;
  };
  purchases: Transaction[];
  purchaseFinancials: {
    total: number;
    paid: number;
    due: number;
    entries: number;
  };
  stockBySize: Array<{
    id: string;
    label: string;
    units: number;
    meters: number;
  }>;
  stockByMaterial: Array<{ name: string; meters: number; units: number }>;
  lowStockAlerts: Array<{ id: string; label: string; meters: number }>;
  inventoryFlow: {
    incomingMeters: number;
    incomingEntries: number;
    outgoingMeters: number;
    outgoingEntries: number;
  };
  scrapSales: { kilograms: number; proceeds: number; entries: number };
  activities: ActivityItem[];
  payroll: {
    activeEmployees: number;
    records: number;
    net: number;
    paid: number;
    presentToday: number;
  } | null;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const compactNumber = (amount: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);

const stockColors = ["#0f766e", "#d97706", "#2563eb", "#64748b", "#0284c7", "#b45309"];
const stockDepthColors = ["#134e4a", "#92400e", "#1e40af", "#334155", "#075985", "#78350f"];

function Metric({
  label,
  value,
  note,
  icon: Icon,
  tint,
  index,
  href,
  trend,
}: {
  label: string;
  value: ReactNode;
  note: string;
  icon: typeof ShoppingCart;
  tint: string;
  index: number;
  href?: string;
  trend?: number[];
}) {
  const content = (
    <article
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg motion-safe:animate-[dashboard-enter_460ms_ease-out_both] dark:border-white/10 dark:bg-slate-900/90 sm:p-5 ${href ? "cursor-pointer" : ""}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tint}`}>
            <Icon size={15} />
          </span>
          <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
            {label}
          </p>
        </div>
        {trend && trend.length > 1 && <MetricTrend values={trend} />}
      </div>
      <div className="mt-3 min-w-0">
        <p className="truncate text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
          {value}
        </p>
        <p className="mt-2 truncate text-xs text-slate-500 dark:text-slate-400">
          {note}
        </p>
      </div>
    </article>
  );
  return href ? (
    <Link href={href} className="min-w-0">
      {content}
    </Link>
  ) : (
    content
  );
}

function MetricTrend({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 27 - ((value - min) / range) * 22;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 32"
      role="img"
      aria-label="Trend for the selected date range"
      className="h-9 w-20 shrink-0 overflow-visible sm:w-24"
    >
      <polyline
        points={points}
        fill="none"
        stroke="#6366f1"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {values.length > 0 && (
        <circle
          cx="100"
          cy={27 - ((values[values.length - 1] - min) / range) * 22}
          r="3"
          fill="#6366f1"
          stroke="white"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}

const INDIA_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function indiaDate(value: string | Date) {
  return new Date(new Date(value).getTime() + 330 * 60 * 1000);
}

function formatDay(value: string) {
  const date = indiaDate(value);
  return `${date.getUTCDate()} ${INDIA_MONTHS[date.getUTCMonth()]}`;
}

function formatTime(value: string) {
  const date = indiaDate(value);
  const hours = date.getUTCHours();
  return `${hours % 12 || 12}:${String(date.getUTCMinutes()).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

export default function DashboardWorkspace({
  generatedAt,
  canViewPayroll,
  canViewAttendance,
  canCreateSales,
  canCreatePurchases,
  canRecordSalesPayments,
  canRecordPurchasePayments,
  canCreateInventory,
  canViewReports,
  inventory,
  sales,
  salesFinancials,
  purchases,
  purchaseFinancials,
  stockBySize,
  stockByMaterial,
  lowStockAlerts,
  inventoryFlow,
  scrapSales,
  activities,
  payroll,
}: Props) {
  const [period, setPeriod] = useState<Period>("12M");
  const [isRefreshing, startRefresh] = useTransition();
  const [isLoadingCustom, startCustomLoad] = useTransition();
  useBusyIndicator(isRefreshing || isLoadingCustom);
  const [customData, setCustomData] = useState<PeriodData | null>(null);
  const [customError, setCustomError] = useState("");
  const [chartAnimationsEnabled, setChartAnimationsEnabled] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () =>
      setChartAnimationsEnabled(!preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);
  const now = new Date(generatedAt);
  const [customFrom, setCustomFrom] = useState(() =>
    new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    )
      .toISOString()
      .slice(0, 10),
  );
  const [customTo, setCustomTo] = useState(() =>
    now.toISOString().slice(0, 10),
  );

  const presetStart =
    period === "30D"
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29))
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const selectedStart =
    period === "CUSTOM" && customData
      ? new Date(`${customFrom}T00:00:00.000Z`)
      : presetStart;
  const selectedEnd =
    period === "CUSTOM"
      ? new Date(`${customTo}T23:59:59.999Z`)
      : now;
  const selectedSales =
    period === "CUSTOM"
      ? customData?.sales ?? []
      : sales.filter(
          (sale) =>
            new Date(sale.date) >= selectedStart &&
            new Date(sale.date) <= selectedEnd,
        );
  const selectedPurchases =
    period === "CUSTOM"
      ? customData?.purchases ?? []
      : purchases.filter(
          (purchase) =>
            new Date(purchase.date) >= selectedStart &&
            new Date(purchase.date) <= selectedEnd,
        );
  const salesTotal = selectedSales.reduce((sum, sale) => sum + sale.total, 0);
  const purchaseTotal = selectedPurchases.reduce(
    (sum, purchase) => sum + purchase.total,
    0,
  );
  const periodNote =
    period === "CUSTOM"
      ? customData
        ? `${customFrom} to ${customTo}`
        : isLoadingCustom
          ? "Loading selected dates"
          : "Choose dates and apply"
      : period === "30D"
        ? "in the last 30 days"
        : "in the last 12 months";
  const periodLoaded = period !== "CUSTOM" || customData !== null;

  const customFromDate = new Date(`${customFrom}T00:00:00.000Z`);
  const customToDate = new Date(`${customTo}T00:00:00.000Z`);
  const customRangeDays = Math.floor(
    (Date.UTC(
      customToDate.getUTCFullYear(),
      customToDate.getUTCMonth(),
      customToDate.getUTCDate(),
    ) -
      Date.UTC(
        customFromDate.getUTCFullYear(),
        customFromDate.getUTCMonth(),
        customFromDate.getUTCDate(),
      )) /
      86_400_000,
  );
  const dailyBuckets =
    period === "30D" || (period === "CUSTOM" && customRangeDays < 31);
  const bucketCount =
    period === "CUSTOM"
      ? dailyBuckets
        ? Math.max(1, customRangeDays + 1)
        : Math.max(
            1,
            (selectedEnd.getUTCFullYear() - selectedStart.getUTCFullYear()) * 12 +
              selectedEnd.getUTCMonth() -
              selectedStart.getUTCMonth() +
              1,
          )
      : period === "30D"
        ? 30
        : 12;
  const buckets = new Map<
    string,
    { key: string; label: string; sales: number; purchases: number }
  >();
  for (let index = 0; index < bucketCount; index += 1) {
    const date = dailyBuckets
      ? new Date(selectedStart.getTime() + index * 86_400_000)
      : new Date(
          Date.UTC(
            selectedStart.getUTCFullYear(),
            selectedStart.getUTCMonth() + index,
            1,
          ),
        );
    const key =
      dailyBuckets
        ? `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`
        : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    buckets.set(key, {
      key,
      label:
        dailyBuckets
          ? date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })
          : date.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
      sales: 0,
      purchases: 0,
    });
  }
  for (const [records, target] of [
    [selectedSales, "sales"],
    [selectedPurchases, "purchases"],
  ] as const) {
    for (const record of records) {
      const date = new Date(record.date);
      const key =
        dailyBuckets
          ? `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`
          : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
      const bucket = buckets.get(key);
      if (bucket) bucket[target] += record.total;
    }
  }
  const chartData = [...buckets.values()];
  const invoiceTrendBuckets = new Map<string, number>(
    chartData.map((bucket): [string, number] => [bucket.key, 0]),
  );
  for (const sale of selectedSales) {
    const date = new Date(sale.date);
    const key = dailyBuckets
      ? `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`
      : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    if (invoiceTrendBuckets.has(key)) {
      invoiceTrendBuckets.set(key, (invoiceTrendBuckets.get(key) ?? 0) + 1);
    }
  }
  const chartDataWithInvoices = chartData.map((bucket) => ({
    ...bucket,
    invoices: invoiceTrendBuckets.get(bucket.key) ?? 0,
  }));

  function applyCustomRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCustomError("");
    if (!customFrom || !customTo || customFrom > customTo) {
      setCustomError("Choose a valid date range.");
      return;
    }

    startCustomLoad(async () => {
      try {
        const data = await getDashboardPeriodData(customFrom, customTo);
        setCustomData(data);
      } catch (error) {
        setCustomData(null);
        setCustomError(
          error instanceof Error ? error.message : "Unable to load this date range.",
        );
      }
    });
  }

  const payrollDue = Math.max(0, (payroll?.net ?? 0) - (payroll?.paid ?? 0));
  const payrollProgress =
    payroll && payroll.net > 0
      ? Math.min(100, (payroll.paid / payroll.net) * 100)
      : 0;
  const maxSizeMeters = Math.max(
    1,
    ...stockBySize.map((stock) => stock.meters),
  );
  const stockMix = [
    ...stockByMaterial.slice(0, 4),
    ...(stockByMaterial.length > 4
      ? [
          {
            name: "Other",
            meters: stockByMaterial
              .slice(4)
              .reduce((sum, item) => sum + item.meters, 0),
            units: stockByMaterial
              .slice(4)
              .reduce((sum, item) => sum + item.units, 0),
          },
        ]
      : []),
  ];

  const quickActions = [
    {
      label: "New sale",
      href: "/admin/sales/add-sale",
      icon: ShoppingCart,
      enabled: canCreateSales,
    },
    {
      label: "New purchase",
      href: "/admin/purchases/add-purchase",
      icon: ReceiptText,
      enabled: canCreatePurchases,
    },
    {
      label: "Collect payment",
      href: "/admin/sales/payments",
      icon: HandCoins,
      enabled: canRecordSalesPayments,
    },
    {
      label: "Pay supplier",
      href: "/admin/purchases/payments",
      icon: BadgeIndianRupee,
      enabled: canRecordPurchasePayments,
    },
    {
      label: "Add stock",
      href: "/admin/inventory/add-stock",
      icon: PackagePlus,
      enabled: canCreateInventory,
    },
  ].filter((action) => action.enabled);

  return (
    <div className="admin-page-content space-y-6 pb-12">
      <header className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-4 text-white shadow-xl shadow-indigo-950/15 sm:p-5">
        <div className="dashboard-glow pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="max-w-[390px]">
            <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
              Business overview
            </h1>
            <p className="mt-1.5 text-[11px] text-slate-300">
              {now.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              })}
              <span className="mx-2 text-slate-500">·</span>
              Updated {formatTime(generatedAt)}
            </p>
          </div>

          <div className="relative flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:max-w-[480px] lg:shrink-0 lg:justify-end">
            <div
              className="flex w-fit rounded-xl border border-white/15 bg-slate-950/30 p-0.5"
              aria-label="Dashboard date range"
            >
              {(["30D", "12M", "CUSTOM"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setPeriod(value);
                    setCustomData(null);
                    setCustomError("");
                  }}
                  aria-pressed={period === value}
                  aria-label={
                    value === "30D"
                      ? "Last 30 days"
                      : value === "12M"
                        ? "Last 12 months"
                        : "Choose a custom date range"
                  }
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    period === value
                      ? "bg-indigo-200 text-indigo-950 shadow-sm"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {value === "CUSTOM" ? "Custom" : value}
                </button>
              ))}
            </div>
            {period === "CUSTOM" && (
              <form
                onSubmit={applyCustomRange}
                className="flex flex-wrap items-end gap-2 rounded-xl border border-white/15 bg-slate-950/30 p-2"
              >
                <label className="grid gap-1 text-[10px] font-semibold text-slate-300">
                  From
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(event) => {
                      setCustomFrom(event.target.value);
                      setCustomData(null);
                    }}
                    required
                    className="h-8 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] text-white"
                  />
                </label>
                <label className="grid gap-1 text-[10px] font-semibold text-slate-300">
                  To
                  <input
                    type="date"
                    value={customTo}
                    onChange={(event) => {
                      setCustomTo(event.target.value);
                      setCustomData(null);
                    }}
                    required
                    className="h-8 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isLoadingCustom}
                  className="h-8 rounded-lg bg-indigo-200 px-3 text-[11px] font-bold text-indigo-950 transition hover:bg-white disabled:cursor-wait disabled:opacity-70"
                >
                  {isLoadingCustom ? "Loading" : "Apply"}
                </button>
                {customError && (
                  <span role="alert" className="basis-full text-[11px] text-rose-200">
                    {customError}
                  </span>
                )}
              </form>
            )}
            <button
              type="button"
              onClick={() => startRefresh(() => router.refresh())}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-950/30 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-slate-950/50 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw size={15} className={isRefreshing ? "motion-safe:animate-spin" : ""} />
              {isRefreshing ? "Refreshing" : "Refresh"}
            </button>
            {canViewReports && (
              <Link
                href="/admin/reports"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-100 px-3 py-2 text-[11px] font-bold text-indigo-950 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-indigo-200"
              >
                <BarChart3 size={15} />
                Reports
                <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>

      </header>

      {quickActions.length > 0 && (
        <nav
          aria-label="Quick actions"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Quick actions
          </span>
          {quickActions.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md dark:border-white/10 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:text-indigo-300"
            >
              <Icon size={13} className="text-indigo-600 dark:text-indigo-300" />
              {label}
              <Plus size={11} className="text-slate-400 transition group-hover:rotate-90 group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
            </Link>
          ))}
        </nav>
      )}

      <section
        aria-label="Business metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
      >
        <Metric
          index={0}
          label="Sales"
          value={
            periodLoaded ? (
              <AnimatedNumber value={salesTotal} currency="INR" />
            ) : (
              "—"
            )
          }
          note={
            period === "CUSTOM" && !periodLoaded
              ? periodNote
              : `${compactNumber(selectedSales.length)} invoices in this period`
          }
          icon={ShoppingCart}
          tint="bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300"
          trend={chartData.map((bucket) => bucket.sales)}
        />
        <Metric
          index={1}
          label="Purchases"
          value={
            periodLoaded ? (
              <AnimatedNumber value={purchaseTotal} currency="INR" />
            ) : (
              "—"
            )
          }
          note={
            period === "CUSTOM" && !periodLoaded
              ? periodNote
              : `${compactNumber(selectedPurchases.length)} register entries`
          }
          icon={ShoppingBag}
          tint="bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300"
          trend={chartData.map((bucket) => bucket.purchases)}
        />
        <Metric
          index={2}
          label="Low-stock alerts"
          value={<AnimatedNumber value={lowStockAlerts.length} />}
          note={lowStockAlerts.length ? "Items needing replenishment" : "No pending alerts"}
          icon={TriangleAlert}
          tint={lowStockAlerts.length
            ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"}
          href="/admin/inventory"
        />
        <Metric
          index={3}
          label="Sales invoices"
          value={
            periodLoaded ? (
              <AnimatedNumber value={selectedSales.length} />
            ) : (
              "—"
            )
          }
          note={
            period === "CUSTOM" && !periodLoaded
              ? periodNote
              : `Invoices ${periodNote}`
          }
          icon={ReceiptText}
          tint="bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300"
          href="/admin/sales"
          trend={chartData.map((bucket) => invoiceTrendBuckets.get(bucket.key) ?? 0)}
        />
        <Metric
          index={4}
          label="Scrap payments"
          value={<AnimatedNumber value={scrapSales.proceeds} currency="INR" />}
          note={`${compactNumber(scrapSales.kilograms)} kg sold in the last 30 days`}
          icon={Recycle}
          tint="bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-400/10 dark:text-fuchsia-300"
          href="/admin/inventory?tab=scrap"
        />
      </section>

      <section
        aria-label="Business and inventory charts"
        className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)]"
      >
        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm transition-shadow hover:shadow-lg dark:border-white/10 dark:bg-slate-900/90 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                <Activity size={20} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Sales, purchases & invoices
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Revenue columns with invoice volume over{" "}
                  {period === "CUSTOM"
                    ? "the selected date range"
                    : period === "30D"
                      ? "the last 30 days"
                      : "the last 12 months"}
                  .
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-indigo-50 px-4 py-2 text-right dark:bg-indigo-400/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                Sales in range
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {money(salesTotal)}
              </p>
            </div>
          </div>
          <div className="mt-5 h-[300px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartDataWithInvoices}
                margin={{ top: 12, right: 4, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--admin-chart-grid)"
                  strokeDasharray="4 5"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--admin-chart-axis)", fontSize: 11 }}
                  minTickGap={dailyBuckets ? 28 : 10}
                />
                <YAxis
                  yAxisId="revenue"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--admin-chart-axis)", fontSize: 10 }}
                  tickFormatter={(value: number) =>
                    value >= 100000
                      ? `₹${(value / 100000).toFixed(1)}L`
                      : value >= 1000
                        ? `₹${Math.round(value / 1000)}k`
                        : `₹${value}`
                  }
                  width={52}
                />
                <YAxis
                  yAxisId="invoices"
                  orientation="right"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--admin-chart-axis)", fontSize: 10 }}
                  allowDecimals={false}
                  width={28}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xl dark:border-white/10 dark:bg-slate-900">
                        <p className="mb-2 font-semibold text-slate-800 dark:text-white">
                          {label}
                        </p>
                        {payload.map((entry) => (
                          <p
                            key={String(entry.dataKey)}
                            className="flex items-center justify-between gap-5 py-0.5 text-slate-600 dark:text-slate-300"
                          >
                            <span
                              style={{ color: String(entry.color) }}
                              className="font-medium"
                            >
                              {entry.name}
                            </span>
                            <span className="font-bold">
                              {entry.dataKey === "invoices"
                                ? `${compactNumber(Number(entry.value ?? 0))} invoices`
                                : money(Number(entry.value ?? 0))}
                            </span>
                          </p>
                        ))}
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={30}
                  wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="sales"
                  name="Sales"
                  fill="#0f766e"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={chartAnimationsEnabled}
                  animationDuration={750}
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="purchases"
                  name="Purchases"
                  fill="#d97706"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={chartAnimationsEnabled}
                  animationDuration={850}
                />
                <Line
                  yAxisId="invoices"
                  type="monotone"
                  dataKey="invoices"
                  name="Invoices"
                  stroke="#1e3a8a"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: "#1e3a8a", strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: "#1e3a8a", stroke: "white", strokeWidth: 2 }}
                  isAnimationActive={chartAnimationsEnabled}
                  animationDuration={900}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
            <div className="flex gap-4 text-xs">
              {canCreateSales && (
                <Link href="/admin/sales/add-sale" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-300">
                  New sale
                </Link>
              )}
              {canCreatePurchases && (
                <Link href="/admin/purchases/add-purchase" className="font-semibold text-teal-700 hover:underline dark:text-teal-300">
                  New purchase
                </Link>
              )}
            </div>
          </div>
        </article>

        <article className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm transition-shadow hover:shadow-lg dark:border-white/10 dark:bg-slate-900/90 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                <Boxes size={20} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Stock composition
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Live cable inventory by material.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Total stock
                </p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {compactNumber(inventory.meters)} m
                </p>
              </div>
              <Link
                href="/admin/inventory"
                aria-label="Open inventory"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-800 dark:text-slate-400 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-200"
              >
                <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <div
            role="img"
            aria-label={`Current inventory by material: ${stockMix
              .map((item) => `${item.name}, ${compactNumber(item.meters)} meters`)
              .join("; ")}`}
            className="mx-auto mt-3 h-[250px] w-full max-w-[340px] xl:h-[300px]"
          >
            {stockMix.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart className="stock-pie-depth">
                  <Pie
                    data={stockMix}
                    dataKey="meters"
                    nameKey="name"
                    cx="50%"
                    cy="58%"
                    outerRadius={76}
                    paddingAngle={2}
                    stroke="none"
                    isAnimationActive={chartAnimationsEnabled}
                    animationDuration={850}
                    animationEasing="ease-out"
                  >
                    {stockMix.map((item, index) => (
                      <Cell
                        key={`${item.name}-depth`}
                        fill={stockDepthColors[index % stockDepthColors.length]}
                      />
                    ))}
                  </Pie>
                  <Pie
                    data={stockMix}
                    dataKey="meters"
                    nameKey="name"
                    cx="50%"
                    cy="36%"
                    outerRadius={76}
                    paddingAngle={2}
                    stroke="white"
                    strokeWidth={1.5}
                    isAnimationActive={chartAnimationsEnabled}
                    animationDuration={850}
                    animationEasing="ease-out"
                  >
                    {stockMix.map((item, index) => (
                      <Cell
                        key={item.name}
                        fill={stockColors[index % stockColors.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${compactNumber(Number(value))} m`, "On hand"]}
                    wrapperStyle={{ zIndex: 20 }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--admin-border)",
                      backgroundColor: "var(--admin-surface)",
                      color: "var(--admin-text)",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-center">
                <p className="max-w-48 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  No stock on hand yet. Add inventory to see the material mix.
                </p>
              </div>
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 dark:border-white/10">
            {stockMix.map((item, index) => (
              <div key={item.name} className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: stockColors[index % stockColors.length] }}
                />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {item.name}
                </span>
                <span className="shrink-0 text-xs font-bold text-slate-800 dark:text-slate-100">
                  {compactNumber(item.meters)} m
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Active stock units
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {compactNumber(inventory.units)}
            </span>
          </div>
        </article>
      </section>

      <section
        aria-label="Outstanding balances"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <Link
          href={canRecordSalesPayments ? "/admin/sales/payments" : "/admin/sales"}
          className="group rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-400/15 dark:from-amber-950/30 dark:to-slate-900"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                Customer receivables
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {money(salesFinancials.due)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Outstanding across {compactNumber(salesFinancials.invoices)} invoices
              </p>
            </div>
            <ArrowDownRight size={20} className="text-amber-600 transition group-hover:translate-x-0.5 group-hover:translate-y-0.5 dark:text-amber-300" />
          </div>
        </Link>
        <Link
          href={canRecordPurchasePayments ? "/admin/purchases/payments" : "/admin/purchases"}
          className="group rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-rose-400/15 dark:from-rose-950/30 dark:to-slate-900"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                Supplier payable
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {money(purchaseFinancials.due)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Outstanding across all purchases
              </p>
            </div>
            <ArrowUpRight size={20} className="text-rose-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 dark:text-rose-300" />
          </div>
        </Link>
      </section>

      <section
        aria-label="Operations and alerts"
        className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-4"
      >
        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
              <ArrowDownRight size={19} />
            </span>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">Stock flow</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Last 30 days</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 dark:border-emerald-400/10 dark:bg-emerald-400/5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                Inflow
              </p>
              <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
                {compactNumber(inventoryFlow.incomingMeters)} m
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {compactNumber(inventoryFlow.incomingEntries)} receipts / builds
              </p>
            </div>
            <div className="rounded-xl border border-orange-100 bg-orange-50/70 p-3 dark:border-orange-400/10 dark:bg-orange-400/5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-orange-700 dark:text-orange-300">
                Outflow
              </p>
              <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
                {compactNumber(inventoryFlow.outgoingMeters)} m
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {compactNumber(inventoryFlow.outgoingEntries)} sales / scrap
              </p>
            </div>
          </div>
          <Link
            href="/admin/inventory"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
          >
            View inventory <ArrowUpRight size={13} />
          </Link>
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300">
              <CircleDollarSign size={19} />
            </span>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">Scrap recovery</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Sold in the last 30 days</p>
            </div>
          </div>
          <p className="mt-5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {money(scrapSales.proceeds)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-violet-700 dark:text-violet-300">
              {compactNumber(scrapSales.kilograms)} kg
            </span>
            <span>recovered across</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {compactNumber(scrapSales.entries)} sales
            </span>
          </div>
          <Link
            href="/admin/inventory?tab=scrap"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
          >
            Open scrap inventory <ArrowUpRight size={13} />
          </Link>
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${lowStockAlerts.length ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"}`}>
                {lowStockAlerts.length ? <TriangleAlert size={19} /> : <CheckCircle2 size={19} />}
              </span>
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">Low-stock watch</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Needs your attention</p>
              </div>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${lowStockAlerts.length ? "bg-amber-100 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300"}`}>
              {lowStockAlerts.length} pending
            </span>
          </div>
          <div className="mt-4 space-y-2">
            {lowStockAlerts.length ? (
              lowStockAlerts.slice(0, 3).map((alert) => (
                <Link
                  key={alert.id}
                  href="/admin/inventory"
                  className="flex items-center justify-between gap-3 rounded-xl bg-amber-50/70 px-3 py-2.5 transition hover:bg-amber-100 dark:bg-amber-400/5 dark:hover:bg-amber-400/10"
                >
                  <span className="min-w-0 truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                    {alert.label}
                  </span>
                  <span className="shrink-0 text-xs font-bold text-amber-800 dark:text-amber-300">
                    {compactNumber(alert.meters)} m
                  </span>
                </Link>
              ))
            ) : (
              <p className="rounded-xl bg-emerald-50/70 px-3 py-4 text-center text-xs text-emerald-800 dark:bg-emerald-400/5 dark:text-emerald-300">
                No pending low-stock warnings.
              </p>
            )}
          </div>
          <Link
            href="/admin/inventory"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
          >
            Review inventory <ArrowUpRight size={13} />
          </Link>
        </article>

        {canViewPayroll && payroll && (
          <Link
            href="/admin/salary"
            className="group min-w-0 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-amber-50 p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg dark:border-teal-400/15 dark:from-teal-950/50 dark:via-slate-900 dark:to-amber-950/20"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-700 text-white">
                  <Wallet size={19} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">Payroll snapshot</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {now.toLocaleDateString("en-IN", {
                      month: "long",
                      year: "numeric",
                      timeZone: "Asia/Kolkata",
                    })}
                  </p>
                </div>
              </div>
              <ArrowUpRight size={16} className="text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-700" />
            </div>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Net payroll</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                  {money(payroll.net)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">Still due</p>
                <p className="mt-1 text-base font-bold text-amber-700 dark:text-amber-300">
                  {money(payrollDue)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{payroll.records ? `${payrollProgress.toFixed(0)}% paid` : "Not calculated yet"}</span>
              {canViewAttendance && (
                <span>{payroll.presentToday}/{payroll.activeEmployees} present today</span>
              )}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-teal-100 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-700"
                style={{ width: `${payrollProgress}%` }}
              />
            </div>
          </Link>
        )}
      </section>

      <section
        aria-label="Stock by size"
        className="grid grid-cols-1 gap-5 xl:grid-cols-2"
      >
        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Most stocked cable sizes
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                The five largest size balances in inventory.
              </p>
            </div>
            <Link
              href="/admin/inventory"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-400/10 dark:hover:text-indigo-300"
              aria-label="Open stock ledger"
            >
              <ArrowUpRight size={17} />
            </Link>
          </div>
          {stockBySize.length ? (
            <div className="mt-5 space-y-4">
              {stockBySize.map((stock, index) => (
                <div key={stock.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                      {stock.label}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-slate-900 dark:text-white">
                      {compactNumber(stock.meters)} m
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-[width] duration-700"
                      style={{
                        width: `${Math.max(3, (stock.meters / maxSizeMeters) * 100)}%`,
                        backgroundColor: stockColors[index % stockColors.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
              No active cable stock to summarize yet.
            </div>
          )}
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/90 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300">
                <Clock3 size={20} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Recent activity
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Latest sales, purchases, and stock movements.
                </p>
              </div>
            </div>
            {canViewReports && (
              <Link
                href="/admin/reports"
                aria-label="Open reports"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-sky-50 hover:text-sky-700 dark:hover:bg-sky-400/10 dark:hover:text-sky-300"
              >
                <ArrowUpRight size={17} />
              </Link>
            )}
          </div>
          {activities.length ? (
            <div className="mt-5 divide-y divide-slate-100 dark:divide-white/5">
              {activities.map((item) => {
                const Icon =
                  item.kind === "Sale"
                    ? CircleDollarSign
                    : item.kind === "Purchase"
                      ? ShoppingBag
                      : ArrowDownRight;
                const tint =
                  item.kind === "Sale"
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300"
                    : item.kind === "Purchase"
                      ? "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300"
                      : "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300";
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center gap-3 py-3 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tint}`}>
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="truncate text-sm font-bold capitalize text-slate-800 dark:text-slate-100">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {formatDay(item.date)}
                        </span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.detail}
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {item.kind === "Stock" ? `${compactNumber(item.amount)} m` : money(item.amount)}
                        </span>
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 flex min-h-40 flex-col items-center justify-center rounded-xl bg-slate-50 text-center dark:bg-slate-800/70">
              <CalendarDays size={24} className="text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                No recent transactions.
              </p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}

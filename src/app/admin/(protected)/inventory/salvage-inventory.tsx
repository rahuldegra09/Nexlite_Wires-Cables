"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  Banknote,
  Clock3,
  Filter,
  Recycle,
  Scale,
  Wallet,
  TrendingUp,
  X,
} from "lucide-react";
import {
  processLowStockScrapBatch,
  processSalvageEntry,
  recordScrapMaterialSale,
} from "./actions";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

type SalvageRow = {
  id: string;
  sourceType: string;
  material: string;
  quantity: number;
  unit: string;
  creditAmount: number;
  status: string;
  recoveredKg: number | null;
  recoveryBatchId: string | null;
  batchRecoveredKg: number | null;
  batchSourceEntryCount: number | null;
  batchSourceQuantityMeters: number | null;
  createdAt: string;
  processedAt: string | null;
  referenceNumber: string | null;
  notes: string | null;
  invoiceNumber: string | null;
  saleId: string | null;
  wireLabel: string | null;
  warehouseName: string | null;
};

type RecoveredMovementRow = {
  id: string;
  material: string;
  movementType: string;
  quantityKg: number;
  saleAmount: number;
  notes: string | null;
  referenceNumber: string | null;
  batchSourceEntryCount: number | null;
  batchSourceQuantityMeters: number | null;
  createdAt: string;
};

type Props = {
  entries: SalvageRow[];
  movements: RecoveredMovementRow[];
  copperBalanceKg: number;
  aluminiumBalanceKg: number;
  copperSoldKg: number;
  aluminiumSoldKg: number;
  scrapSaleProceeds: number;
};

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function quantity(value: number) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 3 });
}

function date(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function movementLabel(type: string) {
  if (type === "RECOVERY") return "Recovered from cable";
  if (type === "SCRAP_SALE") return "Sold as scrap";
  return type.replaceAll("_", " ").toLowerCase();
}

function SalvageEntryInfo({ entry }: { entry: SalvageRow }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] ${
            entry.material === "COPPER"
              ? "bg-amber-100 text-amber-800"
              : "bg-sky-100 text-sky-800"
          }`}
        >
          {entry.material === "COPPER" ? "Copper" : "Aluminium"}
        </span>
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
            entry.status === "PROCESSED"
              ? "bg-emerald-100 text-emerald-700"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {entry.status === "PROCESSED" ? "Recovery recorded" : "Awaiting recovery"}
        </span>
        <span className="text-xs text-slate-500">
          {entry.sourceType === "TRADE_IN" ? "Customer trade-in" : "Low-stock scrap"}
        </span>
      </div>
      <h4 className="mt-2 text-lg font-extrabold tracking-tight text-slate-950">
        {quantity(entry.quantity)} {entry.unit === "KG" ? "kg" : "m"}{" "}
        <span className="font-semibold text-slate-500">of wire</span>
      </h4>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 size={13} className="text-slate-400" />
          {date(entry.createdAt)}
        </span>
        {entry.wireLabel && (
          <span className="font-medium text-slate-700">{entry.wireLabel}</span>
        )}
        {entry.warehouseName && <span>{entry.warehouseName}</span>}
        {entry.referenceNumber && (
          <span className="font-mono text-[11px]">{entry.referenceNumber}</span>
        )}
      </div>
      {entry.invoiceNumber && entry.saleId && (
        <Link
          href={`/admin/sales/${entry.saleId}`}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 underline decoration-indigo-200 underline-offset-2"
        >
          <Wallet size={13} />
          Trade-in credit {money(entry.creditAmount)} · invoice{" "}
          {entry.invoiceNumber}
        </Link>
      )}
      {!entry.invoiceNumber && entry.creditAmount > 0 && (
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
          <Wallet size={13} />
          Trade-in credit {money(entry.creditAmount)}
        </p>
      )}
      {entry.notes && (
        <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500">
          {entry.notes}
        </p>
      )}
    </div>
  );
}

function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  useBusyIndicator(pending);
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export default function SalvageInventory({
  entries,
  movements,
  copperBalanceKg,
  aluminiumBalanceKg,
  copperSoldKg,
  aluminiumSoldKg,
  scrapSaleProceeds,
}: Props) {
  const [scrapSearchQuery, setScrapSearchQuery] = useState("");
  const [scrapMaterialFilter, setScrapMaterialFilter] = useState("");
  const [entryStatusFilter, setEntryStatusFilter] = useState("");
  const [movementTypeFilter, setMovementTypeFilter] = useState("");

  const materials = useMemo(
    () =>
      [
        ...new Set([
          ...entries.map((entry) => entry.material),
          ...movements.map((movement) => movement.material),
        ]),
      ].sort(),
    [entries, movements],
  );
  const movementTypes = useMemo(
    () => [...new Set(movements.map((movement) => movement.movementType))].sort(),
    [movements],
  );
  const search = scrapSearchQuery.trim().toLowerCase();
  const filteredEntries = useMemo(
    () =>
      entries.filter((entry) => {
        const matchesSearch =
          !search ||
          [
            entry.material,
            entry.sourceType,
            entry.status,
            entry.referenceNumber ?? "",
            entry.notes ?? "",
            entry.wireLabel ?? "",
            entry.warehouseName ?? "",
            entry.invoiceNumber ?? "",
          ].some((value) => value.toLowerCase().includes(search));
        return (
          matchesSearch &&
          (!scrapMaterialFilter || entry.material === scrapMaterialFilter) &&
          (!entryStatusFilter || entry.status === entryStatusFilter)
        );
      }),
    [entries, search, scrapMaterialFilter, entryStatusFilter],
  );
  const filteredMovements = useMemo(
    () =>
      movements.filter((movement) => {
        const matchesSearch =
          !search ||
          [
            movement.material,
            movement.movementType,
            movement.referenceNumber ?? "",
            movement.notes ?? "",
          ].some((value) => value.toLowerCase().includes(search));
        return (
          matchesSearch &&
          (!scrapMaterialFilter || movement.material === scrapMaterialFilter) &&
          (!movementTypeFilter ||
            movement.movementType === movementTypeFilter)
        );
      }),
    [movements, search, scrapMaterialFilter, movementTypeFilter],
  );
  const pendingEntries = filteredEntries.filter(
    (entry) => entry.status === "PENDING",
  );
  const pendingTradeInEntries = pendingEntries.filter(
    (entry) => entry.sourceType === "TRADE_IN",
  );
  const lowStockBatchGroups = entries
    .filter(
      (entry) =>
        entry.sourceType === "LOW_STOCK_SCRAP" &&
        entry.status === "PENDING" &&
        (!scrapMaterialFilter || entry.material === scrapMaterialFilter) &&
        (!entryStatusFilter || entryStatusFilter === "PENDING"),
    )
    .reduce<
      Array<{ material: string; entries: SalvageRow[]; sourceMeters: number }>
    >((groups, entry) => {
      let group = groups.find((candidate) => candidate.material === entry.material);
      if (!group) {
        group = { material: entry.material, entries: [], sourceMeters: 0 };
        groups.push(group);
      }
      group.entries.push(entry);
      group.sourceMeters += entry.unit === "METER" ? entry.quantity : 0;
      return groups;
    }, [])
    .map((group) => ({
      ...group,
      sourceMeters: Number(group.sourceMeters.toFixed(3)),
    }))
    .sort((left, right) => left.material.localeCompare(right.material));
  const processedEntries = filteredEntries.filter(
    (entry) => entry.status === "PROCESSED",
  );
  const processedRecoveryGroups = processedEntries.reduce<
    Array<{
      id: string;
      entries: SalvageRow[];
      recoveredKg: number | null;
      sourceMeters: number;
      sourceEntryCount: number;
      processedAt: string | null;
      isBatch: boolean;
    }>
  >((groups, entry) => {
    const id = entry.recoveryBatchId ?? entry.id;
    let group = groups.find((candidate) => candidate.id === id);
    if (!group) {
      group = {
        id,
        entries: [],
        recoveredKg: entry.recoveryBatchId
          ? entry.batchRecoveredKg
          : entry.recoveredKg,
        sourceMeters: entry.recoveryBatchId
          ? entry.batchSourceQuantityMeters ?? 0
          : entry.unit === "METER"
            ? entry.quantity
            : 0,
        sourceEntryCount: entry.recoveryBatchId
          ? entry.batchSourceEntryCount ?? 1
          : 1,
        processedAt: entry.processedAt,
        isBatch: entry.recoveryBatchId !== null,
      };
      groups.push(group);
    }
    group.entries.push(entry);
    if (
      entry.processedAt &&
      (!group.processedAt || entry.processedAt > group.processedAt)
    ) {
      group.processedAt = entry.processedAt;
    }
    return groups;
  }, []);
  const visiblePendingCount =
    lowStockBatchGroups.reduce((count, group) => count + group.entries.length, 0) +
    pendingTradeInEntries.length;
  const hasIntakeEntries =
    lowStockBatchGroups.length > 0 ||
    pendingTradeInEntries.length > 0 ||
    processedEntries.length > 0;
  const hasFilters =
    scrapSearchQuery ||
    scrapMaterialFilter ||
    entryStatusFilter ||
    movementTypeFilter;

  return (
    <section
      id="salvage-inventory"
      className="scroll-mt-24 space-y-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_480ms_ease-out_both]"
    >
      <header className="relative isolate overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-900 px-5 py-6 text-white sm:px-7 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-20 -z-10 size-72 rounded-full bg-emerald-400/20 blur-3xl motion-safe:animate-pulse"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 -z-10 size-64 rounded-full bg-teal-300/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200">
              <Recycle size={13} />
              Inventory · recovery workspace
            </p>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              Scrap &amp; metal recovery
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/75">
              Keep every cable scrap entry traceable by size, then record the
              combined weighed copper or aluminium just once.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 shadow-lg shadow-black/10 backdrop-blur-sm">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-300/15 text-emerald-200">
              <Scale size={20} />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/70">
                Recovery at a glance
              </p>
              <p className="mt-0.5 text-sm font-bold">
                {visiblePendingCount} pending source{" "}
                {visiblePendingCount === 1 ? "record" : "records"}
              </p>
            </div>
          </div>
        </div>
        <div className="relative mt-6 grid gap-2 sm:grid-cols-3">
          {[
            {
              number: "01",
              title: "Keep source detail",
              detail: "Cable scrap stays recorded by size.",
            },
            {
              number: "02",
              title: "Weigh once per metal",
              detail: "Enter the actual combined recovery.",
            },
            {
              number: "03",
              title: "Track stock and sales",
              detail: "Recovered metal and sale history stay linked.",
            },
          ].map((step, index) => (
            <article
              key={step.number}
              style={{ animationDelay: `${index * 100}ms` }}
              className="group flex gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-3 transition duration-300 hover:-translate-y-0.5 hover:border-emerald-200/30 hover:bg-white/10 motion-safe:animate-[dashboard-enter_460ms_ease-out_both]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-300/15 text-xs font-black text-emerald-200 transition group-hover:scale-110">
                {step.number}
              </span>
              <div>
                <h3 className="text-xs font-bold text-white">{step.title}</h3>
                <p className="mt-1 text-[11px] leading-4 text-emerald-50/65">
                  {step.detail}
                </p>
              </div>
            </article>
          ))}
        </div>
      </header>

      <div className="grid gap-3 px-5 sm:grid-cols-2 sm:px-6 xl:grid-cols-3">
        {[
          {
            label: "Copper available",
            value: quantity(Math.max(0, copperBalanceKg)),
            unit: "kg",
            detail: `${quantity(copperSoldKg)} kg sold`,
            icon: Scale,
            tone: "border-amber-200 bg-gradient-to-br from-amber-50 to-white text-amber-700 dark:border-amber-800 dark:bg-none dark:bg-amber-950",
          },
          {
            label: "Aluminium available",
            value: quantity(Math.max(0, aluminiumBalanceKg)),
            unit: "kg",
            detail: `${quantity(aluminiumSoldKg)} kg sold`,
            icon: Recycle,
            tone: "border-sky-200 bg-gradient-to-br from-sky-50 to-white text-sky-700 dark:border-sky-800 dark:bg-none dark:bg-sky-950",
          },
          {
            label: "Scrap sale proceeds",
            value: money(scrapSaleProceeds),
            unit: "",
            detail: `${quantity(copperSoldKg + aluminiumSoldKg)} kg sold · tracked separately`,
            icon: Banknote,
            tone: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-emerald-700 dark:border-emerald-800 dark:bg-none dark:bg-emerald-950",
          },
        ].map((item, index) => {
          const Icon = item.icon;
          return (
            <article
              key={item.label}
              style={{ animationDelay: `${index * 80}ms` }}
              className={`group relative overflow-hidden rounded-2xl border p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-safe:animate-[dashboard-enter_460ms_ease-out_both] ${item.tone}`}
            >
              <div className="pointer-events-none absolute -right-7 -top-8 size-24 rounded-full bg-white/70 blur-2xl transition duration-500 group-hover:scale-150" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-3 text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">
                    {item.value}
                    {item.unit && (
                      <span className="ml-1.5 text-sm font-bold text-slate-500">
                        {item.unit}
                      </span>
                    )}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-500">
                    {item.detail}
                  </p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/80 shadow-sm ring-1 ring-black/5 transition duration-300 group-hover:rotate-3 group-hover:scale-110 dark:bg-slate-800">
                  <Icon size={19} />
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="group relative mx-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4 shadow-sm transition duration-300 hover:shadow-md sm:mx-6 sm:p-5 motion-safe:animate-[dashboard-enter_500ms_ease-out_both] dark:border-emerald-900 dark:bg-none dark:bg-slate-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 size-48 rounded-full bg-emerald-300/20 blur-3xl transition duration-500 group-hover:bg-emerald-300/35"
        />
        <div className="relative">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                <Banknote size={18} />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                  Scrap sales
                </p>
                <h3 className="font-bold text-slate-900">
                  Record a scrap-metal sale
                </h3>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-slate-800">
              <TrendingUp size={14} />
              {quantity(copperSoldKg + aluminiumSoldKg)} kg sold
            </span>
          </div>
          <DashboardActionForm
            action={recordScrapMaterialSale}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.5fr_auto] xl:items-end"
          >
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Recovered metal
            <select
              name="material"
              required
              defaultValue=""
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-900"
            >
              <option value="" disabled>
                Select metal
              </option>
              <option value="COPPER">Copper</option>
              <option value="ALUMINIUM">Aluminium</option>
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Quantity sold (kg)
            <input
              name="quantityKg"
              type="number"
              min="0.001"
              step="0.001"
              required
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-900"
              placeholder="e.g. 2.5"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Total amount received (₹)
            <input
              name="saleAmount"
              type="number"
              min="0.01"
              step="0.01"
              required
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-900"
              placeholder="Enter scrap sale amount"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Buyer / reference (optional)
            <input
              name="notes"
              maxLength={1000}
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-900"
              placeholder="Buyer name or receipt reference"
            />
          </label>
          <SubmitButton>
            <Banknote size={15} />
            Record sale
          </SubmitButton>
          </DashboardActionForm>
          <p className="mt-3 flex flex-col gap-1 border-t border-emerald-100 pt-3 text-[11px] leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Sold quantity is deducted from the selected metal&apos;s stock.
              Scrap proceeds remain separate from the regular cash register.
            </span>
            <span className="shrink-0 font-bold text-emerald-800">
              Total proceeds: {money(scrapSaleProceeds)}
            </span>
          </p>
        </div>
      </div>

      <section
        aria-label="Filter scrap records"
        className="mx-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mx-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Filter size={17} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Filter scrap records
              </h3>
              <p className="text-xs text-slate-500">
                Narrow intake and movement history by metal, status, or type.
              </p>
            </div>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setScrapSearchQuery("");
                setScrapMaterialFilter("");
                setEntryStatusFilter("");
                setMovementTypeFilter("");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={14} />
              Clear filters
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Search scrap records
            <input
              type="search"
              value={scrapSearchQuery}
              onChange={(event) => setScrapSearchQuery(event.target.value)}
              placeholder="Reference, note, cable..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-50"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Material
            <select
              value={scrapMaterialFilter}
              onChange={(event) => setScrapMaterialFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-50"
            >
              <option value="">All materials</option>
              {materials.map((material) => (
                <option key={material} value={material}>
                  {material === "COPPER"
                    ? "Copper"
                    : material === "ALUMINIUM"
                      ? "Aluminium"
                      : material}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Intake status
            <select
              value={entryStatusFilter}
              onChange={(event) => setEntryStatusFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-50"
            >
              <option value="">All statuses</option>
              {[...new Set(entries.map((entry) => entry.status))]
                .sort()
                .map((status) => (
                  <option key={status} value={status}>
                    {status === "PENDING" ? "Awaiting recovery" : "Recovered"}
                  </option>
                ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Movement type
            <select
              value={movementTypeFilter}
              onChange={(event) => setMovementTypeFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-4 focus:ring-emerald-50"
            >
              <option value="">All movement types</option>
              {movementTypes.map((type) => (
                <option key={type} value={type}>
                  {movementLabel(type)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="space-y-3 px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-600">
              Intake &amp; processing
            </p>
            <h3 className="mt-0.5 font-bold text-slate-900">
              Trade-ins and scrap recovery
            </h3>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
            {visiblePendingCount} pending · {processedRecoveryGroups.length} recovery records
          </span>
        </div>

        {!hasIntakeEntries ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-7 text-center dark:border-slate-700 dark:bg-slate-800/60">
            <Recycle className="mx-auto size-7 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {entries.length === 0
                ? "No trade-ins or scrap entries yet"
                : "No intake entries match these filters"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {entries.length === 0
                ? "Customer trade-ins and stock marked for scrap will appear here."
                : "Adjust or clear the selected filters to see more entries."}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {lowStockBatchGroups.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/30 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="flex items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/70 px-4 py-3 dark:border-amber-900 dark:bg-amber-950/60">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Cable scrap awaiting combined recovery
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Enter the actual recovered weight once for all pending
                      scrap entries of each metal.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                    {lowStockBatchGroups.reduce(
                      (count, group) => count + group.entries.length,
                      0,
                    )}{" "}
                    source entries
                  </span>
                </div>
                <div className="space-y-3 p-3 sm:p-4">
                  {lowStockBatchGroups.map((group) => (
                    <article
                      key={group.material}
                      className={`group relative space-y-4 overflow-hidden rounded-2xl border p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                        group.material === "COPPER"
                          ? "border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-white dark:border-amber-800 dark:bg-none dark:bg-amber-950"
                          : "border-sky-200 bg-gradient-to-br from-sky-50/80 via-white to-white dark:border-sky-800 dark:bg-none dark:bg-sky-950"
                      }`}
                    >
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -right-10 -top-12 size-32 rounded-full blur-2xl transition duration-500 group-hover:scale-125 ${
                          group.material === "COPPER"
                            ? "bg-amber-200/50"
                            : "bg-sky-200/50"
                        }`}
                      />
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="relative flex items-center gap-3">
                          <span
                            className={`grid size-11 place-items-center rounded-xl shadow-sm ring-1 ring-black/5 ${
                              group.material === "COPPER"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            <Scale size={19} />
                          </span>
                          <div>
                            <h5 className="text-base font-bold text-slate-900">
                            {group.material === "COPPER" ? "Copper" : "Aluminium"}
                            </h5>
                            <p className="mt-1 text-xs text-slate-500">
                              {group.entries.length} size-specific source{" "}
                              {group.entries.length === 1 ? "record" : "records"} ·{" "}
                              {quantity(group.sourceMeters)} m of cable
                            </p>
                          </div>
                        </div>
                        <details className="text-xs">
                          <summary className="cursor-pointer font-semibold text-indigo-700">
                            Review source sizes
                          </summary>
                          <ul className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3">
                            {group.entries.map((entry) => (
                              <li
                                key={entry.id}
                                className="border-b border-slate-200 pb-2 last:border-0 last:pb-0"
                              >
                                <SalvageEntryInfo entry={entry} />
                              </li>
                            ))}
                          </ul>
                        </details>
                      </div>
                      <DashboardActionForm
                        action={processLowStockScrapBatch}
                        className="relative grid content-start gap-3 rounded-xl border border-white bg-white/80 p-3 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
                      >
                        <input type="hidden" name="material" value={group.material} />
                        <label className="space-y-2 text-xs font-extrabold text-slate-700">
                          <span className="block text-[11px] uppercase tracking-wide text-emerald-800">
                            Recovered {group.material === "COPPER" ? "copper" : "aluminium"} from wire (kg)
                          </span>
                          <input
                            name="recoveredKg"
                            type="number"
                            min="0.001"
                            step="0.001"
                            required
                            className="w-full rounded-xl border-2 border-emerald-300 bg-emerald-50/70 px-4 py-3 text-lg font-extrabold tabular-nums text-emerald-900 outline-none transition placeholder:text-sm placeholder:font-medium placeholder:text-emerald-700/50 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100 dark:placeholder:text-emerald-300/60 dark:focus:bg-emerald-950"
                            placeholder="Enter total kg"
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Batch note (optional)
                          <input
                            name="notes"
                            maxLength={1000}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100"
                            placeholder="Optional"
                          />
                        </label>
                        <SubmitButton>
                          <Scale size={15} />
                          Record combined recovery
                        </SubmitButton>
                      </DashboardActionForm>
                      <p className="relative flex items-start gap-2 rounded-xl bg-white/60 px-3 py-2 text-[11px] leading-5 text-slate-600 dark:bg-slate-800/60">
                        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-500" />
                        This processes all currently pending low-stock {group.material.toLowerCase()} scrap records, while keeping each source record in the history.
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {pendingTradeInEntries.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/30 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="border-b border-amber-100 bg-amber-50/70 px-4 py-3 dark:border-amber-900 dark:bg-amber-950/60">
                  <h4 className="text-sm font-bold text-slate-900">
                    Customer trade-ins awaiting recovery
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Trade-ins remain separate from low-stock cable scrap batches.
                  </p>
                </div>
                <div className="space-y-3 p-3 sm:p-4">
                  {pendingTradeInEntries.map((entry, index) => (
                    <article
                      key={entry.id}
                      style={{
                        animationDelay: `${Math.min(index * 70, 350)}ms`,
                      }}
                      className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]"
                    >
                      <SalvageEntryInfo entry={entry} />
                      <DashboardActionForm
                        action={processSalvageEntry}
                        className="grid content-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
                      >
                        <input type="hidden" name="salvageEntryId" value={entry.id} />
                        <label className="space-y-2 text-xs font-extrabold text-slate-700">
                          <span className="block text-[11px] uppercase tracking-wide text-emerald-800">
                            Recovered metal from wire (kg)
                          </span>
                          <input
                            name="recoveredKg"
                            type="number"
                            min="0.001"
                            max={entry.unit === "KG" ? entry.quantity : undefined}
                            step="0.001"
                            required
                            className="w-full rounded-xl border-2 border-emerald-300 bg-emerald-50/70 px-4 py-3 text-lg font-extrabold tabular-nums text-emerald-900 outline-none transition placeholder:text-sm placeholder:font-medium placeholder:text-emerald-700/50 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100 dark:placeholder:text-emerald-300/60 dark:focus:bg-emerald-950"
                            placeholder="Enter weighed kg"
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Processing note (optional)
                          <input
                            name="notes"
                            maxLength={1000}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100"
                            placeholder="Optional"
                          />
                        </label>
                        <SubmitButton>
                          <Scale size={15} />
                          Record recovery
                        </SubmitButton>
                      </DashboardActionForm>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {processedEntries.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/20 dark:border-emerald-900 dark:bg-emerald-950/20">
                <div className="flex items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-50/60 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/60">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Recovered metal added to scrap stock
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Ready to track and sell from your available metal balance.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                    {processedEntries.length}
                  </span>
                </div>
                <div className="grid items-start gap-4 p-3 sm:p-5 xl:grid-cols-2">
                  {processedRecoveryGroups.map((group, index) => (
                    <article
                      key={group.id}
                      style={{
                        animationDelay: `${Math.min(index * 55, 330)}ms`,
                      }}
                      className="group relative isolate h-fit self-start overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-xl motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-12 -top-14 -z-10 size-40 rounded-full bg-emerald-100/70 blur-3xl transition duration-500 group-hover:scale-125"
                      />
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-emerald-700">
                            {group.isBatch ? "Combined wire recovery" : "Wire recovery"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {group.isBatch
                              ? `${group.sourceEntryCount} source records · ${quantity(group.sourceMeters)} m`
                              : "Recovered from one source record"}
                          </p>
                        </div>
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 transition duration-300 group-hover:scale-110 group-hover:rotate-3">
                          <Scale size={18} />
                        </span>
                      </div>

                      <div className="space-y-4 p-4 sm:p-5">
                        {group.isBatch ? (
                          <div className="space-y-3">
                            {group.entries.map((entry) => (
                              <div
                                key={entry.id}
                                className="rounded-xl border border-slate-100 bg-white/80 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-800/80"
                              >
                                <SalvageEntryInfo entry={entry} />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <SalvageEntryInfo entry={group.entries[0]} />
                        )}

                        <div className="relative overflow-hidden rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-4 text-white shadow-lg shadow-emerald-900/15 sm:p-5">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-6 -top-10 size-36 rounded-full bg-white/15 blur-2xl transition duration-500 group-hover:scale-125"
                          />
                          <div className="relative flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-emerald-100">
                                Total recovered from wire
                              </p>
                              <p className="mt-1 text-xs font-medium text-white/75">
                                {group.isBatch
                                  ? "Weighed once for this combined batch"
                                  : "Recorded recovered metal weight"}
                              </p>
                            </div>
                            <p className="text-3xl font-black tabular-nums tracking-tight sm:text-4xl">
                              {group.recoveredKg === null
                                ? "—"
                                : quantity(group.recoveredKg)}
                              <span className="ml-2 text-base font-extrabold text-emerald-100">
                                kg
                              </span>
                            </p>
                          </div>
                        </div>
                        {group.processedAt && (
                          <p className="text-right text-[11px] font-medium text-slate-400">
                            Recovery recorded {date(group.processedAt)}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      <section className="mx-5 mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:mx-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-800">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-600">
              Scrap stock ledger
            </p>
            <h3 className="mt-0.5 font-bold text-slate-900">
              Recovery and sales history
            </h3>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm ring-1 ring-slate-200">
            {filteredMovements.length} matching movements
          </span>
        </div>
        {filteredMovements.length === 0 ? (
          <div className="p-8 text-center">
            <Banknote className="mx-auto size-7 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {movements.length === 0
                ? "No scrap movements recorded yet"
                : "No movements match these filters"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {movements.length === 0
                ? "Recovery entries and scrap sales will appear here."
                : "Adjust or clear the selected filters to see more movements."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-slate-50 uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Material</th>
                  <th className="px-3 py-2.5">Movement</th>
                  <th className="px-3 py-2.5 text-right">Quantity</th>
                  <th className="px-3 py-2.5 text-right">Sale amount</th>
                  <th className="px-3 py-2.5">Reference / note</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovements.map((movement, index) => (
                  <tr
                    key={movement.id}
                    style={{ animationDelay: `${Math.min(index * 35, 300)}ms` }}
                    className="border-t border-slate-100 transition-colors hover:bg-indigo-50/40 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]"
                  >
                    <td className="whitespace-nowrap px-3 py-3 text-slate-500">
                      {date(movement.createdAt)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800">
                      {movement.material === "COPPER" ? "Copper" : "Aluminium"}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {movement.batchSourceEntryCount !== null
                        ? `Combined recovery · ${movement.batchSourceEntryCount} source records`
                        : movement.movementType === "RECOVERY"
                          ? "Recovered from cable"
                        : movement.movementType === "SCRAP_SALE"
                          ? "Sold as scrap"
                          : "Previously issued"}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums ${
                        movement.movementType === "RECOVERY"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {movement.movementType === "RECOVERY" ? "+" : "−"}
                      {quantity(movement.quantityKg)} kg
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-slate-700">
                      {movement.movementType === "SCRAP_SALE"
                        ? money(movement.saleAmount)
                        : "—"}
                    </td>
                    <td className="max-w-64 truncate px-3 py-3 text-slate-500">
                      {movement.referenceNumber
                        ? `${movement.referenceNumber}${movement.notes ? ` · ${movement.notes}` : ""}`
                        : [
                            movement.notes,
                            movement.batchSourceQuantityMeters === null
                              ? null
                              : `${quantity(movement.batchSourceQuantityMeters)} m from source records`,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {movements.length === 50 && (
          <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
            Showing the latest 50 material movements. Summary totals include all
            recorded movements.
          </p>
        )}
      </section>
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock3,
  Boxes,
  Filter,
  Package,
  Pencil,
  Recycle,
  Trash2,
  X,
} from "lucide-react";
import { LOW_STOCK_THRESHOLD_METERS } from "@/lib/inventory-constants";
import AnimatedNumber from "@/components/admin/animated-number";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import {
  deleteInventoryEntry,
  updateInventoryEntry,
} from "./actions";

type InventoryLedgerRow = {
  id: string;
  inventoryUnitId: string;
  unitCode: string;
  unitType: string;
  movementType: string;
  quantityPieces: number;
  quantityMeters: number;
  createdAt: string;
  notes: string | null;
  referenceNumber: string | null;
  saleId: string | null;
  invoiceNumber: string | null;
  materialName: string;
  categoryName: string;
  imageUrl: string | null;
  coreLabel: string | null;
  sizeMm: string;
  warehouseName: string;
  supplierName: string | null;
  currentStockMeters: number;
  canManageEntry: boolean;
};

type StockRow = {
  unitCode: string;
  unitType: string;
  remainingMeters: number;
  status: string;
  materialName: string;
  categoryName: string;
  coreLabel: string | null;
  sizeMm: string;
  warehouseName: string;
  supplierName: string | null;
};

type CatalogueRow = {
  id: string;
  materialName: string;
  categoryName: string;
  coreLabel: string | null;
  sizeMm: string;
  defaultSaleRate: number | null;
};

type Variety = {
  material: string;
  category: string;
  core: string | null;
  size: string;
  defaultSaleRate: number | null;
  total: number;
  units: number;
  records: StockRow[];
};

const HIGH_STOCK_METERS = 450;
const MAX_BOXES_PER_ENTRY = 11_111_111;

const fmt = (n: number) =>
  `${n.toLocaleString("en-IN", {
    maximumFractionDigits: 3,
  })} m`;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const indiaTime = new Date(date.getTime() + 330 * 60 * 1000);
  const month = [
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
  ][indiaTime.getUTCMonth()];
  const hours = indiaTime.getUTCHours();
  const displayHours = hours % 12 || 12;
  const minutes = String(indiaTime.getUTCMinutes()).padStart(2, "0");

  return `${indiaTime.getUTCDate()} ${month} ${indiaTime.getUTCFullYear()}, ${displayHours}:${minutes} ${hours >= 12 ? "PM" : "AM"}`;
}

function movementPresentation(type: string) {
  switch (type) {
    case "RECEIPT":
      return { label: "Added · supplier receipt", direction: "in" as const };
    case "MANUFACTURE":
      return { label: "Added · manufactured", direction: "in" as const };
    case "SALE":
      return { label: "Subtracted · sale", direction: "out" as const };
    case "SCRAP":
      return { label: "Subtracted · moved to scrap", direction: "out" as const };
    default:
      return {
        label: type.replaceAll("_", " ").toLowerCase(),
        direction: "neutral" as const,
      };
  }
}

const keyOf = (
  material: string,
  category: string,
  core: string | null,
  size: string,
) => `${material}::${category}::${core ?? ""}::${size}`;

function stockStatus(meters: number) {
  if (meters <= 0) return "OUT";
  if (meters <= LOW_STOCK_THRESHOLD_METERS) return "LOW";
  if (meters >= HIGH_STOCK_METERS) return "HIGH";
  return "NORMAL";
}

function statusLabel(status: string) {
  switch (status) {
    case "LOW":
      return "Low stock";
    case "HIGH":
      return "High stock";
    case "OUT":
      return "Out of stock";
    default:
      return "In stock";
  }
}

function statusClasses(status: string) {
  switch (status) {
    case "LOW":
      return {
        tile: "border-rose-200 bg-rose-50",
        value: "text-rose-800",
        badge: "bg-rose-100 text-rose-700",
        dot: "bg-rose-500",
      };
    case "HIGH":
      return {
        tile: "border-emerald-200 bg-emerald-50",
        value: "text-emerald-800",
        badge: "bg-emerald-100 text-emerald-700",
        dot: "bg-emerald-500",
      };
    case "OUT":
      return {
        tile: "border-slate-200 bg-slate-100",
        value: "text-slate-700",
        badge: "bg-slate-200 text-slate-600",
        dot: "bg-slate-400",
      };
    default:
      return {
        tile: "border-sky-200 bg-sky-50",
        value: "text-sky-800",
        badge: "bg-sky-100 text-sky-700",
        dot: "bg-sky-500",
      };
  }
}

export default function StockViews({
  records,
  catalogue,
  ledger,
  scrapContent,
  scrapCount,
  initialSection,
}: {
  records: StockRow[];
  catalogue: CatalogueRow[];
  ledger: InventoryLedgerRow[];
  scrapContent: ReactNode;
  scrapCount: number;
  initialSection: "stock" | "records" | "scrap";
}) {
  const [expandedMaterials, setExpandedMaterials] = useState<string[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);
  const [editingEntry, setEditingEntry] =
    useState<InventoryLedgerRow | null>(null);
  const [deletingEntry, setDeletingEntry] =
    useState<InventoryLedgerRow | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [recordSearchQuery, setRecordSearchQuery] = useState("");
  const [recordMaterialFilter, setRecordMaterialFilter] = useState("");
  const [recordCategoryFilter, setRecordCategoryFilter] = useState("");
  const [recordMovementFilter, setRecordMovementFilter] = useState("");
  const [recordWarehouseFilter, setRecordWarehouseFilter] = useState("");
  const [activeSection, setActiveSection] = useState<
    "stock" | "records" | "scrap"
  >(initialSection);

  useEffect(() => {
    const handleSectionChange = (event: Event) => {
      const section = (event as CustomEvent<unknown>).detail;
      if (section === "stock" || section === "records" || section === "scrap") {
        setActiveSection(section);
      }
    };
    const syncSectionFromUrl = () => {
      const section = new URLSearchParams(window.location.search).get("tab");
      setActiveSection(
        section === "records" || section === "scrap" ? section : "stock",
      );
    };

    window.addEventListener(
      "nexan:inventory-section-change",
      handleSectionChange,
    );
    window.addEventListener("popstate", syncSectionFromUrl);
    return () => {
      window.removeEventListener(
        "nexan:inventory-section-change",
        handleSectionChange,
      );
      window.removeEventListener("popstate", syncSectionFromUrl);
    };
  }, []);

  // Hover works on desktop; clicking opens the same details on touch screens.
  const [activeSummary, setActiveSummary] = useState<string | null>(null);

  const toggle = (
    key: string,
    current: string[],
    setter: (value: string[]) => void,
  ) => {
    setter(
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  };

  // Build all catalogue varieties, including varieties with zero stock.
  const stock = useMemo(() => {
    const map = new Map<string, Variety>();

    for (const item of catalogue) {
      const key = keyOf(
        item.materialName,
        item.categoryName,
        item.coreLabel,
        item.sizeMm,
      );

      if (!map.has(key)) {
        map.set(key, {
          material: item.materialName,
          category: item.categoryName,
          core: item.coreLabel,
          size: item.sizeMm,
          defaultSaleRate: item.defaultSaleRate,
          total: 0,
          units: 0,
          records: [],
        });
      }
    }

    for (const row of records) {
      if (row.status !== "ACTIVE" || row.remainingMeters <= 0) continue;

      const key = keyOf(
        row.materialName,
        row.categoryName,
        row.coreLabel,
        row.sizeMm,
      );

      const item = map.get(key);

      if (item) {
        item.total += row.remainingMeters;
        item.units += 1;
        item.records.push(row);
      }
    }

    return [...map.values()].sort(
      (a, b) =>
        a.material.localeCompare(b.material) ||
        a.category.localeCompare(b.category) ||
        (a.core ?? "").localeCompare(b.core ?? "") ||
        Number(a.size) - Number(b.size),
    );
  }, [records, catalogue]);

  // Summary calculations use the complete inventory, not search results.
  const totalMeters = stock.reduce((sum, item) => sum + item.total, 0);

  const lowItems = stock.filter((item) => stockStatus(item.total) === "LOW");

  const highItems = stock.filter((item) => stockStatus(item.total) === "HIGH");

  const outItems = stock.filter((item) => stockStatus(item.total) === "OUT");

  const activeRecords = records.filter(
    (item) => item.status === "ACTIVE" && item.remainingMeters > 0,
  );

  const lowMeters = lowItems.reduce((sum, item) => sum + item.total, 0);
  const highMeters = highItems.reduce((sum, item) => sum + item.total, 0);

  const summaryDetails: Record<
    string,
    { title: string; subtitle: string; items: Variety[] }
  > = {
    total: {
      title: "Total stock breakdown",
      subtitle: `${stock.length} catalogue varieties`,
      items: stock.filter((item) => item.total > 0),
    },
    varieties: {
      title: "Cable varieties",
      subtitle: "All catalogue core and size combinations",
      items: stock,
    },
    low: {
      title: "Low-stock varieties",
      subtitle: `${fmt(lowMeters)} remaining across these varieties`,
      items: lowItems,
    },
    high: {
      title: "High-stock varieties",
      subtitle: `${fmt(highMeters)} available across these varieties`,
      items: highItems,
    },
    out: {
      title: "Out-of-stock varieties",
      subtitle: "These catalogue sizes currently have no stock",
      items: outItems,
    },
    active: {
      title: "Active stock entries",
      subtitle: `${activeRecords.length} entries with remaining cable`,
      items: stock.filter((item) => item.units > 0),
    },
  };

  const search = searchQuery.trim().toLowerCase();

  // Search material, category, core, size, supplier, warehouse and unit code.
  const filteredStock = useMemo(() => {
    if (!search) return stock;

    return stock.filter((item) => {
      const values = [
        item.material,
        item.category,
        item.core ?? "",
        item.size,
        `${item.size} mm`,
        `${item.core ?? ""} ${item.size} mm`,
        ...item.records.flatMap((record) => [
          record.unitCode,
          record.unitType,
          record.warehouseName,
          record.supplierName ?? "",
          record.status,
        ]),
      ];

      return values.some((value) => value.toLowerCase().includes(search));
    });
  }, [stock, search]);

  const recordMaterials = useMemo(
    () => [...new Set(ledger.map((entry) => entry.materialName))].sort(),
    [ledger],
  );
  const recordCategories = useMemo(
    () =>
      [
        ...new Set(
          ledger
            .filter(
              (entry) =>
                !recordMaterialFilter ||
                entry.materialName === recordMaterialFilter,
            )
            .map((entry) => entry.categoryName),
        ),
      ].sort(),
    [ledger, recordMaterialFilter],
  );
  const recordMovementTypes = useMemo(
    () => [...new Set(ledger.map((entry) => entry.movementType))].sort(),
    [ledger],
  );
  const recordWarehouses = useMemo(
    () => [...new Set(ledger.map((entry) => entry.warehouseName))].sort(),
    [ledger],
  );

  const filteredLedger = useMemo(() => {
    const query = recordSearchQuery.trim().toLowerCase();
    return ledger.filter((entry) => {
      const matchesSearch =
        !query ||
        [
          entry.materialName,
          entry.categoryName,
          entry.coreLabel ?? "",
          entry.sizeMm,
          entry.unitCode,
          entry.unitType,
          entry.movementType,
          entry.warehouseName,
          entry.supplierName ?? "",
          entry.invoiceNumber ?? "",
          entry.referenceNumber ?? "",
        ].some((value) => value.toLowerCase().includes(query));

      return (
        matchesSearch &&
        (!recordMaterialFilter ||
          entry.materialName === recordMaterialFilter) &&
        (!recordCategoryFilter ||
          entry.categoryName === recordCategoryFilter) &&
        (!recordMovementFilter ||
          entry.movementType === recordMovementFilter) &&
        (!recordWarehouseFilter ||
          entry.warehouseName === recordWarehouseFilter)
      );
    });
  }, [
    ledger,
    recordSearchQuery,
    recordMaterialFilter,
    recordCategoryFilter,
    recordMovementFilter,
    recordWarehouseFilter,
  ]);

  // Group filtered varieties by material.
  const materials = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        total: number;
        units: number;
        variations: Variety[];
        categories: string[];
      }
    >();

    for (const item of filteredStock) {
      if (!map.has(item.material)) {
        map.set(item.material, {
          name: item.material,
          total: 0,
          units: 0,
          variations: [],
          categories: [],
        });
      }

      const material = map.get(item.material)!;

      material.total += item.total;
      material.units += item.units;
      material.variations.push(item);

      if (!material.categories.includes(item.category)) {
        material.categories.push(item.category);
      }
    }

    return [...map.values()];
  }, [filteredStock]);

  // Reusable interactive summary tile.
  const renderSummaryTile = ({
    id,
    title,
    value,
    subtitle,
    colour,
    details,
    icon,
  }: {
    id: string;
    title: string;
    value: ReactNode;
    subtitle: string;
    colour: string;
    details: Variety[];
    icon: string;
  }) => {
    const open = activeSummary === id;

    return (
      <div
        className="group relative min-w-0"
        onMouseEnter={() => setActiveSummary(id)}
        onMouseLeave={() =>
          setActiveSummary((current) => (current === id ? null : current))
        }
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${title}. Show details`}
          onFocus={() => setActiveSummary(id)}
          onBlur={(event) => {
            if (
              !event.currentTarget.parentElement?.contains(
                event.relatedTarget as Node | null,
              )
            ) {
              setActiveSummary(null);
            }
          }}
          onClick={() =>
            setActiveSummary((current) => (current === id ? null : id))
          }
          className={`flex h-full  w-full flex-col rounded-2xl border p-4 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 ${colour}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">{title}</span>
            <span className="text-lg text-white">{icon}</span>
          </div>

          <p className="break-words text-2xl font-extrabold tabular-nums text-white sm:text-3xl">
            {value}
          </p>

          <p className="pt-2 text-[11px] text-white">{subtitle}</p>
        </button>

        {/* Hover/focus/tap detail panel */}
        <div
          className={`absolute left-0 right-0 top-[calc(100%+8px)] z-40 transition-all duration-200 ${
            open
              ? "visible translate-y-0 opacity-100"
              : "invisible translate-y-2 opacity-0"
          }`}
        >
          <div className="max-h-72 min-w-0 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-2xl">
            <div className="border-b border-slate-100 pb-2">
              <p className="text-sm font-bold text-slate-900">
                {summaryDetails[id].title}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {summaryDetails[id].subtitle}
              </p>
            </div>

            {details.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No varieties in this category.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {details.slice(0, 30).map((item) => {
                  const status = stockStatus(item.total);
                  const style = statusClasses(status);

                  return (
                    <div
                      key={keyOf(
                        item.material,
                        item.category,
                        item.core,
                        item.size,
                      )}
                      className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800">
                          {item.material} · {item.category}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500">
                          {item.core ? `${item.core} · ` : ""}
                          {item.size} mm
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold tabular-nums text-slate-900">
                          {fmt(item.total)}
                        </p>
                        <span
                          className={`text-[9px] font-semibold ${style.value}`}
                        >
                          {statusLabel(status)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {details.length > 30 && (
                  <p className="pt-1 text-center text-[10px] text-slate-500">
                    And {details.length - 30} more varieties
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Inventory sections"
        className="grid w-full grid-cols-3 gap-1.5 rounded-2xl border border-slate-200/80 bg-white/80 p-2 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:gap-2"
      >
        {(
          [
            {
              id: "stock",
              label: "Total Stock",
              mobileLabel: "Stock",
              count: stock.length,
              icon: Boxes,
            },
            {
              id: "records",
              label: "Inventory Records",
              mobileLabel: "Records",
              count: filteredLedger.length,
              icon: Package,
            },
            {
              id: "scrap",
              label: "Scrap",
              mobileLabel: "Scrap",
              count: scrapCount,
              icon: Recycle,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const selected = activeSection === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`inventory-${tab.id}-tab`}
              aria-selected={selected}
              aria-controls={`inventory-${tab.id}-panel`}
              onClick={() => {
                setActiveSection(tab.id);
                const url = new URL(window.location.href);
                const currentSection = url.searchParams.get("tab") ?? "stock";
                if (url.pathname === "/admin/inventory" && currentSection !== tab.id) {
                  if (tab.id === "stock") {
                    url.searchParams.delete("tab");
                  } else {
                    url.searchParams.set("tab", tab.id);
                  }
                  window.history.pushState(null, "", url.toString());
                }
              }}
              className={`flex min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 py-3 text-[11px] font-bold transition duration-200 sm:gap-2 sm:px-4 sm:text-sm ${
                selected
                  ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15 dark:bg-slate-700"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon size={16} className="hidden shrink-0 sm:block" />
              <span className="truncate">
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </span>
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-xs ${
                  selected
                    ? "bg-white text-slate-900"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {tab.count.toLocaleString("en-IN")}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="inventory-stock-panel"
        role="tabpanel"
        aria-labelledby="inventory-stock-tab"
        hidden={activeSection !== "stock"}
        className="space-y-6 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]"
      >
      {/* TOP SUMMARY — ALL TILES OUTSIDE TOTAL STOCK */}
      <section className="space-y-10">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {renderSummaryTile({
            id: "total",
            title: "Total available stock",
            value: (
              <AnimatedNumber
                value={totalMeters}
                maximumFractionDigits={3}
                suffix=" m"
              />
            ),
            subtitle: "Remaining cable length",
            icon: "◉",
            colour:
              "border-indigo-500 bg-gradient-to-br from-indigo-600 to-indigo-800 text-white",
            details: summaryDetails.total.items,
          })}

          {renderSummaryTile({
            id: "varieties",
            title: "Cable varieties",
            value: <AnimatedNumber value={stock.length} />,
            subtitle: "All catalogue combinations",
            icon: "▦",
            colour:
              "border-blue-500 bg-gradient-to-br from-blue-600 to-blue-800 text-white",
            details: summaryDetails.varieties.items,
          })}

          {renderSummaryTile({
            id: "low",
            title: "Low stock",
            value: <AnimatedNumber value={lowItems.length} />,
            subtitle: `≤ ${LOW_STOCK_THRESHOLD_METERS} m per variety`,
            icon: "↓",
            colour:
              "border-amber-500 bg-gradient-to-br from-amber-600 to-amber-800 text-white",
            details: summaryDetails.low.items,
          })}

          {renderSummaryTile({
            id: "high",
            title: "High stock",
            value: <AnimatedNumber value={highItems.length} />,
            subtitle: `> ${HIGH_STOCK_METERS}+ m per variety`,
            icon: "↑",
            colour:
              "border-emerald-500 bg-gradient-to-br from-emerald-600 to-emerald-800 text-white",
            details: summaryDetails.high.items,
          })}

          {renderSummaryTile({
            id: "out",
            title: "Out of stock",
            value: <AnimatedNumber value={outItems.length} />,
            subtitle: "Zero available metres",
            icon: "!",
            colour:
              "border-rose-500 bg-gradient-to-br from-rose-600 to-rose-800 text-white",
            details: summaryDetails.out.items,
          })}

          {renderSummaryTile({
            id: "active",
            title: "Active stock entries",
            value: <AnimatedNumber value={activeRecords.length} />,
            subtitle: "Entries with cable remaining",
            icon: "✓",
            colour:
              "border-cyan-500 bg-gradient-to-br from-cyan-600 to-cyan-800 text-white",
            details: summaryDetails.active.items,
          })}
        </div>
      </section>

      {/* TOTAL STOCK — MATERIAL HIERARCHY ONLY */}
      <section className="overflow-visible rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="p-5 sm:p-6">
          {/* SEARCH */}
          <div className="relative">
            <svg
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>

            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search material, category, core, size, supplier, warehouse, invoice or reference..."
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-12 pr-16 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200"
              >
                Clear
              </button>
            )}
          </div>

          {search && (
            <p className="mt-2 text-xs text-slate-500">
              {filteredStock.length} matching varieties. Summary tiles above
              continue to show the full inventory.
            </p>
          )}
        </div>

        {materials.length === 0 ? (
          <div className="border-t border-slate-100 p-10 text-center">
            <p className="font-semibold text-slate-800">
              No matching cable varieties found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try another material, category, core or size.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-3 text-sm font-semibold text-indigo-600"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="space-y-3 border-t border-slate-200 p-4 sm:p-5">
            {materials.map((material) => {
              const materialOpen =
                expandedMaterials.includes(material.name) || Boolean(search);

              const categories = [
                ...new Set(material.variations.map((item) => item.category)),
              ];

              return (
                <div
                  key={material.name}
                  className="overflow-hidden rounded-2xl border border-slate-400"
                >
                  {/* MATERIAL */}
                  <button
                    type="button"
                    onClick={() =>
                      toggle(
                        material.name,
                        expandedMaterials,
                        setExpandedMaterials,
                      )
                    }
                    aria-expanded={materialOpen}
                    className="flex w-full flex-col gap-3 bg-gradient-to-r from-slate-50 to-white p-4 text-left transition hover:from-indigo-300 dark:bg-none dark:bg-slate-800 dark:hover:bg-slate-700 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                          material.name.toLowerCase().includes("copper")
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {material.name.toLowerCase().includes("copper")
                          ? "Cu"
                          : "Al"}
                      </span>

                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900">
                          {material.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {categories.length} categories ·{" "}
                          {material.variations.length} size varieties ·{" "}
                          {material.units} active entries
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <p className="text-xl font-bold tabular-nums text-slate-900">
                          {fmt(material.total)}
                        </p>
                      </div>

                      <span
                        className={`text-slate-400 transition-transform ${
                          materialOpen ? "rotate-180" : ""
                        }`}
                      >
                        ⌄
                      </span>
                    </div>
                  </button>

                  {materialOpen && (
                    <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 p-3 sm:p-4">
                      {categories.map((category) => {
                        const categoryKey = `${material.name}::${category}`;
                        const categoryOpen =
                          expandedCategories.includes(categoryKey) ||
                          Boolean(search);

                        const varieties = material.variations.filter(
                          (item) => item.category === category,
                        );

                        const categoryTotal = varieties.reduce(
                          (sum, item) => sum + item.total,
                          0,
                        );

                        return (
                          <div
                            key={categoryKey}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                          >
                            {/* CATEGORY */}
                            <button
                              type="button"
                              onClick={() =>
                                toggle(
                                  categoryKey,
                                  expandedCategories,
                                  setExpandedCategories,
                                )
                              }
                              aria-expanded={categoryOpen}
                              className="flex w-full items-center justify-between gap-3 p-3 text-left transition hover:bg-slate-50 sm:p-4"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {category}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {varieties.length} Size Varieties
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                <span className="text-sm font-bold tabular-nums text-slate-800">
                                  {fmt(categoryTotal)}
                                </span>
                                <span
                                  className={`text-slate-400 transition-transform ${
                                    categoryOpen ? "rotate-180" : ""
                                  }`}
                                >
                                  ⌄
                                </span>
                              </div>
                            </button>

                            {/* SIZE TILES */}
                            {categoryOpen && (
                              <div className="grid grid-cols-1 gap-1 border-t  border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-2 xl:grid-cols-3">
                                {varieties.map((item) => {
                                  const status = stockStatus(item.total);
                                  const style = statusClasses(status);

                                  return (
                                    <div
                                      key={`${item.core}-${item.size}`}
                                      className={`relative   rounded-2xl border p-2 transition  hover:-translate-y-0.5 hover:shadow-md `}
                                    >
                                      <div className="flex items-start  justify-between gap-2">
                                        <div>
                                          <p className="text-sm font-bold text-slate-900">
                                            {item.core ? `${item.core} · ` : ""}
                                            {item.size}
                                          </p>
                                          <p className="mt-1 text-[11px] text-slate-500">
                                            {item.defaultSaleRate === null
                                              ? "Rate not set"
                                              : `₹${item.defaultSaleRate.toFixed(2)} / m`}
                                          </p>
                                        </div>

                                        <div className="flex shrink-0 flex-col items-end gap-1">
                                          <span
                                            className={`rounded-full px-2 py-1 text-[10px] font-semibold ${style.badge}`}
                                          >
                                            {statusLabel(status)}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex items-center justify-between">
                                        <p
                                          className={`mt-2 text-2xl font-extrabold tabular-nums ${style.value}`}
                                        >
                                          {fmt(item.total)}
                                        </p>
                                      </div>

                                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/80">
                                        <div
                                          className={`h-full rounded-full ${
                                            status === "LOW"
                                              ? "bg-rose-500"
                                              : status === "HIGH"
                                                ? "bg-emerald-500"
                                                : status === "OUT"
                                                  ? "bg-slate-400"
                                                  : "bg-sky-500"
                                          }`}
                                          style={{
                                            width: `${Math.min(
                                              100,
                                              (item.total / HIGH_STOCK_METERS) *
                                                100,
                                            )}%`,
                                          }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      </div>

      <div
        id="inventory-records-panel"
        role="tabpanel"
        aria-labelledby="inventory-records-tab"
        hidden={activeSection !== "records"}
        className="space-y-4 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]"
      >
      <section
        aria-label="Filter inventory records"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
              <Filter size={17} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Filter inventory records
              </h3>
              <p className="text-xs text-slate-500">
                {filteredLedger.length} of {ledger.length} records shown
              </p>
            </div>
          </div>
          {(recordSearchQuery ||
            recordMaterialFilter ||
            recordCategoryFilter ||
            recordMovementFilter ||
            recordWarehouseFilter) && (
            <button
              type="button"
              onClick={() => {
                setRecordSearchQuery("");
                setRecordMaterialFilter("");
                setRecordCategoryFilter("");
                setRecordMovementFilter("");
                setRecordWarehouseFilter("");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={14} />
              Clear filters
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="space-y-1.5 text-xs font-semibold text-slate-600 xl:col-span-1">
            Search records
            <input
              type="search"
              value={recordSearchQuery}
              onChange={(event) => setRecordSearchQuery(event.target.value)}
              placeholder="Unit, invoice, reference..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Material
            <select
              value={recordMaterialFilter}
              onChange={(event) => {
                setRecordMaterialFilter(event.target.value);
                setRecordCategoryFilter("");
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
            >
              <option value="">All materials</option>
              {recordMaterials.map((material) => (
                <option key={material} value={material}>
                  {material}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Category
            <select
              value={recordCategoryFilter}
              onChange={(event) => setRecordCategoryFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
            >
              <option value="">All categories</option>
              {recordCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Entry type
            <select
              value={recordMovementFilter}
              onChange={(event) => setRecordMovementFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
            >
              <option value="">All entry types</option>
              {recordMovementTypes.map((type) => (
                <option key={type} value={type}>
                  {movementPresentation(type).label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600">
            Warehouse
            <select
              value={recordWarehouseFilter}
              onChange={(event) => setRecordWarehouseFilter(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
            >
              <option value="">All warehouses</option>
              {recordWarehouses.map((warehouse) => (
                <option key={warehouse} value={warehouse}>
                  {warehouse}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {filteredLedger.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="mx-auto size-8 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-800">
              {ledger.length > 0
                ? "No inventory entries match these filters"
                : "No inventory entries yet"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {ledger.length > 0
                ? "Adjust or clear the selected filters to see more entries."
                : "Stock additions and sales will appear here as they are recorded."}
            </p>
          </div>
        ) : (
          <>
            <p className="px-5 pt-4 text-xs text-slate-500 sm:px-6">
              Swipe horizontally to view all columns on smaller screens.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-5 py-3">Cable</th>
                    <th scope="col" className="px-4 py-3">Entry type</th>
                    <th scope="col" className="px-4 py-3">Quantity</th>
                    <th scope="col" className="px-4 py-3">Available now</th>
                    <th scope="col" className="px-4 py-3">Warehouse / date</th>
                    <th scope="col" className="px-4 py-3">Reference</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.map((entry, index) => {
                    const presentation = movementPresentation(entry.movementType);
                    const incoming = presentation.direction === "in";
                    const outgoing = presentation.direction === "out";
                    const tone = incoming
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : outgoing
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-slate-100 text-slate-700";
                    const MovementIcon = incoming ? ArrowUpRight : ArrowDownLeft;
                    const quantityTone = incoming
                      ? "text-emerald-700"
                      : outgoing
                        ? "text-rose-700"
                        : "text-slate-700";

                    return (
                      <tr
                        key={entry.id}
                        style={{ animationDelay: `${Math.min(index * 35, 350)}ms` }}
                        className="group border-t border-slate-100 transition duration-200 hover:bg-indigo-50/40 motion-safe:animate-[dashboard-enter_460ms_ease-out_both]"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-indigo-50 text-indigo-500 shadow-sm">
                              {entry.imageUrl ? (
                                <Image
                                  src={entry.imageUrl}
                                  alt={`${entry.categoryName} cable`}
                                  fill
                                  unoptimized
                                  sizes="48px"
                                  className="object-cover transition duration-300 group-hover:scale-110"
                                />
                              ) : (
                                <Package size={19} />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-bold text-slate-900">
                                {entry.materialName} · {entry.categoryName}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-slate-500">
                                {entry.coreLabel ? `${entry.coreLabel} · ` : ""}
                                {entry.sizeMm} mm
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold shadow-sm transition duration-200 group-hover:scale-[1.03] ${tone}`}>
                            <span className="relative grid size-4 place-items-center">
                              <span className="absolute size-3 rounded-full bg-current opacity-20 motion-safe:animate-ping" />
                              <MovementIcon size={14} />
                            </span>
                            {presentation.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`block whitespace-nowrap text-sm font-bold tabular-nums ${quantityTone}`}>
                            {incoming ? "+" : outgoing ? "−" : ""}
                            {fmt(entry.quantityMeters)}
                          </span>
                          {incoming && entry.unitType === "BOX" && entry.quantityPieces > 0 && (
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {entry.quantityPieces.toLocaleString("en-IN")} boxes
                            </span>
                          )}
                          {incoming && entry.unitType !== "BOX" && (
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              Loose metres
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="whitespace-nowrap text-sm font-bold tabular-nums text-slate-900">
                            {fmt(entry.currentStockMeters)}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-slate-500">
                            current cable-size balance
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="block max-w-36 truncate text-xs font-semibold text-slate-700">
                            {entry.warehouseName}
                          </span>
                          <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-[10px] text-slate-500">
                            <Clock3 size={11} />
                            {formatDate(entry.createdAt)}
                          </span>
                          {entry.supplierName && incoming && (
                            <span className="mt-0.5 block max-w-36 truncate text-[10px] text-slate-500">
                              {entry.supplierName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {entry.saleId ? (
                            <Link
                              href={`/admin/sales/${entry.saleId}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-indigo-700 underline decoration-indigo-200 underline-offset-2 transition hover:text-indigo-900"
                            >
                              Invoice {entry.invoiceNumber ?? entry.referenceNumber ?? "details"}
                            </Link>
                          ) : (
                            <span className="block max-w-32 truncate font-mono text-[11px] text-slate-500">
                              {entry.referenceNumber ?? entry.unitCode}
                            </span>
                          )}
                          {entry.notes && (
                            <span className="mt-1 block max-w-40 truncate text-[10px] text-slate-400" title={entry.notes}>
                              {entry.notes}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {entry.canManageEntry ? (
                            <span className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                aria-label={`Edit ${entry.categoryName} stock entry`}
                                onClick={() => setEditingEntry(entry)}
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-100 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${entry.categoryName} stock entry`}
                                onClick={() => setDeletingEntry(entry)}
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              >
                                <Trash2 size={15} />
                              </button>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      </div>

      <div
        id="inventory-scrap-panel"
        role="tabpanel"
        aria-labelledby="inventory-scrap-tab"
        hidden={activeSection !== "scrap"}
        className="motion-safe:animate-[dashboard-enter_360ms_ease-out_both]"
      >
        {scrapContent}
      </div>

      {editingEntry && (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-inventory-entry-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Edit stock entry</p>
                <h2 id="edit-inventory-entry-title" className="mt-1 text-lg font-bold text-slate-900">
                  {editingEntry.materialName} · {editingEntry.categoryName}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingEntry.coreLabel ? `${editingEntry.coreLabel} · ` : ""}
                  {editingEntry.sizeMm} mm
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit dialog"
                onClick={() => setEditingEntry(null)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <DashboardActionForm action={updateInventoryEntry} className="mt-5 space-y-4">
              <input type="hidden" name="inventoryUnitId" value={editingEntry.inventoryUnitId} />
              <input type="hidden" name="quantityMode" value={editingEntry.unitType === "BOX" ? "boxes" : "loose"} />
              <label className="block text-sm font-semibold text-slate-700">
                {editingEntry.unitType === "BOX" ? "Number of boxes" : "Loose metres"}
                <input
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  name={editingEntry.unitType === "BOX" ? "boxCount" : "looseMeters"}
                  type="number"
                  min={editingEntry.unitType === "BOX" ? "1" : "0.001"}
                  max={editingEntry.unitType === "BOX" ? MAX_BOXES_PER_ENTRY : undefined}
                  step={editingEntry.unitType === "BOX" ? "1" : "0.001"}
                  defaultValue={editingEntry.unitType === "BOX" ? editingEntry.quantityPieces : editingEntry.quantityMeters}
                  required
                  onChange={(event) => {
                    const confirmation = event.currentTarget.form?.querySelector<HTMLInputElement>(
                      'input[name="confirmBoxBatch"]',
                    );
                    if (confirmation) confirmation.checked = false;
                  }}
                />
              </label>
              {editingEntry.unitType === "BOX" && (
                <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                  <input type="checkbox" name="confirmBoxBatch" value="yes" required className="mt-1 size-4 shrink-0 accent-amber-600" />
                  Confirm the box count and total metres for this single entry (1 box = 90 metres).
                </label>
              )}
              <label className="block text-sm font-semibold text-slate-700">
                Entry notes
                <textarea
                  name="notes"
                  maxLength={1000}
                  rows={3}
                  defaultValue={editingEntry.notes ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setEditingEntry(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700">
                  Save changes
                </button>
              </div>
            </DashboardActionForm>
          </section>
        </div>
      )}

      {deletingEntry && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-inventory-entry-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600">Delete stock entry</p>
                <h2 id="delete-inventory-entry-title" className="mt-1 text-lg font-bold text-slate-900">
                  {deletingEntry.materialName} · {deletingEntry.categoryName}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  This removes the added stock entry and its original movement. Entries with sales history cannot be deleted.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close delete dialog"
                onClick={() => setDeletingEntry(null)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <DashboardActionForm action={deleteInventoryEntry} className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <input type="hidden" name="inventoryUnitId" value={deletingEntry.inventoryUnitId} />
              <button type="button" onClick={() => setDeletingEntry(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700">
                Delete entry
              </button>
            </DashboardActionForm>
          </section>
        </div>
      )}
    </div>
  );
}

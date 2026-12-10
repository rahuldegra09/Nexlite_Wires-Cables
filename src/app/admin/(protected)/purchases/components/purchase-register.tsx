
"use client";

import React, { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminPageHeader from "@/components/admin/layout/admin-page-header";
import AnimatedNumber from "@/components/admin/animated-number";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import {
  Plus, Search, X, Package, Pencil, Trash2, Layers,
  ShoppingCart, Wallet, Clock3, Download,
  ChevronLeft, ChevronRight, Loader2,
  CalendarDays, Check, ClipboardList, MapPin, ReceiptText, UserRound,
} from "lucide-react";

import {
  createPurchase,
  createPurchaseProduct,
  updatePurchaseProduct,
  archivePurchaseProduct,
  createPurchaseVariant,
  updatePurchaseVariant,
  archivePurchaseVariant,
} from "../actions";

type Variant = {
  id: string;
  label: string;
  unit: string;
  weightPerUnitKg: number | null;
};

type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  imageUrl: string | null;
  variants: Variant[];
};

type WireMaterial = {
  id: string;
  name: string;
  categories: Array<{
    id: string;
    name: string;
    configurations: Array<{
      id: string;
      coreLabel: string | null;
      sizes: Array<{ id: string; sizeMm: string }>;
    }>;
  }>;
};

type Party = {
  id: string;
  name: string;
  phone: string | null;
  gstNumber: string | null;
};

type Vendor = {
  id: string;
  name: string;
  phone: string | null;
  gstNumber: string | null;
};

type PurchaseItem = {
  id: string;
  materialType: string;
  variantLabel: string;
  quantity: number;
  unit: string;
  unitRate: number;
  lineTotal: number;
};

type Purchase = {
  id: string;
  purchaseDate: string;
  referenceNumber: string | null;
  purchaseType: string;
  partyName: string;
  partyPhone: string | null;
  partyGstin: string | null;
  paymentStatus: string;
  amountPaid: number;
  subtotal: number;
  notes: string | null;
  items: PurchaseItem[];
};

type Props = {
  purchases: Purchase[];
  products: Product[];
  wireMaterials: WireMaterial[];
  vendors: Vendor[];
  parties: Party[];
  mode: "overview" | "add-purchase";
  summary: {
    count: number;
    total: number;
    paid: number;
    pending: number;
    materialTotal: number;
  };
};

type DraftItem = {
  kind: "RAW" | "CABLE";
  purchaseProductVariantId: string;
  wireMaterialId: string;
  wireCategoryId: string;
  wireConfigurationId: string;
  wireSizeId: string;
  quantity: string;
  unitRate: string;
};

const input =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

const today = () => new Date().toISOString().slice(0, 10);

const blankItem = (variantId = ""): DraftItem => ({
  kind: "RAW",
  purchaseProductVariantId: variantId,
  wireMaterialId: "",
  wireCategoryId: "",
  wireConfigurationId: "",
  wireSizeId: "",
  quantity: "",
  unitRate: "",
});

function MaterialArtwork({
  product,
}: {
  product: Product;
}) {
  if (product.imageUrl) {
    return (
      <img
        src={product.imageUrl}
        alt={product.name}
        className="h-full w-full object-cover"
      />
    );
  }

  const name = product.name.toLowerCase();

  const artwork = name.includes("copper")
    ? "🟠"
    : name.includes("alu") || name.includes("aluminium")
      ? "⚙️"
      : name.includes("gi")
        ? "🔩"
        : name.includes("pvc")
          ? "🧵"
          : name.includes("xlpe")
            ? "🧶"
            : "📦";

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-50 to-teal-50 dark:from-slate-800 dark:to-teal-950">
      <span className="text-6xl drop-shadow-sm">{artwork}</span>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function PurchaseRegister({
  purchases,
  products,
  wireMaterials,
  vendors,
  parties,
  mode,
  summary,
}: Props) {
  const router = useRouter();
  const addPage = mode === "add-purchase";
  const [pending, startTransition] = useTransition();
  const purchaseSubmissionLock = useRef(false);
  const purchaseSubmissionId = useRef<string | null>(null);

  const [showCatalogue, setShowCatalogue] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [variantProductId, setVariantProductId] = useState("");
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [catalogueCategory, setCatalogueCategory] = useState("ALL");
  const [showProductForm, setShowProductForm] = useState(false);
  const [showVariantForm, setShowVariantForm] = useState(false);

  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productImage, setProductImage] = useState("");

  const [variantLabel, setVariantLabel] = useState("");
  const [variantUnit, setVariantUnit] = useState("");
  const [variantWeight, setVariantWeight] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [items, setItems] = useState<DraftItem[]>([
    blankItem(products[0]?.variants[0]?.id ?? ""),
  ]);

  const [purchaseDate, setPurchaseDate] = useState(today());
  const [referenceNumber, setReferenceNumber] = useState("");
  const [purchaseType, setPurchaseType] = useState("REGULAR");
  const [vendorId, setVendorId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyPhone, setPartyPhone] = useState("");
  const [partyGstin, setPartyGstin] = useState("");
  const [amountPaid, setAmountPaid] = useState("0");
  const [notes, setNotes] = useState("");

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category))].sort(),
    [products]
  );

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      `${product.name} ${product.category}`
        .toLowerCase()
        .includes(catalogueSearch.toLowerCase());

    const matchesCategory =
      catalogueCategory === "ALL" ||
      product.category === catalogueCategory;

    return matchesSearch && matchesCategory;
  });

  const allVariants = products.flatMap((product) =>
    product.variants.map((variant) => ({
      ...variant,
      productName: product.name,
      category: product.category,
    }))
  );

  const draftTotal = Number(
    items
      .reduce(
        (sum, item) =>
          sum + Number(item.quantity || 0) * Number(item.unitRate || 0),
        0
      )
      .toFixed(2)
  );

  const draftDue = Number(
    Math.max(0, draftTotal - Number(amountPaid || 0)).toFixed(2)
  );

  const draftStatus =
    draftTotal > 0 && draftDue <= 0
      ? "PAID"
      : draftTotal > 0 && Number(amountPaid) > 0
        ? "PARTIAL"
        : "UNPAID";
  const previewItems = items.map((item, index) => {
    const variant =
      item.kind === "RAW"
        ? allVariants.find(
            (candidate) => candidate.id === item.purchaseProductVariantId,
          )
        : undefined;
    const wireMaterial =
      item.kind === "CABLE"
        ? wireMaterials.find((material) => material.id === item.wireMaterialId)
        : undefined;
    const wireCategory = wireMaterial?.categories.find(
      (category) => category.id === item.wireCategoryId,
    );
    const wireConfiguration = wireCategory?.configurations.find(
      (configuration) => configuration.id === item.wireConfigurationId,
    );
    const wireSize = wireConfiguration?.sizes.find(
      (size) => size.id === item.wireSizeId,
    );
    const quantity = Number(item.quantity) || 0;
    const unitRate = Number(item.unitRate) || 0;

    return {
      id: `${item.kind === "CABLE" ? item.wireSizeId : item.purchaseProductVariantId || "item"}-${index}`,
      name:
        item.kind === "CABLE"
          ? [
              wireMaterial?.name,
              wireCategory?.name,
              wireConfiguration?.coreLabel || "Core not specified",
              wireSize ? `${wireSize.sizeMm} sq mm` : undefined,
            ]
              .filter(Boolean)
              .join(" · ") || `Cable ${index + 1} · Select details`
          : variant
            ? `${variant.productName} · ${variant.label}`
            : `Item ${index + 1} · Select material`,
      unit: item.kind === "CABLE" ? "m" : variant?.unit ?? "unit",
      quantity,
      unitRate,
      total: Number((quantity * unitRate).toFixed(2)),
      selected: item.kind === "CABLE" ? Boolean(wireSize) : Boolean(variant),
    };
  });
  const selectedVendor = vendors.find((vendor) => vendor.id === vendorId);
  const currentPartyName =
    purchaseType === "REGULAR" ? selectedVendor?.name ?? "" : partyName;
  const currentPartyPhone =
    purchaseType === "REGULAR" ? selectedVendor?.phone ?? "" : partyPhone;
  const currentPartyGstin =
    purchaseType === "REGULAR" ? selectedVendor?.gstNumber ?? "" : partyGstin;

  const filteredPurchases = purchases.filter((purchase) => {
    const value = [
      purchase.id,
      purchase.partyName,
      purchase.referenceNumber ?? "",
      ...purchase.items.map(
        (item) => `${item.materialType} ${item.variantLabel}`,
      ),
    ].join(" ").toLowerCase();

    const date = purchase.purchaseDate.slice(0, 10);

    return (
      (!search || value.includes(search.toLowerCase())) &&
      (status === "ALL" || purchase.paymentStatus === status) &&
      (!fromDate || date >= fromDate) &&
      (!toDate || date <= toDate)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredPurchases.length / 10));

  const visiblePurchases = filteredPurchases.slice(
    (page - 1) * 10,
    page * 10
  );

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, ...patch } : item
      )
    );
  }

  function selectItemMaterial(index: number, value: string) {
    const currentItem = items[index];
    if (!currentItem) return;

    if (value.startsWith("cable:")) {
      updateItem(index, {
        kind: "CABLE",
        purchaseProductVariantId: "",
        wireMaterialId: value.slice("cable:".length),
        wireCategoryId: "",
        wireConfigurationId: "",
        wireSizeId: "",
        quantity: "",
        unitRate: "",
      });
      return;
    }

    updateItem(index, {
      kind: "RAW",
      purchaseProductVariantId: value.startsWith("variant:")
        ? value.slice("variant:".length)
        : "",
      wireMaterialId: "",
      wireCategoryId: "",
      wireConfigurationId: "",
      wireSizeId: "",
      ...(currentItem.kind === "CABLE" ? { quantity: "", unitRate: "" } : {}),
    });
  }

  function selectCableCategory(index: number, wireCategoryId: string) {
    updateItem(index, {
      wireCategoryId,
      wireConfigurationId: "",
      wireSizeId: "",
      quantity: "",
      unitRate: "",
    });
  }

  function selectCableCore(index: number, wireConfigurationId: string) {
    updateItem(index, {
      wireConfigurationId,
      wireSizeId: "",
      quantity: "",
      unitRate: "",
    });
  }

  function resetProductForm() {
    setEditingProduct(null);
    setProductName("");
    setProductCategory("");
    setProductDescription("");
    setProductImage("");
    setShowProductForm(false);
  }

  function openProductEditor(product: Product) {
    setEditingProduct(product);
    setProductName(product.name);
    setProductCategory(product.category);
    setProductDescription(product.description ?? "");
    setProductImage(product.imageUrl ?? "");
    setShowProductForm(true);
  }

  function submitProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData();
    formData.set("name", productName);
    formData.set("category", productCategory);
    formData.set("description", productDescription);
    formData.set("imageUrl", productImage);

    startTransition(async () => {
      try {
        if (editingProduct) {
          formData.set("id", editingProduct.id);
          await updatePurchaseProduct(formData);
        } else {
          formData.set(
            "variantsJson",
            JSON.stringify([
              {
                label: "Standard",
                unit: variantUnit || "kg",
                weightPerUnitKg: null,
              },
            ])
          );
          await createPurchaseProduct(formData);
        }

        resetProductForm();
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to save product.",
        );
      }
    });
  }

  function openVariantEditor(product: Product, variant?: Variant) {
    setVariantProductId(product.id);
    setEditingVariant(variant ?? null);
    setVariantLabel(variant?.label ?? "");
    setVariantUnit(variant?.unit ?? "");
    setVariantWeight(
      variant?.weightPerUnitKg?.toString() ?? ""
    );
    setShowVariantForm(true);
  }

  function submitVariant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData();
    formData.set("purchaseProductId", variantProductId);
    formData.set("label", variantLabel);
    formData.set("unit", variantUnit);
    formData.set("weightPerUnitKg", variantWeight);

    startTransition(async () => {
      try {
        if (editingVariant) {
          formData.set("id", editingVariant.id);
          await updatePurchaseVariant(formData);
        } else {
          await createPurchaseVariant(formData);
        }

        setShowVariantForm(false);
        setEditingVariant(null);
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to save variant.",
        );
      }
    });
  }

  function archiveProduct(product: Product) {
    if (!confirm(`Archive ${product.name}? Existing purchase history will be kept.`)) {
      return;
    }

    startTransition(async () => {
      try {
        await archivePurchaseProduct(product.id);
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to archive product.",
        );
      }
    });
  }

  function archiveVariant(variant: Variant) {
    if (!confirm(`Archive variant "${variant.label}"?`)) return;

    startTransition(async () => {
      try {
        await archivePurchaseVariant(variant.id);
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to archive variant.",
        );
      }
    });
  }

  function exportCsv() {
    const rows = [
      ["Purchase Date", "Party", "Reference", "Material", "Variant",
        "Quantity", "Unit", "Rate", "Total", "Paid", "Status"],
    ];

    filteredPurchases.forEach((purchase) => {
      purchase.items.forEach((item) => {
        rows.push([
          purchase.purchaseDate,
          purchase.partyName,
          purchase.referenceNumber ?? "",
          item.materialType,
          item.variantLabel,
          String(item.quantity),
          item.unit,
          String(item.unitRate),
          String(item.lineTotal),
          String(purchase.amountPaid),
          purchase.paymentStatus,
        ]);
      });
    });

    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\ufeff", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nexlite-purchase-register.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function submitPurchase(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (purchaseSubmissionLock.current) return;
    purchaseSubmissionLock.current = true;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const submissionId =
      purchaseSubmissionId.current ?? window.crypto.randomUUID();
    purchaseSubmissionId.current = submissionId;
    formData.set("_submissionId", submissionId);

    formData.set(
      "itemsJson",
      JSON.stringify(
      items.map((item) => ({
        kind: item.kind,
        purchaseProductVariantId: item.purchaseProductVariantId,
        wireSizeId: item.wireSizeId,
        quantity: Number(item.quantity),
        unitRate: Number(item.unitRate),
      }))
      )
    );

    startTransition(async () => {
      try {
        await createPurchase(formData);
        purchaseSubmissionId.current = null;
        router.push("/admin/purchases");
        setItems([blankItem(products[0]?.variants[0]?.id ?? "")]);
        setVendorId("");
        setPartyName("");
        setPartyPhone("");
        setPartyGstin("");
        setReferenceNumber("");
        setAmountPaid("0");
        setNotes("");
        router.refresh();
      } catch (error) {
        notifyAdminError(
          error instanceof Error ? error.message : "Unable to save purchase.",
        );
      } finally {
        purchaseSubmissionLock.current = false;
      }
    });
  }

  return (
    <div className="admin-page-content space-y-6 px-1 sm:px-2">
      <AdminPageHeader
        title={addPage ? "Add Purchase" : "All Purchases"}
        description={addPage ? "Record materials received from a vendor or local receipt." : "Manage purchase entries, vendors, and payments."}
        addHref="/admin/purchases/add-purchase"
        addLabel="Add New Purchase"
        addDisabled={allVariants.length === 0 && wireMaterials.length === 0}
        backHref={addPage ? "/admin/purchases" : undefined}
        tone="teal"
      />

      {!addPage && (
      <>
      {/* SUMMARY */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Purchases"
          value={<AnimatedNumber value={summary.count} />}
          subtitle="Recorded entries"
          icon={<ShoppingCart size={20} />}
          tone="teal"
        />
        <SummaryCard
          title="Total Amount"
          value={
            <AnimatedNumber
              value={summary.total}
              currency="INR"
              maximumFractionDigits={2}
            />
          }
          subtitle="Recorded purchase value"
          icon={<Wallet size={20} />}
          tone="blue"
        />
        <SummaryCard
          title="Pending Payments"
          value={
            <AnimatedNumber
              value={summary.pending}
              currency="INR"
              maximumFractionDigits={2}
            />
          }
          subtitle={`Paid: ${money(summary.paid)}`}
          icon={<Clock3 size={20} />}
          tone="amber"
        />
        <SummaryCard
          title="Material Purchases"
          value={
            <AnimatedNumber
              value={summary.materialTotal}
              currency="INR"
              maximumFractionDigits={2}
            />
          }
          subtitle="Across all catalogue materials"
          icon={<Layers size={20} />}
          tone="violet"
        />
      </section>
      </>
      )}

      {!addPage && (
      <>
      {/* PURCHASE ACTION */}
      

      {/* PURCHASE HISTORY */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search purchases, parties or materials..."
              className={`${input} pl-9`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="ALL">All statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partially paid</option>
              <option value="UNPAID">Pending</option>
            </select>
            <button
              type="button"
              onClick={exportCsv}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Purchase</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Party</th>
                <th className="px-4 py-3">Materials</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {visiblePurchases.map((purchase, index) => {
                const due = Math.max(0, purchase.subtotal - purchase.amountPaid);
                const expanded = expandedId === purchase.id;

                return (
                  <React.Fragment key={purchase.id}>
                    <tr className="border-t border-slate-100 hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(expanded ? null : purchase.id)
                          }
                          className="font-semibold text-teal-700"
                        >
                          #PUR{String((page - 1) * 10 + index + 1).padStart(5, "0")}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                        {new Date(purchase.purchaseDate).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-700">{purchase.partyName}</p>
                        <p className="text-[10px] text-slate-400">
                          {purchase.purchaseType === "LOCAL_RECEIPT"
                            ? "Local receipt"
                            : "Regular purchase"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex max-w-64 flex-wrap gap-1">
                          {[...new Set(purchase.items.map((item) => item.materialType))]
                            .map((name) => (
                              <span
                                key={name}
                                className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-700"
                              >
                                {name}
                              </span>
                            ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold">
                        {money(purchase.subtotal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {money(purchase.amountPaid)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {due > 0 ? money(due) : "—"}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          purchase.paymentStatus === "PAID"
                            ? "bg-teal-50 text-teal-700"
                            : purchase.paymentStatus === "PARTIAL"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-amber-50 text-amber-700"
                        }`}>
                          {purchase.paymentStatus}
                        </span>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-slate-50">
                        <td colSpan={8} className="px-5 py-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                              <span>{purchase.partyName}</span>
                              <span>{purchase.referenceNumber ?? "No reference"}</span>
                            </div>
                            {purchase.items.map((item) => (
                              <div key={item.id} className="flex flex-wrap justify-between gap-3 border-b border-slate-200 py-2 text-xs">
                                <span className="font-semibold text-slate-700">
                                  {item.materialType} {item.variantLabel}
                                </span>
                                <span className="text-slate-500">
                                  {item.quantity} {item.unit} × {money(item.unitRate)}
                                </span>
                                <strong>{money(item.lineTotal)}</strong>
                              </div>
                            ))}
                            {purchase.notes && (
                              <p className="pt-1 text-xs text-slate-500">
                                Notes: {purchase.notes}
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {visiblePurchases.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-sm text-slate-400">
                    No purchase records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
          <p className="text-xs text-slate-500">
            {filteredPurchases.length} purchase record(s)
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-lg border p-2 disabled:opacity-30"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-xs text-slate-600">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              className="rounded-lg border p-2 disabled:opacity-30"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>
      </>
      )}

      {/* CATALOGUE MODAL */}
      {showCatalogue && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-2 backdrop-blur-sm sm:p-5">
          <section className="catalogue-modal flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
                  Inventory setup
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-800">
                  Catalogue
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Manage materials, categories and purchase variants.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogue(false)}
                className="rounded-full bg-slate-100 p-2.5 text-slate-500 hover:bg-slate-200"
              >
                <X size={19} />
              </button>
            </header>

            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={catalogueSearch}
                  onChange={(event) => setCatalogueSearch(event.target.value)}
                  placeholder="Search raw materials..."
                  className={`${input} pl-9`}
                />
              </div>
              <select
                value={catalogueCategory}
                onChange={(event) => setCatalogueCategory(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="ALL">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  resetProductForm();
                  setShowProductForm(true);
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus size={16} /> Add Material
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              {showProductForm && (
                <form
                  onSubmit={submitProduct}
                  className="mb-5 grid gap-3 rounded-2xl border border-teal-100 bg-teal-50/50 p-4 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2 flex items-center justify-between">
                    <h3 className="font-bold text-slate-800">
                      {editingProduct ? "Edit material" : "New material"}
                    </h3>
                    <button type="button" onClick={resetProductForm}>
                      <X size={17} />
                    </button>
                  </div>

                  <Field label="Material name">
                    <input required value={productName} onChange={(event) => setProductName(event.target.value)} className={input} placeholder="e.g. Copper Rod" />
                  </Field>
                  <Field label="Category">
                    <input required list="material-categories" value={productCategory} onChange={(event) => setProductCategory(event.target.value)} className={input} placeholder="e.g. Copper Kg" />
                    <datalist id="material-categories">
                      {categories.map((category) => <option key={category} value={category} />)}
                    </datalist>
                  </Field>
                  <Field label="Description">
                    <input value={productDescription} onChange={(event) => setProductDescription(event.target.value)} className={input} placeholder="Optional description" />
                  </Field>
                  <Field label="Image URL (optional)">
                    <input value={productImage} onChange={(event) => setProductImage(event.target.value)} className={input} placeholder="https://..." />
                  </Field>

                  {!editingProduct && (
                    <div className="sm:col-span-2">
                      <p className="mb-2 text-xs text-slate-500">
                        A Standard variant will be created initially. You can add additional variants after saving.
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <button type="button" onClick={resetProductForm} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
                    <button disabled={pending} className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      {pending ? "Saving..." : "Save Material"}
                    </button>
                  </div>
                </form>
              )}

              {showVariantForm && (
                <form
                  onSubmit={submitVariant}
                  className="mb-5 grid gap-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-3"
                >
                  <div className="sm:col-span-3 flex items-center justify-between">
                    <h3 className="font-bold text-slate-800">
                      {editingVariant ? "Edit variant" : "Add variant"}
                    </h3>
                    <button type="button" onClick={() => setShowVariantForm(false)}>
                      <X size={17} />
                    </button>
                  </div>
                  <Field label="Variant label">
                    <input required value={variantLabel} onChange={(event) => setVariantLabel(event.target.value)} className={input} placeholder="e.g. 25 kg Bag" />
                  </Field>
                  <Field label="Purchase unit">
                    <input required list="purchase-units" value={variantUnit} onChange={(event) => setVariantUnit(event.target.value)} className={input} placeholder="e.g. BAG, KG, NOS" />
                    <datalist id="purchase-units">
                      {allVariants.map((variant) => <option key={variant.id} value={variant.unit} />)}
                    </datalist>
                  </Field>
                  <Field label="Weight per unit in KG (optional)">
                    <input type="number" min="0.001" step="0.001" value={variantWeight} onChange={(event) => setVariantWeight(event.target.value)} className={input} placeholder="e.g. 25" />
                  </Field>
                  <div className="flex justify-end gap-2 sm:col-span-3">
                    <button type="button" onClick={() => setShowVariantForm(false)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
                    <button disabled={pending} className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      {pending ? "Saving..." : "Save Variant"}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((product) => (
                  <article key={product.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl">
                    <div className="relative h-36 overflow-hidden">
                      <MaterialArtwork product={product} />
                      <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold text-teal-700 shadow-sm">
                        {product.category}
                      </span>
                    </div>

                    <div className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-800">{product.name}</h3>
                          {product.description && (
                            <p className="mt-1 text-xs text-slate-400">{product.description}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" title="Edit material" onClick={() => openProductEditor(product)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-teal-700">
                            <Pencil size={15} />
                          </button>
                          <button type="button" title="Archive material" onClick={() => archiveProduct(product)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Purchase variants
                          </span>
                          <button
                            type="button"
                            onClick={() => openVariantEditor(product)}
                            className="flex items-center gap-1 text-[10px] font-bold text-teal-700"
                          >
                            <Plus size={12} /> Add
                          </button>
                        </div>

                        {product.variants.map((variant) => (
                          <div key={variant.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-700">{variant.label}</p>
                              <p className="text-[10px] text-slate-400">
                                {variant.unit}
                                {variant.weightPerUnitKg ? ` · ${variant.weightPerUnitKg} kg` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <button type="button" onClick={() => openVariantEditor(product, variant)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-teal-700">
                                <Pencil size={13} />
                              </button>
                              <button type="button" onClick={() => archiveVariant(variant)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-red-600">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))}

                        {product.variants.length === 0 && (
                          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                            No active variants. Add a variant to use this material in purchases.
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {filteredProducts.length === 0 && (
                <div className="py-16 text-center">
                  <Package size={35} className="mx-auto mb-3 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-600">No materials found</p>
                  <p className="mt-1 text-xs text-slate-400">Add a material or change your search.</p>
                </div>
              )}
            </div>

            <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-400 sm:px-6">
              <span>{products.length} active materials</span>
              <button type="button" onClick={() => setShowCatalogue(false)} className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white">
                Done
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* PURCHASE FORM */}
      {addPage && (
        <div className="w-full">
            <form onSubmit={submitPurchase} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="order-2 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/90 sm:p-6 xl:order-1">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700 dark:text-teal-300">Purchase entry · Step 1</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Party and purchase details</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Purchase date">
                  <input required type="date" name="purchaseDate" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} className={input} />
                </Field>
                <Field label="Reference number (optional)">
                  <input name="referenceNumber" value={referenceNumber} onChange={(event) => setReferenceNumber(event.target.value)} className={input} placeholder="Enter reference" />
                </Field>
                <Field label="Purchase source">
                  <select
                    name="purchaseType"
                    value={purchaseType}
                    onChange={(event) => {
                      setPurchaseType(event.target.value);
                      setVendorId("");
                      setPartyName("");
                      setPartyPhone("");
                      setPartyGstin("");
                    }}
                    className={input}
                  >
                    <option value="REGULAR">Regular purchase</option>
                    <option value="LOCAL_RECEIPT">Local receipt</option>
                  </select>
                </Field>
                {purchaseType === "REGULAR" ? (
                  <>
                    <Field label="Vendor">
                      <select
                        required
                        name="vendorId"
                        value={vendorId}
                        onChange={(event) => setVendorId(event.target.value)}
                        className={input}
                      >
                        <option value="">Select vendor</option>
                        {vendors.map((vendor) => (
                          <option key={vendor.id} value={vendor.id}>
                            {vendor.name}
                          </option>
                        ))}
                      </select>
                      <Link
                        href="/admin/purchases/catalogue"
                        className="mt-1 inline-block text-[10px] font-semibold text-teal-700 hover:underline"
                      >
                        Manage vendors in Catalogue
                      </Link>
                      {vendors.length === 0 && (
                        <p className="mt-1 text-[10px] text-amber-700">
                          Add a vendor in the purchase catalogue before recording a regular purchase.
                        </p>
                      )}
                    </Field>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 sm:col-span-2">
                      <p className="font-semibold text-slate-800">
                        {selectedVendor?.name ?? "Vendor details"}
                      </p>
                      <p className="mt-1">
                        {selectedVendor?.phone ?? "Phone not set"}
                        {" · "}
                        {selectedVendor?.gstNumber ?? "GST number not set"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <Field label="Local receipt name">
                      <input
                        required
                        name="partyName"
                        list="purchase-parties"
                        value={partyName}
                        onChange={(event) => {
                          setPartyName(event.target.value);
                          const match = parties.find(
                            (party) => party.name === event.target.value,
                          );
                          if (match) {
                            setPartyPhone(match.phone ?? "");
                            setPartyGstin(match.gstNumber ?? "");
                          }
                        }}
                        className={input}
                        placeholder="Enter or select party"
                      />
                      <datalist id="purchase-parties">
                        {parties.map((party) => (
                          <option key={party.id} value={party.name} />
                        ))}
                      </datalist>
                    </Field>
                    <Field label="Party phone (optional)">
                      <input
                        name="partyPhone"
                        value={partyPhone}
                        onChange={(event) => setPartyPhone(event.target.value)}
                        className={input}
                      />
                    </Field>
                    <Field label="GST number (optional)">
                      <input
                        name="partyGstin"
                        value={partyGstin}
                        onChange={(event) => setPartyGstin(event.target.value)}
                        className={input}
                      />
                    </Field>
                  </>
                )}
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700 dark:text-teal-300">Step 2 · Items</p>
                    <h3 className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-200">Purchase items</h3>
                  </div>
                  <button type="button" onClick={() => setItems((current) => [...current, blankItem(products[0]?.variants[0]?.id ?? "")])} className="flex items-center gap-1 text-xs font-semibold text-teal-700">
                    <Plus size={14} /> Add item
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item, index) => {
                    const selectedVariant =
                      item.kind === "RAW"
                        ? allVariants.find(
                            (variant) =>
                              variant.id === item.purchaseProductVariantId,
                          )
                        : undefined;
                    const selectedWireMaterial =
                      item.kind === "CABLE"
                        ? wireMaterials.find(
                            (material) => material.id === item.wireMaterialId,
                          )
                        : undefined;
                    const selectedWireCategory =
                      selectedWireMaterial?.categories.find(
                        (category) => category.id === item.wireCategoryId,
                      );
                    const selectedWireConfiguration =
                      selectedWireCategory?.configurations.find(
                        (configuration) =>
                          configuration.id === item.wireConfigurationId,
                      );
                    const quantityUnit =
                      item.kind === "CABLE" ? "m" : selectedVariant?.unit;

                    return (
                      <div key={index} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 lg:grid-cols-4">
                        <Field label="Raw material / variant">
                          <select
                            required
                            value={
                              item.kind === "CABLE"
                                ? `cable:${item.wireMaterialId}`
                                : item.purchaseProductVariantId
                                  ? `variant:${item.purchaseProductVariantId}`
                                  : ""
                            }
                            onChange={(event) =>
                              selectItemMaterial(index, event.target.value)
                            }
                            className={input}
                          >
                            <option value="">Select material</option>
                            {products.length > 0 && (
                              <optgroup label="Raw materials">
                                {products.map((product) =>
                                  product.variants.map((variant) => (
                                    <option
                                      key={variant.id}
                                      value={`variant:${variant.id}`}
                                    >
                                      {product.name} · {variant.label} ({variant.unit})
                                    </option>
                                  )),
                                )}
                              </optgroup>
                            )}
                            {wireMaterials.length > 0 && (
                              <optgroup label="Cable materials">
                                {wireMaterials.map((material) => (
                                  <option
                                    key={material.id}
                                    value={`cable:${material.id}`}
                                  >
                                    {material.name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                          {selectedVariant && (
                            <p className="mt-1 text-[10px] text-slate-400">
                              {selectedVariant.productName} · {selectedVariant.category}
                            </p>
                          )}
                        </Field>

                        {item.kind === "CABLE" && (
                          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3 lg:col-span-4">
                            <Field label="Cable category">
                              <select
                                required
                                value={item.wireCategoryId}
                                onChange={(event) =>
                                  selectCableCategory(index, event.target.value)
                                }
                                className={input}
                              >
                                <option value="">Select cable type</option>
                                {selectedWireMaterial?.categories.map(
                                  (category) => (
                                    <option key={category.id} value={category.id}>
                                      {category.name}
                                    </option>
                                  ),
                                )}
                              </select>
                            </Field>
                            <Field label="Core">
                              <select
                                required
                                disabled={!selectedWireCategory}
                                value={item.wireConfigurationId}
                                onChange={(event) =>
                                  selectCableCore(index, event.target.value)
                                }
                                className={input}
                              >
                                <option value="">Select core</option>
                                {selectedWireCategory?.configurations.map(
                                  (configuration) => (
                                    <option
                                      key={configuration.id}
                                      value={configuration.id}
                                    >
                                      {configuration.coreLabel ||
                                        "Core not specified"}
                                    </option>
                                  ),
                                )}
                              </select>
                            </Field>
                            <Field label="Size">
                              <select
                                required
                                disabled={!selectedWireConfiguration}
                                value={item.wireSizeId}
                                onChange={(event) =>
                                  updateItem(index, {
                                    wireSizeId: event.target.value,
                                    quantity: "",
                                    unitRate: "",
                                  })
                                }
                                className={input}
                              >
                                <option value="">Select size</option>
                                {selectedWireConfiguration?.sizes.map((size) => (
                                  <option key={size.id} value={size.id}>
                                    {size.sizeMm} sq mm
                                  </option>
                                ))}
                              </select>
                            </Field>
                          </div>
                        )}

                        <Field label={`Quantity${quantityUnit ? ` (${quantityUnit})` : ""}`}>
                          <input required type="number" min="0.001" step="0.001" value={item.quantity} onChange={(event) => updateItem(index, { quantity: event.target.value })} className={input} placeholder="0.000" />
                        </Field>

                        <Field label={`Rate per ${quantityUnit ?? "unit"} (₹)`}>
                          <input required type="number" min="0" step="0.01" value={item.unitRate} onChange={(event) => updateItem(index, { unitRate: event.target.value })} className={input} placeholder="0.00" />
                        </Field>

                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <p className="text-[10px] text-slate-400">Line total</p>
                            <p className="font-bold text-slate-800">
                              {money(Number(item.quantity || 0) * Number(item.unitRate || 0))}
                            </p>
                          </div>
                          {items.length > 1 && (
                            <button type="button" onClick={() => setItems((current) => current.filter((_, i) => i !== index))} className="rounded-lg p-2 text-red-500 hover:bg-red-50">
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount paid (₹)">
                  <input name="amountPaid" type="number" min="0" step="0.01" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} className={input} />
                </Field>
                <Field label="Payment status">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700">
                    {draftStatus}
                    <span className="ml-2 text-xs font-normal text-slate-400">Calculated automatically</span>
                  </div>
                </Field>
              </div>

              <Field label="Notes (optional)">
                <textarea name="notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className={input} placeholder="Additional purchase details..." />
              </Field>

              </div>

              <aside className="order-1 min-w-0 xl:sticky xl:top-24 xl:order-2">
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/20">
                  <div className="relative overflow-hidden bg-gradient-to-br from-teal-700 via-teal-600 to-cyan-600 p-5 text-white">
                    <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
                    <div className="relative flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-white/75"><ReceiptText size={16} /><span className="text-[10px] font-bold uppercase tracking-[0.2em]">Nexlite · Purchases</span></div>
                        <h2 className="mt-4 text-xl font-bold tracking-tight">Purchase entry preview</h2>
                        <p className="mt-1 text-xs text-white/75">Review the record before saving</p>
                      </div>
                      <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">Entry only</span>
                    </div>
                    <div className="relative mt-5 flex items-center justify-between border-t border-white/20 pt-3 text-xs">
                      <span className="text-white/75">Reference</span>
                      <span className="max-w-[60%] truncate font-semibold">{referenceNumber.trim() || "Optional · not an invoice"}</span>
                    </div>
                  </div>

                  <div className="space-y-5 p-4 sm:p-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Party</p>
                        <div className="mt-1.5 flex items-start gap-2">
                          <UserRound size={15} className="mt-0.5 shrink-0 text-teal-500" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{currentPartyName.trim() || (purchaseType === "LOCAL_RECEIPT" ? "Local receipt" : "Select vendor")}</p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{currentPartyPhone || currentPartyGstin || "No contact details"}</p>
                          </div>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Purchase date</p>
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"><CalendarDays size={13} className="text-teal-500" />{purchaseDate ? new Date(`${purchaseDate}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Select date"}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/80">
                      <div className="flex min-w-0 items-center gap-2">
                        <MapPin size={15} className="shrink-0 text-teal-500" />
                        <span className="text-slate-500 dark:text-slate-400">Entry type</span>
                      </div>
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{purchaseType === "LOCAL_RECEIPT" ? "Local receipt" : "Regular purchase"}</span>
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Materials</h3>
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">{items.length} {items.length === 1 ? "item" : "items"}</span>
                      </div>
                      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                        {previewItems.map((item) => (
                          <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-800/60">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className={`truncate text-xs font-semibold ${item.selected ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>{item.name}</p>
                                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{item.quantity || 0} {item.unit} × {money(item.unitRate)}</p>
                              </div>
                              <p className="shrink-0 text-xs font-bold text-slate-900 dark:text-white">{money(item.total)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-dashed border-slate-200 pt-4 text-xs dark:border-white/10">
                      <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Purchase total</span><span>{money(draftTotal)}</span></div>
                      <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900 dark:border-white/10 dark:text-white"><span>Recorded amount</span><span>{money(draftTotal)}</span></div>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Amount paid</span><span>{money(Number(amountPaid || 0))}</span></div>
                      <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-300"><span>Balance due</span><span>{money(draftDue)}</span></div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/80">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Payment status</span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        draftStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300"
                          : draftStatus === "PARTIAL"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
                            : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                      }`}>
                        {draftStatus === "PAID" && <Check size={12} />}
                        {draftStatus}
                      </span>
                    </div>

                    {notes.trim() && (
                      <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-3 dark:border-teal-400/15 dark:bg-teal-400/10">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">Entry note</p>
                        <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{notes}</p>
                      </div>
                    )}

                    <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-white/10">
                      <button
                        type="submit"
                        disabled={pending || (purchaseType === "REGULAR" && !vendorId) || items.some((item) => (item.kind === "CABLE" ? !item.wireSizeId : !item.purchaseProductVariantId) || Number(item.quantity) <= 0 || !item.quantity || Number(item.unitRate) < 0 || !item.unitRate) || draftTotal <= 0 || Number(amountPaid) < 0 || Number(amountPaid) > draftTotal}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition hover:-translate-y-0.5 hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                      >
                        {pending ? <Loader2 size={16} className="animate-spin" /> : <ClipboardList size={16} />}
                        {pending ? "Saving purchase entry…" : "Save purchase entry"}
                      </button>
                      <Link href="/admin/purchases" className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</Link>
                      <p className="px-1 pt-1 text-[10px] leading-4 text-slate-400 dark:text-slate-500">
                        This adds a purchase-register record only. No invoice is generated and inventory is not changed.
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </form>
        </div>
      )}

      <style jsx global>{`
        .catalogue-modal {
          animation: modalIn 220ms ease-out;
        }
        @keyframes modalIn {
          from { opacity: 0; transform: translateY(14px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .catalogue-modal { animation: none; }
        }
      `}</style>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon,
  tone,
}: {
  title: string;
  value: React.ReactNode;
  subtitle: string;
  icon: React.ReactNode;
  tone: "teal" | "blue" | "amber" | "violet";
}) {
  const toneClasses = {
    teal: "from-teal-600 to-teal-800 border-teal-500",
    blue: "from-blue-600 to-blue-800 border-blue-500",
    amber: "from-amber-600 to-amber-800 border-amber-500",
    violet: "from-violet-600 to-violet-800 border-violet-500",
  }[tone];

  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-4 text-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg ${toneClasses}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white text-white">
        {icon}
      </div>
      <p className="mt-3 text-xs text-white">
        {title}
      </p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-[10px] text-white">
        {subtitle}
      </p>
    </div>
  );
}

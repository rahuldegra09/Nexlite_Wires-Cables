 "use client";

import { useMemo, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Boxes, Check, ClipboardList, MapPin, PackageCheck, UserRound } from "lucide-react";
import AdminPageHeader from "@/components/admin/layout/admin-page-header";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import { manufactureStock, receiveStock } from "./actions";

type CatalogueSize = {
  id: string;
  materialName: string;
  categoryName: string;
  coreLabel: string | null;
  sizeMm: string;
};

type WarehouseOption = { id: string; name: string; code: string };
type SupplierOption = { id: string; name: string };

type Props = {
  catalogue: CatalogueSize[];
  warehouses: WarehouseOption[];
  suppliers: SupplierOption[];
  mode: "overview" | "add-stock";
  overview: ReactNode;
  emptyCatalogue: ReactNode;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";
const MAX_BOXES_PER_ENTRY = 11_111_111;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function StockSubmitButton({
  disabled,
  entryMode,
}: {
  disabled: boolean;
  entryMode: "manufacture" | "receive";
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
    >
      <Check size={17} />
      {pending
        ? "Saving stock..."
        : entryMode === "manufacture"
          ? "Add manufactured stock"
          : "Record supplier receipt"}
    </button>
  );
}

export default function InventoryEntryForms({ catalogue, warehouses, suppliers, mode, overview, emptyCatalogue }: Props) {
  const addPage = mode === "add-stock";
  const [entryMode, setEntryMode] = useState<"manufacture" | "receive">("manufacture");
  const [material, setMaterial] = useState("");
  const [category, setCategory] = useState("");
  const [core, setCore] = useState("");
  const [sizeId, setSizeId] = useState("");
  const [quantityMode, setQuantityMode] = useState<"boxes" | "loose">("boxes");
  const [boxCount, setBoxCount] = useState("1");
  const [confirmBoxBatch, setConfirmBoxBatch] = useState(false);
  const [looseMeters, setLooseMeters] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [stockNotes, setStockNotes] = useState("");

  const materials = useMemo(
    () => [...new Set(catalogue.map((item) => item.materialName))],
    [catalogue]
  );

  const categories = useMemo(
    () => [...new Set(catalogue.filter((item) => item.materialName === material).map((item) => item.categoryName))],
    [catalogue, material]
  );

  const categoryRows = useMemo(
    () => catalogue.filter((item) => item.materialName === material && item.categoryName === category),
    [catalogue, material, category]
  );

  const cores = useMemo(
    () => [...new Set(categoryRows.map((item) => item.coreLabel).filter((value): value is string => Boolean(value)))],
    [categoryRows]
  );

  const requiresCore = cores.length > 0;

  const availableSizes = useMemo(
    () => categoryRows.filter((item) => requiresCore ? item.coreLabel === core : !item.coreLabel),
    [categoryRows, requiresCore, core]
  );

  const selectedSize = availableSizes.find((item) => item.id === sizeId);
  const selectedWarehouse = warehouses[0];
  const selectedSupplier = suppliers.find((item) => item.id === supplierId);
  const boxes = quantityMode === "boxes" ? Math.max(0, Number(boxCount) || 0) : 0;
  const needsBoxBatchConfirmation = boxes > 1;
  const metres = quantityMode === "boxes" ? boxes * 90 : Math.max(0, Number(looseMeters) || 0);
  const quantityValid =
    quantityMode === "boxes"
      ? Number.isInteger(boxes) && boxes > 0 && boxes <= MAX_BOXES_PER_ENTRY
      : Number.isFinite(metres) && metres > 0;

  function resetAfterMaterial(value: string) {
    setMaterial(value);
    setCategory("");
    setCore("");
    setSizeId("");
  }

  function resetAfterCategory(value: string) {
    setCategory(value);
    setCore("");
    setSizeId("");
  }

  function resetAfterCore(value: string) {
    setCore(value);
    setSizeId("");
  }

  const activeAction = entryMode === "manufacture" ? manufactureStock : receiveStock;

  return (
    <>
      <AdminPageHeader
        title={addPage ? "Add Stock" : "Inventory"}
        description={addPage ? "Record newly manufactured stock or receive stock from a supplier." : "Monitor cable stock, material-wise quantities, core and size variations, and the flat movement ledger."}
        className="mb-5"
        addHref="/admin/inventory/add-stock"
        addLabel="Add Stock"
        backHref={addPage ? "/admin/inventory" : undefined}
      />
      {addPage && catalogue.length === 0 && emptyCatalogue}
      {addPage && (
        <div className="w-full">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex w-full rounded-xl bg-slate-100 p-1 sm:w-auto">
            <button type="button" onClick={() => setEntryMode("manufacture")} className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition sm:flex-none ${entryMode === "manufacture" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>
              Manufacture
            </button>
            <button type="button" onClick={() => setEntryMode("receive")} className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition sm:flex-none ${entryMode === "receive" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>
              Supplier receipt
            </button>
          </div>
          <span className="text-xs text-slate-500">Required fields are marked by the browser</span>
        </div>

      <DashboardActionForm action={activeAction} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 space-y-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/90 sm:p-6 xl:order-1">
        <div className="mb-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Stock entry · Step 1</p>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Product and quantity</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="1. Category / Material">
            <select className={inputClass} value={material} required onChange={(event) => resetAfterMaterial(event.target.value)}>
              <option value="">Select Copper or Aluminium</option>
              {materials.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </Field>

          <Field label="2. Wire / Cable type">
            <select className={inputClass} value={category} required disabled={!material} onChange={(event) => resetAfterCategory(event.target.value)}>
              <option value="">Select cable type</option>
              {categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </Field>

          {requiresCore && (
            <Field label="3. Core">
              <select className={inputClass} value={core} required disabled={!category} onChange={(event) => resetAfterCore(event.target.value)}>
                <option value="">Select core</option>
                {cores.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </Field>
          )}

          <Field label={`${requiresCore ? "4" : "3"}. Size (Sq mm)`}>
            <select className={inputClass} value={sizeId} required disabled={!category || (requiresCore && !core)} onChange={(event) => setSizeId(event.target.value)}>
              <option value="">Select size</option>
              {availableSizes.map((item) => (
                <option key={item.id} value={item.id}>{item.sizeMm} Sq mm</option>
              ))}
            </select>
          </Field>
        </div>

        <input type="hidden" name="wireSizeId" value={sizeId} />

        {selectedSize && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Selected product</p>
            <p className="mt-1 font-semibold text-slate-900">
              {selectedSize.materialName} <span className="text-slate-400">/</span> {selectedSize.categoryName}
              {selectedSize.coreLabel ? ` / ${selectedSize.coreLabel}` : ""}
              {" / "}{selectedSize.sizeMm} Sq mm
            </p>
          </div>
        )}

        <div className="border-t border-slate-100 pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">Stock quantity</h3>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">1 box = 90 metres</span>
          </div>

          <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-1">
            <button type="button" onClick={() => { setQuantityMode("boxes"); setConfirmBoxBatch(false); }} className={`rounded-lg px-4 py-2 text-sm font-medium ${quantityMode === "boxes" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>Boxes</button>
            <button type="button" onClick={() => setQuantityMode("loose")} className={`rounded-lg px-4 py-2 text-sm font-medium ${quantityMode === "loose" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>Loose metres</button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {quantityMode === "boxes" ? (
              <Field label="Number of boxes">
                <input className={inputClass} name="boxCount" type="number" min="1" max={MAX_BOXES_PER_ENTRY} step="1" required value={boxCount} onChange={(event) => { setBoxCount(event.target.value); setConfirmBoxBatch(false); }} />
              </Field>
            ) : (
              <Field label="Loose quantity (metres)">
                <input className={inputClass} name="looseMeters" type="number" min="0.001" step="0.001" required value={looseMeters} onChange={(event) => setLooseMeters(event.target.value)} placeholder="Enter metres" />
              </Field>
            )}

            <div className="flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-100">
              <MapPin size={17} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
              <span>
                {selectedWarehouse
                  ? <>Stock will be added to <strong>{selectedWarehouse.name}</strong>.</>
                  : "An active warehouse is required before stock can be added."}
              </span>
            </div>

            {entryMode === "receive" && (
              <Field label="Supplier (optional)">
                <select className={inputClass} name="supplierId" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                  <option value="">No supplier selected</option>
                  {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                </select>
              </Field>
            )}
          </div>

          {quantityMode === "boxes" && (
            <p className="mt-2 text-xs text-slate-500">
              All boxes in this submission are saved as one inventory entry.
            </p>
          )}

          {needsBoxBatchConfirmation && quantityMode === "boxes" && (
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950">
              <input
                type="checkbox"
                name="confirmBoxBatch"
                value="yes"
                required
                checked={confirmBoxBatch}
                onChange={(event) =>
                  setConfirmBoxBatch(event.target.checked)
                }
                className="mt-0.5 size-4 shrink-0 accent-amber-600"
              />
              <span className="text-sm leading-5">
                Confirm one stock entry with{" "}
                <strong>
                  {boxes} boxes totaling {metres.toLocaleString("en-IN")} metres
                </strong>
                .
              </span>
            </label>
          )}

          {quantityMode === "boxes" && <input type="hidden" name="quantityMode" value="boxes" />}
          {quantityMode === "loose" && <input type="hidden" name="quantityMode" value="loose" />}

        </div>

        <Field label="Notes (optional)">
          <textarea className={inputClass} name="notes" rows={3} maxLength={1000} value={stockNotes} onChange={(event) => setStockNotes(event.target.value)} placeholder={entryMode === "manufacture" ? "Batch number, production date or manufacturing notes..." : "Invoice number, supplier reference or receipt notes..."} />
        </Field>

        {warehouses.length === 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">Create an active warehouse before adding stock.</p>}

        </div>

        <aside className="order-1 min-w-0 xl:sticky xl:top-24 xl:order-2">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/20">
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-600 p-5 text-white">
              <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-white/75"><Boxes size={16} /><span className="text-[10px] font-bold uppercase tracking-[0.2em]">Nexlite · Inventory</span></div>
                  <h2 className="mt-4 text-xl font-bold tracking-tight">Stock entry preview</h2>
                  <p className="mt-1 text-xs text-white/75">Review the single entry before saving</p>
                </div>
                <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">Entry only</span>
              </div>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/80">
                <PackageCheck size={17} className="mt-0.5 shrink-0 text-indigo-500" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Stock item</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedSize
                      ? `${selectedSize.materialName} · ${selectedSize.categoryName}${selectedSize.coreLabel ? ` · ${selectedSize.coreLabel}` : ""} · ${selectedSize.sizeMm} Sq mm`
                      : "Select material, type, and size"}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Entry type</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{entryMode === "manufacture" ? "Manufactured stock" : "Supplier receipt"}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Quantity mode</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{quantityMode === "boxes" ? `One entry · ${boxes || 0} boxes × 90 m` : "One loose-metre entry"}</span>
                </div>
                {entryMode === "receive" && (
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Supplier</span>
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{selectedSupplier?.name || "Not selected"}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/80">
                  <MapPin size={15} className="shrink-0 text-indigo-500" />
                  <span className="text-slate-500 dark:text-slate-400">Destination</span>
                  <span className="ml-auto truncate font-semibold text-slate-800 dark:text-slate-100">{selectedWarehouse?.name || "No active warehouse"}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/80 p-4 dark:border-indigo-400/15 dark:bg-indigo-400/10">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Quantity to record</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{metres.toLocaleString("en-IN", { maximumFractionDigits: 3 })}<span className="ml-1 text-base font-semibold text-slate-500 dark:text-slate-400">m</span></p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300"><ClipboardList size={19} /></div>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {quantityMode === "boxes" ? `${boxes || 0} boxes in one entry · 1 box = 90 metres` : `${Number(looseMeters) || 0} loose metres in one entry`}
                </p>
              </div>

              {stockNotes.trim() && (
                <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Entry note</p>
                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{stockNotes}</p>
                </div>
              )}

              <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-white/10">
                <StockSubmitButton
                  disabled={
                    !selectedSize ||
                    !quantityValid ||
                    warehouses.length === 0 ||
                    (needsBoxBatchConfirmation && !confirmBoxBatch)
                  }
                  entryMode={entryMode}
                />
                <Link href="/admin/inventory" className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</Link>
                <p className="flex items-start gap-2 px-1 pt-1 text-[10px] leading-4 text-slate-400 dark:text-slate-500">
                  <UserRound size={13} className="mt-0.5 shrink-0" />
                  This creates one stock entry only. No invoice is generated.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </DashboardActionForm>
        </div>
      )}
      {!addPage && overview}
    </>
  );
}

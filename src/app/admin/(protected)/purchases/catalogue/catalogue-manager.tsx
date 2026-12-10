"use client";

import { useState } from "react";
import { Boxes, PackagePlus, Search, UsersRound } from "lucide-react";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import {
  createPurchaseProduct,
  setPurchaseProductActive,
  createPurchaseVariant,
  setPurchaseVariantActive,
  createPurchaseVendor,
  updatePurchaseVendor,
  deletePurchaseVendor,
} from "./actions";

type Variant = {
  id: string;
  label: string;
  unit: string;
  weightPerUnitKg: number | null;
  isActive: boolean;
};
type Product = {
  id: string;
  name: string;
  category: string;
  sortOrder: number;
  isActive: boolean;
  variants: Variant[];
};
type Vendor = {
  id: string;
  name: string;
  phone: string | null;
  gstNumber: string | null;
};
type CatalogueTab = "catalogue" | "vendors";

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100";
const button = "rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800";
const secondary = "rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50";

export default function CatalogueManager({
  products,
  vendors,
  initialTab,
  notice,
}: {
  products: Product[];
  vendors: Vendor[];
  initialTab: CatalogueTab;
  notice: string | null;
}) {
  const [activeTab, setActiveTab] = useState<CatalogueTab>(initialTab);
  const [showCreate, setShowCreate] = useState(false);
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [variantFor, setVariantFor] = useState<string | null>(null);
  const [variantRows, setVariantRows] = useState([{ label: "", unit: "", weight: "" }]);
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [catalogueStatus, setCatalogueStatus] = useState("ALL");
  const [vendorSearch, setVendorSearch] = useState("");

  const activeMaterials = products.filter((product) => product.isActive).length;
  const activeVariants = products.reduce(
    (count, product) =>
      count + product.variants.filter((variant) => variant.isActive).length,
    0,
  );
  const visibleProducts = products.filter((product) => {
    const query = catalogueSearch.trim().toLowerCase();
    const matchesQuery =
      !query ||
      [product.name, product.category, ...product.variants.map((variant) => variant.label)]
        .join(" ")
        .toLowerCase()
        .includes(query);
    const matchesStatus =
      catalogueStatus === "ALL" ||
      (catalogueStatus === "ACTIVE" && product.isActive) ||
      (catalogueStatus === "INACTIVE" && !product.isActive);
    return matchesQuery && matchesStatus;
  });
  const visibleVendors = vendors.filter((vendor) =>
    [vendor.name, vendor.phone, vendor.gstNumber]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(vendorSearch.trim().toLowerCase()),
  );

  function changeTab(tab: CatalogueTab) {
    setActiveTab(tab);
    setShowCreate(false);
    setShowVendorForm(false);
    setEditingVendorId(null);
  }

  return (
    <main className="min-h-screen space-y-6 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-teal-100/70 via-slate-50 to-white p-4 md:p-7">
      <header className="relative isolate overflow-hidden rounded-[2rem] border border-teal-900/10 bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 p-6 text-white shadow-xl shadow-teal-950/10 motion-safe:animate-[dashboard-enter_420ms_ease-out_both] md:p-8">
        <div className="pointer-events-none absolute -right-14 -top-20 -z-10 size-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 -z-10 size-64 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-300">Purchase management</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Catalogue</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">A focused workspace for purchase materials, variants, and vendor records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/admin/purchases" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white/90 backdrop-blur transition hover:border-white/30 hover:bg-white/10">Back to Purchases</a>
          <button
            type="button"
            onClick={() =>
              activeTab === "catalogue"
                ? setShowCreate((value) => !value)
                : setShowVendorForm((value) => !value)
            }
            className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-teal-950/20 transition duration-200 hover:-translate-y-0.5 hover:bg-teal-300"
          >
            {activeTab === "catalogue" ? <PackagePlus size={16} /> : <UsersRound size={16} />}
            {activeTab === "catalogue"
              ? showCreate ? "Close form" : "Add material"
              : showVendorForm ? "Close form" : "Add vendor"}
          </button>
        </div>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 motion-safe:animate-[dashboard-enter_320ms_ease-out_both]">
          {notice}
        </p>
      )}

      <div role="tablist" aria-label="Catalogue sections" className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-white/80 p-2 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:max-w-xl">
        <button
          type="button"
          role="tab"
          id="catalogue-tab"
          aria-selected={activeTab === "catalogue"}
          aria-controls="catalogue-panel"
          onClick={() => changeTab("catalogue")}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition duration-200 ${activeTab === "catalogue" ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15" : "text-slate-600 hover:bg-slate-100"}`}
        >
          <Boxes size={17} /> Catalogue <span className={`rounded-full px-2 py-0.5 text-xs ${activeTab === "catalogue" ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>{products.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="vendors-tab"
          aria-selected={activeTab === "vendors"}
          aria-controls="vendors-panel"
          onClick={() => changeTab("vendors")}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition duration-200 ${activeTab === "vendors" ? "bg-slate-900 text-white shadow-lg shadow-slate-900/15" : "text-slate-600 hover:bg-slate-100"}`}
        >
          <UsersRound size={17} /> Vendors <span className={`rounded-full px-2 py-0.5 text-xs ${activeTab === "vendors" ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>{vendors.length}</span>
        </button>
      </div>

      {activeTab === "vendors" && (
      <section id="vendors-panel" role="tabpanel" aria-labelledby="vendors-tab" className="overflow-hidden rounded-3xl border border-teal-100 bg-white/90 shadow-lg shadow-teal-950/5 motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900/90">
        <div className="h-1.5 bg-gradient-to-r from-teal-600 via-cyan-500 to-emerald-400" />
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 md:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Regular purchases</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Vendor directory</h2>
            <p className="mt-1 text-sm text-slate-500">Contact details here feed the regular-purchase vendor selector.</p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={vendorSearch}
              onChange={(event) => setVendorSearch(event.target.value)}
              className={`${field} pl-9`}
              placeholder="Search name, phone, or GST"
              aria-label="Search vendors"
            />
          </label>
        </div>

        {showVendorForm && (
          <DashboardActionForm
            action={createPurchaseVendor}
            className="mx-5 mb-5 grid gap-3 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/80 to-cyan-50/50 p-4 shadow-inner motion-safe:animate-[dashboard-enter_320ms_ease-out_both] md:mx-6 md:mb-6 md:grid-cols-[1.2fr_1fr_1fr_auto] dark:border-teal-950 dark:from-teal-950/30 dark:to-slate-900"
          >
            <input name="name" required maxLength={120} className={field} placeholder="Vendor name" />
            <input name="phone" maxLength={32} className={field} placeholder="Phone (optional)" />
            <input name="gstNumber" maxLength={32} className={field} placeholder="GST number (optional)" />
            <button className={`${button} transition hover:-translate-y-0.5 hover:shadow-md`}>Save vendor</button>
          </DashboardActionForm>
        )}

        {vendors.length === 0 ? (
          <p className="mx-5 mb-5 rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500 md:mx-6 md:mb-6">
            No vendors have been added yet. Add vendors here to select them for regular purchases.
          </p>
        ) : visibleVendors.length === 0 ? (
          <p className="mx-5 mb-5 rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500 md:mx-6 md:mb-6">
            No vendors match that search. Try another name, phone, or GST number.
          </p>
        ) : (
          <div className="grid gap-3 p-5 pt-0 sm:grid-cols-2 md:p-6 md:pt-0 xl:grid-cols-3">
            {visibleVendors.map((vendor, index) => (
              <article
                key={vendor.id}
                style={{ animationDelay: `${index * 45}ms` }}
                className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl motion-safe:animate-[dashboard-enter_420ms_ease-out_both] dark:border-slate-700 dark:bg-none dark:bg-slate-900 dark:hover:border-teal-700"
              >
                {editingVendorId === vendor.id ? (
                  <DashboardActionForm action={updatePurchaseVendor} className="space-y-3">
                    <input type="hidden" name="vendorId" value={vendor.id} />
                    <input name="name" required maxLength={120} defaultValue={vendor.name} className={field} aria-label="Vendor name" />
                    <input name="phone" maxLength={32} defaultValue={vendor.phone ?? ""} className={field} aria-label="Vendor phone" placeholder="Phone (optional)" />
                    <input name="gstNumber" maxLength={32} defaultValue={vendor.gstNumber ?? ""} className={field} aria-label="Vendor GST number" placeholder="GST number (optional)" />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingVendorId(null)} className={secondary}>Cancel</button>
                      <button className={button}>Save changes</button>
                    </div>
                  </DashboardActionForm>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">{vendor.name}</h3>
                      <p className="mt-1 text-xs text-slate-500">{vendor.phone || "Phone not set"}</p>
                      <p className="mt-1 text-xs text-slate-500">{vendor.gstNumber || "GST number not set"}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingVendorId(vendor.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-teal-300 hover:text-teal-800"
                      >
                        Modify
                      </button>
                      <DashboardActionForm
                        action={deletePurchaseVendor}
                        onSubmit={(event) => {
                          if (!window.confirm(`Delete vendor "${vendor.name}"? Existing purchase records will keep their saved vendor details.`)) {
                            event.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="vendorId" value={vendor.id} />
                        <button className="rounded-lg border border-rose-100 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50">
                          Delete
                        </button>
                      </DashboardActionForm>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      )}

      {activeTab === "catalogue" && (
      <div id="catalogue-panel" role="tabpanel" aria-labelledby="catalogue-tab" className="space-y-5 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Materials", value: products.length, detail: "Saved purchase items" },
          { label: "Active materials", value: activeMaterials, detail: "Available for purchase" },
          { label: "Active variants", value: activeVariants, detail: "Selectable purchase units" },
        ].map((item, index) => (
          <article
            key={item.label}
            style={{ animationDelay: `${index * 55}ms` }}
            className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg motion-safe:animate-[dashboard-enter_360ms_ease-out_both] dark:border-slate-800 dark:bg-slate-900/85"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={catalogueSearch}
            onChange={(event) => setCatalogueSearch(event.target.value)}
            className={`${field} pl-9`}
            placeholder="Search materials, categories, or variants"
            aria-label="Search catalogue materials"
          />
        </label>
        <label className="sr-only" htmlFor="catalogue-status">Filter materials by status</label>
        <select
          id="catalogue-status"
          value={catalogueStatus}
          onChange={(event) => setCatalogueStatus(event.target.value)}
          className={`${field} sm:w-48`}
        >
          <option value="ALL">All materials</option>
          <option value="ACTIVE">Active only</option>
          <option value="INACTIVE">Inactive only</option>
        </select>
      </section>

      {showCreate && (
        <section className="overflow-hidden rounded-3xl border border-teal-100 bg-white p-5 shadow-lg shadow-teal-950/5 motion-safe:animate-[dashboard-enter_360ms_ease-out_both]">
          <div className="mb-5 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><PackagePlus size={19} /></span>
            <div>
              <h2 className="font-bold text-slate-900">New material</h2>
              <p className="mt-1 text-xs text-slate-500">Add a material with its purchase units and optional weight conversions.</p>
            </div>
          </div>
          <DashboardActionForm action={createPurchaseProduct} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium text-slate-700">Material name
                <input name="name" required maxLength={120} placeholder="e.g. New compound" className={field}/>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700">Category / group
                <input name="category" required maxLength={80} placeholder="e.g. Polymer raw material" className={field}/>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700">Display order
                <input name="sortOrder" type="number" min="0" step="1" defaultValue="0" className={field}/>
              </label>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">Purchase units / variants</h3>
                <button type="button" className="text-sm font-semibold text-teal-700" onClick={() => setVariantRows((r) => [...r, {label:"",unit:"",weight:""}])}>+ Add variant</button>
              </div>
              <div className="space-y-2">
                {variantRows.map((row, index) => (
                  <div key={index} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                    <input name="variantLabel" required={index===0} value={row.label} onChange={(e)=>setVariantRows((rows)=>rows.map((v,i)=>i===index?{...v,label:e.target.value}:v))} placeholder="Variant label e.g. 25 kg Bag" className={field}/>
                    <input name="variantUnit" required={index===0} value={row.unit} onChange={(e)=>setVariantRows((rows)=>rows.map((v,i)=>i===index?{...v,unit:e.target.value}:v))} placeholder="Unit e.g. BAG, Kg, Nos." className={field}/>
                    <input name="variantWeight" type="number" min="0.001" step="0.001" value={row.weight} onChange={(e)=>setVariantRows((rows)=>rows.map((v,i)=>i===index?{...v,weight:e.target.value}:v))} placeholder="Weight per unit in kg (optional)" className={field}/>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">Weight is optional. Enter it when the variant represents a fixed-weight unit such as a bag.</p>
            </div>
            <div className="flex justify-end"><button className={button}>Save material and variants</button></div>
          </DashboardActionForm>
        </section>
      )}

      {products.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm sm:p-14">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-700"><Boxes size={25} /></span>
          <h2 className="mt-4 font-bold text-slate-900">Your catalogue is ready for its first material</h2>
          <p className="mt-1 text-sm text-slate-500">Add a material and its purchase units to make it available in Add Purchase.</p>
          <button type="button" onClick={() => setShowCreate(true)} className={`${button} mt-5`}>Add material</button>
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-800">No matching materials</p>
          <p className="mt-1 text-sm text-slate-500">Adjust your search or status filter to see more results.</p>
        </div>
      ) : (
        <section className="space-y-3">
          {visibleProducts.map((product, index) => (
            <article
              key={product.id}
              style={{ animationDelay: `${index * 45}ms` }}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-xl motion-safe:animate-[dashboard-enter_420ms_ease-out_both] md:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{product.name}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${product.isActive?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-500"}`}>{product.isActive?"Active":"Inactive"}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{product.category} · {product.variants.length} purchase units</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={()=>setVariantFor(variantFor===product.id?null:product.id)} className={secondary}>Add variant</button>
                  <DashboardActionForm action={setPurchaseProductActive}>
                    <input type="hidden" name="productId" value={product.id}/>
                    <input type="hidden" name="isActive" value={String(!product.isActive)}/>
                    <button className={secondary}>{product.isActive?"Deactivate":"Activate"}</button>
                  </DashboardActionForm>
                </div>
              </div>

              {variantFor===product.id && (
                <DashboardActionForm action={createPurchaseVariant} className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
                  <input type="hidden" name="productId" value={product.id}/>
                  <input name="label" required placeholder="Variant label" className={field}/>
                  <input name="unit" required placeholder="Unit label" className={field}/>
                  <input name="weightPerUnitKg" type="number" min="0.001" step="0.001" placeholder="Weight in kg (optional)" className={field}/>
                  <button className={button}>Save variant</button>
                </DashboardActionForm>
              )}

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs text-slate-400"><tr><th className="pb-2 font-medium">Variant</th><th className="pb-2 font-medium">Unit</th><th className="pb-2 font-medium">Weight / unit</th><th className="pb-2 font-medium">Status</th><th className="pb-2"/></tr></thead>
                  <tbody>
                    {product.variants.map((variant)=>(
                      <tr key={variant.id} className="border-t border-slate-100">
                        <td className="py-3 font-medium text-slate-800">{variant.label}</td>
                        <td className="py-3 text-slate-600">{variant.unit}</td>
                        <td className="py-3 text-slate-600">{variant.weightPerUnitKg===null?"—":`${variant.weightPerUnitKg} kg`}</td>
                        <td className="py-3"><span className={variant.isActive?"text-emerald-700":"text-slate-400"}>{variant.isActive?"Active":"Inactive"}</span></td>
                        <td className="py-3 text-right">
                          <DashboardActionForm action={setPurchaseVariantActive}>
                            <input type="hidden" name="variantId" value={variant.id}/>
                            <input type="hidden" name="isActive" value={String(!variant.isActive)}/>
                            <button className="text-xs font-semibold text-teal-700 hover:underline">{variant.isActive?"Deactivate":"Activate"}</button>
                          </DashboardActionForm>
                        </td>
                      </tr>
                    ))}
                    {product.variants.length===0 && <tr><td colSpan={5} className="py-5 text-center text-xs text-slate-400">No variants added yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </section>
      )}
      </div>
      )}
    </main>
  );
}

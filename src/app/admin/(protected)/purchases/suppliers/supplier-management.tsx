"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  createSupplier,
  updateSupplier,
  toggleSupplierStatus,
  deleteSupplier,
} from "./actions";
import {
  Building2,
  CircleUserRound,
  X,
  MapPin,
  Package,
  Save,
  User,
  Phone,
  Mail,
  ImageIcon,
  Hash,
  Search,
  Sparkles,
} from "lucide-react";
import IndiaLocationFields from "@/components/forms/india-location-fields";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import AnimatedNumber from "@/components/admin/animated-number";
type Material = {
  id: string;
  name: string;
};

type SupplierRecord = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  imageUrl: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  status: string;
  suppliedMaterials: {
    material: Material;
  }[];
};

function SupplierAvatar({
  name,
  imageUrl,
}: {
  name: string;
  imageUrl: string | null;
}) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-indigo-100 text-sm font-semibold text-indigo-700">
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={`${name} supplier`}
          width={44}
          height={44}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        initials || "S"
      )}
    </div>
  );
}

function Field({
  label,
  name,
  placeholder,
  defaultValue,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  placeholder?: string;
  defaultValue?: string | null;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-xs font-medium text-gray-600"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        defaultValue={defaultValue || ""}
        required={required}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}

function MaterialCheckboxes({
  materials,
  selectedIds = [],
  name = "materialIds",
}: {
  materials: Material[];
  selectedIds?: string[];
  name?: string;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-gray-600">
        Supplied materials
      </p>

      <div className="flex flex-wrap gap-3">
        {materials.map((material) => (
          <label
            key={material.id}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <input
              type="checkbox"
              name={name}
              value={material.id}
              defaultChecked={selectedIds.includes(material.id)}
              className="h-4 w-4 accent-indigo-600"
            />
            {material.name}
          </label>
        ))}
      </div>
    </div>
  );
}

export default function SupplierManagement({
  suppliers,
  materials,
}: {
  suppliers: SupplierRecord[];
  materials: Material[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  useEffect(() => {
    if (!showAddForm) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowAddForm(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [showAddForm]);
  const filteredSuppliers = useMemo(() => {
    const query = search.toLowerCase().trim();

    return suppliers.filter((supplier) => {
      const matchesSearch =
        !query ||
        supplier.name.toLowerCase().includes(query) ||
        (supplier.contactPerson || "").toLowerCase().includes(query) ||
        (supplier.phone || "").toLowerCase().includes(query) ||
        (supplier.email || "").toLowerCase().includes(query) ||
        (supplier.gstin || "").toLowerCase().includes(query) ||
        (supplier.city || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || supplier.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, statusFilter]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === "ACTIVE",
  ).length;

  const inactiveCount = suppliers.length - activeCount;

  return (
    <div className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-800 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-8 motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
        <div className="pointer-events-none absolute -right-10 -top-20 -z-10 size-64 rounded-full bg-violet-300/20 blur-2xl" />
        <div className="pointer-events-none absolute bottom-[-5rem] right-1/3 -z-10 size-48 rounded-full bg-indigo-300/20 blur-2xl" />
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-200">
              <Sparkles size={14} /> Purchases workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Supplier network</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">
              Manage your purchasing partners, supplied materials, and business details in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-800 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-50"
          >
            <span className="text-lg leading-none">+</span>
            Add supplier
          </button>
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-indigo-500 bg-gradient-to-br from-indigo-600 to-indigo-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Total Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
            <AnimatedNumber value={suppliers.length} />
          </p>
          <p className="mt-1 text-xs text-white">All registered suppliers</p>
        </div>

        <div className="rounded-2xl border border-emerald-500 bg-gradient-to-br from-emerald-600 to-emerald-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Active Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
            <AnimatedNumber value={activeCount} />
          </p>
          <p className="mt-1 text-xs text-white">Available for purchasing</p>
        </div>

        <div className="rounded-2xl border border-rose-500 bg-gradient-to-br from-rose-600 to-rose-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Inactive Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
            <AnimatedNumber value={inactiveCount} />
          </p>
          <p className="mt-1 text-xs text-white">Currently unavailable</p>
        </div>
      </div>

      {/* Add supplier form */}
      

{showAddForm && (
  <div
    className="supplier-modal-overlay fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-md sm:p-6"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        setShowAddForm(false);
      }
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-supplier-title"
      className="supplier-modal-panel relative my-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-slate-950/20"
    >
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-6 py-7 sm:px-8">
        <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 right-32 h-40 w-40 rounded-full bg-white/10" />

        <div className="relative flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-white/15 shadow-lg">
              <Building2 className="h-7 w-7 text-white" />
            </div>

            <div>
              <h2
                id="add-supplier-title"
                className="text-xl font-bold tracking-tight text-white sm:text-2xl"
              >
                Add New Supplier
              </h2>
              <p className="mt-1 text-sm text-indigo-100">
                Register a supplier and manage supplied materials.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm(false)}
            aria-label="Close popup"
            className="rounded-xl border border-white/20 bg-white/10 p-2 text-white transition hover:rotate-90 hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mt-6 flex items-center gap-2 text-xs font-medium text-indigo-100">
          <Building2 className="h-4 w-4" />
          Supplier registration
          <span className="text-white/50">/</span>
          <Package className="h-4 w-4" />
          Material preferences
        </div>
      </div>

      {/* Form */}
      <DashboardActionForm
        action={createSupplier}
        className="max-h-[72vh] overflow-y-auto"
      >
        <div className="space-y-7 p-6 sm:p-8">

          {/* Basic details */}
          <section>
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-5 w-5" />
              </div>

              <div>
                <h3 className="font-semibold text-slate-900">
                  Basic Information
                </h3>
                <p className="text-xs text-slate-500">
                  Enter the supplier&apos;s business details.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">

              {/* Supplier name */}
              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Supplier / Company Name *
                </label>

                <div className="relative">
                  <Building2 className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="name"
                    required
                    placeholder="e.g. ABC Electrical Industries"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              {/* Contact person */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Contact Person
                </label>

                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="contactPerson"
                    placeholder="Contact person's name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Mobile Number
                </label>

                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="phone"
                    type="tel"
                    placeholder="+91 XXXXX XXXXX"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Email Address
                </label>

                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="email"
                    type="email"
                    placeholder="Supplier email address"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  GSTIN
                </label>
                <input
                  name="gstin"
                  maxLength={15}
                  autoCapitalize="characters"
                  placeholder="15-character GSTIN"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm uppercase outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>

              {/* Image URL */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Supplier Image URL
                </label>

                <div className="relative">
                  <ImageIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="imageUrl"
                    type="url"
                    placeholder="Paste a public HTTPS image URL"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="border-t border-slate-100" />

          {/* Address */}
          <section>
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <MapPin className="h-5 w-5" />
              </div>

              <div>
                <h3 className="font-semibold text-slate-900">
                  Address Details
                </h3>
                <p className="text-xs text-slate-500">
                  Where is the supplier located?
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Full Address
                </label>

                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />

                  <textarea
                    name="address"
                    rows={2}
                    placeholder="Enter complete business address"
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              <IndiaLocationFields />

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Postal Code
                </label>

                <div className="relative">
                  <Hash className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                  <input
                    name="postalCode"
                    placeholder="302001"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="border-t border-slate-100" />

          {/* Material selection */}
          <section>
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <Package className="h-5 w-5" />
              </div>

              <div>
                <h3 className="font-semibold text-slate-900">
                  Supplied Materials
                </h3>
                <p className="text-xs text-slate-500">
                  Select the materials this supplier provides.
                </p>
              </div>
            </div>

            <MaterialCheckboxes materials={materials} />
          </section>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white/95 px-6 py-5 backdrop-blur sm:flex-row sm:justify-end sm:px-8 dark:border-slate-800 dark:bg-slate-950/95">
          <button
            type="button"
            onClick={() => setShowAddForm(false)}
            className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
          >
            <Save className="h-4 w-4" />
            Save Supplier
          </button>
        </div>
      </DashboardActionForm>
    </div>
  </div>
)}



      <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-slate-50/70 p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your suppliers</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredSuppliers.length} of {suppliers.length} profiles
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label className="relative min-w-0 flex-1 sm:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search suppliers…"
                aria-label="Search suppliers"
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-9 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter suppliers by status"
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 sm:w-36"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        {filteredSuppliers.length ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filteredSuppliers.map((supplier, index) => (
              <article
                key={supplier.id}
                className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg motion-safe:animate-[dashboard-enter_380ms_ease-out_both]"
                style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
              >
                <div className="flex items-start gap-3">
                  <SupplierAvatar name={supplier.name} imageUrl={supplier.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-bold text-slate-900">{supplier.name}</h3>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${supplier.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        <span className={`size-1.5 rounded-full ${supplier.status === "ACTIVE" ? "bg-emerald-500" : "bg-slate-400"}`} />
                        {supplier.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{supplier.contactPerson || "Supplier account"}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                  {supplier.phone && <p className="flex items-center gap-2 text-slate-600"><Phone size={14} className="shrink-0 text-indigo-500" />{supplier.phone}</p>}
                  {supplier.email && <p className="flex items-center gap-2 break-all text-slate-600"><Mail size={14} className="shrink-0 text-indigo-500" />{supplier.email}</p>}
                  {(supplier.city || supplier.state) && <p className="flex items-center gap-2 text-slate-600"><MapPin size={14} className="shrink-0 text-indigo-500" />{[supplier.city, supplier.state, supplier.postalCode].filter(Boolean).join(", ")}</p>}
                  {supplier.gstin && <p className="rounded-lg bg-violet-50 px-2.5 py-2 font-semibold tracking-wide text-violet-700">GSTIN · {supplier.gstin}</p>}
                  {!supplier.phone && !supplier.email && !supplier.city && !supplier.state && !supplier.gstin && <p className="text-slate-400">No contact or billing details added yet.</p>}
                </div>

                <div className="mt-4 min-h-8 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {supplier.suppliedMaterials.map(({ material }) => (
                      <span key={material.id} className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                        {material.name}
                      </span>
                    ))}
                    {supplier.suppliedMaterials.length === 0 && <span className="text-xs text-slate-400">No materials assigned</span>}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <DashboardActionForm action={toggleSupplierStatus}>
                    <input type="hidden" name="id" value={supplier.id} />
                    <input type="hidden" name="status" value={supplier.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"} />
                    <button type="submit" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                      {supplier.status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>
                  </DashboardActionForm>
                  <details className="relative">
                    <summary className="cursor-pointer list-none rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100">Edit</summary>
                    <div
                      className="fixed inset-0 z-[110] overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
                      onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                        }
                      }}
                    >
                      <div className="mx-auto my-8 max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7 motion-safe:animate-[dashboard-enter_220ms_ease-out_both]">
                        <div className="mb-6 flex items-center justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-bold text-slate-900">Edit supplier</h3>
                            <p className="mt-1 text-sm text-slate-500">Update {supplier.name}</p>
                          </div>
                          <button
                            type="button"
                            onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                          >
                            Close
                          </button>
                        </div>
                        <DashboardActionForm action={updateSupplier} className="space-y-5">
                          <input type="hidden" name="id" value={supplier.id} />
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Supplier name *" name="name" defaultValue={supplier.name} required />
                            <Field label="Contact person" name="contactPerson" defaultValue={supplier.contactPerson} />
                            <Field label="Mobile number" name="phone" defaultValue={supplier.phone} type="tel" />
                            <Field label="Email address" name="email" defaultValue={supplier.email} type="email" />
                            <Field label="Image URL" name="imageUrl" defaultValue={supplier.imageUrl} type="url" />
                            <Field label="GSTIN" name="gstin" defaultValue={supplier.gstin} />
                            <div className="sm:col-span-2"><Field label="Address" name="address" defaultValue={supplier.address} /></div>
                            <IndiaLocationFields defaultCity={supplier.city} defaultState={supplier.state} />
                            <Field label="Postal code" name="postalCode" defaultValue={supplier.postalCode} />
                          </div>
                          <MaterialCheckboxes materials={materials} selectedIds={supplier.suppliedMaterials.map(({ material }) => material.id)} />
                          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                            <button type="button" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700">Save changes</button>
                          </div>
                        </DashboardActionForm>
                      </div>
                    </div>
                  </details>
                  <DashboardActionForm
                    action={deleteSupplier}
                    onSubmit={(event) => {
                      if (!window.confirm(`Delete ${supplier.name}? This cannot be undone.`)) event.preventDefault();
                    }}
                  >
                    <input type="hidden" name="id" value={supplier.id} />
                    <button type="submit" className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50">Delete</button>
                  </DashboardActionForm>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
            <CircleUserRound className="mx-auto size-9 text-indigo-300" />
            <p className="mt-3 font-semibold text-slate-800">
              {suppliers.length ? "No matching suppliers" : "Your supplier network is ready"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              {suppliers.length ? "Try another search or status filter." : "Add a supplier profile to keep purchasing details organized."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

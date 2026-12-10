"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createSupplier,
  updateSupplier,
  toggleSupplierStatus,
  deleteSupplier,
} from "./actions";
import {
  Building2,
  X,
  MapPin,
  Package,
  Save,
  User,
  Phone,
  Mail,
  ImageIcon,
  Hash,
} from "lucide-react";
import IndiaLocationFields from "@/components/forms/india-location-fields";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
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
        <img
          src={imageUrl}
          alt={`${name} supplier`}
          className="h-full w-full object-cover"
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
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Business Directory</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900">
            Suppliers
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage supplier profiles, contact information and materials.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-indigo-600/30 active:translate-y-0"
        >
          <span className="text-lg leading-none">+</span>
          Add Supplier
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-indigo-500 bg-gradient-to-br from-indigo-600 to-indigo-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Total Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white">
            {suppliers.length}
          </p>
          <p className="mt-1 text-xs text-white">All registered suppliers</p>
        </div>

        <div className="rounded-2xl border border-emerald-500 bg-gradient-to-br from-emerald-600 to-emerald-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Active Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-white">Available for purchasing</p>
        </div>

        <div className="rounded-2xl border border-rose-500 bg-gradient-to-br from-rose-600 to-rose-800 p-5 text-white shadow-sm">
          <p className="text-sm text-white">Inactive Suppliers</p>
          <p className="mt-2 text-3xl font-semibold text-white">
            {inactiveCount}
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



      {/* Search and filter */}
      <section className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            ⌕
          </span>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search suppliers, mobile, contact or city..."
            className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
        >
          <option value="ALL">All Suppliers</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </section>

      {/* Supplier table */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">All Suppliers</h2>
            <p className="mt-1 text-xs text-gray-500">
              Showing {filteredSuppliers.length} of {suppliers.length} suppliers
            </p>
          </div>

          <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600">
            Supplier Directory
          </span>
        </div>

        <div className="max-h-[650px] overflow-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-4 font-medium">Supplier</th>
                <th className="px-5 py-4 font-medium">Contact</th>
                <th className="px-5 py-4 font-medium">Address</th>
                <th className="px-5 py-4 font-medium">Materials</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 text-right font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredSuppliers.map((supplier) => (
                <tr
                  key={supplier.id}
                  className="align-top transition hover:bg-gray-50/70"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <SupplierAvatar
                        name={supplier.name}
                        imageUrl={supplier.imageUrl}
                      />

                      <div>
                        <p className="font-semibold text-gray-900">
                          {supplier.name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {supplier.gstin || supplier.email || "No GSTIN or email"}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-medium text-gray-800">
                      {supplier.contactPerson || "—"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {supplier.phone || "No mobile number"}
                      {supplier.gstin ? ` · GSTIN ${supplier.gstin}` : ""}
                    </p>
                  </td>

                  <td className="max-w-[220px] px-5 py-4 text-gray-600">
                    <p>{supplier.address || "—"}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {[supplier.city, supplier.state, supplier.postalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex max-w-[180px] flex-wrap gap-1.5">
                      {supplier.suppliedMaterials.map(({ material }) => (
                        <span
                          key={material.id}
                          className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700"
                        >
                          {material.name}
                        </span>
                      ))}

                      {supplier.suppliedMaterials.length === 0 && (
                        <span className="text-xs text-gray-400">
                          Not assigned
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                        supplier.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          supplier.status === "ACTIVE"
                            ? "bg-emerald-500"
                            : "bg-gray-400"
                        }`}
                      />
                      {supplier.status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <DashboardActionForm action={toggleSupplierStatus}>
                        <input type="hidden" name="id" value={supplier.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={
                            supplier.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
                          }
                        />

                        <button
                          type="submit"
                          className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100"
                        >
                          {supplier.status === "ACTIVE"
                            ? "Deactivate"
                            : "Activate"}
                        </button>
                      </DashboardActionForm>

                      <details className="relative">
                        <summary className="cursor-pointer list-none rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100">
                          Edit
                        </summary>

                        <div className="fixed inset-0 z-40 overflow-y-auto bg-black/30 p-4 backdrop-blur-[2px]">
                          <div className="mx-auto my-8 max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
                            <div className="mb-6 flex items-center justify-between">
                              <div>
                                <h3 className="text-lg font-semibold text-gray-900">
                                  Edit Supplier
                                </h3>
                                <p className="mt-1 text-sm text-gray-500">
                                  Update {supplier.name}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(event) => {
                                  const details =
                                    event.currentTarget.closest("details");
                                  details?.removeAttribute("open");
                                }}
                                className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-100"
                              >
                                Close
                              </button>
                            </div>

                            <DashboardActionForm action={updateSupplier} className="space-y-5">
                              <input
                                type="hidden"
                                name="id"
                                value={supplier.id}
                              />

                              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <Field
                                  label="Supplier Name *"
                                  name="name"
                                  defaultValue={supplier.name}
                                  required
                                />

                                <Field
                                  label="Contact Person"
                                  name="contactPerson"
                                  defaultValue={supplier.contactPerson}
                                />

                                <Field
                                  label="Mobile Number"
                                  name="phone"
                                  defaultValue={supplier.phone}
                                  type="tel"
                                />

                                <Field
                                  label="Email Address"
                                  name="email"
                                  defaultValue={supplier.email}
                                  type="email"
                                />

                                <Field
                                  label="Image URL"
                                  name="imageUrl"
                                  defaultValue={supplier.imageUrl}
                                  type="url"
                                />

                                <Field
                                  label="GSTIN"
                                  name="gstin"
                                  defaultValue={supplier.gstin}
                                />

                                <div className="md:col-span-2">
                                  <Field
                                    label="Address"
                                    name="address"
                                    defaultValue={supplier.address}
                                  />
                                </div>

                                <IndiaLocationFields
                                  defaultCity={supplier.city}
                                  defaultState={supplier.state}
                                />

                                <Field
                                  label="Postal Code"
                                  name="postalCode"
                                  defaultValue={supplier.postalCode}
                                />
                              </div>

                              <MaterialCheckboxes
                                materials={materials}
                                selectedIds={supplier.suppliedMaterials.map(
                                  ({ material }) => material.id,
                                )}
                              />

                              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    const details =
                                      event.currentTarget.closest("details");
                                    details?.removeAttribute("open");
                                  }}
                                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>

                                <button
                                  type="submit"
                                  className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white hover:bg-indigo-700"
                                >
                                  Save Changes
                                </button>
                              </div>
                            </DashboardActionForm>
                          </div>
                        </div>
                      </details>

                      <DashboardActionForm
                        action={deleteSupplier}
                        onSubmit={(event) => {
                          if (
                            !window.confirm(
                              `Delete ${supplier.name}? This cannot be undone.`,
                            )
                          ) {
                            event.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="id" value={supplier.id} />

                        <button
                          type="submit"
                          className="rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </DashboardActionForm>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSuppliers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-xl text-gray-400">
                      ♙
                    </div>
                    <p className="mt-3 font-medium text-gray-800">
                      No suppliers found
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Try changing your search or status filter.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          Scroll inside the table to view all suppliers.
        </div>
      </section>
    </div>
  );
}

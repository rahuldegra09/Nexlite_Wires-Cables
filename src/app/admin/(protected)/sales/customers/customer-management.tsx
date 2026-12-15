"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  UsersRound,
} from "lucide-react";
import AnimatedNumber from "@/components/admin/animated-number";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import {
  createCustomer,
  deleteCustomer,
  setCustomerStatus,
  updateCustomer,
} from "./actions";

type Customer = {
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
  createdAt: string;
};

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100";

function CustomerFields({ customer }: { customer?: Customer }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-2">
        Customer / company name *
        <input className={field} name="name" required defaultValue={customer?.name} maxLength={120} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        Contact person
        <input className={field} name="contactPerson" defaultValue={customer?.contactPerson ?? ""} maxLength={120} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        Phone
        <input className={field} name="phone" type="tel" defaultValue={customer?.phone ?? ""} maxLength={32} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        Email
        <input className={field} name="email" type="email" defaultValue={customer?.email ?? ""} maxLength={254} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        GSTIN
        <input className={field} name="gstin" defaultValue={customer?.gstin ?? ""} maxLength={15} autoCapitalize="characters" />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-2">
        Image URL
        <input className={field} name="imageUrl" type="url" defaultValue={customer?.imageUrl ?? ""} maxLength={2048} placeholder="https://…" />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600 sm:col-span-2">
        Address
        <textarea className={field} name="address" defaultValue={customer?.address ?? ""} rows={2} maxLength={500} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        City
        <input className={field} name="city" defaultValue={customer?.city ?? ""} maxLength={120} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        State
        <input className={field} name="state" defaultValue={customer?.state ?? ""} maxLength={120} />
      </label>
      <label className="space-y-1 text-xs font-semibold text-slate-600">
        Postal code
        <input className={field} name="postalCode" defaultValue={customer?.postalCode ?? ""} inputMode="numeric" maxLength={6} />
      </label>
    </div>
  );
}

export default function CustomerManagement({
  customers,
}: {
  customers: Customer[];
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return customers.filter((customer) =>
      (statusFilter === "ALL" || customer.status === statusFilter) &&
      (!search ||
        [
          customer.name,
          customer.contactPerson,
          customer.phone,
          customer.email,
          customer.gstin,
          customer.city,
          customer.state,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(search)),
    );
  }, [customers, query, statusFilter]);
  const activeCount = customers.filter(({ status }) => status === "ACTIVE").length;
  const inactiveCount = customers.length - activeCount;

  return (
    <main className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-800 to-violet-700 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-8 motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
        <div className="pointer-events-none absolute -right-10 -top-20 -z-10 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute bottom-[-5rem] right-1/3 -z-10 size-48 rounded-full bg-violet-300/20 blur-2xl" />
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">
              <Sparkles size={14} /> Sales workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Customer directory</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">
              Keep customer contacts and billing details ready for every sale and quotation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-indigo-800 shadow-lg transition duration-200 hover:-translate-y-0.5 hover:bg-indigo-50"
          >
            <Plus size={17} /> Add customer
          </button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Total customers" value={customers.length} tone="indigo" />
        <Summary label="Active" value={activeCount} tone="emerald" />
        <Summary label="Inactive" value={inactiveCount} tone="slate" />
      </div>

      <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-slate-50/70 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/50 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your customers</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing {filtered.length} of {customers.length} profiles
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label className="relative min-w-0 flex-1 sm:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={`${field} pl-9`}
                placeholder="Search customers…"
                aria-label="Search customers"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={`${field} sm:w-36`}
              aria-label="Filter customers by status"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
        {filtered.length ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((customer, index) => (
              <article
                key={customer.id}
                className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg dark:border-white/10 dark:bg-slate-900 motion-safe:animate-[dashboard-enter_380ms_ease-out_both]"
                style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
              >
                <div className="flex items-start gap-3">
                  <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-700 ring-1 ring-indigo-200/70 dark:from-indigo-400/20 dark:to-violet-400/20 dark:text-indigo-200 dark:ring-indigo-300/20">
                    {customer.imageUrl ? (
                      <Image
                        src={customer.imageUrl}
                        alt=""
                        width={48}
                        height={48}
                        unoptimized
                        className="size-full object-cover"
                      />
                    ) : (
                      <Building2 size={21} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-bold text-slate-900 dark:text-white">{customer.name}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${customer.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400"}`}>
                        {customer.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{customer.contactPerson || "Customer account"}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
                  {customer.phone && <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Phone size={14} className="shrink-0 text-indigo-500" />{customer.phone}</p>}
                  {customer.email && <p className="flex items-center gap-2 break-all text-slate-600 dark:text-slate-300"><Mail size={14} className="shrink-0 text-indigo-500" />{customer.email}</p>}
                  {(customer.city || customer.state) && <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MapPin size={14} className="shrink-0 text-indigo-500" />{[customer.city, customer.state].filter(Boolean).join(", ")}</p>}
                  {customer.gstin && <p className="rounded-lg bg-violet-50 px-2.5 py-2 font-semibold tracking-wide text-violet-700 dark:bg-violet-400/10 dark:text-violet-200">GSTIN · {customer.gstin}</p>}
                  {!customer.phone && !customer.email && !customer.city && !customer.state && !customer.gstin && <p className="text-slate-400">No contact or billing details added yet.</p>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setEditing(customer)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5">Edit</button>
                  <DashboardActionForm action={setCustomerStatus} className="inline">
                    <input type="hidden" name="id" value={customer.id} />
                    <input type="hidden" name="status" value={customer.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"} />
                    <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5">{customer.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>
                  </DashboardActionForm>
                  <DashboardActionForm action={deleteCustomer} className="inline" onSubmit={(event) => {
                    if (!window.confirm(`Delete customer "${customer.name}"? Existing invoices will retain their saved bill-to details.`)) event.preventDefault();
                  }}>
                    <input type="hidden" name="id" value={customer.id} />
                    <button className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-400/20 dark:text-rose-300 dark:hover:bg-rose-400/10">Delete</button>
                  </DashboardActionForm>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-white/15 dark:bg-slate-900">
            <UsersRound className="mx-auto size-9 text-indigo-300" />
            <p className="mt-3 font-semibold text-slate-800 dark:text-white">
              {customers.length ? "No matching customers" : "Your directory is ready"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              {customers.length ? "Try another search or status filter." : "Add a customer profile to speed up sales and quotation entry."}
            </p>
          </div>
        )}
      </section>

      {(showAdd || editing) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" onMouseDown={(event) => {
          if (event.target === event.currentTarget) { setShowAdd(false); setEditing(null); }
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="customer-form-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl motion-safe:animate-[dashboard-enter_220ms_ease-out_both] dark:bg-slate-900 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 id="customer-form-title" className="text-xl font-bold text-slate-900 dark:text-white">{editing ? "Edit customer" : "Add customer"}</h2>
                <p className="mt-1 text-sm text-slate-500">Contact, GST, image, and billing address details.</p>
              </div>
              <button type="button" onClick={() => { setShowAdd(false); setEditing(null); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-white/10">Close</button>
            </div>
            <DashboardActionForm action={editing ? updateCustomer : createCustomer} className="space-y-5">
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <CustomerFields key={editing?.id ?? "new"} customer={editing ?? undefined} />
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
                <button type="button" onClick={() => { setShowAdd(false); setEditing(null); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-white/10">Cancel</button>
                <button className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">{editing ? "Save changes" : "Create customer"}</button>
              </div>
            </DashboardActionForm>
          </section>
        </div>
      )}
    </main>
  );
}

function Summary({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "indigo" | "emerald" | "slate";
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    slate: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-slate-900 motion-safe:animate-[dashboard-enter_460ms_ease-out_both]">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-3 inline-flex rounded-xl px-3 py-1.5 text-2xl font-bold tabular-nums ${tones[tone]}`}>
        <AnimatedNumber value={value} />
      </p>
    </div>
  );
}

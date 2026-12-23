"use client";

import {
  Building2,
  CheckCircle2,
  FileText,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { useActionState, useEffect } from "react";
import IndiaLocationFields from "@/components/forms/india-location-fields";
import { notifyAdminError } from "@/components/admin/dashboard-action-feedback";
import {
  saveCompanyProfile,
  type CompanyProfileActionState,
} from "./actions";
import { useBusyIndicator } from "@/components/admin/busy-indicator";

export type CompanyProfileData = {
  companyName: string | null;
  legalName: string | null;
  gstin: string | null;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  declaration: string | null;
};

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-4 focus:ring-teal-100 dark:border-white/10 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400 dark:focus:ring-teal-400/20";
const initialActionState: CompanyProfileActionState = {
  status: "idle",
  message: "",
};

export default function ProfileForm({
  profile,
  saved,
  canEdit,
}: {
  profile: CompanyProfileData | null;
  saved: boolean;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    saveCompanyProfile,
    initialActionState,
  );
  useBusyIndicator(pending);
  useEffect(() => {
    if (state.status === "error" && state.message) {
      notifyAdminError(state.message);
    }
  }, [state]);
  const previewName =
    state.values?.companyName ?? profile?.companyName ?? "Company name";
  const previewLegalName =
    state.values?.legalName ?? profile?.legalName ?? "";
  const previewGstin = state.values?.gstin ?? profile?.gstin ?? "";
  const previewAddress = [
    state.values?.address ?? profile?.address,
    state.values?.city ?? profile?.city,
    state.values?.state ?? profile?.state,
    state.values?.postalCode ?? profile?.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const previewCgst =
    state.values?.cgstRate ?? String(profile?.cgstRate ?? 0);
  const previewSgst =
    state.values?.sgstRate ?? String(profile?.sgstRate ?? 0);
  const previewIgst =
    state.values?.igstRate ?? String(profile?.igstRate ?? 0);
  const companyInitials =
    previewName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "C";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 p-5 text-white shadow-xl shadow-slate-950/15 sm:p-7 lg:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 size-72 animate-pulse rounded-full bg-teal-300/20 blur-3xl [animation-duration:7s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-amber-300/10 blur-3xl"
        />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.55fr)] lg:items-center">
          <div className="flex items-start gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-teal-100 shadow-inner shadow-white/5 transition duration-300 hover:rotate-3 hover:scale-105 sm:size-16">
              <Building2 className="size-7 sm:size-8" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Company profile
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-teal-50/90">
                Keep your business identity, address, and tax setup ready for
                every new invoice.
              </p>
            </div>
          </div>

          <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-4 shadow-inner shadow-white/5 backdrop-blur-md">
            <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-teal-200 to-amber-200 text-sm font-extrabold text-teal-950 shadow-lg shadow-slate-950/20">
              {companyInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">
                {previewName}
              </p>
              <p className="mt-0.5 truncate text-xs text-teal-50/85">
                {previewAddress || "Add your registered business address"}
              </p>
            </div>
            <div className="col-span-2 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-teal-50/90">
                <ShieldCheck size={13} className="text-emerald-300" />
                Default tax rates
              </span>
              <span className="text-right text-[10px] font-semibold tabular-nums text-white/90">
                CGST {previewCgst}% · SGST {previewSgst}% · IGST {previewIgst}%
              </span>
            </div>
          </div>
        </div>
      </header>

      {saved && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200"
        >
          <CheckCircle2 size={17} />
          Company profile saved successfully.
        </p>
      )}

      <form
        aria-busy={pending}
        action={formAction}
        className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]"
      >
        <fieldset
          disabled={!canEdit}
          className="contents"
        >
        <div className="space-y-5">
          {state.status === "error" && (
            <p
              id="profile-action-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200"
            >
              {state.message}
            </p>
          )}

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900/90">
          <section className="space-y-5 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                <Building2 size={19} />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  Business details
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                  Keep your registered business details and tax information up to date.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                Display name <span className="text-rose-500">*</span>
                <input
                  name="companyName"
                  required
                  maxLength={160}
                  defaultValue={
                    state.values?.companyName ?? profile?.companyName ?? ""
                  }
                  aria-invalid={
                    state.status === "error" &&
                    state.field === "companyName"
                  }
                  aria-describedby={
                    state.field === "companyName"
                      ? "profile-action-error"
                      : undefined
                  }
                  className={fieldClass}
                  placeholder="Name shown on invoices"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                Legal name
                <input
                  name="legalName"
                  maxLength={160}
                  defaultValue={
                    state.values?.legalName ?? profile?.legalName ?? ""
                  }
                  className={fieldClass}
                  placeholder="Registered legal name"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
                GSTIN
                <input
                  name="gstin"
                  defaultValue={state.values?.gstin ?? profile?.gstin ?? ""}
                  maxLength={15}
                  pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z]Z[0-9A-Za-z]"
                  autoCapitalize="characters"
                  aria-invalid={state.field === "gstin"}
                  aria-describedby={
                    state.field === "gstin"
                      ? "profile-action-error"
                      : undefined
                  }
                  className={fieldClass}
                  placeholder="15-character GSTIN"
                />
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                  Enter it exactly as shown on your GST registration.
                </span>
              </label>
            </div>

            <div className="border-t border-slate-100 pt-5 dark:border-white/10">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                  <ReceiptText size={17} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Default tax rates
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                    CGST, SGST, and IGST are stored separately. Interstate
                    invoices use the configured IGST rate; it is never derived
                    by adding CGST and SGST.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                  CGST (%)
                  <input
                    name="cgstRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    defaultValue={
                      state.values?.cgstRate ?? String(profile?.cgstRate ?? 0)
                    }
                    className={fieldClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                  SGST (%)
                  <input
                    name="sgstRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    defaultValue={
                      state.values?.sgstRate ?? String(profile?.sgstRate ?? 0)
                    }
                    className={fieldClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                  IGST (%)
                  <input
                    name="igstRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    defaultValue={
                      state.values?.igstRate ?? String(profile?.igstRate ?? 0)
                    }
                    className={fieldClass}
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                Phone
                <span className="relative block">
                  <Phone
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={state.values?.phone ?? profile?.phone ?? ""}
                    className={`${fieldClass} pl-9`}
                    placeholder="Business phone"
                  />
                </span>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                Email
                <span className="relative block">
                  <Mail
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    name="email"
                    type="email"
                    defaultValue={state.values?.email ?? profile?.email ?? ""}
                    className={`${fieldClass} pl-9`}
                    placeholder="Business email"
                  />
                </span>
              </label>
            </div>
          </section>

          <section className="space-y-5 border-t border-slate-100 p-5 dark:border-white/10 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                <MapPin size={19} />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  Registered address
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                  Enter your registered business address as it should appear
                  on invoices.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2 dark:text-slate-300">
                Street address
                <textarea
                  name="address"
                  rows={3}
                  maxLength={500}
                  defaultValue={state.values?.address ?? profile?.address ?? ""}
                  className={fieldClass}
                  placeholder="Building, street, and area"
                />
              </label>
              <IndiaLocationFields
                cityName="city"
                stateName="state"
                defaultCity={state.values?.city ?? profile?.city}
                defaultState={state.values?.state ?? profile?.state}
              />
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                Postal code
                <input
                  name="postalCode"
                  inputMode="numeric"
                  maxLength={6}
                  defaultValue={
                    state.values?.postalCode ?? profile?.postalCode ?? ""
                  }
                  className={fieldClass}
                  placeholder="6-digit postal code"
                />
              </label>
            </div>
          </section>

          <section className="space-y-4 border-t border-slate-100 p-5 dark:border-white/10 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                <FileText size={19} />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  Invoice declaration
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                  Optional text printed below the tax summary.
                </p>
              </div>
            </div>
            <textarea
              name="declaration"
              rows={3}
              maxLength={1000}
              defaultValue={
                state.values?.declaration ?? profile?.declaration ?? ""
              }
              className={fieldClass}
              placeholder="Add a declaration for your invoices"
            />
          </section>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900/90">
            <div className="bg-gradient-to-br from-slate-800 via-teal-800 to-teal-700 p-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-50">
                Seller details
              </p>
              <h2 className="mt-2 break-words text-lg font-bold">
                {previewName}
              </h2>
              {previewLegalName &&
                previewLegalName !== previewName && (
                  <p className="mt-1 break-words text-xs text-teal-50">
                    {previewLegalName}
                  </p>
                )}
              <div className="mt-4 space-y-2 border-t border-white/20 pt-3 text-xs text-teal-50">
                {previewGstin && (
                  <p className="break-all">GSTIN {previewGstin}</p>
                )}
                {previewAddress && (
                  <p className="flex items-start gap-2 break-words leading-5">
                    <MapPin size={14} className="mt-0.5 shrink-0" />
                    {previewAddress}
                  </p>
                )}
                {!previewGstin && !previewAddress && (
                  <p className="text-teal-50">
                    Add your registration and address to show them here.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tax rates saved separately
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    CGST
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {previewCgst}%
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    SGST
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {previewSgst}%
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    IGST
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {previewIgst}%
                  </span>
                </div>
              </div>
            </div>
          </section>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600 shadow-sm dark:border-white/10 dark:bg-slate-900/90 dark:text-slate-400">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck size={16} className="text-teal-700 dark:text-teal-300" />
              Saved invoice protection
            </div>
            <p className="mt-1.5 text-xs">
              Changes apply to new invoices only. Seller and tax details on
              existing invoices remain as originally saved.
            </p>
          </div>

          {canEdit ? (
            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-950/15 transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Saving profile…" : "Save company profile"}
            </button>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
              You have view-only access to the company profile.
            </p>
          )}
        </aside>
        </fieldset>
      </form>
    </div>
  );
}

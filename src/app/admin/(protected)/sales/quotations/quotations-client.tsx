"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgePercent,
  CalendarDays,
  Calculator,
  FileText,
  MapPin,
  Plus,
  ReceiptText,
  Trash2,
  UserRound,
} from "lucide-react";
import AdminPageHeader from "@/components/admin/layout/admin-page-header";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import { GSTIN_PATTERN } from "@/lib/gstin";
import { calculateInvoiceTax } from "@/lib/invoice-tax";
import { amountInWords } from "@/lib/inr-amount-in-words";
import {
  getQuotationTaxKind,
} from "@/lib/quotation-tax";
import { createQuotation } from "./actions";

type CatalogueProduct = {
  id: string;
  materialId: string;
  materialName: string;
  categoryId: string;
  categoryName: string;
  configurationId: string;
  coreLabel: string | null;
  sizeMm: number;
  name: string;
  defaultSaleRate: number | null;
  hsnCode: string | null;
};

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  gstin: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
};

type CompanyProfile = {
  companyName: string | null;
  legalName: string | null;
  gstin: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  declaration: string | null;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
};

type QuotationRow = {
  id: string;
  quoteNumber: string;
  customerName: string | null;
  recipientType: string;
  quoteDate: string;
  validUntil: string | null;
  totalAmount: number;
  status: string;
  itemCount: number;
};

type QuotationLine = {
  key: string;
  materialId: string;
  categoryId: string;
  configurationId: string;
  wireSizeId: string;
  quantityMeters: string;
  unitPrice: string;
};

type CustomerField =
  | "customerName"
  | "customerPhone"
  | "customerGstin"
  | "customerAddress"
  | "customerCity"
  | "customerState"
  | "customerPostalCode";

type RecipientType = "NONE" | "CUSTOMER";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100";

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function QuotationSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FileText size={17} />
      {pending ? "Creating quotation..." : "Create quotation"}
    </button>
  );
}

export default function QuotationsClient({
  catalogue,
  customers,
  quotations,
  companyProfile,
  quotationDate,
}: {
  catalogue: CatalogueProduct[];
  customers: Customer[];
  quotations: QuotationRow[];
  companyProfile: CompanyProfile | null;
  quotationDate: string;
}) {
  const [lines, setLines] = useState<QuotationLine[]>([]);
  const [recipientType, setRecipientType] = useState<RecipientType>("NONE");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerGstin, setCustomerGstin] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerCity, setCustomerCity] = useState("");
  const [customerState, setCustomerState] = useState("");
  const [customerPostalCode, setCustomerPostalCode] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [discount, setDiscount] = useState("0");
  const [gstEnabled, setGstEnabled] = useState(true);
  const [termsAndConditions, setTermsAndConditions] = useState("");
  const [notes, setNotes] = useState("");
  const savedRecipientId = customerId;

  const subtotal =
    Math.round(
      lines.reduce((total, line) => {
        const quantity = Number(line.quantityMeters);
        const rate = Number(line.unitPrice);
        if (!Number.isFinite(quantity) || !Number.isFinite(rate)) return total;
        return total + Math.round(quantity * rate * 100) / 100;
      }, 0) * 100,
    ) / 100;
  const discountAmount = Number(discount);
  const cgstRate = companyProfile?.cgstRate ?? 0;
  const sgstRate = companyProfile?.sgstRate ?? 0;
  const igstRate = companyProfile?.igstRate ?? 0;
  const invalidTaxRates =
    gstEnabled &&
    [cgstRate, sgstRate, igstRate].some(
      (rate) => !Number.isFinite(rate) || rate < 0 || rate > 100,
    );
  const hasConfiguredTaxRates =
    gstEnabled && (cgstRate > 0 || sgstRate > 0 || igstRate > 0);
  const localRatesConfigured =
    gstEnabled && (cgstRate > 0 || sgstRate > 0);
  const buyerTaxState = customerState || companyProfile?.state;
  const taxKind = gstEnabled
    ? getQuotationTaxKind({
        sellerGstin: companyProfile?.gstin,
        buyerGstin: customerGstin || null,
        sellerState: companyProfile?.state,
        buyerState: buyerTaxState,
      })
    : null;
  const itemAmounts = lines.map((line) => {
    const quantity = Number(line.quantityMeters);
    const rate = Number(line.unitPrice);
    return Number.isFinite(quantity) && Number.isFinite(rate)
      ? Math.round(quantity * rate * 100) / 100
      : 0;
  });
  const taxPreview = calculateInvoiceTax(
    itemAmounts.map((lineTotal) => ({
      lineTotal,
      cgstRate: gstEnabled ? cgstRate : 0,
      sgstRate: gstEnabled ? sgstRate : 0,
      igstRate: gstEnabled ? igstRate : 0,
    })),
    Number.isFinite(discountAmount) ? discountAmount : 0,
    taxKind,
  );
  const invalidCustomerGstin =
    Boolean(customerGstin) && !GSTIN_PATTERN.test(customerGstin.toUpperCase());
  const taxRateMissingForMode =
    (taxKind === "INTER" && localRatesConfigured && igstRate === 0) ||
    (taxKind === "INTRA" && !localRatesConfigured && igstRate > 0);
  const hasTaxableItems =
    taxKind === "INTER"
      ? igstRate > 0
      : taxKind === "INTRA" && localRatesConfigured;
  const itemMissingHsn = hasTaxableItems && lines.some((line) => {
    const product = catalogue.find((item) => item.id === line.wireSizeId);
    return Boolean(line.wireSizeId) && !/^\d{4,8}$/.test(product?.hsnCode ?? "");
  });
  const taxConfigurationInvalid =
    gstEnabled &&
    (invalidTaxRates ||
    (hasConfiguredTaxRates &&
      (!companyProfile?.gstin ||
        !companyProfile.state ||
        !(buyerTaxState || customerGstin) ||
        !taxKind ||
        taxRateMissingForMode ||
        itemMissingHsn)));
  const total = taxPreview.totalAmount;
  const address = [customerAddress, customerCity, customerState, customerPostalCode]
    .filter(Boolean)
    .join(", ");
  const companyAddress = [
    companyProfile?.address,
    companyProfile?.city,
    companyProfile?.state,
    companyProfile?.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const canSubmit =
    catalogue.length > 0 &&
    lines.length > 0 &&
    !(recipientType === "CUSTOMER" && !savedRecipientId && !customerName.trim()) &&
    lines.every(
      (line) =>
        Boolean(line.wireSizeId) &&
        Number(line.quantityMeters) > 0 &&
        Number.isFinite(Number(line.quantityMeters)) &&
        Math.round(Number(line.quantityMeters) * 1000) ===
          Number(line.quantityMeters) * 1000 &&
        Boolean(line.unitPrice.trim()) &&
        Number(line.unitPrice) >= 0 &&
        Number.isFinite(Number(line.unitPrice)) &&
        Math.abs(
          Number(line.unitPrice) * 100 -
            Math.round(Number(line.unitPrice) * 100),
        ) < 1e-8,
    ) &&
    Number.isFinite(discountAmount) &&
    discountAmount >= 0 &&
    discountAmount <= subtotal &&
    !invalidCustomerGstin &&
    !taxConfigurationInvalid &&
    (!customerPostalCode || /^\d{6}$/.test(customerPostalCode));

  const taxLineByIndex = taxPreview.lines;

  function addLine() {
    setLines((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        materialId: "",
        categoryId: "",
        configurationId: "",
        wireSizeId: "",
        quantityMeters: "1",
        unitPrice: "",
      },
    ]);
  }

  function updateLine(key: string, updates: Partial<QuotationLine>) {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...updates } : line)),
    );
  }

  function updateCustomerField(field: CustomerField, value: string) {
    if (customerId) setCustomerId("");
    const setters: Record<CustomerField, (nextValue: string) => void> = {
      customerName: setCustomerName,
      customerPhone: setCustomerPhone,
      customerGstin: setCustomerGstin,
      customerAddress: setCustomerAddress,
      customerCity: setCustomerCity,
      customerState: setCustomerState,
      customerPostalCode: setCustomerPostalCode,
    };
    setters[field](value);
  }

  const taxTotals = taxPreview.lines.reduce(
    (totals, line) => ({
      cgst: totals.cgst + line.cgstAmount,
      sgst: totals.sgst + line.sgstAmount,
      igst: totals.igst + line.igstAmount,
    }),
    { cgst: 0, sgst: 0, igst: 0 },
  );
  const savedRecipients = recipientType === "CUSTOMER" ? customers : [];

  function changeRecipientType(nextType: RecipientType) {
    setRecipientType(nextType);
    setCustomerId("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerGstin("");
    setCustomerAddress("");
    setCustomerCity("");
    setCustomerState("");
    setCustomerPostalCode("");
  }

  return (
    <div className="admin-page-content space-y-6 px-1 sm:px-2">
      <AdminPageHeader
        title="Create Quotation"
        description="Build a customer-ready estimate from your live catalogue."
        backHref="/admin/sales"
        statusLabel={gstEnabled ? "GST included" : "GST not applied"}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <DashboardActionForm action={createQuotation} className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_420ms_ease-out_both]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
              <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <UserRound size={19} />
              </span>
              <div>
                <h2 className="font-bold text-slate-900">Quotation recipient</h2>
                <p className="text-xs text-slate-500">
                  {recipientType === "CUSTOMER"
                    ? "Select a saved customer or enter only a name. Phone, GSTIN, and address are optional."
                    : "Recipient details are optional; add a saved or new contact if needed."}
                </p>
              </div>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-slate-600 sm:col-span-2">
                Recipient type
                <select
                  name="recipientType"
                  value={recipientType}
                  onChange={(event) => {
                    changeRecipientType(event.target.value as RecipientType);
                  }}
                  className={fieldClass}
                >
                  <option value="NONE">No customer details</option>
                  <option value="CUSTOMER">Customer</option>
                </select>
              </label>
              {recipientType !== "NONE" && (
                <>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600 sm:col-span-2">
                    Saved customer (optional)
                    <select
                      name="customerId"
                      value={savedRecipientId}
                      onChange={(event) => {
                        const selectedId = event.target.value;
                        const selected = savedRecipients.find(
                          (item) => item.id === selectedId,
                        );
                        setCustomerId(
                          recipientType === "CUSTOMER" ? selectedId : "",
                        );
                        setCustomerName(selected?.name ?? "");
                        setCustomerPhone(selected?.phone ?? "");
                        setCustomerGstin(selected?.gstin ?? "");
                        setCustomerAddress(selected?.address ?? "");
                        setCustomerCity(selected?.city ?? "");
                        setCustomerState(selected?.state ?? "");
                        setCustomerPostalCode(selected?.postalCode ?? "");
                      }}
                      className={fieldClass}
                    >
                      <option value="">Enter a new {recipientType.toLowerCase()}</option>
                      {savedRecipients.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.phone ? ` · ${item.phone}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    Customer / business name
                    {recipientType === "CUSTOMER" && !savedRecipientId ? " *" : ""}
                    <input
                      name="customerName"
                      value={customerName}
                      onChange={(event) =>
                        updateCustomerField("customerName", event.target.value)
                      }
                      required={recipientType === "CUSTOMER" && !savedRecipientId}
                      maxLength={200}
                      className={fieldClass}
                      placeholder="Enter customer name"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    Phone
                    <input
                      name="customerPhone"
                      value={customerPhone}
                      onChange={(event) =>
                        updateCustomerField("customerPhone", event.target.value)
                      }
                      maxLength={40}
                      className={fieldClass}
                      placeholder="Optional contact number"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    GSTIN (optional)
                    <input
                      name="customerGstin"
                      value={customerGstin}
                      onChange={(event) =>
                        updateCustomerField(
                          "customerGstin",
                          event.target.value.toUpperCase(),
                        )
                      }
                      maxLength={15}
                      className={fieldClass}
                      placeholder="Rates follow Company Profile and place of supply"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    Address
                    <input
                      name="customerAddress"
                      value={customerAddress}
                      onChange={(event) =>
                        updateCustomerField("customerAddress", event.target.value)
                      }
                      maxLength={200}
                      className={fieldClass}
                      placeholder="Optional"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    City
                    <input
                      name="customerCity"
                      value={customerCity}
                      onChange={(event) =>
                        updateCustomerField("customerCity", event.target.value)
                      }
                      maxLength={200}
                      className={fieldClass}
                      placeholder="Optional"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    State / place of supply
                    <input
                      name="customerState"
                      value={customerState}
                      onChange={(event) =>
                        updateCustomerField("customerState", event.target.value)
                      }
                      maxLength={200}
                      className={fieldClass}
                      placeholder="Optional"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                    Postal code
                    <input
                      name="customerPostalCode"
                      inputMode="numeric"
                      value={customerPostalCode}
                      onChange={(event) =>
                        updateCustomerField(
                          "customerPostalCode",
                          event.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      maxLength={6}
                      className={fieldClass}
                      placeholder="Optional"
                    />
                  </label>
                  {invalidCustomerGstin && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 sm:col-span-2">
                      Enter a valid 15-character GSTIN or leave this field empty.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-indigo-50 to-sky-50 p-4 shadow-sm motion-safe:animate-[dashboard-enter_440ms_ease-out_both] sm:p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                name="gstEnabled"
                type="checkbox"
                checked={gstEnabled}
                onChange={(event) => setGstEnabled(event.target.checked)}
                className="mt-1 size-4 accent-indigo-600"
              />
              <span>
                <span className="block font-semibold text-slate-900">
                  Apply configured GST
                  <span className="ml-2 inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                    {gstEnabled ? "GST on" : "GST off"}
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  GST uses Company Profile rates. Customer GSTIN and state are optional; the company state is used when recipient state is omitted.
                </span>
              </span>
            </label>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_460ms_ease-out_both]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-700">
                  <ReceiptText size={19} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-900">Quotation items</h2>
                  <p className="text-xs text-slate-500">
                    Select material, variety, core, and size from the catalogue.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addLine}
                disabled={catalogue.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={15} />
                Add product
              </button>
            </div>

            {catalogue.length === 0 ? (
              <p className="m-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Add catalogue sizes before creating a quotation.
              </p>
            ) : lines.length === 0 ? (
              <div className="p-8 text-center">
                <ReceiptText className="mx-auto size-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  Start with a catalogue product
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add one or more items to calculate the quotation total.
                </p>
              </div>
            ) : (
              <div className="space-y-3 p-4">
                {lines.map((line, index) => {
                  const lineAmount =
                    itemAmounts[index] ?? 0;
                  const taxLine = taxLineByIndex[index];
                  return (
                    <article
                      key={line.key}
                      className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md motion-safe:animate-[dashboard-enter_360ms_ease-out_both]"
                    >
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_0.8fr_0.8fr_auto] xl:items-end">
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Material
                          <select
                            value={line.materialId}
                            onChange={(event) => {
                              updateLine(line.key, {
                                materialId: event.target.value,
                                categoryId: "",
                                configurationId: "",
                                wireSizeId: "",
                                unitPrice: "",
                              });
                            }}
                            className={fieldClass}
                          >
                            <option value="">Select material</option>
                            {[...new Map(
                              catalogue.map((item) => [
                                item.materialId,
                                item.materialName,
                              ]),
                            )].map(([id, name]) => (
                              <option key={id} value={id}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Variety
                          <select
                            value={line.categoryId}
                            disabled={!line.materialId}
                            onChange={(event) =>
                              updateLine(line.key, {
                                categoryId: event.target.value,
                                configurationId: "",
                                wireSizeId: "",
                                unitPrice: "",
                              })
                            }
                            className={fieldClass}
                          >
                            <option value="">Select variety</option>
                            {[...new Map(
                              catalogue
                                .filter((item) => item.materialId === line.materialId)
                                .map((item) => [item.categoryId, item.categoryName]),
                            )].map(([id, name]) => (
                              <option key={id} value={id}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Core
                          <select
                            value={line.configurationId}
                            disabled={!line.categoryId}
                            onChange={(event) =>
                              updateLine(line.key, {
                                configurationId: event.target.value,
                                wireSizeId: "",
                                unitPrice: "",
                              })
                            }
                            className={fieldClass}
                          >
                            <option value="">Select core</option>
                            {[...new Map(
                              catalogue
                                .filter((item) => item.categoryId === line.categoryId)
                                .map((item) => [
                                  item.configurationId,
                                  item.coreLabel ?? "—",
                                ]),
                            )].map(([id, name]) => (
                              <option key={id} value={id}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Size (sq mm)
                          <select
                            value={line.wireSizeId}
                            disabled={!line.configurationId}
                            onChange={(event) => {
                              const selected = catalogue.find(
                                (item) => item.id === event.target.value,
                              );
                              updateLine(line.key, {
                                wireSizeId: event.target.value,
                                unitPrice:
                                  selected?.defaultSaleRate == null
                                    ? ""
                                    : String(selected.defaultSaleRate),
                              });
                            }}
                            className={fieldClass}
                          >
                            <option value="">Select size</option>
                            {catalogue
                              .filter(
                                (item) =>
                                  item.configurationId === line.configurationId,
                              )
                              .map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.sizeMm}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Quantity (m)
                          <input
                            name={`quantity-${index}`}
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={line.quantityMeters}
                            onChange={(event) =>
                              updateLine(line.key, {
                                quantityMeters: event.target.value,
                              })
                            }
                            required
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                          Rate / m (₹)
                          <input
                            name={`rate-${index}`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(event) =>
                              updateLine(line.key, {
                                unitPrice: event.target.value,
                              })
                            }
                            required
                            className={fieldClass}
                          />
                        </label>
                        <button
                          type="button"
                          aria-label={`Remove product ${index + 1}`}
                          onClick={() =>
                            setLines((current) =>
                              current.filter((item) => item.key !== line.key),
                            )
                          }
                          className="grid size-11 place-items-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs">
                        <span className="text-slate-500">
                          {Number(line.quantityMeters || 0).toLocaleString(
                            "en-IN",
                            { maximumFractionDigits: 3 },
                          )}{" "}
                          m × {money(Number(line.unitPrice) || 0)}
                        </span>
                        <span className="font-bold text-slate-900">
                          Line amount: {money(lineAmount)}
                        </span>
                      </div>
                      {taxLine && (
                        <p className="mt-2 text-[10px] text-slate-500">
                          Taxable {money(taxLine.taxableValue)} ·{" "}
                          {taxKind === "INTER"
                            ? `IGST ${igstRate.toFixed(2)}%`
                            : taxKind === "INTRA"
                              ? `CGST ${cgstRate.toFixed(2)}% + SGST ${sgstRate.toFixed(2)}%`
                              : gstEnabled
                                ? "GST not calculated"
                                : "GST not applied"}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm motion-safe:animate-[dashboard-enter_500ms_ease-out_both]">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <CalendarDays size={19} />
              </span>
              <div>
                <h2 className="font-bold text-slate-900">Terms and pricing</h2>
                <p className="text-xs text-slate-500">
                  Add validity, discount, terms, and customer notes.
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                Valid until (optional)
                <input
                  name="validUntil"
                  type="date"
                  value={validUntil}
                  onChange={(event) => setValidUntil(event.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-600">
                Discount (₹)
                <input
                  name="discount"
                  type="number"
                  min="0"
                  max={subtotal}
                  step="0.01"
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-600 sm:col-span-2">
                Terms and conditions
                <textarea
                  name="termsAndConditions"
                  value={termsAndConditions}
                  onChange={(event) =>
                    setTermsAndConditions(event.target.value)
                  }
                  maxLength={2000}
                  rows={3}
                  className={fieldClass}
                  placeholder="Payment and delivery terms for this quotation"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-600 sm:col-span-2">
                Additional notes
                <textarea
                  name="notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  className={fieldClass}
                  placeholder="Other information to include for the customer"
                />
              </label>
            </div>

            <p className="rounded-xl border border-violet-100 bg-violet-50 px-3 py-2.5 text-xs leading-5 text-violet-800">
              GST rates are taken from Company Profile. Intrastate sales use
              CGST and SGST; interstate sales use IGST. GSTIN is optional, and
              GST can be switched off above.
            </p>
            {taxConfigurationInvalid && (
              <p
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800"
              >
                Complete company GST details, matching tax rates, and valid
                HSN/SAC codes. When recipient state is omitted, the company
                state is used for place of supply.
              </p>
            )}
            <input
              type="hidden"
              name="itemsJson"
              value={JSON.stringify(
                lines.map(({ wireSizeId, quantityMeters, unitPrice }) => ({
                  wireSizeId,
                  quantityMeters,
                  unitPrice,
                })),
              )}
            />
            <QuotationSubmitButton disabled={!canSubmit} />
          </section>
        </DashboardActionForm>

        <aside className="min-w-0 xl:sticky xl:top-24">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_500ms_ease-out_both]">
            <div className="border-b border-slate-200 bg-white p-5 text-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-2xl font-extrabold tracking-tight text-violet-700">
                    Quotation
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {companyProfile?.companyName || "Company details"}
                  </p>
                </div>
                <span className="text-right text-xs text-slate-500">
                  Quotation date
                  <strong className="mt-1 block text-slate-900">
                    {formatDate(quotationDate)}
                  </strong>
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">Quotation number</span>
                <span className="font-semibold text-slate-900">
                  Generated on save
                </span>
              </div>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Quotation by
                  </p>
                  <p className="mt-1.5 break-words text-xs font-semibold text-slate-900">
                    {companyProfile?.companyName || "Company details"}
                  </p>
                  {companyAddress && (
                    <p className="mt-1 break-words text-[10px] leading-4 text-slate-500">
                      {companyAddress}
                    </p>
                  )}
                  {companyProfile?.gstin && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      GSTIN {companyProfile.gstin}
                    </p>
                  )}
                </div>
                <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Quotation to
                  </p>
                  <p className="mt-1.5 break-words text-xs font-semibold text-slate-900">
                    {customerName ||
                      (recipientType === "NONE"
                        ? "Not specified"
                        : `New ${recipientType.toLowerCase()}`)}
                  </p>
                  {customerPhone && (
                    <p className="mt-1 break-words text-[10px] text-slate-500">
                      {customerPhone}
                    </p>
                  )}
                  {(address || customerGstin) && (
                    <p className="mt-1 break-words text-[10px] leading-4 text-slate-500">
                      {[address, customerGstin && `GSTIN ${customerGstin}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/80 px-3 py-2.5 text-xs sm:col-span-2">
                  <span className="font-medium text-indigo-700">
                    <MapPin className="mr-1 inline" size={14} />
                    Place of supply
                  </span>
                  <span className="font-semibold text-indigo-950">
                    {customerState || "Not specified"} · India
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs sm:col-span-2">
                  <span className="text-slate-500">Quotation date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(quotationDate)}
                  </span>
                </div>
                {validUntil && (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs sm:col-span-2">
                    <span className="text-slate-500">Valid until</span>
                    <span className="font-semibold text-slate-800">
                      {formatDate(`${validUntil}T00:00:00.000Z`)}
                    </span>
                  </div>
                )}
              </div>

              <div>
                {lines.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    Products will appear here as you add them.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full min-w-[440px] border-collapse text-left text-xs">
                      <thead className="bg-violet-700 text-white">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">
                            Item / description
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Qty.
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Rate
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((line, index) => {
                          const product = catalogue.find(
                            (item) => item.id === line.wireSizeId,
                          );
                          return (
                            <tr
                              key={line.key}
                              className={
                                index % 2 === 0 ? "bg-white" : "bg-slate-50"
                              }
                            >
                              <td className="px-3 py-2.5 font-medium text-slate-800">
                                {index + 1}. {product?.name || "Select catalogue item"}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                                {line.quantityMeters || "0"} m
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                                {money(Number(line.unitPrice) || 0)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                                {money(itemAmounts[index] ?? 0)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-dashed border-slate-200 pt-4 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{money(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      <BadgePercent className="mr-1 inline" size={14} />
                      Discount
                    </span>
                    <span>− {money(discountAmount)}</span>
                  </div>
                )}
                {hasConfiguredTaxRates && (
                  taxKind === "INTER" ? (
                    <div className="flex justify-between text-slate-500">
                      <span>IGST ({igstRate.toFixed(2)}%)</span>
                      <span>{money(taxTotals.igst)}</span>
                    </div>
                  ) : taxKind === "INTRA" ? (
                    <>
                      <div className="flex justify-between text-slate-500">
                        <span>CGST ({cgstRate.toFixed(2)}%)</span>
                        <span>{money(taxTotals.cgst)}</span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>SGST ({sgstRate.toFixed(2)}%)</span>
                        <span>{money(taxTotals.sgst)}</span>
                      </div>
                    </>
                  ) : null
                )}
                {!gstEnabled && (
                  <div className="flex justify-between text-slate-500">
                    <span>GST</span>
                    <span>Not applied</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{money(total)}</span>
                </div>
                <p className="pt-1 text-[10px] leading-4 text-slate-500">
                  Amount in words: {amountInWords(total)}
                </p>
              </div>

              {(termsAndConditions || notes) && (
                <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  {termsAndConditions && (
                    <div>
                      <h3 className="text-xs font-bold text-violet-700">
                        Terms and Conditions
                      </h3>
                      <p className="mt-1 whitespace-pre-wrap text-[10px] leading-4 text-slate-600">
                        {termsAndConditions}
                      </p>
                    </div>
                  )}
                  {notes && (
                    <div>
                      <h3 className="text-xs font-bold text-violet-700">
                        Additional Notes
                      </h3>
                      <p className="mt-1 whitespace-pre-wrap text-[10px] leading-4 text-slate-600">
                        {notes}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-end justify-between gap-4 border-t border-slate-100 pt-4 text-[10px] text-slate-500">
                <span>This quotation does not reserve inventory.</span>
                <span className="min-w-32 border-t border-slate-400 pt-1 text-right">
                  Authorized signature
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm motion-safe:animate-[dashboard-enter_540ms_ease-out_both]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-5">
          <div>
            <h2 className="font-semibold text-slate-900">Quotation history</h2>
            <p className="mt-1 text-xs text-slate-500">
              Open any saved quotation to review or print the customer copy.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            {quotations.length} recent
          </span>
        </div>
        {quotations.length === 0 ? (
          <div className="p-8 text-center">
            <Calculator className="mx-auto size-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No quotations created yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Saved quotations will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {quotations.map((quotation) => (
              <Link
                key={quotation.id}
                href={`/admin/sales/quotations/${quotation.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-indigo-50/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {quotation.quoteNumber}
                    <span className="ml-2 font-medium text-slate-500">
                      · {quotation.customerName || "No recipient specified"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(quotation.quoteDate)} · {quotation.itemCount}{" "}
                    {quotation.itemCount === 1 ? "item" : "items"}
                    {quotation.validUntil
                      ? ` · valid until ${formatDate(quotation.validUntil)}`
                      : ""}
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 text-sm font-bold tabular-nums text-slate-900">
                  {money(quotation.totalAmount)}
                  <ArrowUpRight size={16} className="text-indigo-500" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

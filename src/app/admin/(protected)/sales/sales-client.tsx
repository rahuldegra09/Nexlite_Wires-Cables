"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ReceiptText,
  Search,
  X,
} from "lucide-react";
import AdminPageHeader from "@/components/admin/layout/admin-page-header";
import AnimatedNumber from "@/components/admin/animated-number";
import { DashboardActionForm } from "@/components/admin/dashboard-action-feedback";
import IndiaLocationFields from "@/components/forms/india-location-fields";
import { GSTIN_PATTERN } from "@/lib/gstin";
import { amountInWords } from "@/lib/inr-amount-in-words";
import { calculateInvoiceTax, getTaxKind } from "@/lib/invoice-tax";
import { defaultInvoiceDeclaration } from "@/lib/invoice-copy";
import { createSale } from "./actions";

type Catalogue = {
  id: string;
  materialId: string;
  materialName: string;
  categoryId: string;
  categoryName: string;
  coreLabel: string | null;
  sizeMm: string;
  defaultSaleRate: number | null;
  hsnCode: string | null;
};

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
};

type SellerProfileDetails = {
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
};

type CompanyProfile = SellerProfileDetails & {
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
};

type SalesInvoiceProfile = SellerProfileDetails;
type SellerDetails = {
  [Key in keyof SellerProfileDetails]: NonNullable<
    SellerProfileDetails[Key]
  >;
};

const sellerDetailsFromProfile = (
  profile: SellerProfileDetails | null,
): SellerDetails => ({
  companyName: profile?.companyName ?? "",
  legalName: profile?.legalName ?? "",
  gstin: profile?.gstin ?? "",
  phone: profile?.phone ?? "",
  email: profile?.email ?? "",
  address: profile?.address ?? "",
  city: profile?.city ?? "",
  state: profile?.state ?? "",
  postalCode: profile?.postalCode ?? "",
  declaration: profile?.declaration ?? "",
});

type Warehouse = {
  id: string;
  name: string;
  code: string;
};

type Availability = {
  wireSizeId: string;
  warehouseId: string;
  metres: number;
};

type SaleRecord = {
  id: string;
  invoiceNumber: string;
  buyerType: string;
  customerName: string;
  saleDate: string;
  subtotal: number;
  discount: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: string;
  itemSummary: string;
  quantityMeters: number;
  tradeIns: {
    material: string;
    quantity: number;
    unit: string;
    creditAmount: number;
  }[];
  items: {
    id: string;
    description: string;
    quantityMeters: number;
    unitPrice: number;
    lineTotal: number;
  }[];
};

type ProductSale = {
  wireSizeId: string;
  name: string;
  quantityMeters: number;
  revenue: number;
};

type Metrics = {
  totalRevenue: number;
  invoiceCount: number;
  todayRevenue: number;
  todayCount: number;
  monthRevenue: number;
  pendingAmount: number;
  pendingCount: number;
};

type Props = {
  catalogue: Catalogue[];
  customers: Customer[];
  companyProfile: CompanyProfile | null;
  salesInvoiceProfile: SalesInvoiceProfile | null;
  warehouses: Warehouse[];
  availability: Availability[];
  sales: SaleRecord[];
  productSales: ProductSale[];
  metrics: Metrics;
  mode: "overview" | "add-sale";
};

type Line = {
  id: number;
  productSearch: string;
  materialId: string;
  categoryId: string;
  coreLabel: string;
  wireSizeId: string;
  quantityMeters: string;
  unitPrice: string;
  saveDefaultSaleRate: boolean;
  hsnCode: string;
};

const input =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const inr = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmt = (value: number) =>
  value.toLocaleString("en-IN", {
    maximumFractionDigits: 3,
  });

const initialLine = (id: number): Line => ({
  id,
  productSearch: "",
  materialId: "",
  categoryId: "",
  coreLabel: "",
  wireSizeId: "",
  quantityMeters: "",
  unitPrice: "",
  saveDefaultSaleRate: false,
  hsnCode: "",
});

function catalogueLabel(item: Catalogue) {
  return `${item.materialName} · ${item.categoryName}${
    item.coreLabel ? ` · ${item.coreLabel}` : ""
  } · ${item.sizeMm} Sq mm`;
}

function CataloguePicker({
  id,
  options,
  value,
  onQueryChange,
  onSelect,
}: {
  id: string;
  options: Catalogue[];
  value: string;
  onQueryChange: (value: string) => void;
  onSelect: (item: Catalogue) => void;
}) {
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeOptionRef = useRef<HTMLButtonElement | null>(null);
  const query = value.trim().toLocaleLowerCase();
  const searchTerms = query.split(/\s+/).filter(Boolean);
  const filteredOptions =
    showAll || searchTerms.length === 0
      ? options
      : options.filter((item) => {
          const searchableText = catalogueLabel(item).toLocaleLowerCase();
          return searchTerms.every((term) => searchableText.includes(term));
        });

  useEffect(() => {
    activeOptionRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const chooseOption = (item: Catalogue) => {
    onSelect(item);
    setOpen(false);
    setShowAll(false);
    setActiveIndex(0);
  };

  return (
    <div
      className="relative min-w-0"
      onBlur={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpen(false);
        }
      }}
    >
      <div className="relative">
        <Search
          aria-hidden="true"
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search catalogue by material, cable type, core or size"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={
            open && filteredOptions[activeIndex]
              ? `${id}-option-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          value={value}
          onFocus={() => {
            setOpen(true);
          }}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setShowAll(false);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((current) =>
                Math.min(current + 1, Math.max(filteredOptions.length - 1, 0)),
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((current) => Math.max(current - 1, 0));
            } else if (event.key === "Enter" && open) {
              const activeOption = filteredOptions[activeIndex];
              if (activeOption) {
                event.preventDefault();
                chooseOption(activeOption);
              }
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder="Search or select product"
          className={`${input} min-w-0 py-2 pl-8 pr-9 text-xs`}
        />
        <button
          type="button"
          aria-label={open ? "Hide catalogue items" : "Show all catalogue items"}
          aria-expanded={open}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) {
              setOpen(false);
            } else {
              setOpen(true);
              setShowAll(true);
              setActiveIndex(0);
              inputRef.current?.focus();
            }
          }}
          className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={open ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </button>
      </div>

      {open && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-slate-900">
          <ul
            id={`${id}-options`}
            role="listbox"
            aria-label="Available catalogue items"
            className="max-h-56 overflow-y-auto p-1"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((item, index) => (
                <li key={item.id}>
                  <button
                    ref={index === activeIndex ? activeOptionRef : null}
                    id={`${id}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => chooseOption(item)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      index === activeIndex
                        ? "bg-indigo-50 text-indigo-900 dark:bg-indigo-400/10 dark:text-indigo-100"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block whitespace-normal break-words font-semibold">
                        {catalogueLabel(item)}
                      </span>
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No catalogue items match that search.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatTile({
  title,
  value,
  hint,
  accent,
  tone,
  details,
}: {
  title: string;
  value: React.ReactNode;
  hint: string;
  accent: string;
  tone: "indigo" | "emerald" | "amber" | "sky" | "rose" | "violet";
  details: string[];
}) {
  const [open, setOpen] = useState(false);
  const toneClasses = {
    indigo: "from-indigo-600 to-indigo-800 border-indigo-500",
    emerald: "from-emerald-600 to-emerald-800 border-emerald-500",
    amber: "from-amber-600 to-amber-800 border-amber-500",
    sky: "from-sky-600 to-sky-800 border-sky-500",
    rose: "from-rose-600 to-rose-800 border-rose-500",
    violet: "from-violet-600 to-violet-800 border-violet-500",
  }[tone];

  return (
    <div
      className={`group relative rounded-2xl border bg-gradient-to-br p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${
        open ? "z-30" : "z-auto"
      } ${toneClasses}`}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setOpen(false);
      }}
    >
      <button
        type="button"
        className="w-full text-left"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-white">{title}</p>
          <span className={`h-2.5 w-2.5 rounded-full ${accent}`} />
        </div>

        <p className="mt-3 break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {value}
        </p>

        <p className="mt-2 text-xs text-white">{hint}</p>
        <p className="mt-3 text-[11px] font-semibold text-white">
          Hover or tap for details ↗
        </p>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:right-auto sm:w-80">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {title} details
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 sm:hidden"
              aria-label="Close details"
            >
              ✕
            </button>
          </div>

          {details.length > 0 ? (
            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {details.slice(0, 12).map((detail, index) => (
                <li
                  key={index}
                  className="border-b border-slate-100 pb-2 text-xs leading-5 text-slate-700"
                >
                  {detail}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">
              No matching Invoices recorded in the database yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function SalesClient({
  catalogue,
  customers,
  companyProfile,
  salesInvoiceProfile,
  warehouses,
  availability,
  sales,
  productSales,
  metrics,
  mode,
}: Props) {
  const lineIdPrefix = useId();
  const nextLineId = useRef(2);
  const addPage = mode === "add-sale";
  const showSaleForm = addPage;
  const hasSavedSellerDetails = Boolean(
    salesInvoiceProfile &&
      Object.values(salesInvoiceProfile).some(
        (value) => typeof value === "string" && value.trim(),
      ),
  );
  const [sellerProfileSource, setSellerProfileSource] = useState<
    "SAVED" | "COMPANY"
  >(hasSavedSellerDetails ? "SAVED" : "COMPANY");
  const [sellerDetailsExpanded, setSellerDetailsExpanded] = useState(false);
  const [savedSellerDetails, setSavedSellerDetails] = useState(() =>
    sellerDetailsFromProfile(salesInvoiceProfile),
  );
  const companySellerDetails = sellerDetailsFromProfile(companyProfile);
  const sellerDetails =
    sellerProfileSource === "COMPANY"
      ? companySellerDetails
      : savedSellerDetails;
  function updateSellerDetail<K extends keyof SellerDetails>(
    key: K,
    value: SellerDetails[K],
  ) {
    setSavedSellerDetails((current) => ({ ...current, [key]: value }));
  }
  const sellerCompanyName = sellerDetails.companyName;
  const setSellerCompanyName = (value: string) =>
    updateSellerDetail("companyName", value);
  const sellerLegalName = sellerDetails.legalName;
  const setSellerLegalName = (value: string) =>
    updateSellerDetail("legalName", value);
  const sellerGstin = sellerDetails.gstin;
  const setSellerGstin = (value: string) => updateSellerDetail("gstin", value);
  const sellerPhone = sellerDetails.phone;
  const setSellerPhone = (value: string) => updateSellerDetail("phone", value);
  const sellerEmail = sellerDetails.email;
  const setSellerEmail = (value: string) => updateSellerDetail("email", value);
  const sellerAddress = sellerDetails.address;
  const setSellerAddress = (value: string) =>
    updateSellerDetail("address", value);
  const sellerCity = sellerDetails.city;
  const setSellerCity = (value: string) => updateSellerDetail("city", value);
  const sellerState = sellerDetails.state;
  const setSellerState = (value: string) => updateSellerDetail("state", value);
  const sellerPostalCode = sellerDetails.postalCode;
  const setSellerPostalCode = (value: string) =>
    updateSellerDetail("postalCode", value);
  const sellerDeclaration = sellerDetails.declaration;
  const setSellerDeclaration = (value: string) =>
    updateSellerDetail("declaration", value);
  const [buyerType, setBuyerType] = useState<
    "CUSTOMER" | "WALK_IN"
  >("WALK_IN");

  const [customerMode, setCustomerMode] = useState("walkin");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerGstin, setNewCustomerGstin] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");
  const [newCustomerCity, setNewCustomerCity] = useState("");
  const [newCustomerState, setNewCustomerState] = useState("");
  const [newCustomerPostalCode, setNewCustomerPostalCode] = useState("");
  const [shipToName, setShipToName] = useState("");
  const [shipToGstin, setShipToGstin] = useState("");
  const [shipToAddress, setShipToAddress] = useState("");
  const [shipToCity, setShipToCity] = useState("");
  const [shipToState, setShipToState] = useState("");
  const [shipToPostalCode, setShipToPostalCode] = useState("");
  const warehouseId = warehouses[0]?.id ?? "";

  const [discount, setDiscount] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [gstEnabled, setGstEnabled] = useState(true);
  const [tradeInEnabled, setTradeInEnabled] = useState(false);
  const [tradeInMaterial, setTradeInMaterial] = useState("");
  const [tradeInQuantity, setTradeInQuantity] = useState("");
  const [tradeInUnit, setTradeInUnit] = useState("METER");
  const [tradeInCredit, setTradeInCredit] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [invoiceNotes, setInvoiceNotes] = useState("");

  const [lines, setLines] = useState<Line[]>([initialLine(1)]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const invoiceDialogRef = useRef<HTMLElement | null>(null);
  const salePreviewDialogRef = useRef<HTMLDialogElement | null>(null);

  const subtotal = lines.reduce((sum, line) => {
    const quantity = Number(line.quantityMeters) || 0;
    const rate = Number(line.unitPrice) || 0;

    return sum + Number((quantity * rate).toFixed(2));
  }, 0);

  const safeDiscount = Math.max(0, Number(discount) || 0);
  const safeDiscountPercent = Math.min(
    100,
    Math.max(0, Number(discountPercent) || 0),
  );
  const discountPercentInvalid =
    !Number.isFinite(Number(discountPercent)) ||
    Number(discountPercent) < 0 ||
    Number(discountPercent) > 100 ||
    Math.abs(
      Number(discountPercent) * 100 -
        Math.round(Number(discountPercent) * 100),
    ) > 1e-8;
  const percentageDiscountAmount = Number(
    (subtotal * safeDiscountPercent / 100).toFixed(2),
  );
  const safeTradeInCredit = tradeInEnabled
    ? Math.max(0, Number(tradeInCredit) || 0)
    : 0;
  const appliedDiscount =
    safeDiscount + percentageDiscountAmount + safeTradeInCredit;
  const paid = Math.max(0, Number(amountPaid) || 0);

  const best = productSales[0];
  const least = productSales.length
    ? productSales[productSales.length - 1]
    : undefined;

  const todaySales = useMemo(() => {
    const today = new Date().toDateString();

    return sales.filter(
      (sale) => new Date(sale.saleDate).toDateString() === today
    );
  }, [sales]);

  const filteredSales = useMemo(() => {
    const query = search.toLowerCase();

    return sales.filter((sale) => {
      const matchesStatus =
        status === "ALL" || sale.paymentStatus === status;

      const matchesSearch = `${sale.invoiceNumber} ${sale.customerName} ${sale.itemSummary}`
        .toLowerCase()
        .includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [sales, search, status]);
  const selectedInvoiceIndex = filteredSales.findIndex(
    (sale) => sale.id === selectedInvoiceId,
  );
  const selectedInvoice =
    sales.find((sale) => sale.id === selectedInvoiceId) ?? null;

  useEffect(() => {
    if (!selectedInvoiceId) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    invoiceDialogRef.current
      ?.querySelector<HTMLElement>("[data-invoice-close]")
      ?.focus();
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedInvoiceId(null);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = invoiceDialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleDialogKeys);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleDialogKeys);
      previouslyFocused?.focus();
    };
  }, [selectedInvoiceId]);

  const tileDetails = [
    [
      `Invoices: ${metrics.invoiceCount}`,
      ...sales
        .slice(0, 8)
        .map(
          (sale) =>
            `${sale.invoiceNumber} · ${sale.customerName} · ${inr(sale.totalAmount)}`
        ),
    ],
    best
      ? [
          `${best.name} · ${fmt(best.quantityMeters)} m · ${inr(best.revenue)}`,
        ]
      : [],
    least
      ? [
          `${least.name} · ${fmt(least.quantityMeters)} m · ${inr(least.revenue)}`,
        ]
      : [],
    [
      `Invoices today: ${metrics.todayCount}`,
      ...todaySales
        .slice(0, 8)
        .map(
          (sale) =>
            `${sale.invoiceNumber} · ${sale.customerName} · ${inr(sale.totalAmount)}`
        ),
    ],
    sales
      .filter((sale) => sale.balanceDue > 0)
      .slice(0, 10)
      .map(
        (sale) =>
          `${sale.invoiceNumber} · ${sale.customerName} · Due ${inr(sale.balanceDue)}`
      ),
    sales
      .filter((sale) => {
        const date = new Date(sale.saleDate);
        const now = new Date();

        return (
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear()
        );
      })
      .slice(0, 10)
      .map(
        (sale) =>
          `${sale.invoiceNumber} · ${inr(sale.totalAmount)}`
      ),
  ];

  const itemsJson = JSON.stringify(
    lines.map((line) => ({
      wireSizeId: line.wireSizeId,
      quantityMeters: Number(line.quantityMeters),
      unitPrice: line.unitPrice,
      saveDefaultSaleRate: line.saveDefaultSaleRate,
      hsnCode: line.hsnCode,
    }))
  );

  const addLine = () => {
    const line = initialLine(nextLineId.current);
    nextLineId.current += 1;
    setLines((current) => [...current, line]);
  };

  const removeLine = (id: number) => {
    setLines((current) =>
      current.length > 1
        ? current.filter((line) => line.id !== id)
        : current
    );
  };

  const updateLine = (
    id: number,
    changes: Partial<Line>
  ) => {
    setLines((current) =>
      current.map((line) =>
        line.id === id ? { ...line, ...changes } : line
      )
    );
  };

  const selectedCustomerId =
    customerMode !== "new" && customerMode !== "walkin"
      ? customerMode
      : "";
  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedCustomerId
  );
  const selectedWarehouse = warehouses[0];
  const billToGstin =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerGstin
        : selectedCustomer?.gstin ?? ""
      : "";
  const billToState =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerState
        : selectedCustomer?.state ?? ""
      : "";
  const placeOfSupplyState =
    shipToState ||
    billToState ||
    (buyerType === "WALK_IN" ? sellerState : "");
  const cgstRate = companyProfile?.cgstRate ?? 0;
  const sgstRate = companyProfile?.sgstRate ?? 0;
  const igstRate = companyProfile?.igstRate ?? 0;
  const taxRatesValid = [cgstRate, sgstRate, igstRate].every(
    (rate) => Number.isFinite(rate) && rate >= 0 && rate <= 100,
  );
  const hasConfiguredTaxRates =
    gstEnabled &&
    taxRatesValid &&
    (cgstRate > 0 || sgstRate > 0 || igstRate > 0);
  const hasInvoiceItems = lines.some((line) => Boolean(line.wireSizeId));
  const localRatesConfigured = cgstRate > 0 || sgstRate > 0;
  const taxKind = gstEnabled && taxRatesValid
    ? getTaxKind({
        sellerGstin,
        buyerGstin: shipToGstin || (shipToState ? null : billToGstin),
        sellerState,
        buyerState: placeOfSupplyState,
      })
    : null;
  const taxRateMissingForMode =
    (taxKind === "INTER" && localRatesConfigured && igstRate === 0) ||
    (taxKind === "INTRA" && !localRatesConfigured && igstRate > 0);
  const previewBuyerName =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerName.trim() || "New customer"
        : selectedCustomer?.name || "Select customer"
      : "Walk-in Customer";
  const previewBuyerContact =
    buyerType === "CUSTOMER" && customerMode === "new"
      ? newCustomerPhone || newCustomerEmail
      : buyerType === "CUSTOMER"
        ? selectedCustomer?.phone || selectedCustomer?.email
        : null;
  const buyerAddressParts =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
          ? [
              newCustomerAddress,
              newCustomerCity,
              newCustomerState,
              newCustomerPostalCode,
            ]
          : [
              selectedCustomer?.address,
              selectedCustomer?.city,
              selectedCustomer?.state,
              selectedCustomer?.postalCode,
            ]
      : [];
  const previewBuyerAddress = buyerAddressParts.filter(Boolean).join(", ");
  const previewShipToName = shipToName.trim() || previewBuyerName;
  const previewShipToAddress = [
    shipToAddress || buyerAddressParts[0],
    buyerType === "WALK_IN" ? shipToCity : buyerAddressParts[1],
    buyerType === "WALK_IN" ? shipToState : buyerAddressParts[2],
    buyerType === "WALK_IN" ? shipToPostalCode : buyerAddressParts[3],
  ]
    .filter(Boolean)
    .join(", ");
  const previewShipToGstin = shipToGstin || billToGstin;
  const sellerAddressPreview = [
    sellerAddress,
    sellerCity,
    sellerState,
    sellerPostalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const previewLines = lines.map((line) => {
    const product = catalogue.find((item) => item.id === line.wireSizeId);
    return {
      id: line.id,
      label: product
        ? `${product.materialName} · ${product.categoryName}${product.coreLabel ? ` · ${product.coreLabel}` : ""} · ${product.sizeMm} Sq mm`
        : "Choose wire size",
      quantity: Number(line.quantityMeters) || 0,
      rate: Number(line.unitPrice) || 0,
      amount:
        Number(line.quantityMeters) > 0 && Number(line.unitPrice) >= 0
          ? Number(
              (
                Number(line.quantityMeters) * Number(line.unitPrice)
              ).toFixed(2)
            )
          : 0,
      hsnCode: line.hsnCode,
      available:
        availability.find(
          (item) =>
            item.wireSizeId === line.wireSizeId &&
            item.warehouseId === warehouseId
        )?.metres ?? 0,
      selected: Boolean(product),
    };
  });
  const taxPreview = calculateInvoiceTax(
    previewLines.map((line) => ({
      lineTotal: line.amount,
      cgstRate: gstEnabled && taxRatesValid ? cgstRate : 0,
      sgstRate: gstEnabled && taxRatesValid ? sgstRate : 0,
      igstRate: gstEnabled && taxRatesValid ? igstRate : 0,
    })),
    appliedDiscount,
    taxKind,
  );
  const total = taxPreview.totalAmount;
  const balance = Math.max(0, total - paid);
  const invalidPartyGstin = [billToGstin, shipToGstin].some(
    (gstin) => Boolean(gstin) && !GSTIN_PATTERN.test(gstin.toUpperCase()),
  );
  const taxConfigurationInvalid =
    gstEnabled &&
    hasInvoiceItems &&
    (!taxRatesValid ||
      (hasConfiguredTaxRates &&
        (!sellerGstin ||
          !sellerState ||
          !(placeOfSupplyState || billToGstin || shipToGstin) ||
          !taxKind ||
          taxRateMissingForMode ||
          lines.some(
            (line) =>
              Boolean(line.wireSizeId) && !/^\d{4,8}$/.test(line.hsnCode),
          ))));
  const previewPaymentStatus =
    total > 0 && balance <= 0
      ? "PAID"
      : paid > 0
        ? "PARTIAL"
        : "UNPAID";

  const lineHasInvalidData = lines.some(
    (line) =>
      !line.wireSizeId ||
      !(Number(line.quantityMeters) > 0) ||
      line.unitPrice.trim() === "" ||
      !(Number(line.unitPrice) >= 0) ||
      (Boolean(line.hsnCode) &&
        !/^\d{4,8}$/.test(line.hsnCode))
  );
  const tradeInIsInvalid =
    tradeInEnabled &&
    (!["COPPER", "ALUMINIUM"].includes(tradeInMaterial) ||
      !(Number(tradeInQuantity) > 0) ||
      Math.round(Number(tradeInQuantity) * 1000) !==
        Number(tradeInQuantity) * 1000 ||
      !["KG", "METER"].includes(tradeInUnit) ||
      !(Number(tradeInCredit) > 0) ||
      Math.abs(
        Number(tradeInCredit) * 100 -
          Math.round(Number(tradeInCredit) * 100),
      ) > 1e-8);

  const buyerIsInvalid =
    (buyerType === "CUSTOMER" &&
      (customerMode === "walkin" ||
        (customerMode === "new" && !newCustomerName.trim())));
  const requestedByWireSize = lines.reduce((totals, line) => {
    if (line.wireSizeId) {
      totals.set(
        line.wireSizeId,
        (totals.get(line.wireSizeId) ?? 0) +
          (Number(line.quantityMeters) || 0)
      );
    }
    return totals;
  }, new Map<string, number>());
  const lineHasInsufficientStock = [...requestedByWireSize].some(
    ([wireSizeId, requested]) => {
      const available =
        availability.find(
          (item) =>
            item.wireSizeId === wireSizeId &&
            item.warehouseId === warehouseId
        )?.metres ?? 0;
      return requested > available + 0.000001;
    }
  );

  const canSubmit =
    warehouses.length > 0 &&
    !lineHasInvalidData &&
    !tradeInIsInvalid &&
    !lineHasInsufficientStock &&
    !buyerIsInvalid &&
    !invalidPartyGstin &&
    !discountPercentInvalid &&
    amountPaid.trim() !== "" &&
    paymentMethod !== "" &&
    appliedDiscount <= subtotal &&
    paid <= total;

  return (
    <div className="admin-page-content space-y-7 px-1 sm:px-2">
      <AdminPageHeader
        title={addPage ? "Create Invoice" : "All Invoices"}
        description={addPage ? "" : "Manage customer invoices and payments."}
        addHref="/admin/sales/add-sale"
        addLabel="Add Sale"
        backHref={addPage ? "/admin/sales" : undefined}
      />

      {!addPage && (
      <>
      {/* Dashboard tiles */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatTile
          title="Total Sales"
          value={
            <AnimatedNumber
              value={metrics.totalRevenue}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          hint={`${metrics.invoiceCount} invoices recorded`}
          accent="bg-indigo-500"
          tone="indigo"
          details={tileDetails[0]}
        />

        <StatTile
          title="Highest Selling Wire"
          value={
            best ? (
              <AnimatedNumber
                value={best.quantityMeters}
                maximumFractionDigits={3}
                suffix=" m"
              />
            ) : (
              "—"
            )
          }
          hint={best?.name ?? "No sales recorded"}
          accent="bg-emerald-500"
          tone="emerald"
          details={tileDetails[1]}
        />

        <StatTile
          title="Lowest Selling Wire"
          value={
            least ? (
              <AnimatedNumber
                value={least.quantityMeters}
                maximumFractionDigits={3}
                suffix=" m"
              />
            ) : (
              "—"
            )
          }
          hint={least?.name ?? "No sales recorded"}
          accent="bg-amber-500"
          tone="amber"
          details={tileDetails[2]}
        />

        <StatTile
          title="Today's Sales"
          value={
            <AnimatedNumber
              value={metrics.todayRevenue}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          hint={`${metrics.todayCount} invoices today`}
          accent="bg-sky-500"
          tone="sky"
          details={tileDetails[3]}
        />

        <StatTile
          title="Pending Payments"
          value={
            <AnimatedNumber
              value={metrics.pendingAmount}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          hint={`${metrics.pendingCount} invoices with balance`}
          accent="bg-rose-500"
          tone="rose"
          details={tileDetails[4]}
        />

        <StatTile
          title="This Month"
          value={
            <AnimatedNumber
              value={metrics.monthRevenue}
              currency="INR"
              minimumFractionDigits={2}
              maximumFractionDigits={2}
            />
          }
          hint="Sales value for current month"
          accent="bg-violet-500"
          tone="violet"
          details={tileDetails[5]}
        />
      </section>

      {/* Sales history */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Invoice records
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {sales.length} invoices from the database
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(200px,1fr)_160px]">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice, buyer, wire..."
              className={input}
            />

            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={input}
            >
              <option value="ALL">All payments</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partially paid</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Buyer</th>
                <th className="px-5 py-3">Buyer type</th>
                <th className="px-5 py-3">Items</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Due</th>
                <th className="px-5 py-3">Payment</th>
              </tr>
            </thead>

            <tbody>
              {filteredSales.map((sale) => (
                <tr
                  key={sale.id}
                  className="border-t border-slate-100 hover:bg-slate-50"
                >
                  <td className="px-5 py-4 font-semibold text-indigo-700">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoiceId(sale.id)}
                      className="text-left hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      {sale.invoiceNumber}
                    </button>
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {sale.customerName}
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {sale.buyerType.replaceAll("_", " ")}
                  </td>

                  <td className="max-w-xs truncate px-5 py-4 text-slate-500">
                    {sale.itemSummary}
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {new Date(sale.saleDate).toLocaleDateString("en-IN")}
                  </td>

                  <td className="px-5 py-4 font-medium">
                    {inr(sale.totalAmount)}
                  </td>

                  <td className="px-5 py-4">
                    {inr(sale.balanceDue)}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        sale.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-700"
                          : sale.paymentStatus === "PARTIAL"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {sale.paymentStatus}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredSales.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-sm text-slate-500"
                  >
                    No sales match this search. Add a sale to begin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedInvoiceId(null);
          }}
        >
          <section
            ref={invoiceDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-preview-title"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                  <ReceiptText size={19} />
                </span>
                <div className="min-w-0">
                  <h2 id="invoice-preview-title" className="truncate text-lg font-bold text-slate-950">
                    Invoice {selectedInvoice.invoiceNumber}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedInvoiceIndex >= 0
                      ? `${selectedInvoiceIndex + 1} of ${filteredSales.length} invoices`
                      : "Outside the current filter"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous invoice"
                  disabled={selectedInvoiceIndex <= 0}
                  onClick={() => setSelectedInvoiceId(filteredSales[selectedInvoiceIndex - 1]?.id ?? null)}
                  className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft size={19} />
                </button>
                <button
                  type="button"
                  aria-label="Next invoice"
                  disabled={
                    selectedInvoiceIndex < 0 ||
                    selectedInvoiceIndex >= filteredSales.length - 1
                  }
                  onClick={() => setSelectedInvoiceId(filteredSales[selectedInvoiceIndex + 1]?.id ?? null)}
                  className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight size={19} />
                </button>
                <button
                  type="button"
                  aria-label="Close invoice preview"
                  data-invoice-close
                  onClick={() => setSelectedInvoiceId(null)}
                  className="ml-1 grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X size={19} />
                </button>
              </div>
            </header>

            <div className="overflow-y-auto px-5 py-6 sm:px-7">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Bill to
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">{selectedInvoice.customerName}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedInvoice.buyerType.replaceAll("_", " ")}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Invoice date
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">
                    {new Date(selectedInvoice.saleDate).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      selectedInvoice.paymentStatus === "PAID"
                        ? "bg-emerald-50 text-emerald-700"
                        : selectedInvoice.paymentStatus === "PARTIAL"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {selectedInvoice.paymentStatus}
                  </span>
                </div>
              </div>

              <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[500px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3 text-right">Quantity</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedInvoice.items.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="px-4 py-3 font-medium text-slate-800">{item.description}</td>
                        <td className="px-4 py-3 text-right text-slate-600">
                          {fmt(item.quantityMeters)} m
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600">{inr(item.unitPrice)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800">{inr(item.lineTotal)}</td>
                      </tr>
                    ))}
                    {selectedInvoice.items.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-5 text-center text-slate-500">
                          {selectedInvoice.itemSummary || "No item details"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {selectedInvoice.tradeIns.length > 0 && (
                <div className="mt-4 rounded-xl border border-slate-200 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Trade-in details
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {selectedInvoice.tradeIns.map((tradeIn, index) => (
                      <div
                        key={`${tradeIn.material}-${index}`}
                        className="flex items-center justify-between gap-4 text-sm"
                      >
                        <span className="font-medium text-slate-800">
                          {tradeIn.material} · {fmt(tradeIn.quantity)}{" "}
                          {tradeIn.unit}
                        </span>
                        <span className="shrink-0 text-slate-600">
                          Credit {inr(tradeIn.creditAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <dl className="ml-auto mt-5 grid max-w-sm grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="text-right font-medium text-slate-800">{inr(selectedInvoice.subtotal)}</dd>
                {selectedInvoice.discount > 0 && (
                  <>
                    <dt className="text-slate-500">Discount</dt>
                    <dd className="text-right font-medium text-slate-800">−{inr(selectedInvoice.discount)}</dd>
                  </>
                )}
                {selectedInvoice.taxAmount > 0 && (
                  <>
                    <dt className="text-slate-500">GST</dt>
                    <dd className="text-right font-medium text-slate-800">{inr(selectedInvoice.taxAmount)}</dd>
                  </>
                )}
                <dt className="border-t border-slate-200 pt-3 font-bold text-slate-900">Invoice total</dt>
                <dd className="border-t border-slate-200 pt-3 text-right font-bold text-slate-900">{inr(selectedInvoice.totalAmount)}</dd>
                <dt className="text-slate-500">Paid</dt>
                <dd className="text-right font-medium text-emerald-700">{inr(selectedInvoice.amountPaid)}</dd>
                <dt className="font-semibold text-rose-700">Balance due</dt>
                <dd className="text-right font-bold text-rose-700">{inr(selectedInvoice.balanceDue)}</dd>
              </dl>
            </div>

            <footer className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              {selectedInvoice.balanceDue > 0 ? (
                <Link
                  href={`/admin/sales/payments?invoiceId=${encodeURIComponent(selectedInvoice.id)}`}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Record payment
                </Link>
              ) : (
                <span className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
                  Paid in full
                </span>
              )}
              <Link
                href={`/admin/sales/${selectedInvoice.id}`}
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Open full invoice
              </Link>
            </footer>
          </section>
        </div>
      )}
      </>
      )}

      {/* Add sale form */}
      {showSaleForm && (
        <div className="w-full pb-4">
          <DashboardActionForm
            id="sale-invoice-form"
            action={createSale}
            className="w-full"
          >
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.9fr)]">
            <div className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:p-4">
              <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-white/10">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Sales invoice
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  DRAFT
                </span>
              </header>

              <section className="space-y-2 border-b border-slate-200 pb-3 dark:border-white/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">
                      Invoice seller details
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Choose the GST registration to print on this invoice.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <select
                      name="sellerProfileSource"
                      aria-label="Invoice seller profile"
                      value={sellerProfileSource}
                      onChange={(event) => {
                        const nextSource =
                          event.target.value === "COMPANY"
                            ? "COMPANY"
                            : "SAVED";
                        setSellerProfileSource(nextSource);
                        setSellerDetailsExpanded(
                          nextSource === "SAVED" && !hasSavedSellerDetails,
                        );
                      }}
                      className={`${input} w-full sm:w-56`}
                    >
                      <option value="SAVED">Saved invoice details</option>
                      <option value="COMPANY">Company Profile</option>
                    </select>
                    {sellerProfileSource === "SAVED" && (
                      <button
                        type="button"
                        aria-expanded={sellerDetailsExpanded}
                        aria-controls="sales-seller-details-fields"
                        onClick={() =>
                          setSellerDetailsExpanded((expanded) => !expanded)
                        }
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {sellerDetailsExpanded ? "Done" : "Edit"}
                      </button>
                    )}
                  </div>
                </div>

                <div id="sales-seller-details-fields">
                  {sellerDetailsExpanded ? (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Edit the seller information printed on this invoice.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Company name
                          <input
                            name="sellerCompanyName"
                            maxLength={160}
                            value={sellerCompanyName}
                            onChange={(event) =>
                              setSellerCompanyName(event.target.value)
                            }
                            className={input}
                            placeholder="e.g. Nexan Cables"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Legal name
                          <input
                            name="sellerLegalName"
                            maxLength={160}
                            value={sellerLegalName}
                            onChange={(event) =>
                              setSellerLegalName(event.target.value)
                            }
                            className={input}
                            placeholder="Registered legal name"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          GSTIN
                          <input
                            name="sellerGstin"
                            maxLength={15}
                            value={sellerGstin}
                            onChange={(event) =>
                              setSellerGstin(event.target.value.toUpperCase())
                            }
                            className={input}
                            placeholder="Seller GSTIN"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Phone
                          <input
                            name="sellerPhone"
                            maxLength={20}
                            value={sellerPhone}
                            onChange={(event) =>
                              setSellerPhone(event.target.value)
                            }
                            className={input}
                            placeholder="Company phone"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Email
                          <input
                            name="sellerEmail"
                            type="email"
                            maxLength={254}
                            value={sellerEmail}
                            onChange={(event) =>
                              setSellerEmail(event.target.value)
                            }
                            className={input}
                            placeholder="Company email"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                          Address
                          <textarea
                            name="sellerAddress"
                            rows={2}
                            maxLength={500}
                            value={sellerAddress}
                            onChange={(event) =>
                              setSellerAddress(event.target.value)
                            }
                            className={input}
                            placeholder="Company address"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          City
                          <input
                            name="sellerCity"
                            maxLength={100}
                            value={sellerCity}
                            onChange={(event) =>
                              setSellerCity(event.target.value)
                            }
                            className={input}
                            placeholder="City"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          State
                          <input
                            name="sellerState"
                            maxLength={100}
                            value={sellerState}
                            onChange={(event) =>
                              setSellerState(event.target.value)
                            }
                            className={input}
                            placeholder="State"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Postal code
                          <input
                            name="sellerPostalCode"
                            inputMode="numeric"
                            maxLength={6}
                            value={sellerPostalCode}
                            onChange={(event) =>
                              setSellerPostalCode(event.target.value)
                            }
                            className={input}
                            placeholder="6-digit postal code"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                          Invoice declaration
                          <textarea
                            name="sellerDeclaration"
                            rows={2}
                            maxLength={2000}
                            value={sellerDeclaration}
                            onChange={(event) =>
                              setSellerDeclaration(event.target.value)
                            }
                            className={input}
                            placeholder="Optional invoice declaration"
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                      <input
                        type="hidden"
                        name="sellerCompanyName"
                        value={sellerCompanyName}
                      />
                      <input
                        type="hidden"
                        name="sellerLegalName"
                        value={sellerLegalName}
                      />
                      <input
                        type="hidden"
                        name="sellerGstin"
                        value={sellerGstin}
                      />
                      <input
                        type="hidden"
                        name="sellerPhone"
                        value={sellerPhone}
                      />
                      <input
                        type="hidden"
                        name="sellerEmail"
                        value={sellerEmail}
                      />
                      <input
                        type="hidden"
                        name="sellerAddress"
                        value={sellerAddress}
                      />
                      <input
                        type="hidden"
                        name="sellerCity"
                        value={sellerCity}
                      />
                      <input
                        type="hidden"
                        name="sellerState"
                        value={sellerState}
                      />
                      <input
                        type="hidden"
                        name="sellerPostalCode"
                        value={sellerPostalCode}
                      />
                      <input
                        type="hidden"
                        name="sellerDeclaration"
                        value={sellerDeclaration}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {sellerCompanyName || "No seller name saved yet"}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                          {[
                            sellerLegalName,
                            sellerGstin,
                            sellerPhone,
                            sellerEmail,
                            sellerAddressPreview,
                          ]
                            .filter(Boolean)
                            .join(" · ") ||
                            (sellerProfileSource === "COMPANY"
                              ? "No company details found in Company Profile"
                              : "Add seller details before saving")}
                        </p>
                        {sellerProfileSource === "COMPANY" && (
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Company Profile is used for this invoice only; your saved invoice details stay unchanged.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Buyer type */}
              <section className="space-y-3">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    Buyer and delivery
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    {
                      value: "CUSTOMER",
                      label: "Customer",
                      description: "Existing or new customer",
                    },
                    {
                      value: "WALK_IN",
                      label: "Walk-in",
                      description: "Unregistered buyer",
                    },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setBuyerType(
                          option.value as
                            | "CUSTOMER"
                            | "WALK_IN"
                        );
                        setCustomerMode("walkin");
                        setNewCustomerName("");
                        setNewCustomerPhone("");
                        setNewCustomerEmail("");
                        setNewCustomerGstin("");
                        setNewCustomerAddress("");
                        setNewCustomerCity("");
                        setNewCustomerState("");
                        setNewCustomerPostalCode("");
                        setShipToName("");
                        setShipToGstin("");
                        setShipToAddress("");
                        setShipToCity("");
                        setShipToState("");
                        setShipToPostalCode("");
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        buyerType === option.value
                          ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100 dark:border-indigo-400 dark:bg-indigo-400/10 dark:ring-indigo-400/20"
                          : "border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20"
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {option.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {option.description}
                      </p>
                    </button>
                  ))}
                </div>

                <input
                  type="hidden"
                  name="buyerType"
                  value={buyerType}
                />

                {buyerType === "CUSTOMER" && (
                  <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
                    <label className="block space-y-2 text-sm font-medium text-slate-700">
                      Select customer
                      <select
                        name="customerId"
                        value={selectedCustomerId}
                        onChange={(event) =>
                          setCustomerMode(
                            event.target.value || "walkin"
                          )
                        }
                        className={input}
                      >
                        <option value="">Select existing customer</option>
                        {customers.map((customer) => (
                          <option
                            key={customer.id}
                            value={customer.id}
                          >
                            {customer.name}
                            {customer.phone
                              ? ` · ${customer.phone}`
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        Or create a new customer.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomerMode(
                            customerMode === "new" ? "walkin" : "new"
                          )
                        }
                        className="text-xs font-semibold text-indigo-600"
                      >
                        {customerMode === "new"
                          ? "Cancel new customer"
                          : "＋ Add new customer"}
                      </button>
                    </div>

                    {customerMode === "new" && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          name="newCustomerName"
                          required
                          value={newCustomerName}
                          onChange={(event) => setNewCustomerName(event.target.value)}
                          placeholder="Customer name"
                          className={input}
                        />
                        <input
                          name="newCustomerPhone"
                          value={newCustomerPhone}
                          onChange={(event) => setNewCustomerPhone(event.target.value)}
                          placeholder="Phone"
                          className={input}
                        />
                        <input
                          name="newCustomerEmail"
                          type="email"
                          value={newCustomerEmail}
                          onChange={(event) => setNewCustomerEmail(event.target.value)}
                          placeholder="Email"
                          className={input}
                        />
                        <input
                          name="newCustomerGstin"
                          value={newCustomerGstin}
                          onChange={(event) =>
                            setNewCustomerGstin(event.target.value.toUpperCase())
                          }
                          maxLength={15}
                          placeholder="GSTIN (optional)"
                          className={input}
                        />
                        <input
                          name="newCustomerAddress"
                          value={newCustomerAddress}
                          onChange={(event) =>
                            setNewCustomerAddress(event.target.value)
                          }
                          placeholder="Billing address"
                          className={input}
                        />
                        <IndiaLocationFields
                          cityName="newCustomerCity"
                          stateName="newCustomerState"
                          onStateChange={(value) => {
                            setNewCustomerState(value);
                            setNewCustomerCity("");
                          }}
                          onCityChange={setNewCustomerCity}
                        />
                        <input
                          name="newCustomerPostalCode"
                          inputMode="numeric"
                          maxLength={6}
                          value={newCustomerPostalCode}
                          onChange={(event) =>
                            setNewCustomerPostalCode(event.target.value)
                          }
                          placeholder="Postal code"
                          className={input}
                        />
                      </div>
                    )}

                    {customerMode === "walkin" && (
                      <p className="text-xs text-rose-600">
                        Select an existing customer or add a new one to
                        continue.
                      </p>
                    )}
                  </div>
                )}

                <details className="border-t border-slate-200 pt-3 dark:border-white/10">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-800 marker:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-100">
                    Delivery address & consignee
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      Optional
                    </span>
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      Leave blank to use the buyer&apos;s billing details.
                    </span>
                  </summary>
                  <div className="grid gap-3 pt-3 sm:grid-cols-2">
                    <input
                      name="shipToName"
                      maxLength={160}
                      value={shipToName}
                      onChange={(event) => setShipToName(event.target.value)}
                      placeholder="Consignee / ship-to name"
                      className={input}
                    />
                    <input
                      name="shipToGstin"
                      value={shipToGstin}
                      onChange={(event) =>
                        setShipToGstin(event.target.value.toUpperCase())
                      }
                      maxLength={15}
                      placeholder="Consignee GSTIN (if different)"
                      className={input}
                    />
                    <input
                      name="shipToAddress"
                      maxLength={500}
                      value={shipToAddress}
                      onChange={(event) =>
                        setShipToAddress(event.target.value)
                      }
                      placeholder="Consignee address"
                      className={`${input} sm:col-span-2`}
                    />
                    {buyerType === "WALK_IN" && (
                      <>
                        <IndiaLocationFields
                          cityName="shipToCity"
                          stateName="shipToState"
                          cityLabel="Consignee city"
                          stateLabel="Consignee state"
                          onStateChange={(value) => {
                            setShipToState(value);
                            setShipToCity("");
                          }}
                          onCityChange={setShipToCity}
                        />
                        <input
                          name="shipToPostalCode"
                          inputMode="numeric"
                          maxLength={6}
                          value={shipToPostalCode}
                          onChange={(event) =>
                            setShipToPostalCode(event.target.value)
                          }
                          placeholder="Consignee postal code"
                          className={input}
                        />
                      </>
                    )}
                  </div>
                </details>
              </section>

              {/* Wire items */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">
                      Invoice items
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={addLine}
                    className="shrink-0 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    ＋ Add item
                  </button>
                </div>
                {lines.map((line, index) => {
                  const selectedSize = catalogue.find(
                    (item) => item.id === line.wireSizeId,
                  );

                  const selectedAvailability =
                    availability.find(
                      (item) =>
                        item.wireSizeId === line.wireSizeId &&
                        item.warehouseId === warehouseId
                    )?.metres ?? 0;

                  const lineTotal =
                    (Number(line.quantityMeters) || 0) *
                    (Number(line.unitPrice) || 0);

                  return (
                    <div
                      key={line.id}
                      className="border-b border-slate-200 py-2.5 last:border-0 dark:border-white/10"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-800">
                          Item {index + 1}
                        </p>

                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          disabled={lines.length === 1}
                          className="text-xs font-medium text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(4.5rem,0.65fr)_minmax(5rem,0.8fr)] items-end gap-2">
                        <label className="min-w-0 space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Item
                          <CataloguePicker
                            id={`${lineIdPrefix}-sale-wire-catalogue-${line.id}`}
                            options={catalogue}
                            value={line.productSearch}
                            onQueryChange={(value) =>
                              updateLine(line.id, {
                                productSearch: value,
                                materialId: "",
                                categoryId: "",
                                coreLabel: "",
                                wireSizeId: "",
                                quantityMeters: "",
                                unitPrice: "",
                                saveDefaultSaleRate: false,
                                hsnCode: "",
                              })
                            }
                            onSelect={(selectedProduct) =>
                              updateLine(line.id, {
                                productSearch: catalogueLabel(selectedProduct),
                                materialId: selectedProduct.materialId,
                                categoryId: selectedProduct.categoryId,
                                coreLabel: selectedProduct.coreLabel ?? "",
                                wireSizeId: selectedProduct.id,
                                quantityMeters: "",
                                unitPrice:
                                  selectedProduct.defaultSaleRate == null
                                    ? ""
                                    : String(selectedProduct.defaultSaleRate),
                                saveDefaultSaleRate: false,
                                hsnCode: selectedProduct.hsnCode ?? "",
                              })
                            }
                          />
                        </label>

                        <label className="min-w-0 space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Qty (m)
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={line.quantityMeters}
                            onChange={(event) =>
                              updateLine(line.id, {
                                quantityMeters: event.target.value,
                              })
                            }
                            className={`${input} min-w-0 px-2 py-2 text-xs`}
                            placeholder="0"
                          />
                        </label>

                        <label className="min-w-0 space-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Rate (₹/m)
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(event) => {
                              const value = event.target.value;
                              updateLine(line.id, {
                                unitPrice: value,
                                saveDefaultSaleRate:
                                  (selectedSize?.defaultSaleRate == null ||
                                    selectedSize.defaultSaleRate === 0) &&
                                  value.trim() !== "",
                              });
                            }}
                            className={`${input} min-w-0 px-2 py-2 text-xs`}
                            placeholder="0.00"
                          />
                        </label>
                      </div>
                      <p className="mt-1 text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                        {selectedSize?.defaultSaleRate != null &&
                        selectedSize.defaultSaleRate > 0
                          ? "Rate defaults from the catalogue; edits apply to this sale."
                          : "No default catalogue rate; enter a price."}
                      </p>

                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-medium text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300">
                          HSN / SAC and tax details
                        </summary>
                        <div className="mt-2 grid gap-2 rounded-lg bg-slate-50 p-2.5 sm:grid-cols-2 dark:bg-slate-800/70">
                          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                            HSN / SAC code
                            <input
                              value={line.hsnCode}
                              readOnly={Boolean(selectedSize?.hsnCode)}
                              onChange={(event) =>
                                updateLine(line.id, {
                                  hsnCode: event.target.value.replace(/\D/g, "").slice(0, 8),
                                })
                              }
                              inputMode="numeric"
                              placeholder={
                                selectedSize?.hsnCode
                                  ? "Loaded from catalogue"
                                  : "Enter product HSN/SAC"
                              }
                              className={`${input} py-2`}
                            />
                            <span className="block text-[11px] font-normal text-slate-500">
                              {selectedSize?.hsnCode
                                ? "Saved HSN is locked here; change it in Categories."
                                : "An entered HSN is saved as this size’s default."}
                            </span>
                          </label>
                        </div>
                      </details>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs dark:border-white/10">
                        <span className="text-slate-500">
                          Available in selected warehouse
                        </span>

                        <strong
                          className={
                            selectedAvailability > 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }
                        >
                          {fmt(selectedAvailability)} m
                        </strong>

                        <span className="font-semibold text-slate-800">
                          Line total: {inr(lineTotal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </section>

              <details className="border-t border-slate-200 pt-3 dark:border-white/10">
                <summary className="cursor-pointer text-sm font-semibold text-slate-800 marker:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-100">
                  Old cable trade-in
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    Optional
                  </span>
                </summary>
                <div className="space-y-3 pt-3">
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 dark:border-white/10 dark:bg-slate-800 dark:text-slate-100">
                  <input
                    type="checkbox"
                    name="hasTradeIn"
                    value="yes"
                    checked={tradeInEnabled}
                    onChange={(event) => setTradeInEnabled(event.target.checked)}
                    className="mt-0.5 size-4 shrink-0 accent-indigo-600"
                  />
                  <span>Customer is giving old copper or aluminium cable for a discount</span>
                  </label>

                  {tradeInEnabled && (
                    <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Metal
                      <select
                        name="tradeInMaterial"
                        required
                        value={tradeInMaterial}
                        onChange={(event) => setTradeInMaterial(event.target.value)}
                        className={input}
                      >
                        <option value="">Select metal</option>
                        <option value="COPPER">Copper</option>
                        <option value="ALUMINIUM">Aluminium</option>
                      </select>
                    </label>

                    <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Quantity
                      <div className="flex gap-2">
                        <input
                          name="tradeInQuantity"
                          type="number"
                          min="0.001"
                          step="0.001"
                          required
                          value={tradeInQuantity}
                          onChange={(event) =>
                            setTradeInQuantity(event.target.value)
                          }
                          className={input}
                          placeholder="Enter quantity"
                        />
                        <select
                          name="tradeInUnit"
                          value={tradeInUnit}
                          onChange={(event) => setTradeInUnit(event.target.value)}
                          aria-label="Trade-in quantity unit"
                          className={`${input} max-w-28`}
                        >
                          <option value="METER">Metres</option>
                          <option value="KG">Kg</option>
                        </select>
                      </div>
                    </label>

                    <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                      Agreed trade-in discount / credit (₹)
                      <input
                        name="tradeInCredit"
                        type="number"
                        min="0.01"
                        max={Math.max(0, subtotal - safeDiscount - percentageDiscountAmount).toFixed(2)}
                        step="0.01"
                        required
                        value={tradeInCredit}
                        onChange={(event) =>
                          setTradeInCredit(event.target.value)
                        }
                        className={input}
                        placeholder="Enter the agreed amount"
                      />
                    </label>
                    </div>
                  )}
                </div>
              </details>

              <input
                type="hidden"
                name="itemsJson"
                value={itemsJson}
              />

              <details className="border-t border-slate-200 pt-3 dark:border-white/10">
                <summary className="cursor-pointer text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-200">
                  Invoice notes
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    Optional
                  </span>
                </summary>
                <div className="pt-3">
                  <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Notes
                    <textarea
                      name="notes"
                      rows={2}
                      maxLength={1000}
                      value={invoiceNotes}
                      onChange={(event) => setInvoiceNotes(event.target.value)}
                      className={input}
                      placeholder="Optional invoice notes"
                    />
                  </label>
                </div>
              </details>

              <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Discounts
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Discount (%)
                    <input
                      name="discountPercent"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={discountPercent}
                      onChange={(event) =>
                        setDiscountPercent(event.target.value)
                      }
                      className={input}
                    />
                  </label>
                  <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Additional discount (₹)
                    <input
                      name="discount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={discount}
                      onChange={(event) => setDiscount(event.target.value)}
                      className={input}
                    />
                  </label>
                </div>
              </section>

              {warehouses.length === 0 && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                  Create an active warehouse before recording sales.
                </p>
              )}

              {catalogue.length === 0 && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                  No wire catalogue sizes are available. Add catalogue
                  sizes before recording a sale.
                </p>
              )}

            </div>

            <aside
              aria-label="Live invoice preview"
              className="min-w-0 xl:sticky xl:top-[8.5rem] xl:max-h-[calc(100vh-9.5rem)] xl:overflow-y-auto"
            >
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/20">
                <div className="bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                        Live invoice preview
                      </p>
                      <h2 className="mt-1 truncate text-lg font-bold">
                        {sellerCompanyName || "Enter seller name"}
                      </h2>
                      {sellerLegalName && sellerLegalName !== sellerCompanyName && (
                        <p className="mt-0.5 truncate text-xs text-white/80">
                          {sellerLegalName}
                        </p>
                      )}
                      {sellerGstin && (
                        <p className="mt-1 text-[11px] text-white/80">
                          GSTIN {sellerGstin}
                        </p>
                      )}
                      {sellerAddressPreview && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-white/80">
                          {sellerAddressPreview}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                      Draft
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/20 pt-3 text-xs">
                    <span className="text-white/75">Invoice number</span>
                    <span className="font-semibold">Generated on save</span>
                  </div>
                </div>

                <div className="space-y-4 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Bill to
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {previewBuyerName}
                      </p>
                      {previewBuyerContact && (
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {previewBuyerContact}
                        </p>
                      )}
                      {previewBuyerAddress && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {previewBuyerAddress}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Ship to
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {previewShipToName}
                      </p>
                      {previewShipToAddress && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {previewShipToAddress}
                        </p>
                      )}
                      {previewShipToGstin && (
                        <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          GSTIN {previewShipToGstin}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Items
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {lines.length} {lines.length === 1 ? "item" : "items"}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {previewLines.map((line) => (
                        <div
                          key={line.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-800/60"
                        >
                          <p className={`break-words text-xs font-semibold ${line.selected ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>
                            {line.label}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">
                              {fmt(line.quantity)} m × {inr(line.rate)}
                            </span>
                            <span className="shrink-0 font-semibold text-slate-900 dark:text-white">
                              {inr(line.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <section className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <span>
                        GST
                        <span className="ml-1.5 font-normal text-slate-500 dark:text-slate-400">
                          {gstEnabled
                            ? !taxRatesValid
                              ? "Invalid Company Profile rates"
                              : taxKind === "INTER"
                                ? `IGST ${igstRate.toFixed(2)}%`
                                : taxKind === "INTRA"
                                  ? `CGST ${cgstRate.toFixed(2)}% + SGST ${sgstRate.toFixed(2)}%`
                                  : "Select state"
                            : "Not applied"}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={
                            gstEnabled
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-slate-500 dark:text-slate-400"
                          }
                        >
                          {gstEnabled ? "On" : "Off"}
                        </span>
                        <input
                          name="gstEnabled"
                          type="checkbox"
                          checked={gstEnabled}
                          onChange={(event) =>
                            setGstEnabled(event.target.checked)
                          }
                          aria-label="Apply configured GST"
                          className="size-4 accent-indigo-600"
                        />
                      </span>
                    </label>
                    {taxConfigurationInvalid && (
                      <p className="text-[10px] leading-4 text-amber-700 dark:text-amber-300">
                        GST details are incomplete, so tax may not be calculated. This invoice can still be created.
                      </p>
                    )}
                    <div className="flex justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                      <span>Subtotal</span>
                      <span>{inr(subtotal)}</span>
                    </div>
                    {percentageDiscountAmount > 0 && (
                      <div className="flex justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <span>Discount ({safeDiscountPercent}%)</span>
                        <span>−{inr(percentageDiscountAmount)}</span>
                      </div>
                    )}
                    {safeDiscount > 0 && (
                      <div className="flex justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <span>Additional discount</span>
                        <span>−{inr(safeDiscount)}</span>
                      </div>
                    )}
                    {safeTradeInCredit > 0 && (
                      <div className="flex justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <span>Trade-in credit</span>
                        <span>−{inr(safeTradeInCredit)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                      <span>GST amount</span>
                      <span>{inr(gstEnabled ? taxPreview.taxAmount : 0)}</span>
                    </div>
                    <div className="flex justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5 dark:border-indigo-300/20 dark:bg-indigo-400/10">
                      <span className="text-sm font-bold text-indigo-900 dark:text-indigo-100">
                        Invoice total
                      </span>
                      <span className="text-sm font-bold text-indigo-900 dark:text-indigo-100">
                        {inr(total)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-white/10 dark:bg-slate-800/70">
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Total in words
                      </p>
                      <p className="mt-0.5 text-xs font-semibold leading-4 text-slate-800 dark:text-slate-100">
                        {amountInWords(total)}
                      </p>
                    </div>
                    <div className="flex justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>Received{paymentMethod ? ` · ${paymentMethod}` : ""}</span>
                      <span>{inr(paid)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <span>Balance due · {previewPaymentStatus}</span>
                      <span>{inr(balance)}</span>
                    </div>
                  </section>

                  <section className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-300/20 dark:bg-emerald-400/5">
                    <div className="grid grid-cols-2 gap-1">
                      <label className="min-w-0 space-y-1 text-[11px] font-semibold text-emerald-950 dark:text-emerald-100">
                        Amount received (₹)
                        <input
                          name="amountPaid"
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={amountPaid}
                          onChange={(event) => setAmountPaid(event.target.value)}
                          className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-sm font-bold text-emerald-950 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200 dark:border-emerald-300/30 dark:bg-slate-900 dark:text-emerald-100 dark:focus:ring-emerald-400/20"
                        />
                      </label>
                      <label className="min-w-0 space-y-1 text-[11px] font-semibold text-emerald-950 dark:text-emerald-100">
                        Payment method
                        <select
                          name="paymentMethod"
                          required
                          value={paymentMethod}
                          onChange={(event) =>
                            setPaymentMethod(event.target.value)
                          }
                          className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200 dark:border-emerald-300/30 dark:bg-slate-900 dark:text-white dark:focus:ring-emerald-400/20"
                        >
                          <option value="">Select</option>
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Card">Card</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </label>
                    </div>
                  </section>

                  <button
                    type="submit"
                    disabled={!canSubmit || catalogue.length === 0}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ClipboardList size={17} />
                    Create invoice & deduct stock
                  </button>
                  <Link
                    href="/admin/sales"
                    className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </Link>
                </div>
              </div>
            </aside>
            </div>

            <div className="hidden">
              <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center justify-between gap-4 sm:justify-start">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Invoice total
                    </p>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white">{inr(total)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                      Balance due · {previewPaymentStatus}
                    </p>
                    <p className="text-sm font-bold text-amber-800 dark:text-amber-200">{inr(balance)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)] gap-2 sm:mt-0 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={() => salePreviewDialogRef.current?.showModal()}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 px-2 py-2.5 text-xs font-semibold text-indigo-700 dark:border-indigo-300/20 dark:text-indigo-200"
                  >
                    <ReceiptText size={14} />
                    Preview
                  </button>
                  <Link
                    href="/admin/sales"
                    className="flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={!canSubmit || catalogue.length === 0}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-2 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ClipboardList size={14} />
                    Create invoice
                  </button>
                </div>
              </div>
            </div>

            <dialog
              ref={salePreviewDialogRef}
              aria-labelledby="sale-draft-preview-title"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  salePreviewDialogRef.current?.close();
                }
              }}
              className="fixed left-1/2 top-1/2 m-0 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-hidden border-0 bg-transparent p-0 text-left shadow-2xl backdrop:bg-slate-950/60 dark:backdrop:bg-slate-950/75"
            >
              <div className="flex max-h-[90dvh] min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900">
                <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <ReceiptText
                          size={17}
                          className="mt-0.5 shrink-0 text-white/80"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <p className="break-words text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                            {sellerCompanyName || "Enter seller name"}
                          </p>
                          {sellerLegalName &&
                            sellerLegalName !== sellerCompanyName && (
                              <p className="break-words text-[10px] text-white/80">
                                {sellerLegalName}
                              </p>
                            )}
                          {sellerAddressPreview && (
                            <p className="max-w-64 break-words text-[10px] leading-4 text-white/80">
                              {sellerAddressPreview}
                            </p>
                          )}
                          {sellerGstin && (
                            <p className="break-words text-[10px] text-white/80">
                              GSTIN {sellerGstin}
                            </p>
                          )}
                          {(sellerPhone || sellerEmail) && (
                            <p className="break-words text-[10px] text-white/80">
                              {[sellerPhone, sellerEmail]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>
                      <h2
                        id="sale-draft-preview-title"
                        className="mt-4 text-xl font-bold tracking-tight"
                      >
                        Invoice preview
                      </h2>
                      <p className="mt-1 text-xs text-white/75">
                        Review the bill before saving
                      </p>
                    </div>
                    <div className="flex shrink-0 items-start gap-2">
                      <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                        Draft
                      </span>
                      <button
                        type="button"
                        autoFocus
                        aria-label="Close full invoice preview"
                        onClick={() => salePreviewDialogRef.current?.close()}
                        className="grid size-9 place-items-center rounded-lg border border-white/25 text-white/90 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="relative mt-5 flex items-center justify-between border-t border-white/20 pt-3 text-xs">
                    <span className="text-white/75">Invoice number</span>
                    <span className="font-semibold">Generated on save</span>
                  </div>
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/5 dark:bg-slate-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Bill to
                      </p>
                      <p className="mt-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {previewBuyerName}
                      </p>
                      {previewBuyerContact && (
                        <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {previewBuyerContact}
                        </p>
                      )}
                      {previewBuyerAddress && (
                        <p className="mt-0.5 text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                          {previewBuyerAddress}
                        </p>
                      )}
                      {billToGstin && (
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          GSTIN {billToGstin}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/5 dark:bg-slate-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Consignee / ship to
                      </p>
                      <p className="mt-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {previewShipToName}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                        {previewShipToAddress ||
                          (buyerType === "WALK_IN"
                            ? "No delivery address provided"
                            : "Same as bill-to address")}
                      </p>
                      {previewShipToGstin && (
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          GSTIN {previewShipToGstin}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/80 px-3 py-2.5 text-xs dark:bg-indigo-400/10 sm:col-span-2">
                      <span className="font-medium text-indigo-700 dark:text-indigo-300">
                        Invoice date
                      </span>
                      <span className="font-semibold text-indigo-950 dark:text-indigo-100">
                        {new Date().toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/80">
                    <span className="text-slate-500 dark:text-slate-400">Warehouse</span>
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {selectedWarehouse?.name || "Select warehouse"}
                    </span>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Items</h3>
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
                        {lines.length}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {previewLines.map((line, index) => {
                        const taxLine = taxPreview.lines[index];
                        return (
                          <div key={line.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-800/60">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className={`text-xs font-semibold ${line.selected ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>
                                  {line.selected ? line.label : `Item ${index + 1} · ${line.label}`}
                                </p>
                                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                  {fmt(line.quantity)} m × {inr(line.rate)}
                                  {line.selected ? ` · ${fmt(line.available)} m available` : ""}
                                </p>
                                {line.selected && (
                                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                    HSN/SAC {line.hsnCode || "—"}
                                  </p>
                                )}
                              </div>
                              <p className="shrink-0 text-xs font-bold text-slate-900 dark:text-white">{inr(line.amount)}</p>
                            </div>
                            {line.selected && taxLine && (
                              <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-[10px] dark:border-white/10">
                                {taxKind === "INTER" && taxLine.igstAmount > 0 && (
                                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                                    <span>IGST OUTPUT@{taxLine.igstRate}%</span>
                                    <span>{inr(taxLine.igstAmount)}</span>
                                  </div>
                                )}
                                {taxKind === "INTRA" && taxLine.sgstAmount > 0 && (
                                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                                    <span>SGST OUTPUT@{taxLine.sgstRate}%</span>
                                    <span>{inr(taxLine.sgstAmount)}</span>
                                  </div>
                                )}
                                {taxKind === "INTRA" && taxLine.cgstAmount > 0 && (
                                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                                    <span>CGST OUTPUT@{taxLine.cgstRate}%</span>
                                    <span>{inr(taxLine.cgstAmount)}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-dashed border-slate-200 pt-4 text-xs dark:border-white/10">
                    <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
                    {safeDiscountPercent > 0 && (
                      <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Discount ({safeDiscountPercent.toFixed(2)}%)</span><span>− {inr(percentageDiscountAmount)}</span></div>
                    )}
                    {safeDiscount > 0 && (
                      <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Additional discount</span><span>− {inr(safeDiscount)}</span></div>
                    )}
                    {safeTradeInCredit > 0 && (
                      <div className="flex justify-between text-indigo-700 dark:text-indigo-300"><span>Old cable trade-in credit</span><span>− {inr(safeTradeInCredit)}</span></div>
                    )}
                    {hasConfiguredTaxRates && taxKind === "INTER" ? (
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>IGST ({igstRate.toFixed(2)}%)</span>
                        <span>{inr(taxPreview.taxAmount)}</span>
                      </div>
                    ) : hasConfiguredTaxRates && taxKind === "INTRA" ? (
                      <>
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span>CGST ({cgstRate.toFixed(2)}%)</span>
                          <span>{inr(taxPreview.lines.reduce((sum, line) => sum + line.cgstAmount, 0))}</span>
                        </div>
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span>SGST ({sgstRate.toFixed(2)}%)</span>
                          <span>{inr(taxPreview.lines.reduce((sum, line) => sum + line.sgstAmount, 0))}</span>
                        </div>
                      </>
                    ) : null}
                    <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900 dark:border-white/10 dark:text-white">
                      <span>Total</span><span>{inr(total)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Received{paymentMethod ? ` · ${paymentMethod}` : ""}</span><span>{inr(paid)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-300">
                      <span>Balance due</span><span>{inr(balance)}</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-slate-800/70">
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Amount Chargeable (in words)
                    </p>
                    <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                      {amountInWords(total)}
                    </p>
                    <p className="mt-1 text-right text-[10px] text-slate-500 dark:text-slate-400">
                      E. &amp; O.E.
                    </p>
                  </div>
                  {taxPreview.taxAmount > 0 && (
                    <div className="rounded-xl border border-slate-100 p-3 text-xs dark:border-white/10">
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Tax Amount (in words)
                      </p>
                      <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                        {amountInWords(taxPreview.taxAmount)}
                      </p>
                    </div>
                  )}
                  <div className="rounded-xl border border-slate-100 p-3 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Declaration
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
                      {sellerDeclaration.trim() || defaultInvoiceDeclaration}
                    </p>
                  </div>
                  {taxConfigurationInvalid && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                      GST details are incomplete, so tax may not be calculated. You can still create this invoice; interstate invoices use IGST only, while intrastate invoices use CGST and SGST.
                    </p>
                  )}
                  {invalidPartyGstin && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700">
                      Enter a valid 15-character buyer or consignee GSTIN.
                    </p>
                  )}
                  {lineHasInsufficientStock && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">
                      One or more quantities exceed the selected warehouse stock. Adjust the quantity or choose another warehouse.
                    </p>
                  )}
                  {invoiceNotes.trim() && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 dark:border-indigo-400/15 dark:bg-indigo-400/10">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Invoice note</p>
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{invoiceNotes}</p>
                    </div>
                  )}
                </div>
              </div>
            </dialog>

          </DashboardActionForm>
        </div>
      )}
    </div>
  );
}
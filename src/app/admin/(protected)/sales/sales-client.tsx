"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ClipboardList,
  MapPin,
  ReceiptText,
  UserRound,
  Wallet,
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

type Supplier = {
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

type CompanyProfile = {
  companyName: string | null;
  legalName: string | null;
  gstin: string | null;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  state: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  phone: string | null;
  email: string | null;
  declaration: string | null;
};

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
  supplierName: string | null;
  saleDate: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: string;
  itemSummary: string;
  quantityMeters: number;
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
  suppliers: Supplier[];
  companyProfile: CompanyProfile | null;
  warehouses: Warehouse[];
  availability: Availability[];
  sales: SaleRecord[];
  productSales: ProductSale[];
  metrics: Metrics;
  mode: "overview" | "add-sale";
};

type Line = {
  id: number;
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

const initialLine = (): Line => ({
  id: Date.now() + Math.random(),
  materialId: "",
  categoryId: "",
  coreLabel: "",
  wireSizeId: "",
  quantityMeters: "",
  unitPrice: "",
  saveDefaultSaleRate: false,
  hsnCode: "",
});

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
  suppliers,
  companyProfile,
  warehouses,
  availability,
  sales,
  productSales,
  metrics,
  mode,
}: Props) {
  const addPage = mode === "add-sale";
  const [buyerType, setBuyerType] = useState<
    "CUSTOMER" | "SUPPLIER" | "WALK_IN"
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
  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState(
    warehouses[0]?.id ?? ""
  );

  const [discount, setDiscount] = useState("0");
  const [tradeInEnabled, setTradeInEnabled] = useState(false);
  const [tradeInMaterial, setTradeInMaterial] = useState("");
  const [tradeInQuantity, setTradeInQuantity] = useState("");
  const [tradeInUnit, setTradeInUnit] = useState("METER");
  const [tradeInCredit, setTradeInCredit] = useState("");
  const [amountPaid, setAmountPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [invoiceNotes, setInvoiceNotes] = useState("");

  const [lines, setLines] = useState<Line[]>([initialLine()]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const subtotal = lines.reduce((sum, line) => {
    const quantity = Number(line.quantityMeters) || 0;
    const rate = Number(line.unitPrice) || 0;

    return sum + Number((quantity * rate).toFixed(2));
  }, 0);

  const safeDiscount = Math.max(0, Number(discount) || 0);
  const safeTradeInCredit = tradeInEnabled
    ? Math.max(0, Number(tradeInCredit) || 0)
    : 0;
  const appliedDiscount = safeDiscount + safeTradeInCredit;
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

      const matchesSearch = `${sale.invoiceNumber} ${sale.customerName} ${sale.supplierName ?? ""} ${sale.itemSummary}`
        .toLowerCase()
        .includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [sales, search, status]);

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
      unitPrice: Number(line.unitPrice),
      saveDefaultSaleRate: line.saveDefaultSaleRate,
      hsnCode: line.hsnCode,
    }))
  );

  const addLine = () => {
    setLines((current) => [...current, initialLine()]);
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
  const selectedSupplier = suppliers.find(
    (supplier) => supplier.id === supplierId
  );
  const selectedWarehouse = warehouses.find(
    (warehouse) => warehouse.id === warehouseId
  );
  const billToGstin =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerGstin
        : selectedCustomer?.gstin ?? ""
      : buyerType === "SUPPLIER"
        ? selectedSupplier?.gstin ?? ""
        : "";
  const billToState =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerState
        : selectedCustomer?.state ?? ""
      : buyerType === "SUPPLIER"
        ? selectedSupplier?.state ?? ""
        : "";
  const placeOfSupplyState =
    shipToState ||
    billToState ||
    (buyerType === "WALK_IN" ? companyProfile?.state ?? "" : "");
  const cgstRate = companyProfile?.cgstRate ?? 0;
  const sgstRate = companyProfile?.sgstRate ?? 0;
  const igstRate = companyProfile?.igstRate ?? 0;
  const hasConfiguredTaxRates = cgstRate > 0 || sgstRate > 0 || igstRate > 0;
  const hasInvoiceItems = lines.some((line) => Boolean(line.wireSizeId));
  const localRatesConfigured = cgstRate > 0 || sgstRate > 0;
  const taxKind = getTaxKind({
    sellerGstin: companyProfile?.gstin,
    buyerGstin: shipToGstin || (shipToState ? null : billToGstin),
    sellerState: companyProfile?.state,
    buyerState: placeOfSupplyState,
  });
  const taxRateMissingForMode =
    (taxKind === "INTER" && localRatesConfigured && igstRate === 0) ||
    (taxKind === "INTRA" && !localRatesConfigured && igstRate > 0);
  const previewBuyerName =
    buyerType === "CUSTOMER"
      ? customerMode === "new"
        ? newCustomerName.trim() || "New customer"
        : selectedCustomer?.name || "Select customer"
      : buyerType === "SUPPLIER"
        ? selectedSupplier?.name || "Select supplier"
        : "Walk-in Customer";
  const previewBuyerContact =
    buyerType === "CUSTOMER" && customerMode === "new"
      ? newCustomerPhone || newCustomerEmail
      : buyerType === "CUSTOMER"
        ? selectedCustomer?.phone || selectedCustomer?.email
        : buyerType === "SUPPLIER"
          ? selectedSupplier?.phone || selectedSupplier?.email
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
      : buyerType === "SUPPLIER"
          ? [
              selectedSupplier?.address,
              selectedSupplier?.city,
              selectedSupplier?.state,
              selectedSupplier?.postalCode,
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
  const companyProfileAddress = [
    companyProfile?.address,
    companyProfile?.city,
    companyProfile?.state,
    companyProfile?.postalCode,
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
      cgstRate,
      sgstRate,
      igstRate,
    })),
    appliedDiscount,
    taxKind,
  );
  const total = taxPreview.totalAmount;
  const balance = Math.max(0, total - paid);
  const hasTaxableItems = hasConfiguredTaxRates && hasInvoiceItems;
  const invalidPartyGstin = [billToGstin, shipToGstin].some(
    (gstin) => Boolean(gstin) && !GSTIN_PATTERN.test(gstin.toUpperCase()),
  );
  const taxConfigurationInvalid =
    hasTaxableItems &&
    (!companyProfile?.gstin ||
      !companyProfile.state ||
      !(placeOfSupplyState || billToGstin || shipToGstin) ||
      !taxKind ||
      taxRateMissingForMode ||
      lines.some(
        (line) =>
          Boolean(line.wireSizeId) && !/^\d{4,8}$/.test(line.hsnCode),
      ));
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
      !(Number(line.unitPrice) >= 0) ||
      ((hasConfiguredTaxRates || line.hsnCode) &&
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
        (customerMode === "new" && !newCustomerName.trim()))) ||
    (buyerType === "SUPPLIER" && !supplierId);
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
    !taxConfigurationInvalid &&
    appliedDiscount <= subtotal &&
    paid <= total;

  return (
    <div className="admin-page-content space-y-7 px-1 sm:px-2">
      <AdminPageHeader
        title={addPage ? "Create Invoice" : "All Invoices"}
        description={addPage ? "" : "Manage invoices, customer sales, supplier sales and payments."}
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
                    <Link
                      href={`/admin/sales/${sale.id}`}
                      className="hover:underline"
                    >
                      {sale.invoiceNumber}
                    </Link>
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
      </>
      )}

      {/* Add sale form */}
      {addPage && (
        <div className="w-full">
          <DashboardActionForm
            id="sale-invoice-form"
            action={createSale}
            className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]"
          >
            <div className="order-2 space-y-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/90 sm:p-6 xl:order-1">
              {/* Buyer type */}
              <section className="space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Step 1 · Buyer & delivery</p>
                  <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">Buyer and consignee information</h3>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    {
                      value: "CUSTOMER",
                      label: "Customer",
                      description: "Existing or new customer",
                    },
                    {
                      value: "SUPPLIER",
                      label: "Supplier",
                      description: "Sale to a registered supplier",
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
                            | "SUPPLIER"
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
                        setSupplierId("");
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

                {buyerType === "SUPPLIER" && (
                  <div className="space-y-3">
                    <label className="block space-y-2 text-sm font-medium text-slate-700">
                      Select supplier
                      <select
                        name="supplierId"
                        required
                        value={supplierId}
                        onChange={(event) =>
                          setSupplierId(event.target.value)
                        }
                        className={input}
                      >
                        <option value="">Select supplier</option>
                        {suppliers.map((supplier) => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                            {supplier.phone ? ` · ${supplier.phone}` : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    {selectedSupplier && (
                      <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                        {selectedSupplier.gstin
                          ? `GSTIN ${selectedSupplier.gstin} · `
                          : ""}
                        {[
                          selectedSupplier.address,
                          selectedSupplier.city,
                          selectedSupplier.state,
                          selectedSupplier.postalCode,
                        ]
                          .filter(Boolean)
                          .join(", ") || "No supplier address saved"}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      Delivery address & consignee
                    </h4>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Optional. Leave blank to use the buyer&apos;s billing details.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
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
                </div>
              </section>

              {/* Warehouse */}
              <section>
                <div className="mb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Step 2 · Location</p>
                </div>
                <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Dispatch warehouse
                  <select
                    name="warehouseId"
                    required
                    value={warehouseId}
                    onChange={(event) =>
                      setWarehouseId(event.target.value)
                    }
                    className={input}
                  >
                    <option value="">Select warehouse</option>
                    {warehouses.map((warehouse) => (
                      <option
                        key={warehouse.id}
                        value={warehouse.id}
                      >
                        {warehouse.name} ({warehouse.code})
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              {/* Wire items */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Step 3 · Items</p>
                    <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">Wire items</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Select the catalogue size and enter the quantity.
                    </p>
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
                  const materialRows = [
                    ...new Map(
                      catalogue.map((item) => [
                        item.materialId,
                        item,
                      ])
                    ).values(),
                  ];

                  const categoryRows = [
                    ...new Map(
                      catalogue
                        .filter(
                          (item) =>
                            item.materialId === line.materialId
                        )
                        .map((item) => [
                          item.categoryId,
                          item,
                        ])
                    ).values(),
                  ];

                  const selectedCategoryRows = catalogue.filter(
                    (item) => item.categoryId === line.categoryId
                  );

                  const cores = [
                    ...new Set(
                      selectedCategoryRows
                        .map((item) => item.coreLabel)
                        .filter(
                          (core): core is string => Boolean(core)
                        )
                    ),
                  ];

                  const sizes = selectedCategoryRows.filter(
                    (item) =>
                      cores.length > 0
                        ? item.coreLabel === line.coreLabel
                        : !item.coreLabel
                  );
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
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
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

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
                          Material
                          <select
                            value={line.materialId}
                            onChange={(event) =>
                              updateLine(line.id, {
                                materialId: event.target.value,
                                categoryId: "",
                                coreLabel: "",
                                wireSizeId: "",
                              })
                            }
                            className={input}
                          >
                            <option value="">Select material</option>
                            {materialRows.map((item) => (
                              <option
                                key={item.materialId}
                                value={item.materialId}
                              >
                                {item.materialName}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
                          Category
                          <select
                            value={line.categoryId}
                            disabled={!line.materialId}
                            onChange={(event) =>
                              updateLine(line.id, {
                                categoryId: event.target.value,
                                coreLabel: "",
                                wireSizeId: "",
                              })
                            }
                            className={input}
                          >
                            <option value="">Select category</option>
                            {categoryRows.map((item) => (
                              <option
                                key={item.categoryId}
                                value={item.categoryId}
                              >
                                {item.categoryName}
                              </option>
                            ))}
                          </select>
                        </label>

                        {cores.length > 0 && (
                          <label className="space-y-1.5 text-xs font-medium text-slate-600">
                            Core configuration
                            <select
                              value={line.coreLabel}
                              onChange={(event) =>
                                updateLine(line.id, {
                                  coreLabel: event.target.value,
                                  wireSizeId: "",
                                })
                              }
                              className={input}
                            >
                              <option value="">Select core</option>
                              {cores.map((core) => (
                                <option key={core} value={core}>
                                  {core}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}

                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
                          Size (Sq mm)
                          <select
                            value={line.wireSizeId}
                            disabled={
                              !line.categoryId ||
                              (cores.length > 0 && !line.coreLabel)
                            }
                            onChange={(event) => {
                              const selectedSize = catalogue.find(
                                (item) => item.id === event.target.value,
                              );

                              updateLine(line.id, {
                                wireSizeId: event.target.value,
                                unitPrice:
                                  selectedSize?.defaultSaleRate == null
                                    ? "0"
                                    : String(selectedSize.defaultSaleRate),
                                saveDefaultSaleRate: false,
                                hsnCode: selectedSize?.hsnCode ?? "",
                              });
                            }}
                            className={input}
                          >
                            <option value="">Select size</option>
                            {sizes.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.sizeMm} Sq mm
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
                          Quantity (metres)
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
                            className={input}
                            placeholder="e.g. 45"
                          />
                        </label>

                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
                          Rate per metre (₹)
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
                            className={input}
                            placeholder="Enter rate"
                          />
                          <span className="block text-[11px] font-normal text-slate-500">
                            {selectedSize?.defaultSaleRate != null &&
                            selectedSize.defaultSaleRate > 0
                              ? "This changes this sale only. Update the saved rate in Categories."
                              : "An entered rate becomes the default for this size."}
                          </span>
                        </label>
                        <label className="space-y-1.5 text-xs font-medium text-slate-600">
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
                            className={input}
                          />
                          <span className="block text-[11px] font-normal text-slate-500">
                            {selectedSize?.hsnCode
                              ? "Saved HSN is locked here; change it in Categories."
                              : "An entered HSN is saved as this size’s default."}
                          </span>
                        </label>
                        <div className="flex items-center rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-800 sm:col-span-2">
                          {taxKind === "INTER"
                            ? `IGST ${igstRate.toFixed(2)}% · from Company Profile`
                            : `CGST ${cgstRate.toFixed(2)}% · SGST ${sgstRate.toFixed(2)}% · from Company Profile`}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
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

              <section className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-400/15 dark:bg-indigo-400/5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
                    Customer exchange
                  </p>
                  <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">
                    Old cable trade-in
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                    Record only the metal, quantity, unit, and agreed credit.
                    The old cable will be held for material recovery.
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-indigo-100 bg-white p-3 text-sm font-medium text-slate-800 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100">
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
                        max={Math.max(0, subtotal - safeDiscount).toFixed(2)}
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
              </section>

              <input
                type="hidden"
                name="itemsJson"
                value={itemsJson}
              />

              {/* Payment and discount */}
              <section className="space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Step 4 · Payment</p>
                  <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">Payment details</h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm font-medium text-slate-700">
                    Additional discount (₹)
                    <input
                      name="discount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={discount}
                      onChange={(event) =>
                        setDiscount(event.target.value)
                      }
                      className={input}
                    />
                  </label>

                  <label className="space-y-2 text-sm font-medium text-slate-700">
                    Amount received (₹)
                    <input
                      name="amountPaid"
                      type="number"
                      min="0"
                      step="0.01"
                      value={amountPaid}
                      onChange={(event) =>
                        setAmountPaid(event.target.value)
                      }
                      className={input}
                    />
                  </label>

                  <label className="space-y-2 text-sm font-medium text-slate-700">
                    Payment method
                    <select
                      name="paymentMethod"
                      value={paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className={input}
                    >
                      <option value="">Select method</option>
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">
                        Bank Transfer
                      </option>
                      <option value="Card">Card</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </label>

                  <label className="space-y-2 text-sm font-medium text-slate-700">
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

              {buyerType === "SUPPLIER" && suppliers.length === 0 && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                  No active suppliers are available.
                </p>
              )}

            </div>

            <aside className="order-1 min-w-0 xl:sticky xl:top-24 xl:order-2">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/20">
                <div className="relative overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-5 text-white">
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
                            {companyProfile?.companyName ||
                              "Company profile not configured"}
                          </p>
                          {companyProfile?.legalName &&
                            companyProfile.legalName !==
                              companyProfile.companyName && (
                              <p className="break-words text-[10px] text-white/80">
                                {companyProfile.legalName}
                              </p>
                            )}
                          {companyProfileAddress && (
                            <p className="max-w-64 break-words text-[10px] leading-4 text-white/80">
                              {companyProfileAddress}
                            </p>
                          )}
                          {companyProfile?.gstin && (
                            <p className="break-words text-[10px] text-white/80">
                              GSTIN {companyProfile.gstin}
                            </p>
                          )}
                        </div>
                      </div>
                      <h2 className="mt-4 text-xl font-bold tracking-tight">
                        Invoice preview
                      </h2>
                      <p className="mt-1 text-xs text-white/75">
                        Review the bill before saving
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                      Draft
                    </span>
                  </div>
                  <div className="relative mt-5 flex items-center justify-between border-t border-white/20 pt-3 text-xs">
                    <span className="text-white/75">Invoice number</span>
                    <span className="font-semibold">Generated on save</span>
                  </div>
                </div>

                <div className="space-y-5 p-4 sm:p-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/5 dark:bg-slate-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Bill to
                      </p>
                      <div className="mt-1.5 flex items-start gap-2">
                        <UserRound
                          size={15}
                          className="mt-0.5 shrink-0 text-indigo-500"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <p className="break-words text-xs font-semibold text-slate-900 dark:text-white">
                            {previewBuyerName}
                          </p>
                          {previewBuyerContact && (
                            <p className="break-words text-[10px] text-slate-500 dark:text-slate-400">
                              {previewBuyerContact}
                            </p>
                          )}
                          {previewBuyerAddress && (
                            <p className="break-words text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                              {previewBuyerAddress}
                            </p>
                          )}
                          {billToGstin && (
                            <p className="break-words text-[10px] text-slate-500 dark:text-slate-400">
                              GSTIN {billToGstin}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/5 dark:bg-slate-800/50">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Consignee / ship to
                      </p>
                      <div className="mt-1.5 flex items-start gap-2">
                        <MapPin
                          size={15}
                          className="mt-0.5 shrink-0 text-indigo-500"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <p className="break-words text-xs font-semibold text-slate-900 dark:text-white">
                            {previewShipToName}
                          </p>
                          <p className="break-words text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                            {previewShipToAddress ||
                              (buyerType === "WALK_IN"
                                ? "No delivery address provided"
                                : "Same as bill-to address")}
                          </p>
                          {previewShipToGstin && (
                            <p className="break-words text-[10px] text-slate-500 dark:text-slate-400">
                              GSTIN {previewShipToGstin}
                            </p>
                          )}
                        </div>
                      </div>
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

                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/80">
                    <MapPin size={15} className="shrink-0 text-indigo-500" />
                    <span className="text-slate-500 dark:text-slate-400">Warehouse</span>
                    <span className="ml-auto truncate font-semibold text-slate-800 dark:text-slate-100">{selectedWarehouse?.name || "Select warehouse"}</span>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Items</h3>
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">{lines.length}</span>
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                      {previewLines.map((line, index) => {
                        const taxLine = taxPreview.lines[index];
                        return (
                          <div key={line.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-800/60">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className={`text-xs font-semibold ${line.selected ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>{line.selected ? line.label : `Item ${index + 1} · ${line.label}`}</p>
                                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{fmt(line.quantity)} m × {inr(line.rate)}{line.selected ? ` · ${fmt(line.available)} m available` : ""}</p>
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
                          <span>
                            {inr(
                              taxPreview.lines.reduce(
                                (sum, line) => sum + line.cgstAmount,
                                0,
                              ),
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span>SGST ({sgstRate.toFixed(2)}%)</span>
                          <span>
                            {inr(
                              taxPreview.lines.reduce(
                                (sum, line) => sum + line.sgstAmount,
                                0,
                              ),
                            )}
                          </span>
                        </div>
                      </>
                    ) : null}
                    <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900 dark:border-white/10 dark:text-white"><span>Total</span><span>{inr(total)}</span></div>
                    <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Received{paymentMethod ? ` · ${paymentMethod}` : ""}</span><span>{inr(paid)}</span></div>
                    <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-300"><span>Balance due</span><span>{inr(balance)}</span></div>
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
                      {companyProfile?.declaration?.trim() || defaultInvoiceDeclaration}
                    </p>
                  </div>

                  {taxConfigurationInvalid && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                      Configure company GSTIN/state, the applicable independent tax rate, buyer or delivery state, and an HSN/SAC code for every taxable item. Interstate invoices use IGST only; CGST and SGST are not combined.
                    </p>
                  )}
                  {invalidPartyGstin && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700">
                      Enter a valid 15-character buyer or consignee GSTIN.
                    </p>
                  )}

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/80">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Payment status</span>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      previewPaymentStatus === "PAID"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300"
                        : previewPaymentStatus === "PARTIAL"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
                          : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                    }`}>
                      {previewPaymentStatus === "PAID" && <Check size={12} />}
                      {previewPaymentStatus}
                    </span>
                  </div>

                  {invoiceNotes.trim() && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 dark:border-indigo-400/15 dark:bg-indigo-400/10">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Invoice note</p>
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{invoiceNotes}</p>
                    </div>
                  )}

                  {lineHasInsufficientStock && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">
                      One or more quantities exceed the selected warehouse stock. Adjust the quantity or choose another warehouse.
                    </p>
                  )}

                  <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-white/10">
                    <button
                      type="submit"
                      disabled={
                        !canSubmit ||
                        catalogue.length === 0 ||
                        (buyerType === "SUPPLIER" && suppliers.length === 0)
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-indigo-600/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                    >
                      <ClipboardList size={17} />
                      Create invoice & deduct stock
                    </button>
                    <Link
                      href="/admin/sales"
                      className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </Link>
                    <p className="flex items-start gap-2 px-1 pt-1 text-[10px] leading-4 text-slate-400 dark:text-slate-500">
                      <Wallet size={13} className="mt-0.5 shrink-0" />
                      Stock is deducted from the selected warehouse after the invoice is saved.
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </DashboardActionForm>
        </div>
      )}
    </div>
  );
}
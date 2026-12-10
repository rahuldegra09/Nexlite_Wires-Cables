"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";

export type ReportKind =
  | "sales"
  | "purchases"
  | "inventory"
  | "movements"
  | "party-ledger"
  | "payroll"
  | "sales-payments"
  | "purchase-payments"
  | "contacts"
  | "catalogue"
  | "scrap"
  | "attendance"
  | "audit";

export type ReportFilters = {
  reportType: ReportKind;
  from: string;
  to: string;
  partyId: string;
  gstin: string;
  paymentStatus: string;
  material: string;
  search: string;
};

export type ReportResult = {
  title: string;
  generatedAt: string;
  filters: ReportFilters;
  summary: { label: string; value: string }[];
  columns: string[];
  rows: (string | number)[][];
  chart: { label: string; value: number }[];
  note?: string;
};

const money = (value: unknown) =>
  `₹${Number(value ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateText = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-IN") : "—";

const clean = (value: FormDataEntryValue | null) =>
  String(value ?? "").trim();

export async function generateReport(
  formData: FormData
): Promise<ReportResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.disabled) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const reportType = (
    clean(formData.get("reportType")) || "sales"
  ) as ReportKind;

  const allowed: ReportKind[] = [
    "sales",
    "purchases",
    "inventory",
    "movements",
    "party-ledger",
    "payroll",
    "sales-payments",
    "purchase-payments",
    "contacts",
    "catalogue",
    "scrap",
    "attendance",
    "audit",
  ];

  if (!allowed.includes(reportType)) {
    throw new Error("Invalid report type.");
  }
  await requirePermission(
    reportType === "payroll"
      ? "salary.payroll.view"
      : reportType === "audit"
        ? "users.view"
        : "reports.view",
  );

  const from = clean(formData.get("from"));
  const to = clean(formData.get("to"));
  const partyId = clean(formData.get("partyId"));
  const partyType = clean(formData.get("partyType")) || "CUSTOMER";
  const gstin = clean(formData.get("gstin"));
  const paymentStatus = clean(formData.get("paymentStatus"));
  const material = clean(formData.get("material"));
  const search = clean(formData.get("search"));

  const filters: ReportFilters = {
    reportType,
    from,
    to,
    partyId,
    gstin,
    paymentStatus,
    material,
    search,
  };

  const start = from ? new Date(`${from}T00:00:00.000`) : undefined;
  const end = to ? new Date(`${to}T23:59:59.999`) : undefined;

  if (start && Number.isNaN(start.getTime())) {
    throw new Error("Invalid start date.");
  }

  if (end && Number.isNaN(end.getTime())) {
    throw new Error("Invalid end date.");
  }

  if (start && end && start > end) {
    throw new Error("Start date must be before end date.");
  }

  let title = "";
  let columns: string[] = [];
  let rows: (string | number)[][] = [];
  let chart: { label: string; value: number }[] = [];
  let total = 0;
  let paid = 0;
  let count = 0;
  let note: string | undefined;

  // --------------------------------------------------
  // SALES REPORT
  // --------------------------------------------------

  if (reportType === "sales-payments") {
    const [payments, salesWithOpening] = await Promise.all([
      prisma.salePayment.findMany({
        where: {
          ...(start || end ? { paidAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(partyId ? (partyType === "SUPPLIER" ? { sale: { supplierId: partyId } } : { sale: { customerId: partyId } }) : {}),
          ...(search ? {
            OR: [
              { referenceNumber: { contains: search, mode: "insensitive" as const } },
              { sale: { invoiceNumber: { contains: search, mode: "insensitive" as const } } },
              { sale: { customerName: { contains: search, mode: "insensitive" as const } } },
            ],
          } : {}),
        },
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        include: {
          sale: { select: { invoiceNumber: true, customerName: true } },
          createdBy: { select: { name: true } },
        },
      }),
      prisma.sale.findMany({
        where: {
          amountPaid: { gt: 0 },
          ...(start || end ? { saleDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(partyId ? (partyType === "SUPPLIER" ? { supplierId: partyId } : { customerId: partyId }) : {}),
        },
        select: {
          invoiceNumber: true,
          customerName: true,
          saleDate: true,
          amountPaid: true,
          paymentMethod: true,
          payments: { select: { amount: true } },
        },
      }),
    ]);
    title = "Customer Receipts";
    columns = ["Date", "Invoice", "Customer", "Amount", "Method", "Reference", "Notes", "Recorded by"];
    rows = payments.map((payment) => [
      dateText(payment.paidAt), payment.sale.invoiceNumber, payment.sale.customerName,
      Number(payment.amount), payment.paymentMethod, payment.referenceNumber ?? "—",
      payment.notes ?? "—", payment.createdBy?.name ?? "—",
    ]);
    for (const sale of salesWithOpening) {
      const openingAmount = Number(sale.amountPaid) -
        sale.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      if (openingAmount <= 0) continue;
      rows.push([
        dateText(sale.saleDate), sale.invoiceNumber, sale.customerName,
        Number(openingAmount.toFixed(2)), sale.paymentMethod || "Recorded with invoice",
        "—", "Opening payment recorded when the invoice was created", "—",
      ]);
    }
    rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    total = rows.reduce((sum, row) => sum + Number(row[3] ?? 0), 0);
    paid = total;
    count = rows.length;
    const byMethod = new Map<string, number>();
    for (const row of rows) {
      const method = String(row[4] ?? "Other");
      byMethod.set(method, (byMethod.get(method) ?? 0) + Number(row[3] ?? 0));
    }
    chart = [...byMethod].map(([label, value]) => ({ label, value }));
    note = "Payment dates are used for the date filter. Opening amounts on older invoices appear at their original invoice date.";
  } else if (reportType === "purchase-payments") {
    const [payments, purchasesWithOpening] = await Promise.all([
      prisma.purchasePayment.findMany({
        where: {
          ...(start || end ? { paidAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(partyId ? { purchase: { purchasePartyId: partyId } } : {}),
          ...(gstin || search ? {
            AND: [
              ...(gstin ? [{
                OR: [
                  { purchase: { partyGstin: { contains: gstin, mode: "insensitive" as const } } },
                  { purchase: { purchaseParty: { gstNumber: { contains: gstin, mode: "insensitive" as const } } } },
                ],
              }] : []),
              ...(search ? [{
                OR: [
                  { referenceNumber: { contains: search, mode: "insensitive" as const } },
                  { purchase: { referenceNumber: { contains: search, mode: "insensitive" as const } } },
                  { purchase: { purchaseParty: { name: { contains: search, mode: "insensitive" as const } } } },
                  { purchase: { vendorNameSnapshot: { contains: search, mode: "insensitive" as const } } },
                ],
              }] : []),
            ],
          } : {}),
        },
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        include: {
          purchase: {
            select: {
              referenceNumber: true,
              vendorNameSnapshot: true,
              purchaseParty: { select: { name: true } },
            },
          },
          createdBy: { select: { name: true } },
        },
      }),
      prisma.purchase.findMany({
        where: {
          amountPaid: { gt: 0 },
          ...(start || end ? { purchaseDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(partyId ? { purchasePartyId: partyId } : {}),
          ...(gstin ? { OR: [
            { partyGstin: { contains: gstin, mode: "insensitive" as const } },
            { purchaseParty: { gstNumber: { contains: gstin, mode: "insensitive" as const } } },
          ] } : {}),
        },
        select: {
          referenceNumber: true,
          vendorNameSnapshot: true,
          purchaseDate: true,
          amountPaid: true,
          payments: { select: { amount: true } },
          purchaseParty: { select: { name: true } },
        },
      }),
    ]);
    title = "Supplier Payments";
    columns = ["Date", "Purchase reference", "Supplier / party", "Amount", "Method", "Reference", "Notes", "Recorded by"];
    rows = payments.map((payment) => [
      dateText(payment.paidAt), payment.purchase.referenceNumber ?? "—",
      payment.purchase.vendorNameSnapshot ?? payment.purchase.purchaseParty?.name ?? "Unknown party",
      Number(payment.amount), payment.paymentMethod, payment.referenceNumber ?? "—",
      payment.notes ?? "—", payment.createdBy?.name ?? "—",
    ]);
    for (const purchase of purchasesWithOpening) {
      const openingAmount = Number(purchase.amountPaid) -
        purchase.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      if (openingAmount <= 0) continue;
      rows.push([
        dateText(purchase.purchaseDate), purchase.referenceNumber ?? "—",
        purchase.vendorNameSnapshot ?? purchase.purchaseParty?.name ?? "Unknown party",
        Number(openingAmount.toFixed(2)), "Recorded with purchase", "—",
        "Opening payment recorded when the purchase was created", "—",
      ]);
    }
    rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    total = rows.reduce((sum, row) => sum + Number(row[3] ?? 0), 0);
    paid = total;
    count = rows.length;
    const byMethod = new Map<string, number>();
    for (const row of rows) {
      const method = String(row[4] ?? "Other");
      byMethod.set(method, (byMethod.get(method) ?? 0) + Number(row[3] ?? 0));
    }
    chart = [...byMethod].map(([label, value]) => ({ label, value }));
    note = "Payment dates are used for the date filter. Opening amounts on older purchases appear at their original purchase date.";
  } else if (reportType === "contacts") {
    const [customers, suppliers, purchaseParties, purchaseVendors] = await Promise.all([
      prisma.customer.findMany({ orderBy: { name: "asc" } }),
      prisma.supplier.findMany({ orderBy: { name: "asc" } }),
      prisma.purchaseParty.findMany({ orderBy: { name: "asc" } }),
      prisma.purchaseVendor.findMany({ orderBy: { name: "asc" } }),
    ]);
    const records = [
      ...customers.map((party) => ({
        type: "Customer", name: party.name, phone: party.phone, email: party.email,
        gstin: party.gstin,
        address: [party.address, party.city, party.state, party.postalCode].filter(Boolean).join(", "),
        status: "Active",
      })),
      ...suppliers.map((party) => ({
        type: "Supplier", name: party.name, phone: party.phone, email: party.email,
        gstin: party.gstin,
        address: [party.address, party.city, party.state, party.postalCode].filter(Boolean).join(", "),
        status: party.status,
      })),
      ...purchaseParties.map((party) => ({
        type: "Purchase party", name: party.name, phone: party.phone, email: null,
        gstin: party.gstNumber, address: "", status: "Active",
      })),
      ...purchaseVendors.map((party) => ({
        type: "Purchase vendor", name: party.name, phone: party.phone, email: null,
        gstin: party.gstNumber, address: "", status: "Active",
      })),
    ].filter((party) =>
      !search ||
      [party.type, party.name, party.phone, party.email, party.gstin, party.address, party.status]
        .join(" ").toLowerCase().includes(search.toLowerCase()),
    );
    title = "Customer & Supplier Directory";
    columns = ["Party type", "Name", "Phone", "Email", "GSTIN", "Address", "Status"];
    rows = records.map((party) => [
      party.type, party.name, party.phone ?? "—", party.email ?? "—",
      party.gstin ?? "—", party.address || "—", party.status,
    ]);
    count = rows.length;
    total = count;
    note = "Directory reports include customers, suppliers and both purchase party and vendor records. Date filters do not apply to current contact details.";
  } else if (reportType === "catalogue") {
    const [materials, products] = await Promise.all([
      prisma.wireMaterial.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          categories: {
            orderBy: { sortOrder: "asc" },
            include: {
              configurations: {
                orderBy: { sortOrder: "asc" },
                include: { sizes: { orderBy: { sortOrder: "asc" } } },
              },
            },
          },
        },
      }),
      prisma.purchaseProduct.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { variants: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
      }),
    ]);
    const records: (string | number)[][] = [];
    for (const wireMaterial of materials) {
      for (const category of wireMaterial.categories) {
        for (const configuration of category.configurations) {
          for (const size of configuration.sizes) {
            records.push([
              "Cable", wireMaterial.name, category.name, configuration.coreLabel ?? "—",
              `${size.sizeMm.toString()} sq mm`,
              size.defaultSaleRate === null ? "—" : Number(size.defaultSaleRate),
              size.hsnCode ?? "—",
              [wireMaterial.isWebsiteVisible, category.isWebsiteVisible, configuration.isWebsiteVisible, size.isWebsiteVisible].every(Boolean)
                ? "Visible" : "Hidden",
            ]);
          }
        }
      }
    }
    for (const product of products) {
      for (const variant of product.variants) {
        records.push([
          "Purchase material", product.name, product.category, variant.label, variant.unit,
          variant.weightPerUnitKg === null ? "—" : Number(variant.weightPerUnitKg),
          "—", product.isActive && variant.isActive ? "Active" : "Archived",
        ]);
      }
    }
    rows = records.filter((row) =>
      (!material || row[1] === material) &&
      (!search || row.join(" ").toLowerCase().includes(search.toLowerCase())),
    );
    title = "Product & Material Catalogue";
    columns = ["Type", "Material / product", "Category", "Core / variant", "Size / unit", "Default rate / weight kg", "HSN code", "Status"];
    count = rows.length;
    total = count;
    note = "Catalogue rows combine cable sizes with purchasable material variants. Rate/weight contains a cable sale rate or purchase-variant weight.";
  } else if (reportType === "scrap") {
    const [entries, movements] = await Promise.all([
      prisma.salvageEntry.findMany({
        where: {
          ...(start || end ? { createdAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(material ? { material: { contains: material, mode: "insensitive" as const } } : {}),
          ...(search ? { OR: [
            { material: { contains: search, mode: "insensitive" as const } },
            { referenceNumber: { contains: search, mode: "insensitive" as const } },
            { notes: { contains: search, mode: "insensitive" as const } },
          ] } : {}),
        },
        orderBy: { createdAt: "desc" },
        include: {
          sale: { select: { invoiceNumber: true } },
          warehouse: { select: { name: true } },
        },
      }),
      prisma.recoveredMaterialMovement.findMany({
        where: {
          ...(start || end ? { createdAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
          ...(material ? { material: { contains: material, mode: "insensitive" as const } } : {}),
          ...(search ? { OR: [
            { material: { contains: search, mode: "insensitive" as const } },
            { notes: { contains: search, mode: "insensitive" as const } },
          ] } : {}),
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    title = "Scrap & Material Recovery";
    columns = ["Date", "Record type", "Material", "Source / movement", "Quantity", "Unit", "Credit / proceeds", "Status", "Warehouse / invoice", "Reference", "Notes"];
    rows = [
      ...entries.map((entry) => [
        dateText(entry.createdAt), "Salvage entry", entry.material, entry.sourceType,
        Number(entry.quantity), entry.unit, Number(entry.creditAmount), entry.status,
        [entry.warehouse?.name, entry.sale?.invoiceNumber].filter(Boolean).join(" / ") || "—",
        entry.referenceNumber ?? "—", entry.notes ?? "—",
      ] as (string | number)[]),
      ...movements.map((movement) => [
        dateText(movement.createdAt), "Recovery movement", movement.material, movement.movementType,
        Number(movement.quantityKg), "kg", Number(movement.saleAmount), movement.movementType,
        "—", movement.salvageEntryId ?? movement.recoveryBatchId ?? "—", movement.notes ?? "—",
      ] as (string | number)[]),
    ].sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    count = rows.length;
    total = rows.reduce((sum, row) => sum + Number(row[6] ?? 0), 0);
    paid = total;
    chart = [
      { label: "Salvage entries", value: entries.length },
      { label: "Recovery movements", value: movements.length },
    ];
  } else if (reportType === "attendance") {
    const attendanceRows = await prisma.attendanceRecord.findMany({
      where: {
        ...(start || end ? { date: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
        ...(partyId ? { employeeId: partyId } : {}),
        ...(search ? { OR: [
          { employee: { fullName: { contains: search, mode: "insensitive" as const } } },
          { status: { contains: search, mode: "insensitive" as const } },
          { notes: { contains: search, mode: "insensitive" as const } },
        ] } : {}),
      },
      orderBy: [{ date: "desc" }, { employee: { fullName: "asc" } }],
      include: { employee: { select: { fullName: true, department: true, designation: true } } },
    });
    title = "Attendance Register";
    columns = ["Date", "Employee", "Department", "Designation", "Status", "Overtime hours", "Overtime amount", "Notes"];
    rows = attendanceRows.map((entry) => [
      dateText(entry.date), entry.employee.fullName, entry.employee.department ?? "—",
      entry.employee.designation ?? "—", entry.status, Number(entry.overtimeHours),
      Number(entry.overtimeAmount), entry.notes ?? "—",
    ]);
    count = rows.length;
    total = rows.reduce((sum, row) => sum + Number(row[6] ?? 0), 0);
    paid = total;
    const byStatus = new Map<string, number>();
    for (const entry of attendanceRows) {
      byStatus.set(entry.status, (byStatus.get(entry.status) ?? 0) + 1);
    }
    chart = [...byStatus].map(([label, value]) => ({ label, value }));
  } else if (reportType === "audit") {
    const auditRows = await prisma.auditLog.findMany({
      where: {
        ...(start || end ? { createdAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
        ...(search ? { OR: [
          { action: { contains: search, mode: "insensitive" as const } },
          { entityType: { contains: search, mode: "insensitive" as const } },
          { entityId: { contains: search, mode: "insensitive" as const } },
          { actor: { name: { contains: search, mode: "insensitive" as const } } },
        ] } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, email: true } } },
    });
    title = "Administrative Audit Trail";
    columns = ["Date", "Actor", "Actor email", "Action", "Entity type", "Entity ID", "Details"];
    rows = auditRows.map((entry) => [
      dateText(entry.createdAt), entry.actor?.name ?? "System", entry.actor?.email ?? "—",
      entry.action, entry.entityType, entry.entityId ?? "—",
      entry.details ? JSON.stringify(entry.details) : "—",
    ]);
    count = rows.length;
    total = count;
    note = "Audit detail JSON is included for traceability. This report is restricted to users with user-management access.";
  } else if (reportType === "payroll") {
    const monthStart = (date: Date) =>
      new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1));
    const payroll = await prisma.salaryRecord.findMany({
      where: {
        ...(start || end
          ? {
              month: {
                ...(start ? { gte: monthStart(start) } : {}),
                ...(end ? { lte: monthStart(end) } : {}),
              },
            }
          : {}),
        ...(partyId ? { employeeId: partyId } : {}),
        ...(paymentStatus ? { status: paymentStatus } : {}),
        ...(search
          ? {
              employee: {
                fullName: { contains: search, mode: "insensitive" },
              },
            }
          : {}),
      },
      orderBy: [{ month: "desc" }, { employee: { fullName: "asc" } }],
      include: {
        employee: { select: { fullName: true, payType: true } },
      },
    });

    title = "Payroll Register";
    columns = [
      "Month",
      "Employee",
      "Pay type",
      "Paid days",
      "Overtime hours",
      "Base salary",
      "Overtime",
      "Deductions",
      "Net salary",
      "Paid",
      "Balance",
      "Status",
    ];
    rows = payroll.map((record) => [
      dateText(record.month),
      record.employee.fullName,
      record.payType || record.employee.payType,
      Number(record.paidDays),
      Number(record.overtimeHours),
      money(record.baseSalary),
      money(Number(record.overtimeAmount) + Number(record.allowances)),
      money(Number(record.attendanceDeduction) + Number(record.deductions)),
      money(record.netSalary),
      money(record.amountPaid),
      money(Math.max(0, Number(record.netSalary) - Number(record.amountPaid))),
      record.status,
    ]);
    total = payroll.reduce((sum, record) => sum + Number(record.netSalary), 0);
    paid = payroll.reduce((sum, record) => sum + Number(record.amountPaid), 0);
    count = payroll.length;

    const monthMap = new Map<string, number>();
    for (const record of payroll) {
      const key = record.month.toISOString().slice(0, 7);
      monthMap.set(key, (monthMap.get(key) ?? 0) + Number(record.netSalary));
    }
    chart = [...monthMap]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, value]) => ({
        label: new Date(`${key}-01T00:00:00.000Z`).toLocaleDateString("en-IN", {
          month: "short",
          year: "2-digit",
        }),
        value,
      }));
    note =
      "Payroll reports include calculated salary statements only. The date range is applied to statement month.";
  } else if (reportType === "sales" || reportType === "party-ledger") {
    const sales = await prisma.sale.findMany({
      where: {
        ...(start || end
          ? {
              saleDate: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),

        ...(partyId
          ? partyType === "SUPPLIER"
            ? { supplierId: partyId }
            : { customerId: partyId }
          : {}),

        ...(paymentStatus ? { paymentStatus } : {}),

        ...(search
          ? {
              OR: [
                {
                  invoiceNumber: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  customerName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      },

      orderBy: {
        saleDate: "desc",
      },

      include: {
        supplier: true,
        customer: true,
        items: true,
      },
    });

    title =
      reportType === "party-ledger"
        ? "Party Ledger — Sales"
        : "Sales Register";

    columns = [
      "Date",
      "Invoice",
      "Buyer Type",
      "Customer / Buyer",
      "Supplier",
      "Quantity (m)",
      "Total",
      "Paid",
      "Balance",
      "Payment",
    ];

    rows = sales.map((sale) => [
      dateText(sale.saleDate),
      sale.invoiceNumber,
      sale.buyerType,
      sale.customerName,
      sale.supplier?.name ?? "—",

      Number(
        sale.items
          .reduce(
            (sum, item) => sum + Number(item.quantityMeters),
            0
          )
          .toFixed(3)
      ),

      money(sale.totalAmount),
      money(sale.amountPaid),
      money(sale.balanceDue),
      sale.paymentStatus,
    ]);

    total = sales.reduce(
      (sum, sale) => sum + Number(sale.totalAmount),
      0
    );

    paid = sales.reduce(
      (sum, sale) => sum + Number(sale.amountPaid),
      0
    );

    count = sales.length;

    const monthMap = new Map<string, number>();

    sales.forEach((sale) => {
      const key = new Date(sale.saleDate).toLocaleDateString(
        "en-IN",
        {
          month: "short",
          year: "2-digit",
        }
      );

      monthMap.set(
        key,
        (monthMap.get(key) ?? 0) + Number(sale.totalAmount)
      );
    });

    chart = [...monthMap]
      .map(([label, value]) => ({ label, value }))
      .reverse()
      .slice(-8);

    if (gstin) {
      note =
        "GSTIN filtering is not available for sales because the current Customer and Supplier schema does not store GSTIN.";
    }
  }

  // --------------------------------------------------
  // PURCHASE REPORT
  // --------------------------------------------------

  else if (reportType === "purchases") {
    const purchaseConditions = [];

    if (gstin) {
      purchaseConditions.push({
        OR: [
          {
            partyGstin: {
              contains: gstin,
              mode: "insensitive" as const,
            },
          },
          {
            purchaseParty: {
              gstNumber: {
                contains: gstin,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      });
    }

    if (search) {
      purchaseConditions.push({
        OR: [
          {
            referenceNumber: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            purchaseParty: {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            partyGstin: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
        ],
      });
    }

    const purchases = await prisma.purchase.findMany({
      where: {
        ...(start || end
          ? {
              purchaseDate: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),

        ...(partyId ? { purchasePartyId: partyId } : {}),

        ...(paymentStatus ? { paymentStatus } : {}),

        ...(purchaseConditions.length
          ? { AND: purchaseConditions }
          : {}),
      },

      orderBy: {
        purchaseDate: "desc",
      },

      include: {
        purchaseParty: true,
        items: true,
      },
    });

    title = "Purchase Register";

    columns = [
      "Date",
      "Reference",
      "Type",
      "Vendor / Party",
      "GSTIN",
      "Material",
      "Quantity",
      "Unit",
      "Total",
      "Paid",
      "Balance",
      "Payment",
    ];

    rows = purchases.flatMap((purchase) => {
      const partyName =
        purchase.purchaseType === "LOCAL"
          ? "Local Purchase"
          : purchase.purchaseParty?.name ?? "Vendor not available";

      const filteredItems = purchase.items.filter(
        (item) => !material || item.materialType === material
      );

      return filteredItems.map((item) => [
        dateText(purchase.purchaseDate),
        purchase.referenceNumber ?? "—",

        purchase.purchaseType === "LOCAL"
          ? "Local"
          : "Vendor",

        partyName,

        purchase.partyGstin ??
          purchase.purchaseParty?.gstNumber ??
          "—",

        item.materialType,
        Number(item.quantity),
        item.unit,
        money(item.lineTotal),
        money(purchase.amountPaid),

        money(
          Math.max(
            0,
            Number(purchase.subtotal) -
              Number(purchase.amountPaid)
          )
        ),

        purchase.paymentStatus,
      ]);
    });

    const filteredPurchases = purchases.filter((purchase) =>
      purchase.items.some(
        (item) => !material || item.materialType === material
      )
    );

    total = filteredPurchases.reduce(
      (sum, purchase) => sum + Number(purchase.subtotal),
      0
    );

    paid = filteredPurchases.reduce(
      (sum, purchase) => sum + Number(purchase.amountPaid),
      0
    );

    count = filteredPurchases.length;

    const materialMap = new Map<string, number>();

    filteredPurchases.forEach((purchase) => {
      purchase.items
        .filter(
          (item) => !material || item.materialType === material
        )
        .forEach((item) => {
          materialMap.set(
            item.materialType,
            (materialMap.get(item.materialType) ?? 0) +
              Number(item.lineTotal)
          );
        });
    });

    chart = [...materialMap].map(([label, value]) => ({
      label,
      value,
    }));
  }

  // --------------------------------------------------
  // INVENTORY REPORT
  // --------------------------------------------------

  else if (reportType === "inventory") {
    const inventoryConditions = [];

    if (search) {
      inventoryConditions.push({
        OR: [
          {
            unitCode: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            warehouse: {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
          {
            supplier: {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      });
    }

    if (material) {
      inventoryConditions.push({
        wireSize: {
          configuration: {
            category: {
              material: {
                name: {
                  equals: material,
                  mode: "insensitive" as const,
                },
              },
            },
          },
        },
      });
    }

    const units = await prisma.inventoryUnit.findMany({
      where: {
        ...(start || end
          ? {
              receivedAt: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),

        ...(partyId ? { supplierId: partyId } : {}),

        ...(inventoryConditions.length
          ? { AND: inventoryConditions }
          : {}),
      },

      orderBy: {
        createdAt: "desc",
      },

      include: {
        supplier: true,
        warehouse: true,

        wireSize: {
          include: {
            configuration: {
              include: {
                category: {
                  include: {
                    material: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    title = "Inventory Stock Report";

    columns = [
      "Received",
      "Unit Code",
      "Unit Type",
      "Material",
      "Category",
      "Core",
      "Size (Sq mm)",
      "Warehouse",
      "Supplier",
      "Initial (m)",
      "Remaining (m)",
      "Status",
    ];

    rows = units.map((unit) => [
      dateText(unit.receivedAt),
      unit.unitCode,
      unit.unitType,
      unit.wireSize.configuration.category.material.name,
      unit.wireSize.configuration.category.name,
      unit.wireSize.configuration.coreLabel ?? "—",
      unit.wireSize.sizeMm.toString(),
      unit.warehouse.name,
      unit.supplier?.name ?? "—",
      Number(unit.initialLengthMeters),
      Number(unit.remainingLengthMeters),
      unit.status,
    ]);

    total = units.reduce(
      (sum, unit) => sum + Number(unit.remainingLengthMeters),
      0
    );

    count = units.length;

    chart = [
      {
        label: "Initial metres",
        value: units.reduce(
          (sum, unit) => sum + Number(unit.initialLengthMeters),
          0
        ),
      },
      {
        label: "Remaining metres",
        value: total,
      },
    ];

    note =
      "Inventory quantities represent current stored balances. The date filter applies to stock received date; it does not reconstruct historical stock balances.";
  }

  // --------------------------------------------------
  // STOCK MOVEMENT REPORT
  // --------------------------------------------------

  else {
    const movementConditions = [];

    if (search) {
      movementConditions.push({
        OR: [
          {
            referenceNumber: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            inventoryUnit: {
              unitCode: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      });
    }

    if (material) {
      movementConditions.push({
        inventoryUnit: {
          wireSize: {
            configuration: {
              category: {
                material: {
                  name: {
                    equals: material,
                    mode: "insensitive" as const,
                  },
                },
              },
            },
          },
        },
      });
    }

    const movements = await prisma.stockMovement.findMany({
      where: {
        ...(start || end
          ? {
              createdAt: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),

        ...(partyId ? { supplierId: partyId } : {}),

        ...(movementConditions.length
          ? { AND: movementConditions }
          : {}),
      },

      orderBy: {
        createdAt: "desc",
      },

      include: {
        supplier: true,
        fromWarehouse: true,
        toWarehouse: true,

        inventoryUnit: {
          include: {
            wireSize: {
              include: {
                configuration: {
                  include: {
                    category: {
                      include: {
                        material: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },

        sale: {
          select: {
            invoiceNumber: true,
            customerName: true,
          },
        },
      },
    });

    title = "Stock Movement Report";

    columns = [
      "Date",
      "Movement",
      "Unit Code",
      "Material",
      "Category",
      "Size (Sq mm)",
      "Quantity (m)",
      "Pieces",
      "Supplier",
      "From",
      "To",
      "Reference",
      "Invoice / Buyer",
    ];

    rows = movements.map((movement) => [
      dateText(movement.createdAt),
      movement.movementType,
      movement.inventoryUnit.unitCode,
      movement.inventoryUnit.wireSize.configuration.category.material.name,
      movement.inventoryUnit.wireSize.configuration.category.name,
      movement.inventoryUnit.wireSize.sizeMm.toString(),
      Number(movement.quantityMeters),
      movement.quantityPieces,
      movement.supplier?.name ?? "—",
      movement.fromWarehouse?.name ?? "—",
      movement.toWarehouse?.name ?? "—",
      movement.referenceNumber ?? "—",

      [
        movement.sale?.invoiceNumber,
        movement.sale?.customerName,
      ]
        .filter(Boolean)
        .join(" / ") || "—",
    ]);

    total = movements.reduce(
      (sum, movement) =>
        sum + Number(movement.quantityMeters),
      0
    );

    count = movements.length;

    const movementMap = new Map<string, number>();

    movements.forEach((movement) => {
      movementMap.set(
        movement.movementType,
        (movementMap.get(movement.movementType) ?? 0) +
          Number(movement.quantityMeters)
      );
    });

    chart = [...movementMap].map(([label, value]) => ({
      label,
      value,
    }));
  }

  // --------------------------------------------------
  // REPORT SUMMARY
  // --------------------------------------------------

  const isMoneyReport = [
    "sales",
    "purchases",
    "party-ledger",
    "payroll",
  ].includes(reportType);
  const isPaymentReport = [
    "sales-payments",
    "purchase-payments",
    "scrap",
  ].includes(reportType);
  const summary = [
    {
      label: "Records",
      value: count.toLocaleString("en-IN"),
    },
    ...(isMoneyReport
      ? [
          { label: "Transaction value", value: money(total) },
          { label: "Amount paid", value: money(paid) },
          { label: "Outstanding", value: money(Math.max(0, total - paid)) },
        ]
      : isPaymentReport
        ? [{ label: "Recorded payments / proceeds", value: money(total) }]
        : reportType === "attendance"
          ? [{ label: "Overtime amount", value: money(total) }]
          : reportType === "inventory"
            ? [{ label: "Remaining stock", value: `${total.toLocaleString("en-IN")} m` }]
            : reportType === "movements"
              ? [{ label: "Moved quantity", value: `${total.toLocaleString("en-IN")} m` }]
              : [{ label: "Matched records", value: count.toLocaleString("en-IN") }]),
  ];

  return {
    title,
    generatedAt: new Date().toISOString(),
    filters,
    summary,
    columns,
    rows,
    chart,
    note,
  };
}
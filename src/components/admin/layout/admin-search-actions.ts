"use server";

import { getCurrentUserPermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export type AdminSearchResult = {
  id: string;
  title: string;
  description: string;
  href: string;
  group: string;
  kind:
    | "page"
    | "sale"
    | "quotation"
    | "customer"
    | "supplier"
    | "inventory"
    | "movement"
    | "purchase"
    | "employee"
    | "salary"
    | "catalogue"
    | "company"
    | "user";
};

const pages = [
  { title: "Dashboard", description: "Overview and key business metrics", href: "/admin/dashboard", permission: "dashboard.view", keywords: "home overview" },
  { title: "Products and inventory", description: "Stock, cable rolls, and inventory records", href: "/admin/inventory", permission: "inventory.view", keywords: "stock products materials warehouse" },
  { title: "Add stock", description: "Receive new inventory", href: "/admin/inventory/add-stock", permission: "inventory.create", keywords: "receive inventory" },
  { title: "Inventory categories", description: "Manage cable families and sizes", href: "/admin/inventory/categories", permission: "inventory.edit", keywords: "cable products" },
  { title: "Suppliers", description: "Supplier contacts and supplied materials", href: "/admin/suppliers", permission: "suppliers.view", keywords: "vendor contact" },
  { title: "Sales and invoices", description: "Customer sales and saved invoices", href: "/admin/sales", permission: "sales.view", keywords: "sale invoice bill customer GSTIN" },
  { title: "Customer receipts", description: "Record payments against customer invoices", href: "/admin/sales/payments", permission: "sales.edit", keywords: "payments receipts partial balance due" },
  { title: "Create a sale", description: "Record a new sale", href: "/admin/sales/add-sale", permission: "sales.create", keywords: "new invoice bill" },
  { title: "Quotations", description: "Customer quotations and estimates", href: "/admin/sales/quotations", permission: "sales.view", keywords: "quote estimate" },
  { title: "Purchases", description: "Purchase history and vendor records", href: "/admin/purchases", permission: "purchases.view", keywords: "purchase supplier vendor" },
  { title: "Supplier payments", description: "Record payments against supplier purchases", href: "/admin/purchases/payments", permission: "purchases.edit", keywords: "payments partial balance due" },
  { title: "Add purchase", description: "Record a new purchase", href: "/admin/purchases/add-purchase", permission: "purchases.create", keywords: "new purchase" },
  { title: "Purchase catalogue", description: "Products and variants for purchases", href: "/admin/purchases/catalogue", permission: "purchases.view", keywords: "purchase items" },
  { title: "Salary dashboard", description: "Payroll overview and salary records", href: "/admin/salary", permission: "salary.payroll.view", keywords: "payroll payment" },
  { title: "Attendance", description: "Daily employee attendance", href: "/admin/salary/attendance", permission: "salary.attendance.view", keywords: "employee attendance" },
  { title: "Employees", description: "Employee directory and details", href: "/admin/salary/employees", permission: "salary.employees.view", keywords: "staff team" },
  { title: "Reports", description: "Sales, purchase, inventory, and payroll reports", href: "/admin/reports", permission: "reports.view", keywords: "analytics" },
  { title: "Company profile", description: "Business details and invoice tax settings", href: "/admin/profile", permission: "profile.view", keywords: "business settings" },
  { title: "User management", description: "Admin users and access permissions", href: "/admin/users", permission: "users.view", keywords: "accounts staff access" },
] as const;

const contains = (value: string) => ({
  contains: value,
  mode: "insensitive" as const,
});

const cableDescription = (size: {
  sizeMm: { toString(): string };
  configuration: {
    coreLabel: string | null;
    category: { name: string; material: { name: string } };
  };
}) =>
  [
    size.configuration.category.material.name,
    size.configuration.category.name,
    size.configuration.coreLabel,
    `${size.sizeMm.toString()} mm`,
  ]
    .filter(Boolean)
    .join(" · ");

export async function searchAdmin(query: string): Promise<AdminSearchResult[]> {
  const term = query.trim().slice(0, 80);
  if (term.length < 2) return [];

  const { permissions } = await getCurrentUserPermissions();
  const can = (permission: string) => permissions.includes(permission);
  const numericTerm = /^\d+(?:\.\d+)?$/.test(term) ? Number(term) : null;
  const sizeMatch = numericTerm === null ? [] : [{ sizeMm: { equals: numericTerm } }];

  const wireSizeMatches = {
    OR: [
      ...sizeMatch,
      { hsnCode: contains(term) },
      { configuration: { is: { coreLabel: contains(term) } } },
      { configuration: { is: { category: { is: { name: contains(term) } } } } },
      {
        configuration: {
          is: {
            category: {
              is: { material: { is: { name: contains(term) } } },
            },
          },
        },
      },
    ],
  };

  const pageResults: AdminSearchResult[] = pages
    .filter(
      (page) =>
        can(page.permission) &&
        `${page.title} ${page.description} ${page.keywords}`
          .toLowerCase()
          .includes(term.toLowerCase()),
    )
    .map((page) => ({
      id: `page:${page.href}`,
      title: page.title,
      description: page.description,
      href: page.href,
      group: "Pages",
      kind: "page",
    }));

  const [
    sales,
    quotations,
    customers,
    suppliers,
    inventoryUnits,
    wireSizes,
    warehouses,
    purchases,
    purchaseProducts,
    purchaseVendors,
    purchaseParties,
    movements,
    salvageEntries,
    employees,
    salaryRecords,
    attendance,
    salaryPayments,
    users,
    companyProfiles,
  ] = await Promise.all([
    can("sales.view")
      ? prisma.sale.findMany({
          where: {
            OR: [
              { invoiceNumber: contains(term) },
              { customerName: contains(term) },
              { customerPhone: contains(term) },
              { sellerCompanyName: contains(term) },
              { sellerLegalName: contains(term) },
              { sellerGstin: contains(term) },
              { sellerPhone: contains(term) },
              { sellerEmail: contains(term) },
              { sellerAddress: contains(term) },
              { sellerCity: contains(term) },
              { sellerState: contains(term) },
              { billToGstin: contains(term) },
              { billToAddress: contains(term) },
              { billToCity: contains(term) },
              { billToState: contains(term) },
              { shipToName: contains(term) },
              { shipToGstin: contains(term) },
              { shipToAddress: contains(term) },
              { shipToCity: contains(term) },
              { shipToState: contains(term) },
              { deliveryNote: contains(term) },
              { paymentTerms: contains(term) },
              { referenceNumber: contains(term) },
              { otherReferences: contains(term) },
              { buyerOrderNumber: contains(term) },
              { dispatchDocNumber: contains(term) },
              { dispatchedThrough: contains(term) },
              { destination: contains(term) },
              { deliveryTerms: contains(term) },
              { notes: contains(term) },
              ...(numericTerm === null
                ? []
                : [
                    { totalAmount: { equals: numericTerm } },
                    { balanceDue: { equals: numericTerm } },
                    { amountPaid: { equals: numericTerm } },
                  ]),
              {
                customer: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { phone: contains(term) },
                      { email: contains(term) },
                      { gstin: contains(term) },
                      { address: contains(term) },
                      { city: contains(term) },
                      { state: contains(term) },
                      { postalCode: contains(term) },
                    ],
                  },
                },
              },
              {
                supplier: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { contactPerson: contains(term) },
                      { phone: contains(term) },
                      { email: contains(term) },
                      { gstin: contains(term) },
                    ],
                  },
                },
              },
              {
                items: {
                  some: {
                    OR: [
                      { hsnCode: contains(term) },
                      { wireSize: { is: wireSizeMatches } },
                    ],
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            invoiceNumber: true,
            customerName: true,
            saleDate: true,
            items: {
              take: 1,
              select: {
                wireSize: {
                  select: {
                    sizeMm: true,
                    configuration: {
                      select: {
                        coreLabel: true,
                        category: {
                          select: {
                            name: true,
                            material: { select: { name: true } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { saleDate: "desc" },
          take: 4,
        })
      : [],
    can("sales.view")
      ? prisma.quotation.findMany({
          where: {
            OR: [
              { quoteNumber: contains(term) },
              { customerName: contains(term) },
              { customerPhone: contains(term) },
              { customerGstin: contains(term) },
              { customerAddress: contains(term) },
              { customerCity: contains(term) },
              { customerState: contains(term) },
              { customerPostalCode: contains(term) },
              { notes: contains(term) },
              { termsAndConditions: contains(term) },
              { sellerCompanyName: contains(term) },
              { sellerLegalName: contains(term) },
              { sellerGstin: contains(term) },
              { sellerPhone: contains(term) },
              { sellerEmail: contains(term) },
              ...(numericTerm === null
                ? []
                : [
                    { totalAmount: { equals: numericTerm } },
                    { subtotal: { equals: numericTerm } },
                  ]),
              {
                customer: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { phone: contains(term) },
                      { email: contains(term) },
                      { gstin: contains(term) },
                    ],
                  },
                },
              },
              {
                supplier: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { contactPerson: contains(term) },
                      { phone: contains(term) },
                      { gstin: contains(term) },
                    ],
                  },
                },
              },
              {
                items: {
                  some: {
                    OR: [
                      { description: contains(term) },
                      { hsnCode: contains(term) },
                      { wireSize: { is: wireSizeMatches } },
                    ],
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            quoteNumber: true,
            customerName: true,
            status: true,
            items: {
              take: 1,
              select: {
                description: true,
                wireSize: {
                  select: {
                    sizeMm: true,
                    configuration: {
                      select: {
                        coreLabel: true,
                        category: {
                          select: {
                            name: true,
                            material: { select: { name: true } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { quoteDate: "desc" },
          take: 4,
        })
      : [],
    can("sales.view")
      ? prisma.customer.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { phone: contains(term) },
              { email: contains(term) },
              { gstin: contains(term) },
              { address: contains(term) },
              { city: contains(term) },
              { state: contains(term) },
              { postalCode: contains(term) },
            ],
          },
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            gstin: true,
            sales: {
              orderBy: { saleDate: "desc" },
              take: 1,
              select: { id: true, invoiceNumber: true },
            },
            quotations: {
              orderBy: { quoteDate: "desc" },
              take: 1,
              select: { id: true, quoteNumber: true },
            },
          },
          orderBy: { name: "asc" },
          take: 4,
        })
      : [],
    can("suppliers.view")
      ? prisma.supplier.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { contactPerson: contains(term) },
              { phone: contains(term) },
              { email: contains(term) },
              { gstin: contains(term) },
              { address: contains(term) },
              { city: contains(term) },
              { state: contains(term) },
              { postalCode: contains(term) },
              {
                suppliedMaterials: {
                  some: { material: { is: { name: contains(term) } } },
                },
              },
            ],
          },
          select: {
            id: true,
            name: true,
            contactPerson: true,
            phone: true,
            email: true,
            gstin: true,
            suppliedMaterials: {
              take: 2,
              select: { material: { select: { name: true } } },
            },
          },
          orderBy: { name: "asc" },
          take: 4,
        })
      : [],
    can("inventory.view")
      ? prisma.inventoryUnit.findMany({
          where: {
            OR: [
              { unitCode: contains(term) },
              { unitType: contains(term) },
              { status: contains(term) },
              ...(numericTerm === null
                ? []
                : [
                    { initialLengthMeters: { equals: numericTerm } },
                    { remainingLengthMeters: { equals: numericTerm } },
                  ]),
              { wireSize: { is: wireSizeMatches } },
              {
                warehouse: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { code: contains(term) },
                      { address: contains(term) },
                      { city: contains(term) },
                      { state: contains(term) },
                    ],
                  },
                },
              },
              {
                supplier: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { contactPerson: contains(term) },
                      { phone: contains(term) },
                      { gstin: contains(term) },
                    ],
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            unitCode: true,
            status: true,
            remainingLengthMeters: true,
            wireSize: {
              select: {
                sizeMm: true,
                configuration: {
                  select: {
                    coreLabel: true,
                    category: {
                      select: {
                        name: true,
                        material: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
            warehouse: { select: { name: true } },
            supplier: { select: { name: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 4,
        })
      : [],
    can("inventory.view")
      ? prisma.wireSize.findMany({
          where: wireSizeMatches,
          select: {
            id: true,
            sizeMm: true,
            defaultSaleRate: true,
            hsnCode: true,
            configuration: {
              select: {
                coreLabel: true,
                category: {
                  select: {
                    name: true,
                    material: { select: { name: true } },
                  },
                },
              },
            },
          },
          orderBy: [
            { configuration: { category: { material: { sortOrder: "asc" } } } },
            { sizeMm: "asc" },
          ],
          take: 5,
        })
      : [],
    can("inventory.view")
      ? prisma.warehouse.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { code: contains(term) },
              { description: contains(term) },
              { address: contains(term) },
              { city: contains(term) },
              { state: contains(term) },
              { postalCode: contains(term) },
            ],
          },
          select: { id: true, name: true, code: true, city: true },
          orderBy: { name: "asc" },
          take: 3,
        })
      : [],
    can("purchases.view")
      ? prisma.purchase.findMany({
          where: {
            OR: [
              { referenceNumber: contains(term) },
              { vendorNameSnapshot: contains(term) },
              { partyPhone: contains(term) },
              { partyGstin: contains(term) },
              { notes: contains(term) },
              ...(numericTerm === null
                ? []
                : [
                    { subtotal: { equals: numericTerm } },
                    { amountPaid: { equals: numericTerm } },
                  ]),
              {
                purchaseVendor: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { phone: contains(term) },
                      { gstNumber: contains(term) },
                    ],
                  },
                },
              },
              {
                purchaseParty: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { phone: contains(term) },
                      { gstNumber: contains(term) },
                    ],
                  },
                },
              },
              {
                items: {
                  some: {
                    OR: [
                      { materialType: contains(term) },
                      { productNameSnapshot: contains(term) },
                      { variantLabelSnapshot: contains(term) },
                      { wireCategoryNameSnapshot: contains(term) },
                      { wireCoreLabelSnapshot: contains(term) },
                      ...(numericTerm === null
                        ? []
                        : [
                            { wireSizeMmSnapshot: { equals: numericTerm } },
                            { quantity: { equals: numericTerm } },
                            { unitRate: { equals: numericTerm } },
                          ]),
                      { wireSize: { is: wireSizeMatches } },
                      {
                        purchaseProductVariant: {
                          is: {
                            OR: [
                              { label: contains(term) },
                              { unit: contains(term) },
                              {
                                purchaseProduct: {
                                  is: {
                                    OR: [
                                      { name: contains(term) },
                                      { category: contains(term) },
                                    ],
                                  },
                                },
                              },
                            ],
                          },
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            referenceNumber: true,
            vendorNameSnapshot: true,
            purchaseDate: true,
            items: {
              take: 1,
              select: {
                productNameSnapshot: true,
                variantLabelSnapshot: true,
                wireCategoryNameSnapshot: true,
                wireCoreLabelSnapshot: true,
                wireSizeMmSnapshot: true,
              },
            },
          },
          orderBy: { purchaseDate: "desc" },
          take: 4,
        })
      : [],
    can("purchases.view")
      ? prisma.purchaseProduct.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { category: contains(term) },
              { description: contains(term) },
              {
                variants: {
                  some: {
                    OR: [{ label: contains(term) }, { unit: contains(term) }],
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            name: true,
            category: true,
            variants: {
              take: 2,
              select: { label: true, unit: true },
            },
          },
          orderBy: { name: "asc" },
          take: 4,
        })
      : [],
    can("purchases.view")
      ? prisma.purchaseVendor.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { phone: contains(term) },
              { gstNumber: contains(term) },
            ],
          },
          select: { id: true, name: true, phone: true, gstNumber: true },
          orderBy: { name: "asc" },
          take: 3,
        })
      : [],
    can("purchases.view")
      ? prisma.purchaseParty.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { phone: contains(term) },
              { gstNumber: contains(term) },
            ],
          },
          select: { id: true, name: true, phone: true, gstNumber: true },
          orderBy: { name: "asc" },
          take: 3,
        })
      : [],
    can("inventory.view")
      ? prisma.stockMovement.findMany({
          where: {
            OR: [
              { movementType: contains(term) },
              { referenceNumber: contains(term) },
              { notes: contains(term) },
              {
                inventoryUnit: {
                  is: {
                    OR: [
                      { unitCode: contains(term) },
                      { wireSize: { is: wireSizeMatches } },
                    ],
                  },
                },
              },
              { sale: { is: { invoiceNumber: contains(term) } } },
              {
                supplier: {
                  is: {
                    OR: [
                      { name: contains(term) },
                      { phone: contains(term) },
                      { gstin: contains(term) },
                    ],
                  },
                },
              },
              {
                fromWarehouse: { is: { name: contains(term) } },
              },
              {
                toWarehouse: { is: { name: contains(term) } },
              },
            ],
          },
          select: {
            id: true,
            movementType: true,
            quantityMeters: true,
            referenceNumber: true,
            createdAt: true,
            inventoryUnit: {
              select: {
                unitCode: true,
                wireSize: {
                  select: {
                    sizeMm: true,
                    configuration: {
                      select: {
                        coreLabel: true,
                        category: {
                          select: {
                            name: true,
                            material: { select: { name: true } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            sale: { select: { id: true, invoiceNumber: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        })
      : [],
    can("inventory.view")
      ? prisma.salvageEntry.findMany({
          where: {
            OR: [
              { material: contains(term) },
              { sourceType: contains(term) },
              { status: contains(term) },
              { unit: contains(term) },
              { referenceNumber: contains(term) },
              { notes: contains(term) },
              ...(numericTerm === null
                ? []
                : [{ quantity: { equals: numericTerm } }]),
              { sale: { is: { invoiceNumber: contains(term) } } },
              { warehouse: { is: { name: contains(term) } } },
              { wireSize: { is: wireSizeMatches } },
            ],
          },
          select: {
            id: true,
            material: true,
            sourceType: true,
            quantity: true,
            unit: true,
            status: true,
            referenceNumber: true,
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        })
      : [],
    can("salary.employees.view")
      ? prisma.employee.findMany({
          where: {
            OR: [
              { fullName: contains(term) },
              { phone: contains(term) },
              { email: contains(term) },
              { address: contains(term) },
              { designation: contains(term) },
              { department: contains(term) },
              { status: contains(term) },
              { payType: contains(term) },
              { weeklyOffDay: contains(term) },
              { notes: contains(term) },
              ...(numericTerm === null
                ? []
                : [
                    { monthlySalary: { equals: numericTerm } },
                    { dailyRate: { equals: numericTerm } },
                  ]),
            ],
          },
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            designation: true,
            department: true,
            status: true,
          },
          orderBy: { fullName: "asc" },
          take: 4,
        })
      : [],
    can("salary.payroll.view")
      ? prisma.salaryRecord.findMany({
          where: {
            OR: [
              { status: contains(term) },
              { paymentMethod: contains(term) },
              { reference: contains(term) },
              { notes: contains(term) },
              {
                employee: {
                  is: {
                    OR: [
                      { fullName: contains(term) },
                      { phone: contains(term) },
                      { email: contains(term) },
                    ],
                  },
                },
              },
              ...(numericTerm === null
                ? []
                : [
                    { netSalary: { equals: numericTerm } },
                    { amountPaid: { equals: numericTerm } },
                  ]),
            ],
          },
          select: {
            id: true,
            month: true,
            status: true,
            netSalary: true,
            employee: { select: { fullName: true } },
          },
          orderBy: { month: "desc" },
          take: 3,
        })
      : [],
    can("salary.attendance.view")
      ? prisma.attendanceRecord.findMany({
          where: {
            OR: [
              { status: contains(term) },
              { notes: contains(term) },
              {
                employee: {
                  is: {
                    OR: [
                      { fullName: contains(term) },
                      { phone: contains(term) },
                      { email: contains(term) },
                    ],
                  },
                },
              },
              ...(numericTerm === null
                ? []
                : [
                    { overtimeHours: { equals: numericTerm } },
                    { overtimeAmount: { equals: numericTerm } },
                  ]),
            ],
          },
          select: {
            id: true,
            date: true,
            status: true,
            employee: { select: { fullName: true } },
          },
          orderBy: { date: "desc" },
          take: 3,
        })
      : [],
    can("salary.payroll.view")
      ? prisma.salaryPayment.findMany({
          where: {
            OR: [
              { paymentType: contains(term) },
              { paymentMethod: contains(term) },
              { reference: contains(term) },
              { notes: contains(term) },
              {
                salaryRecord: {
                  is: {
                    employee: {
                      is: {
                        OR: [
                          { fullName: contains(term) },
                          { phone: contains(term) },
                          { email: contains(term) },
                        ],
                      },
                    },
                  },
                },
              },
              ...(numericTerm === null ? [] : [{ amount: { equals: numericTerm } }]),
            ],
          },
          select: {
            id: true,
            amount: true,
            paymentType: true,
            paidAt: true,
            salaryRecord: { select: { employee: { select: { fullName: true } } } },
          },
          orderBy: { paidAt: "desc" },
          take: 3,
        })
      : [],
    can("users.view")
      ? prisma.user.findMany({
          where: {
            OR: [
              { name: contains(term) },
              { email: contains(term) },
              { role: contains(term) },
            ],
          },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { name: "asc" },
          take: 3,
        })
      : [],
    can("profile.view")
      ? prisma.companyProfile.findMany({
          where: {
            OR: [
              { companyName: contains(term) },
              { legalName: contains(term) },
              { gstin: contains(term) },
              { phone: contains(term) },
              { email: contains(term) },
              { address: contains(term) },
              { city: contains(term) },
              { state: contains(term) },
              { postalCode: contains(term) },
            ],
          },
          select: { id: true, companyName: true, legalName: true, gstin: true },
          take: 1,
        })
      : [],
  ]);

  const inventoryHref = can("inventory.edit")
    ? "/admin/inventory/categories"
    : "/admin/inventory";

  const recordResults: AdminSearchResult[] = [
    ...sales.map((sale) => ({
      id: `sale:${sale.id}`,
      title: sale.invoiceNumber,
      description: [
        sale.customerName,
        sale.saleDate.toLocaleDateString("en-IN"),
        sale.items[0] ? cableDescription(sale.items[0].wireSize) : null,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/admin/sales/${sale.id}`,
      group: "Invoices",
      kind: "sale" as const,
    })),
    ...quotations.map((quotation) => ({
      id: `quotation:${quotation.id}`,
      title: quotation.quoteNumber,
      description: [
        quotation.customerName || "No customer",
        quotation.items[0]?.description ||
          (quotation.items[0]
            ? cableDescription(quotation.items[0].wireSize)
            : null),
        quotation.status,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/admin/sales/quotations/${quotation.id}`,
      group: "Quotations",
      kind: "quotation" as const,
    })),
    ...customers.map((customer) => {
      const recentSale = customer.sales[0];
      const recentQuotation = customer.quotations[0];
      return {
        id: `customer:${customer.id}`,
        title: customer.name,
        description:
          [customer.phone, customer.email, customer.gstin]
            .filter(Boolean)
            .join(" · ") || "Customer record",
        href: recentSale
          ? `/admin/sales/${recentSale.id}`
          : recentQuotation
            ? `/admin/sales/quotations/${recentQuotation.id}`
            : "/admin/sales",
        group: "Customers",
        kind: "customer" as const,
      };
    }),
    ...suppliers.map((supplier) => ({
      id: `supplier:${supplier.id}`,
      title: supplier.name,
      description:
        [
          supplier.contactPerson,
          supplier.phone,
          supplier.gstin,
          ...supplier.suppliedMaterials.map(({ material }) => material.name),
        ]
          .filter(Boolean)
          .join(" · ") || "Supplier record",
      href: "/admin/suppliers",
      group: "Suppliers",
      kind: "supplier" as const,
    })),
    ...inventoryUnits.map((unit) => ({
      id: `inventory:${unit.id}`,
      title: unit.unitCode,
      description: [
        cableDescription(unit.wireSize),
        unit.warehouse.name,
        unit.supplier?.name,
        `${Number(unit.remainingLengthMeters).toLocaleString("en-IN", { maximumFractionDigits: 3 })} m`,
        unit.status.toLowerCase(),
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/inventory",
      group: "Inventory units",
      kind: "inventory" as const,
    })),
    ...wireSizes.map((size) => ({
      id: `wire-size:${size.id}`,
      title: `${size.sizeMm.toString()} mm · ${size.configuration.coreLabel || "Cable size"}`,
      description: [
        size.configuration.category.material.name,
        size.configuration.category.name,
        size.hsnCode ? `HSN ${size.hsnCode}` : null,
        size.defaultSaleRate ? `Rate ₹${Number(size.defaultSaleRate).toLocaleString("en-IN")}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      href: inventoryHref,
      group: "Cable sizes and cores",
      kind: "inventory" as const,
    })),
    ...warehouses.map((warehouse) => ({
      id: `warehouse:${warehouse.id}`,
      title: warehouse.name,
      description: [warehouse.code, warehouse.city, "Warehouse"].filter(Boolean).join(" · "),
      href: "/admin/inventory",
      group: "Warehouses",
      kind: "inventory" as const,
    })),
    ...purchases.map((purchase) => ({
      id: `purchase:${purchase.id}`,
      title: purchase.referenceNumber || purchase.vendorNameSnapshot || "Purchase record",
      description: [
        purchase.vendorNameSnapshot,
        purchase.purchaseDate.toLocaleDateString("en-IN"),
        purchase.items[0]
          ? [
              purchase.items[0].productNameSnapshot,
              purchase.items[0].wireCategoryNameSnapshot,
              purchase.items[0].wireCoreLabelSnapshot,
              purchase.items[0].wireSizeMmSnapshot
                ? `${purchase.items[0].wireSizeMmSnapshot.toString()} mm`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/purchases",
      group: "Purchases",
      kind: "purchase" as const,
    })),
    ...purchaseProducts.map((product) => ({
      id: `purchase-product:${product.id}`,
      title: product.name,
      description: [
        product.category,
        ...product.variants.map(({ label, unit }) => `${label} ${unit}`),
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/purchases/catalogue",
      group: "Purchase catalogue",
      kind: "catalogue" as const,
    })),
    ...purchaseVendors.map((vendor) => ({
      id: `purchase-vendor:${vendor.id}`,
      title: vendor.name,
      description: [vendor.phone, vendor.gstNumber, "Purchase vendor"]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/purchases",
      group: "Purchase vendors",
      kind: "supplier" as const,
    })),
    ...purchaseParties.map((party) => ({
      id: `purchase-party:${party.id}`,
      title: party.name,
      description: [party.phone, party.gstNumber, "Purchase party"]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/purchases",
      group: "Purchase parties",
      kind: "supplier" as const,
    })),
    ...movements.map((movement) => ({
      id: `movement:${movement.id}`,
      title: movement.referenceNumber || movement.inventoryUnit.unitCode,
      description: [
        movement.movementType.replaceAll("_", " "),
        cableDescription(movement.inventoryUnit.wireSize),
        `${Number(movement.quantityMeters).toLocaleString("en-IN", { maximumFractionDigits: 3 })} m`,
        movement.createdAt.toLocaleDateString("en-IN"),
      ]
        .filter(Boolean)
        .join(" · "),
      href: movement.sale
        ? `/admin/sales/${movement.sale.id}`
        : "/admin/inventory",
      group: "Stock movements",
      kind: "movement" as const,
    })),
    ...salvageEntries.map((entry) => ({
      id: `salvage:${entry.id}`,
      title: entry.referenceNumber || `${entry.material} scrap`,
      description: [
        entry.sourceType.replaceAll("_", " "),
        `${Number(entry.quantity).toLocaleString("en-IN", { maximumFractionDigits: 3 })} ${entry.unit.toLowerCase()}`,
        entry.status,
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/inventory?tab=scrap",
      group: "Scrap records",
      kind: "inventory" as const,
    })),
    ...employees.map((employee) => ({
      id: `employee:${employee.id}`,
      title: employee.fullName,
      description: [
        employee.designation,
        employee.department,
        employee.phone,
        employee.email,
        employee.status.toLowerCase(),
      ]
        .filter(Boolean)
        .join(" · "),
      href: "/admin/salary/employees",
      group: "Employees",
      kind: "employee" as const,
    })),
    ...salaryRecords.map((record) => ({
      id: `salary:${record.id}`,
      title: `Salary · ${record.employee.fullName}`,
      description: [
        record.month.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
        record.status,
        `₹${Number(record.netSalary).toLocaleString("en-IN")}`,
      ].join(" · "),
      href: "/admin/salary",
      group: "Payroll",
      kind: "salary" as const,
    })),
    ...attendance.map((record) => ({
      id: `attendance:${record.id}`,
      title: `${record.employee.fullName} · ${record.status}`,
      description: `Attendance · ${record.date.toLocaleDateString("en-IN")}`,
      href: "/admin/salary/attendance",
      group: "Attendance",
      kind: "employee" as const,
    })),
    ...salaryPayments.map((payment) => ({
      id: `salary-payment:${payment.id}`,
      title: `Salary payment · ${payment.salaryRecord.employee.fullName}`,
      description: [
        payment.paymentType,
        payment.paidAt.toLocaleDateString("en-IN"),
        `₹${Number(payment.amount).toLocaleString("en-IN")}`,
      ].join(" · "),
      href: "/admin/salary",
      group: "Payroll payments",
      kind: "salary" as const,
    })),
    ...users.map((user) => ({
      id: `user:${user.id}`,
      title: user.name,
      description: `${user.email} · ${user.role}`,
      href: "/admin/users",
      group: "Users",
      kind: "user" as const,
    })),
    ...companyProfiles.map((profile) => ({
      id: `company:${profile.id}`,
      title: profile.companyName || profile.legalName || "Company profile",
      description: [profile.legalName, profile.gstin].filter(Boolean).join(" · "),
      href: "/admin/profile",
      group: "Company profile",
      kind: "company" as const,
    })),
  ];

  return [...pageResults, ...recordResults].slice(0, 24);
}

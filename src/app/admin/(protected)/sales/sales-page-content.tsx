import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import SalesClient from "./sales-client";

function SalesSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

async function SalesContent({ mode }: { mode: "overview" | "add-sale" }) {
  const [
    wireSizes,
    customers,
    warehouses,
    inventoryUnits,
    saleRows,
    companyProfile,
    salesInvoiceProfile,
  ] = await Promise.all([
    prisma.wireSize.findMany({
      orderBy: [
        {
          configuration: {
            category: {
              material: { sortOrder: "asc" },
            },
          },
        },
        { sortOrder: "asc" },
      ],
      include: {
        configuration: {
          include: {
            category: {
              include: { material: true },
            },
          },
        },
      },
    }),

    prisma.customer.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
    }),

    prisma.warehouse.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),

    prisma.inventoryUnit.findMany({
      where: {
        status: "ACTIVE",
        remainingLengthMeters: { gt: 0 },
      },
      select: {
        wireSizeId: true,
        warehouseId: true,
        remainingLengthMeters: true,
      },
    }),

    prisma.sale.findMany({
      orderBy: { saleDate: "desc" },
      include: {
        items: {
          include: {
            wireSize: {
              include: {
                configuration: {
                  include: {
                    category: {
                      include: { material: true },
                    },
                  },
                },
              },
            },
          },
        },
        salvageEntries: {
          where: { sourceType: "TRADE_IN" },
          select: {
            material: true,
            quantity: true,
            unit: true,
            creditAmount: true,
          },
        },
      },
    }),
    prisma.companyProfile.findUnique({
      where: { id: "default" },
      select: {
        companyName: true,
        legalName: true,
        gstin: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        postalCode: true,
        declaration: true,
        cgstRate: true,
        sgstRate: true,
        igstRate: true,
        state: true,
      },
    }),
    prisma.salesInvoiceProfile.findUnique({ where: { id: "default" } }),
  ]);

  const catalogue = wireSizes.map((size) => {
    const category = size.configuration.category;
    const material = category.material;

    return {
      id: size.id,
      materialId: material.id,
      materialName: material.name,
      categoryId: category.id,
      categoryName: category.name,
      coreLabel: size.configuration.coreLabel,
      sizeMm: size.sizeMm.toString(),
      defaultSaleRate:
        size.defaultSaleRate === null ? null : Number(size.defaultSaleRate),
      hsnCode: size.hsnCode,
    };
  });

  const availabilityMap = new Map<string, number>();

  for (const unit of inventoryUnits) {
    const key = `${unit.wireSizeId}:${unit.warehouseId}`;
    availabilityMap.set(
      key,
      (availabilityMap.get(key) ?? 0) +
        Number(unit.remainingLengthMeters)
    );
  }

  const availability = [...availabilityMap.entries()].map(
    ([key, metres]) => {
      const [wireSizeId, warehouseId] = key.split(":");

      return { wireSizeId, warehouseId, metres };
    }
  );

  const sales = saleRows.map((sale) => {
    const itemSummary = sale.items
      .map((item) => {
        const category = item.wireSize.configuration.category;
        const core = item.wireSize.configuration.coreLabel
          ? ` · ${item.wireSize.configuration.coreLabel}`
          : "";

        return `${category.material.name} / ${category.name}${core} / ${item.wireSize.sizeMm.toString()} Sq mm`;
      })
      .join("; ");

    const quantityMeters = sale.items.reduce(
      (sum, item) => sum + Number(item.quantityMeters),
      0
    );

    return {
      id: sale.id,
      invoiceNumber: sale.invoiceNumber,
      buyerType: sale.buyerType,
      customerName: sale.customerName,
      saleDate: sale.saleDate.toISOString(),
      subtotal: Number(sale.subtotal),
      discount: Number(sale.discount),
      taxAmount: Number(sale.taxAmount),
      totalAmount: Number(sale.totalAmount),
      amountPaid: Number(sale.amountPaid),
      balanceDue: Number(sale.balanceDue),
      paymentStatus: sale.paymentStatus,
      itemSummary,
      quantityMeters,
      tradeIns: sale.salvageEntries.map((entry) => ({
        material: entry.material,
        quantity: Number(entry.quantity),
        unit: entry.unit,
        creditAmount: Number(entry.creditAmount),
      })),
      items: sale.items.map((item) => {
        const category = item.wireSize.configuration.category;
        const core = item.wireSize.configuration.coreLabel
          ? ` · ${item.wireSize.configuration.coreLabel}`
          : "";

        return {
          id: item.id,
          description: `${category.material.name} / ${category.name}${core} / ${item.wireSize.sizeMm.toString()} Sq mm`,
          quantityMeters: Number(item.quantityMeters),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.lineTotal),
        };
      }),
    };
  });

  const productMap = new Map<
    string,
    {
      wireSizeId: string;
      name: string;
      quantityMeters: number;
      revenue: number;
    }
  >();

  for (const sale of saleRows) {
    for (const item of sale.items) {
      const category = item.wireSize.configuration.category;
      const core = item.wireSize.configuration.coreLabel
        ? ` · ${item.wireSize.configuration.coreLabel}`
        : "";

      const name = `${category.material.name} / ${category.name}${core} / ${item.wireSize.sizeMm.toString()} Sq mm`;

      const current = productMap.get(item.wireSizeId) ?? {
        wireSizeId: item.wireSizeId,
        name,
        quantityMeters: 0,
        revenue: 0,
      };

      current.quantityMeters += Number(item.quantityMeters);
      current.revenue += Number(item.lineTotal);

      productMap.set(item.wireSizeId, current);
    }
  }

  const productSales = [...productMap.values()].sort(
    (a, b) => b.quantityMeters - a.quantityMeters
  );

  const now = new Date();

  const todayRows = saleRows.filter(
    (sale) => sale.saleDate.toDateString() === now.toDateString()
  );

  const monthRows = saleRows.filter(
    (sale) =>
      sale.saleDate.getMonth() === now.getMonth() &&
      sale.saleDate.getFullYear() === now.getFullYear()
  );

  const metrics = {
    totalRevenue: saleRows.reduce(
      (sum, sale) => sum + Number(sale.totalAmount),
      0
    ),
    invoiceCount: saleRows.length,
    todayRevenue: todayRows.reduce(
      (sum, sale) => sum + Number(sale.totalAmount),
      0
    ),
    todayCount: todayRows.length,
    monthRevenue: monthRows.reduce(
      (sum, sale) => sum + Number(sale.totalAmount),
      0
    ),
    pendingAmount: saleRows.reduce(
      (sum, sale) => sum + Number(sale.balanceDue),
      0
    ),
    pendingCount: saleRows.filter(
      (sale) => Number(sale.balanceDue) > 0
    ).length,
  };

  return (
    <SalesClient
      catalogue={catalogue}
      customers={customers.map((customer) => ({
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        gstin: customer.gstin,
        address: customer.address,
        city: customer.city,
        state: customer.state,
        postalCode: customer.postalCode,
      }))}
      companyProfile={
        companyProfile
          ? {
              companyName: companyProfile.companyName,
              legalName: companyProfile.legalName,
              gstin: companyProfile.gstin,
              phone: companyProfile.phone,
              email: companyProfile.email,
              address: companyProfile.address,
              city: companyProfile.city,
              cgstRate: Number(companyProfile.cgstRate),
              sgstRate: Number(companyProfile.sgstRate),
              igstRate: Number(companyProfile.igstRate),
              state: companyProfile.state,
              postalCode: companyProfile.postalCode,
              declaration: companyProfile.declaration,
            }
          : null
      }
      salesInvoiceProfile={
        salesInvoiceProfile
          ? {
              companyName: salesInvoiceProfile.companyName,
              legalName: salesInvoiceProfile.legalName,
              gstin: salesInvoiceProfile.gstin,
              phone: salesInvoiceProfile.phone,
              email: salesInvoiceProfile.email,
              address: salesInvoiceProfile.address,
              city: salesInvoiceProfile.city,
              state: salesInvoiceProfile.state,
              postalCode: salesInvoiceProfile.postalCode,
              declaration: salesInvoiceProfile.declaration,
            }
          : null
      }
      warehouses={warehouses.map((warehouse) => ({
        id: warehouse.id,
        name: warehouse.name,
        code: warehouse.code,
      }))}
      availability={availability}
      sales={sales}
      productSales={productSales}
      metrics={metrics}
      mode={mode}
    />
  );
}

export default function SalesPageContent({ mode }: { mode: "overview" | "add-sale" }) {
  return (
    <Suspense fallback={<SalesSkeleton />}>
      <SalesContent mode={mode} />
    </Suspense>
  );
}
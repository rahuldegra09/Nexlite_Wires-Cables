
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PurchaseRegister from "./components/purchase-register";

function PurchaseSkeleton() {
  return (
    <div className="animate-pulse space-y-5 p-5">
      <div className="h-8 w-48 rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

async function PurchaseContent({ mode }: { mode: "overview" | "add-purchase" }) {
  const [
    purchases,
    purchaseCount,
    totals,
    catalogue,
    parties,
    wireMaterials,
    vendors,
  ] = await Promise.all([
    prisma.purchase.findMany({
      orderBy: { purchaseDate: "desc" },
      include: {
        purchaseParty: true,
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    }),

    prisma.purchase.count(),

    prisma.purchase.aggregate({
      _sum: {
        subtotal: true,
        amountPaid: true,
      },
    }),

    prisma.purchaseProduct.findMany({
      where: { isActive: true },
      orderBy: [
        { sortOrder: "asc" },
        { name: "asc" },
      ],
      include: {
        variants: {
          where: { isActive: true },
          orderBy: [
            { sortOrder: "asc" },
            { label: "asc" },
          ],
        },
      },
    }),

    prisma.purchaseParty.findMany({
      orderBy: { name: "asc" },
    }),

    prisma.wireMaterial.findMany({
      where: { name: { contains: "alumin", mode: "insensitive" } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        categories: {
          orderBy: [{ name: "asc" }],
          include: {
            configurations: {
              orderBy: [{ sortOrder: "asc" }],
              include: {
                sizes: {
                  orderBy: [{ sortOrder: "asc" }],
                  select: { id: true, sizeMm: true },
                },
              },
            },
          },
        },
      },
    }),

    prisma.purchaseVendor.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true, gstNumber: true },
    }),
  ]);

  const total = Number(totals._sum.subtotal ?? 0);
  const paid = Number(totals._sum.amountPaid ?? 0);

  const purchaseRecords = purchases.map((purchase) => ({
    id: purchase.id,
    purchaseDate: purchase.purchaseDate.toISOString(),
    referenceNumber: purchase.referenceNumber,
    purchaseType: purchase.purchaseType,
    partyName:
      purchase.vendorNameSnapshot ?? purchase.purchaseParty?.name ?? "Unknown",
    partyPhone: purchase.partyPhone,
    partyGstin: purchase.partyGstin,
    paymentStatus: purchase.paymentStatus,
    amountPaid: Number(purchase.amountPaid),
    subtotal: Number(purchase.subtotal),
    notes: purchase.notes,
    items: purchase.items.map((item) => ({
      id: item.id,
      materialType:
        item.productNameSnapshot ?? item.materialType,
      variantLabel: item.variantLabelSnapshot ?? "",
      quantity: Number(item.quantity),
      unit: item.unit,
      unitRate: Number(item.unitRate),
      lineTotal: Number(item.lineTotal),
    })),
  }));

  const products = catalogue.map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    description: product.description,
    imageUrl: product.imageUrl,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      label: variant.label,
      unit: variant.unit,
      weightPerUnitKg:
        variant.weightPerUnitKg === null
          ? null
          : Number(variant.weightPerUnitKg),
    })),
  }));

  const cableMaterials = wireMaterials
    .map((material) => ({
      id: material.id,
      name: material.name,
      categories: material.categories.map((category) => ({
        id: category.id,
        name: category.name,
        configurations: category.configurations.map((configuration) => ({
          id: configuration.id,
          coreLabel: configuration.coreLabel,
          sizes: configuration.sizes.map((size) => ({
            id: size.id,
            sizeMm: size.sizeMm.toString(),
          })),
        })),
      })),
    }))
    .filter((material) =>
      material.categories.some((category) =>
        category.configurations.some((configuration) => configuration.sizes.length > 0),
      ),
    );
  const purchaseVendors = vendors.map((vendor) => ({
    id: vendor.id,
    name: vendor.name,
    phone: vendor.phone,
    gstNumber: vendor.gstNumber,
  }));

  return (
    <PurchaseRegister
      purchases={purchaseRecords}
      products={products}
      wireMaterials={cableMaterials}
      vendors={purchaseVendors}
      parties={parties.map((party) => ({
        id: party.id,
        name: party.name,
        phone: party.phone,
        gstNumber: party.gstNumber,
      }))}
      mode={mode}
      summary={{
        count: purchaseCount,
        total,
        paid,
        pending: Math.max(0, total - paid),
        materialTotal: total,
      }}
    />
  );
}

export default function PurchasesPageContent({ mode }: { mode: "overview" | "add-purchase" }) {
  return (
    <Suspense fallback={<PurchaseSkeleton />}>
      <PurchaseContent mode={mode} />
    </Suspense>
  );
}

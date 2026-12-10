import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PermissionGate from "@/components/admin/permission-gate";
import CatalogueManager from "./catalogue-manager";

function CatalogueSkeleton() {
  return <div className="animate-pulse space-y-4 p-6"><div className="h-10 w-64 rounded bg-slate-200"/><div className="h-40 rounded-2xl bg-slate-200"/><div className="h-56 rounded-2xl bg-slate-200"/></div>;
}

type CatalogueSearchParams = Promise<{
  tab?: string | string[];
  success?: string | string[];
}>;

async function CatalogueContent({
  searchParams,
}: {
  searchParams: CatalogueSearchParams;
}) {
  const params = await searchParams;
  const tab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const success = Array.isArray(params.success)
    ? params.success[0]
    : params.success;

  const [products, vendors] = await Promise.all([
    prisma.purchaseProduct.findMany({
      orderBy: [{ sortOrder: "asc" }, { category: "asc" }, { name: "asc" }],
      include: {
        variants: {
          orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
        },
      },
    }),
    prisma.purchaseVendor.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true, gstNumber: true },
    }),
  ]);

  const catalogue = products.map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    sortOrder: product.sortOrder,
    isActive: product.isActive,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      label: variant.label,
      unit: variant.unit,
      weightPerUnitKg: variant.weightPerUnitKg === null ? null : Number(variant.weightPerUnitKg),
      isActive: variant.isActive,
    })),
  }));

  const notices: Record<string, string> = {
    created: "Material and purchase units added.",
    updated: "Material details saved.",
    status: "Material status updated.",
    variant: "Purchase unit added.",
    "variant-status": "Purchase unit status updated.",
    "vendor-created": "Vendor added to the directory.",
    "vendor-updated": "Vendor details saved.",
    "vendor-deleted": "Vendor removed. Purchase history remains unchanged.",
  };

  return (
    <CatalogueManager
      products={catalogue}
      vendors={vendors}
      initialTab={tab === "vendors" ? "vendors" : "catalogue"}
      notice={success ? notices[success] ?? null : null}
    />
  );
}

export default function PurchaseCataloguePage({
  searchParams,
}: {
  searchParams: CatalogueSearchParams;
}) {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <PermissionGate permission="purchases.view">
        <CatalogueContent searchParams={searchParams} />
      </PermissionGate>
    </Suspense>
  );
}

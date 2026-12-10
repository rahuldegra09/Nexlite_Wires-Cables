import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PermissionGate from "@/components/admin/permission-gate";
import CategoryManager from "./category-manager";

async function CategoriesContent() {
  const [categories, materials] = await Promise.all([
    prisma.wireCategory.findMany({
      orderBy: [
        { material: { sortOrder: "asc" } },
        { name: "asc" },
      ],
      include: {
        material: {
          select: { name: true, isWebsiteVisible: true },
        },
        configurations: {
          orderBy: { sortOrder: "asc" },
          include: {
            sizes: {
              orderBy: { sortOrder: "asc" },
              include: {
                _count: {
                  select: {
                    inventoryUnits: true,
                    saleItems: true,
                    purchaseItems: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.wireMaterial.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        imageUrl: true,
        isWebsiteVisible: true,
      },
    }),
  ]);

  return (
    <CategoryManager
      materials={materials}
      categories={categories.map((category) => ({
        id: category.id,
        name: category.name,
        description: category.description,
        imageUrl: category.imageUrl,
        isWebsiteVisible: category.isWebsiteVisible,
        materialName: category.material.name,
        materialIsWebsiteVisible: category.material.isWebsiteVisible,
        configurations: category.configurations.map((configuration) => ({
          id: configuration.id,
          coreLabel: configuration.coreLabel,
          isWebsiteVisible: configuration.isWebsiteVisible,
          categoryIsWebsiteVisible: category.isWebsiteVisible,
          materialIsWebsiteVisible: category.material.isWebsiteVisible,
          sizes: configuration.sizes.map((size) => ({
            id: size.id,
            sizeMm: size.sizeMm.toString(),
            isWebsiteVisible: size.isWebsiteVisible,
            defaultSaleRate:
              size.defaultSaleRate === null
                ? null
                : Number(size.defaultSaleRate),
            hsnCode: size.hsnCode,
            hasHistory:
              size._count.inventoryUnits > 0 ||
              size._count.saleItems > 0 ||
              size._count.purchaseItems > 0,
          })),
        })),
        updatedAt: category.updatedAt.toISOString(),
      }))}
    />
  );
}

function CategoriesSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-9 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <PermissionGate permission="inventory.edit">
        <CategoriesContent />
      </PermissionGate>
    </Suspense>
  );
}

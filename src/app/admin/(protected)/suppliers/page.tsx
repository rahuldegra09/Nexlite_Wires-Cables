
import { Suspense } from "react";

import { prisma } from "@/lib/prisma";
import PermissionGate from "@/components/admin/permission-gate";
import SupplierManagement from "./supplier-management";

function SuppliersSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded-lg bg-gray-200" />

      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-2xl bg-gray-200"
          />
        ))}
      </div>

      <div className="h-96 rounded-2xl bg-gray-200" />
    </div>
  );
}

async function SuppliersContent() {
  const [suppliers, materials] = await Promise.all([
    prisma.supplier.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        suppliedMaterials: {
          include: {
            material: true,
          },
        },
      },
    }),

    prisma.wireMaterial.findMany({
      orderBy: {
        sortOrder: "asc",
      },
      select: {
        id: true,
        name: true,
      },
    }),
  ]);

  return (
    <SupplierManagement
      suppliers={suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        contactPerson: supplier.contactPerson,
        phone: supplier.phone,
        email: supplier.email,
        gstin: supplier.gstin,
        imageUrl: supplier.imageUrl,
        address: supplier.address,
        city: supplier.city,
        state: supplier.state,
        postalCode: supplier.postalCode,
        status: supplier.status,
        suppliedMaterials: supplier.suppliedMaterials.map((item) => ({
          material: {
            id: item.material.id,
            name: item.material.name,
          },
        })),
      }))}
      materials={materials}
    />
  );
}

export default function SuppliersPage() {
  return (
    <Suspense fallback={<SuppliersSkeleton />}>
      <PermissionGate permission="suppliers.view">
        <SuppliersContent />
      </PermissionGate>
    </Suspense>
  );
}

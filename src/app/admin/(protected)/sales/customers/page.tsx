import { Suspense } from "react";

import PermissionGate from "@/components/admin/permission-gate";
import { prisma } from "@/lib/prisma";
import CustomerManagement from "./customer-management";

function CustomersSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-5">
      <div className="h-9 w-56 rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-24 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

async function CustomersContent() {
  const customers = await prisma.customer.findMany({
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });

  return (
    <CustomerManagement
      customers={customers.map((customer) => ({
        ...customer,
        createdAt: customer.createdAt.toISOString(),
      }))}
    />
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<CustomersSkeleton />}>
      <PermissionGate permission="customers.view">
        <CustomersContent />
      </PermissionGate>
    </Suspense>
  );
}

import { Suspense } from "react";
import PermissionGate from "@/components/admin/permission-gate";
import InventoryPageContent from "./inventory-page-content";

async function InventoryRouteContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  const selectedTab = Array.isArray(tab) ? tab[0] : tab;
  const initialSection =
    selectedTab === "records" || selectedTab === "scrap"
      ? selectedTab
      : "stock";

  return (
    <InventoryPageContent
      mode="overview"
      initialSection={initialSection}
    />
  );
}

export default function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-6" aria-label="Loading inventory">
          <div className="h-10 w-48 rounded-lg bg-slate-200" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-36 rounded-2xl bg-slate-200" />
            ))}
          </div>
          <div className="h-96 rounded-3xl bg-slate-200" />
        </div>
      }
    >
      <PermissionGate permission="inventory.view">
        <InventoryRouteContent searchParams={searchParams} />
      </PermissionGate>
    </Suspense>
  );
}

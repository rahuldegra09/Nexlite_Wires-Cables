import { Suspense } from "react";
import { notFound } from "next/navigation";
import PermissionGate from "@/components/admin/permission-gate";
import InventoryPageContent from "../inventory-page-content";
import Loading from "../../loading";

type Props = { params: Promise<{ section: string }> };

async function InventorySection({ params }: Props) {
  const { section } = await params;
  if (section !== "records" && section !== "scrap") notFound();

  return (
    <PermissionGate permission="inventory.view">
      <InventoryPageContent mode="overview" initialSection={section} />
    </PermissionGate>
  );
}

export default function InventorySectionPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <InventorySection params={params} />
    </Suspense>
  );
}

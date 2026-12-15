import { notFound } from "next/navigation";
import PermissionGate from "@/components/admin/permission-gate";
import InventoryPageContent from "../inventory-page-content";

export default async function InventorySectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (section !== "records" && section !== "scrap") notFound();

  return (
    <PermissionGate permission="inventory.view">
      <InventoryPageContent mode="overview" initialSection={section} />
    </PermissionGate>
  );
}

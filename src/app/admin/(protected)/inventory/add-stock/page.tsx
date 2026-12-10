import PermissionGate from "@/components/admin/permission-gate";
import InventoryPageContent from "../inventory-page-content";

export default function AddStockPage() {
  return (
    <PermissionGate permission="inventory.create">
      <InventoryPageContent mode="add-stock" />
    </PermissionGate>
  );
}

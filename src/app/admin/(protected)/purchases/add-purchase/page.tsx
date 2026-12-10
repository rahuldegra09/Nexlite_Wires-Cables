import PermissionGate from "@/components/admin/permission-gate";
import PurchasesPageContent from "../purchases-page-content";

export default function AddPurchasePage() {
  return (
    <PermissionGate permission="purchases.create">
      <PurchasesPageContent mode="add-purchase" />
    </PermissionGate>
  );
}

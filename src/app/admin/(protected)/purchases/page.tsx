import PermissionGate from "@/components/admin/permission-gate";
import PurchasesPageContent from "./purchases-page-content";

export default function PurchasesPage() {
  return (
    <PermissionGate permission="purchases.view">
      <PurchasesPageContent mode="overview" />
    </PermissionGate>
  );
}

import PermissionGate from "@/components/admin/permission-gate";
import SalesPageContent from "./sales-page-content";

export default function SalesPage() {
  return (
    <PermissionGate permission="sales.view">
      <SalesPageContent mode="overview" />
    </PermissionGate>
  );
}

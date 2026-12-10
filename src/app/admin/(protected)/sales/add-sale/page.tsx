import PermissionGate from "@/components/admin/permission-gate";
import SalesPageContent from "../sales-page-content";

export default function AddSalePage() {
  return (
    <PermissionGate permission="sales.create">
      <SalesPageContent mode="add-sale" />
    </PermissionGate>
  );
}

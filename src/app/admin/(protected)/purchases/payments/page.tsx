import PermissionGate from "@/components/admin/permission-gate";
import PaymentRegisterPage from "../../payments/payment-register-page";

export default function PurchasePaymentsPage() {
  return (
    <PermissionGate permission="purchases.edit">
      <PaymentRegisterPage kind="purchases" />
    </PermissionGate>
  );
}

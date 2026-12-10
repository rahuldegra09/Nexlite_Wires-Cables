import PermissionGate from "@/components/admin/permission-gate";
import PaymentRegisterPage from "../../payments/payment-register-page";

export default function SalesPaymentsPage() {
  return (
    <PermissionGate permission="sales.edit">
      <PaymentRegisterPage kind="sales" />
    </PermissionGate>
  );
}

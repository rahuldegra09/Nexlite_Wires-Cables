import { Suspense } from "react";
import PermissionGate from "@/components/admin/permission-gate";
import PaymentRegisterPage, {
  PaymentRegisterSkeleton,
} from "../../payments/payment-register-page";

type PurchasePaymentsPageProps = {
  searchParams: Promise<{ purchaseId?: string | string[] }>;
};

async function PurchasePaymentsContent({
  searchParams,
}: PurchasePaymentsPageProps) {
  const { purchaseId } = await searchParams;

  return (
    <PaymentRegisterPage
      kind="purchases"
      initialDocumentId={
        Array.isArray(purchaseId) ? purchaseId[0] : purchaseId
      }
    />
  );
}

export default function PurchasePaymentsPage({
  searchParams,
}: PurchasePaymentsPageProps) {
  return (
    <PermissionGate permission="purchases.edit">
      <Suspense fallback={<PaymentRegisterSkeleton />}>
        <PurchasePaymentsContent searchParams={searchParams} />
      </Suspense>
    </PermissionGate>
  );
}

import { Suspense } from "react";
import PermissionGate from "@/components/admin/permission-gate";
import PaymentRegisterPage, {
  PaymentRegisterSkeleton,
} from "../../payments/payment-register-page";

type SalesPaymentsPageProps = {
  searchParams: Promise<{ invoiceId?: string | string[] }>;
};

async function SalesPaymentsContent({
  searchParams,
}: SalesPaymentsPageProps) {
  const { invoiceId } = await searchParams;

  return (
    <PaymentRegisterPage
      kind="sales"
      initialDocumentId={Array.isArray(invoiceId) ? invoiceId[0] : invoiceId}
    />
  );
}

export default function SalesPaymentsPage({
  searchParams,
}: SalesPaymentsPageProps) {
  return (
    <PermissionGate permission="sales.edit">
      <Suspense fallback={<PaymentRegisterSkeleton />}>
        <SalesPaymentsContent searchParams={searchParams} />
      </Suspense>
    </PermissionGate>
  );
}

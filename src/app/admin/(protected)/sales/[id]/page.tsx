import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { defaultInvoiceDeclaration } from "@/lib/invoice-copy";
import PermissionGate from "@/components/admin/permission-gate";
import PrintInvoiceButton from "@/app/admin/(protected)/sales/[id]/print-invoice-button";
import InvoiceDocument from "./invoice-document";
import InvoiceParticularsEditor from "./invoice-particulars-editor";

function InvoiceSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-8 w-48 rounded bg-slate-200" />
      <div className="h-96 rounded-2xl bg-slate-200" />
    </div>
  );
}

async function InvoiceContent({ id }: { id: string }) {
  const [sale, companyProfile] = await Promise.all([
    prisma.sale.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            wireSize: {
              include: {
                configuration: {
                  include: {
                    category: {
                      include: {
                        material: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        salvageEntries: {
          where: { sourceType: "TRADE_IN" },
          select: {
            material: true,
            quantity: true,
            unit: true,
            creditAmount: true,
          },
        },
        stockMovements: {
          include: {
            inventoryUnit: true,
            fromWarehouse: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
  ]);

  if (!sale) notFound();

  const buyerParty = sale.customer;
  const isWalkIn = sale.buyerType === "WALK_IN";
  const savedBillToAddress =
    sale.billToAddress ?? buyerParty?.address ?? null;
  const savedBillToCity = sale.billToCity ?? buyerParty?.city ?? null;
  const savedBillToState = sale.billToState ?? buyerParty?.state ?? null;
  const savedBillToPostalCode =
    sale.billToPostalCode ?? buyerParty?.postalCode ?? null;
  const savedBillToGstin = sale.billToGstin ?? buyerParty?.gstin ?? null;
  const billToAddress = isWalkIn ? null : savedBillToAddress;
  const billToCity = isWalkIn ? null : savedBillToCity;
  const billToState = isWalkIn ? null : savedBillToState;
  const billToPostalCode = isWalkIn ? null : savedBillToPostalCode;
  const billToGstin = isWalkIn ? null : savedBillToGstin;
  const shipTo = {
    name: sale.shipToName ?? sale.customerName,
    gstin:
      isWalkIn && sale.shipToGstin === savedBillToGstin
        ? null
        : sale.shipToGstin ?? billToGstin,
    address:
      isWalkIn && sale.shipToAddress === savedBillToAddress
        ? null
        : sale.shipToAddress ?? billToAddress,
    city:
      isWalkIn && sale.shipToCity === savedBillToCity
        ? null
        : sale.shipToCity ?? billToCity,
    state:
      isWalkIn && sale.shipToState === savedBillToState
        ? null
        : sale.shipToState ?? billToState,
    postalCode:
      isWalkIn && sale.shipToPostalCode === savedBillToPostalCode
        ? null
        : sale.shipToPostalCode ?? billToPostalCode,
  };
  const paymentTerms = sale.paymentTerms ?? sale.paymentMethod;
  const destination =
    sale.destination ??
    ([shipTo.city, shipTo.state].filter(Boolean).join(", ") || null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link
            href="/admin/sales"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            ← Back to Sales
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            Invoice {sale.invoiceNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Invoice details and stock deduction records
          </p>
        </div>

        <PrintInvoiceButton />
      </div>

      <InvoiceParticularsEditor
        saleId={sale.id}
        initialValues={{
          deliveryNote: sale.deliveryNote ?? "",
          paymentTerms: paymentTerms ?? "",
          referenceNumber: sale.referenceNumber ?? "",
          referenceDate: sale.referenceDate?.toISOString().slice(0, 10) ?? "",
          otherReferences: sale.otherReferences ?? "",
          buyerOrderNumber: sale.buyerOrderNumber ?? "",
          buyerOrderDate: sale.buyerOrderDate?.toISOString().slice(0, 10) ?? "",
          dispatchDocNumber: sale.dispatchDocNumber ?? "",
          deliveryNoteDate:
            sale.deliveryNoteDate?.toISOString().slice(0, 10) ?? "",
          dispatchDate: sale.dispatchDate?.toISOString().slice(0, 10) ?? "",
          dispatchedThrough: sale.dispatchedThrough ?? "",
          destination: destination ?? "",
          deliveryTerms: sale.deliveryTerms ?? "",
        }}
      />

      <InvoiceDocument
        invoice={{
          invoiceNumber: sale.invoiceNumber,
          saleDate: sale.saleDate.toISOString(),
          buyerType: sale.buyerType,
          billTo: {
            name: sale.customerName,
            gstin: billToGstin,
            address: billToAddress,
            city: billToCity,
            state: billToState,
            postalCode: billToPostalCode,
            phone: sale.customerPhone ?? buyerParty?.phone ?? null,
            email: buyerParty?.email ?? null,
          },
          shipTo: {
            ...shipTo,
            phone: null,
            email: null,
          },
          company: {
            companyName:
              sale.sellerCompanyName ?? companyProfile?.companyName ?? null,
            legalName: sale.sellerLegalName ?? companyProfile?.legalName ?? null,
            gstin: sale.sellerGstin ?? companyProfile?.gstin ?? null,
            phone: sale.sellerPhone ?? companyProfile?.phone ?? null,
            email: sale.sellerEmail ?? companyProfile?.email ?? null,
            address: sale.sellerAddress ?? companyProfile?.address ?? null,
            city: sale.sellerCity ?? companyProfile?.city ?? null,
            state: sale.sellerState ?? companyProfile?.state ?? null,
            postalCode:
              sale.sellerPostalCode ?? companyProfile?.postalCode ?? null,
            declaration:
              sale.sellerDeclaration?.trim() ||
              companyProfile?.declaration?.trim() ||
              defaultInvoiceDeclaration,
          },
          deliveryNote: sale.deliveryNote,
          paymentTerms,
          referenceNumber: sale.referenceNumber,
          referenceDate: sale.referenceDate?.toISOString() ?? null,
          otherReferences: sale.otherReferences,
          buyerOrderNumber: sale.buyerOrderNumber,
          buyerOrderDate: sale.buyerOrderDate?.toISOString() ?? null,
          dispatchDocNumber: sale.dispatchDocNumber,
          deliveryNoteDate: sale.deliveryNoteDate?.toISOString() ?? null,
          dispatchDate: sale.dispatchDate?.toISOString() ?? null,
          dispatchedThrough: sale.dispatchedThrough,
          destination,
          deliveryTerms: sale.deliveryTerms,
          paymentMethod: sale.paymentMethod,
          paymentStatus: sale.paymentStatus,
          tradeIns: sale.salvageEntries.map((entry) => ({
            material: entry.material,
            quantity: Number(entry.quantity),
            unit: entry.unit,
            creditAmount: Number(entry.creditAmount),
          })),
          items: sale.items.map((item) => {
            const category = item.wireSize.configuration.category;
            const core = item.wireSize.configuration.coreLabel;
            return {
              id: item.id,
              description: [
                category.material.name,
                category.name,
                core,
                `${item.wireSize.sizeMm.toString()} sq mm`,
              ]
                .filter(Boolean)
                .join(" · "),
              hsnCode: item.hsnCode,
              quantityMeters: Number(item.quantityMeters),
              unitPrice: Number(item.unitPrice),
              lineTotal: Number(item.lineTotal),
              taxableValue: Number(item.taxableValue),
              cgstRate: Number(item.cgstRate),
              cgstAmount: Number(item.cgstAmount),
              sgstRate: Number(item.sgstRate),
              sgstAmount: Number(item.sgstAmount),
              igstRate: Number(item.igstRate),
              igstAmount: Number(item.igstAmount),
            };
          }),
          subtotal: Number(sale.subtotal),
          discount: Number(sale.discount),
          discountPercent: Number(sale.discountPercent),
          tradeInCredit: Number(sale.tradeInCredit),
          taxAmount: Number(sale.taxAmount),
          totalAmount: Number(sale.totalAmount),
          amountPaid: Number(sale.amountPaid),
          balanceDue: Number(sale.balanceDue),
          notes: sale.notes,
        }}
      />

      {/* Stock deduction details */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-slate-900">
            Stock deduction history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Physical inventory units from which this invoice deducted cable.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Unit code</th>
                <th className="px-5 py-3">Movement</th>
                <th className="px-5 py-3">Warehouse</th>
                <th className="px-5 py-3">Quantity deducted</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {sale.stockMovements.map((movement) => (
                <tr key={movement.id} className="border-t border-slate-100">
                  <td className="px-5 py-4 font-medium text-slate-800">
                    {movement.inventoryUnit.unitCode}
                  </td>
                  <td className="px-5 py-4 text-rose-600">
                    {movement.movementType}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {movement.fromWarehouse?.name || "—"}
                  </td>
                  <td className="px-5 py-4 font-medium">
                    {Number(movement.quantityMeters).toLocaleString("en-IN", {
                      maximumFractionDigits: 3,
                    })}{" "}
                    m
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {new Date(movement.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
              {sale.stockMovements.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No stock movement records are linked to this invoice.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

async function SaleDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoiceContent id={id} />;
}

export default function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<InvoiceSkeleton />}>
      <PermissionGate permission="sales.view">
        <SaleDetailContent params={params} />
      </PermissionGate>
    </Suspense>
  );
}
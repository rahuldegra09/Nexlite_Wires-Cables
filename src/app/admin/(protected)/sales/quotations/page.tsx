import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PermissionGate from "@/components/admin/permission-gate";
import QuotationsClient from "./quotations-client";

function QuotationsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-[520px] animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-[520px] animate-pulse rounded-2xl bg-slate-200" />
      </div>
      <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
    </div>
  );
}

async function QuotationsContent() {
  const [wireSizes, customers, suppliers, quotations, companyProfile] =
    await Promise.all([
      prisma.wireSize.findMany({
        orderBy: [
          {
            configuration: {
              category: {
                material: { sortOrder: "asc" },
              },
            },
          },
          {
            configuration: {
              category: { sortOrder: "asc" },
            },
          },
          { configuration: { sortOrder: "asc" } },
          { sortOrder: "asc" },
        ],
        include: {
          configuration: {
            include: { category: { include: { material: true } } },
          },
        },
      }),
      prisma.customer.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          phone: true,
          gstin: true,
          address: true,
          city: true,
          state: true,
          postalCode: true,
        },
      }),
      prisma.supplier.findMany({
        where: { status: "ACTIVE" },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          phone: true,
          gstin: true,
          address: true,
          city: true,
          state: true,
          postalCode: true,
        },
      }),
      prisma.quotation.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { items: true },
      }),
      prisma.companyProfile.findUnique({ where: { id: "default" } }),
    ]);

  const catalogue = wireSizes.map((wireSize) => {
    const category = wireSize.configuration.category;
    const coreLabel = wireSize.configuration.coreLabel;
    return {
      id: wireSize.id,
      materialId: category.material.id,
      materialName: category.material.name,
      categoryId: category.id,
      categoryName: category.name,
      configurationId: wireSize.configuration.id,
      coreLabel,
      sizeMm: Number(wireSize.sizeMm),
      name: [
        category.material.name,
        category.name,
        coreLabel,
        `${wireSize.sizeMm.toString()} sq mm`,
      ]
        .filter(Boolean)
        .join(" · "),
      defaultSaleRate:
        wireSize.defaultSaleRate === null
          ? null
          : Number(wireSize.defaultSaleRate),
      hsnCode: wireSize.hsnCode,
    };
  });

  return (
    <QuotationsClient
      catalogue={catalogue}
      customers={customers}
      suppliers={suppliers}
      companyProfile={
        companyProfile
          ? {
              companyName: companyProfile.companyName,
              legalName: companyProfile.legalName,
              gstin: companyProfile.gstin,
              phone: companyProfile.phone,
              email: companyProfile.email,
              address: companyProfile.address,
              city: companyProfile.city,
              state: companyProfile.state,
              postalCode: companyProfile.postalCode,
              declaration: companyProfile.declaration,
              cgstRate: Number(companyProfile.cgstRate),
              sgstRate: Number(companyProfile.sgstRate),
              igstRate: Number(companyProfile.igstRate),
            }
          : null
      }
      quotationDate={new Date().toISOString()}
      quotations={quotations.map((quotation) => ({
        id: quotation.id,
        quoteNumber: quotation.quoteNumber,
        customerName: quotation.customerName,
        recipientType: quotation.recipientType,
        quoteDate: quotation.quoteDate.toISOString(),
        validUntil: quotation.validUntil?.toISOString() ?? null,
        totalAmount: Number(quotation.totalAmount),
        status: quotation.status,
        itemCount: quotation.items.length,
      }))}
    />
  );
}

export default function QuotationsPage() {
  return (
    <Suspense fallback={<QuotationsSkeleton />}>
      <PermissionGate permission="sales.view">
        <QuotationsContent />
      </PermissionGate>
    </Suspense>
  );
}

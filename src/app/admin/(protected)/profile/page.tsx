import { Suspense } from "react";
import PermissionGate from "@/components/admin/permission-gate";
import { getCurrentUserPermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import ProfileForm from "./profile-form";

async function CompanyProfileContent({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const [profile, query, current] = await Promise.all([
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
    searchParams,
    getCurrentUserPermissions(),
  ]);
  return (
    <ProfileForm
      canEdit={current.permissions.includes("profile.edit")}
      profile={
        profile
          ? {
              companyName: profile.companyName,
              legalName: profile.legalName,
              gstin: profile.gstin,
              cgstRate: Number(profile.cgstRate),
              sgstRate: Number(profile.sgstRate),
              igstRate: Number(profile.igstRate),
              phone: profile.phone,
              email: profile.email,
              address: profile.address,
              city: profile.city,
              state: profile.state,
              postalCode: profile.postalCode,
              declaration: profile.declaration,
            }
          : null
      }
      saved={query.saved === "1"}
    />
  );
}

export default function CompanyProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-[28rem] max-w-5xl animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      }
    >
      <PermissionGate permission="profile.view">
        <CompanyProfileContent searchParams={searchParams} />
      </PermissionGate>
    </Suspense>
  );
}

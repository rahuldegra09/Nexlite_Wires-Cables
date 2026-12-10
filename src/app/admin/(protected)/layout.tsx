
import type { ReactNode } from "react";
import { Suspense } from "react";

import { getAdminNotifications } from "@/lib/admin-notifications";
import { getCurrentUser, getUserPermissions } from "@/lib/permissions";
import AdminShell from "@/components/admin/layout/admin-shell";

export const instant = false;

async function AuthenticatedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  const permissions = await getUserPermissions(user.id, user.role);
  const notifications = await getAdminNotifications(permissions);

  return (
    <AdminShell
      userName={user.name || "Administrator"}
      userRole={user.role}
      permissions={permissions}
      notifications={notifications}
    >
      {children}
    </AdminShell>
  );
}

function ProtectedAdminFallback() {
  return (
    <div aria-busy="true" aria-label="Loading secure workspace" className="min-h-screen bg-slate-50">
      <div className="h-16 animate-pulse border-b border-slate-200 bg-white" />
      <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-white shadow-sm" />
        <div className="grid gap-5 md:grid-cols-3">
          <div className="h-36 animate-pulse rounded-2xl bg-white shadow-sm" />
          <div className="h-36 animate-pulse rounded-2xl bg-white shadow-sm" />
          <div className="h-36 animate-pulse rounded-2xl bg-white shadow-sm" />
        </div>
      </main>
    </div>
  );
}

export default function ProtectedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<ProtectedAdminFallback />}>
      <AuthenticatedAdminLayout>{children}</AuthenticatedAdminLayout>
    </Suspense>
  );
}
